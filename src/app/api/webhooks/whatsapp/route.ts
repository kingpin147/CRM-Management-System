import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import prisma from '@/lib/prisma'
import { formatWhatsAppPhone } from '@/lib/whatsapp'

function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false
  }
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex')
  const sigBuf = Buffer.from(signatureHeader, 'utf8')
  const expBuf = Buffer.from(expected, 'utf8')
  if (sigBuf.length !== expBuf.length) return false
  return crypto.timingSafeEqual(sigBuf, expBuf)
}

/**
 * 1. Webhook Verification for Meta App Setup
 * Meta sends a GET request to verify the webhook URL with hub.verify_token and hub.challenge
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'energy_gurus_crm_webhook_secure_token_2026'

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('[WhatsApp Webhook] Verification successful')
    return new Response(challenge || '', { status: 200 })
  }

  console.warn('[WhatsApp Webhook] Verification failed for token:', token)
  return new Response('Forbidden', { status: 403 })
}

function extractInboundMessageContent(msg: any): {
  messageType: string
  messageBody: string
  buttonPayload: string | null
} {
  const type = String(msg?.type || 'text').toLowerCase()

  if (type === 'text') {
    return {
      messageType: 'text',
      messageBody: msg?.text?.body || '',
      buttonPayload: null,
    }
  }
  if (type === 'button') {
    return {
      messageType: 'button',
      messageBody: msg?.button?.text || msg?.button?.payload || '[Button Reply]',
      buttonPayload: msg?.button?.payload || null,
    }
  }
  if (type === 'interactive') {
    const reply = msg?.interactive?.button_reply || msg?.interactive?.list_reply
    return {
      messageType: msg?.interactive?.type || 'interactive',
      messageBody: reply?.title || reply?.id || '[Interactive Reply]',
      buttonPayload: reply?.id || null,
    }
  }
  if (type === 'image' || type === 'document' || type === 'video') {
    const media = msg?.[type]
    return {
      messageType: type,
      messageBody: media?.caption || `[${type.toUpperCase()}${media?.filename ? `: ${media.filename}` : ''}]`,
      buttonPayload: null,
    }
  }
  if (type === 'audio' || type === 'voice') {
    return {
      messageType: type,
      messageBody: '[Voice / Audio Message]',
      buttonPayload: null,
    }
  }
  if (type === 'location') {
    const loc = msg?.location
    return {
      messageType: 'location',
      messageBody: `[Location: ${loc?.latitude}, ${loc?.longitude}]`,
      buttonPayload: null,
    }
  }

  return {
    messageType: type,
    messageBody: `[${type.toUpperCase()} message]`,
    buttonPayload: null,
  }
}

/**
 * 2. Real-time Status & Inbound Events Listener
 * Meta sends status callbacks (sent -> delivered -> read -> failed) and inbound customer replies (messages)
 */
export async function POST(request: NextRequest) {
  const startedAt = Date.now()
  try {
    const rawBody = await request.text()
    const appSecret = process.env.WHATSAPP_APP_SECRET || process.env.META_APP_SECRET
    if (appSecret) {
      const signature = request.headers.get('x-hub-signature-256')
      if (!verifyMetaSignature(rawBody, signature, appSecret)) {
        console.warn(JSON.stringify({ event: 'whatsapp_webhook_invalid_signature' }))
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 })
      }
    }

    const body = JSON.parse(rawBody)
    const entries = Array.isArray(body?.entry) ? body.entry : []
    let statusesProcessed = 0
    let messagesProcessed = 0

    for (const entry of entries) {
      const changesList = Array.isArray(entry?.changes) ? entry.changes : []
      for (const change of changesList) {
        const changes = change?.value
        if (!changes) continue

        // Process Status Updates
        if (Array.isArray(changes.statuses)) {
          for (const statusObj of changes.statuses) {
            const wamid = statusObj.id
            const metaStatus = (statusObj.status || '').toLowerCase()

            let status = 'SENT'
            const updateData: any = {}

            if (metaStatus === 'delivered') {
              status = 'DELIVERED'
              updateData.deliveredAt = statusObj.timestamp ? new Date(Number(statusObj.timestamp) * 1000) : new Date()
            } else if (metaStatus === 'read') {
              status = 'READ'
              updateData.openedAt = statusObj.timestamp ? new Date(Number(statusObj.timestamp) * 1000) : new Date()
            } else if (metaStatus === 'failed') {
              status = 'FAILED'
              updateData.errorDetails = JSON.stringify(statusObj.errors || statusObj)
            }

            updateData.status = status

            if (wamid) {
              await prisma.communicationLog.updateMany({
                where: { externalId: wamid },
                data: updateData,
              })
              statusesProcessed++
            }
          }
        }

        // Process Inbound Customer Replies
        if (Array.isArray(changes.messages)) {
          const contactNames = new Map<string, string>()
          if (Array.isArray(changes.contacts)) {
            for (const contact of changes.contacts) {
              if (contact?.wa_id && contact?.profile?.name) {
                contactNames.set(formatWhatsAppPhone(contact.wa_id), contact.profile.name)
              }
            }
          }

          for (const msg of changes.messages) {
            const wamid = msg?.id
            const rawFrom = String(msg?.from || '')
            const senderPhone = formatWhatsAppPhone(rawFrom) || rawFrom
            if (!wamid || !senderPhone) continue

            const { messageType, messageBody, buttonPayload } = extractInboundMessageContent(msg)
            const senderName = contactNames.get(senderPhone) || null
            const receivedAt = msg?.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date()
            const replyToWamid = msg?.context?.id || null

            // Try matching an existing CRM customer by last 10 digits
            const last10 = senderPhone.slice(-10)
            const matchedCustomer = last10.length >= 10
              ? await prisma.customer.findFirst({
                  where: {
                    OR: [
                      { contactNumber: { endsWith: last10 } },
                      { pocNumber: { endsWith: last10 } },
                    ],
                  },
                  select: { id: true },
                })
              : null

            await prisma.whatsAppReply.upsert({
              where: { wamid },
              update: {
                senderName,
                messageType,
                messageBody,
                buttonPayload,
                replyToWamid,
                rawPayload: msg,
                customerId: matchedCustomer?.id || null,
                receivedAt,
              },
              create: {
                wamid,
                senderPhone,
                senderName,
                messageType,
                messageBody,
                buttonPayload,
                replyToWamid,
                rawPayload: msg,
                customerId: matchedCustomer?.id || null,
                receivedAt,
              },
            })
            messagesProcessed++
            console.log(JSON.stringify({
              event: 'whatsapp_inbound_reply',
              wamid,
              senderPhone,
              messageType,
              matchedCustomerId: matchedCustomer?.id || null,
            }))
          }
        }
      }
    }

    console.log(JSON.stringify({
      event: 'whatsapp_webhook_processed',
      statusesProcessed,
      messagesProcessed,
      latencyMs: Date.now() - startedAt,
    }))

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error(JSON.stringify({
      event: 'whatsapp_webhook_error',
      error: error?.message || 'Unknown error',
      latencyMs: Date.now() - startedAt,
    }))
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
