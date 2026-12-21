'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils';
import { 
  Loader2, 
  Send, 
  CheckCircle, 
  Upload, 
  AlertTriangle,
  Play,
  RotateCcw,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  FileText,
  Film,
  MessageSquare
} from 'lucide-react';

interface SMSTemplate {
  name: string;
  description: string;
  sample: string;
  metaTemplateName?: string;
  category?: 'UTILITY' | 'MARKETING';
  headerType?: string;
  trigger?: string;
}

interface SMSLog {
  id: string;
  customerId?: string;
  customerCode?: string;
  customerName?: string;
  recipient: string;
  messageBody: string;
  status: string;
  errorDetails?: string | null;
  sentAt?: string | null;
  createdAt: string;
  type: string;
}

interface BroadcastResultItem {
  phone: string;
  status: 'SENT' | 'FAILED';
  error?: string;
  timestamp: string;
}

interface WhatsAppReplyItem {
  id: string;
  wamid: string;
  senderPhone: string;
  senderName?: string | null;
  messageType: string;
  messageBody: string;
  buttonPayload?: string | null;
  receivedAt: string;
  customer?: {
    id: string;
    customerCode: string;
    fullName: string;
  } | null;
}

// Pakistani mobile number cleaner & normalizer
function cleanAndFormatPakistaniPhone(raw: string): string | null {
  if (!raw) return null;
  let clean = raw.trim().replace(/\D/g, '');
  if (!clean) return null;

  // Local 03XXXXXXXXX (11 digits) -> 923XXXXXXXXX
  if (clean.startsWith('0') && clean.length === 11) {
    clean = '92' + clean.slice(1);
  } else if (clean.length === 10 && clean.startsWith('3')) {
    clean = '92' + clean;
  } else if (clean.startsWith('0092')) {
    clean = clean.slice(2);
  }

  // Must match valid Pakistani mobile: 92 + 3 + 9 digits = 12 digits
  if (/^923\d{9}$/.test(clean)) {
    return clean;
  }
  return null;
}

export default function SMSDashboard() {
  const [templates, setTemplates] = useState<Record<string, SMSTemplate>>({});
  const [logs, setLogs] = useState<SMSLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);
  const LOGS_PER_PAGE = 10;

  const [replies, setReplies] = useState<WhatsAppReplyItem[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [replySearch, setReplySearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states for Test SMS
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [testData, setTestData] = useState({
    invoiceId: '',
    ticketId: '',
    transactionId: '',
    solarUnits: { today: 45, mtd: 1350, ytd: 16200 }
  });

  // Marketing Broadcast Campaign States
  const [broadcastInputType, setBroadcastInputType] = useState<'paste' | 'file'>('paste');
  const [rawNumbersText, setRawNumbersText] = useState('');
  const [parsedRecipients, setParsedRecipients] = useState<string[]>([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [invalidCount, setInvalidCount] = useState(0);

  const [campaignName, setCampaignName] = useState('Energy Gurus Solar Monitoring & O&M');
  const [broadcastMediaType, setBroadcastMediaType] = useState<'image' | 'text' | 'document' | 'video'>('image');
  const [broadcastTemplate, setBroadcastTemplate] = useState('solar_promotional_offer');
  const [sendCustomBodyParam, setSendCustomBodyParam] = useState(true);
  const [pamphletUrl, setPamphletUrl] = useState('https://crm.energygurus.online/solar_flyer.png');
  const [documentUrl, setDocumentUrl] = useState('');
  const [documentFilename, setDocumentFilename] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFilename, setVideoFilename] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastBodyText, setBroadcastBodyText] = useState(
`Protect Your Solar Investment!

Dear Customer,

Your solar system is a valuable investment. Keep it performing efficiently with professional solar monitoring, operations, and maintenance services from EnergyGurusOnline.
Give your solar system the care it deserves!

Contact us today to learn more.
Regards,
Team – EnergyGurusOnline
WhatsApp +923009433303
Info@energygurus.online
www.energygurus.online`
  );
  const [isUploadingFlyer, setIsUploadingFlyer] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const flyerInputRef = useRef<HTMLInputElement>(null);
  const cancelBroadcastRef = useRef(false);

  const handleBroadcastMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccess('');

    let folder = 'marketing_flyers';
    if (broadcastMediaType === 'image') {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file (PNG, JPG, WebP).');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('Image size must be under 5 MB.');
        return;
      }
    } else if (broadcastMediaType === 'document') {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setError('Please upload a PDF document (.pdf) for WhatsApp document broadcasts.');
        return;
      }
      if (file.size > 100 * 1024 * 1024) {
        setError('PDF document must be under Meta WhatsApp 100 MB limit.');
        return;
      }
      folder = 'marketing_documents';
    } else if (broadcastMediaType === 'video') {
      const isMp4 = file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4');
      if (!isMp4) {
        setError('Meta WhatsApp only supports MP4 video (H.264 video + AAC audio). Please convert your video to .mp4 and upload again.');
        if (flyerInputRef.current) flyerInputRef.current.value = '';
        return;
      }
      if (file.size > 16 * 1024 * 1024) {
        setError('Video exceeds Meta WhatsApp 16 MB limit. Please compress your MP4 to 16 MB or smaller before uploading.');
        if (flyerInputRef.current) flyerInputRef.current.value = '';
        return;
      }
      folder = 'marketing_videos';
    }

    setIsUploadingFlyer(true);
    setUploadProgress(0);
    setUploadingFileName(file.name);
    try {
      let uploadedUrl: string | null = null;

      // 1. Try direct-to-cloud signed upload first (bypasses Vercel's 4.5 MB body limit for MP4 videos & PDFs)
      const presignRes = await fetch('/api/upload/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || 'application/octet-stream',
          folder,
        }),
      });

      if (presignRes.ok) {
        const presignData = await presignRes.json();
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', presignData.signedUrl, true);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && evt.total > 0) {
              setUploadProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              setUploadProgress(100);
              resolve();
            } else {
              reject(new Error(xhr.responseText || `Direct cloud upload failed (${xhr.status})`));
            }
          };

          xhr.onerror = () => reject(new Error('Network error during file upload.'));
          xhr.send(file);
        });
        uploadedUrl = presignData.publicUrl;
      } else {
        // Fallback to server upload only for files <= 4 MB
        if (file.size > 4 * 1024 * 1024) {
          const errText = await presignRes.text().catch(() => '');
          throw new Error(errText || 'Large file upload requires cloud presign URL.');
        }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder);

        const res = await fetch('/api/upload/r2', {
          method: 'POST',
          body: formData,
        });

        const rawText = await res.text();
        let data: any = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(res.status === 413 ? 'File too large for server upload (max 4.5 MB).' : rawText || `Upload failed (${res.status})`);
        }
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Failed to upload media');
        }
        uploadedUrl = data.url;
      }

      if (!uploadedUrl) {
        throw new Error('Upload succeeded but no public URL was returned.');
      }

      if (broadcastMediaType === 'image') {
        setPamphletUrl(uploadedUrl);
        setSuccess('Flyer image uploaded successfully!');
      } else if (broadcastMediaType === 'document') {
        setDocumentUrl(uploadedUrl);
        setDocumentFilename(file.name);
        setSuccess(`Document "${file.name}" uploaded successfully!`);
      } else if (broadcastMediaType === 'video') {
        setVideoUrl(uploadedUrl);
        setVideoFilename(file.name);
        setSuccess(`MP4 video "${file.name}" uploaded successfully!`);
      }
    } catch (err: any) {
      console.error('Broadcast media upload error:', err);
      setError('Failed to upload media: ' + err.message);
    } finally {
      setIsUploadingFlyer(false);
      setUploadProgress(0);
      setUploadingFileName('');
      if (flyerInputRef.current) flyerInputRef.current.value = '';
    }
  };

  const [broadcastProgress, setBroadcastProgress] = useState(0);
  const [broadcastStats, setBroadcastStats] = useState({ sent: 0, failed: 0, total: 0 });
  const [broadcastLogs, setBroadcastLogs] = useState<BroadcastResultItem[]>([]);

  useEffect(() => {
    loadTemplates();
    loadRecentLogs();
    loadReplies();
  }, []);

  const loadTemplates = async () => {
    try {
      const response = await fetch('/api/sms/templates');
      const data = await response.json();
      setTemplates(data.templates || {});
    } catch (err) {
      console.error('Failed to load templates:', err);
    }
  };

  const loadRecentLogs = async () => {
    setLogsLoading(true);
    try {
      const response = await fetch('/api/sms/logs?limit=200');
      const data = await response.json();
      if (response.ok && Array.isArray(data.logs)) {
        setLogs(data.logs.slice(0, 200));
      }
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLogsLoading(false);
    }
  };

  const loadReplies = async () => {
    setRepliesLoading(true);
    try {
      const response = await fetch('/api/whatsapp/replies?limit=200');
      const data = await response.json();
      if (response.ok && Array.isArray(data.replies)) {
        setReplies(data.replies);
      }
    } catch (err) {
      console.error('Failed to load WhatsApp replies:', err);
    } finally {
      setRepliesLoading(false);
    }
  };

  // Live parser for pasted / uploaded phone numbers
  const parseNumbers = (text: string) => {
    if (!text.trim()) {
      setParsedRecipients([]);
      setDuplicateCount(0);
      setInvalidCount(0);
      return;
    }

    const tokens = text.split(/[\r\n,;\t ]+/).map(t => t.trim()).filter(Boolean);
    const validSet = new Set<string>();
    let duplicates = 0;
    let invalids = 0;

    for (const token of tokens) {
      const formatted = cleanAndFormatPakistaniPhone(token);
      if (formatted) {
        if (validSet.has(formatted)) {
          duplicates++;
        } else {
          validSet.add(formatted);
        }
      } else {
        invalids++;
      }
    }

    const uniqueList = Array.from(validSet);
    setParsedRecipients(uniqueList);
    setDuplicateCount(duplicates);
    setInvalidCount(invalids);
  };

  const handleRawTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setRawNumbersText(val);
    parseNumbers(val);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setRawNumbersText(content);
        parseNumbers(content);
      }
    };
    reader.readAsText(file);
  };

  // Launch the campaign in paced batches of 25 numbers
  const handleStartCampaign = async () => {
    if (parsedRecipients.length === 0) {
      setError('Please add at least one valid phone number before starting campaign.');
      return;
    }

    if (broadcastMediaType === 'image' && !pamphletUrl) {
      setError('Please upload an image flyer before launching an Image broadcast.');
      return;
    }
    if (broadcastMediaType === 'document' && !documentUrl) {
      setError('Please upload a PDF document before launching a Document broadcast.');
      return;
    }
    if (broadcastMediaType === 'video' && !videoUrl) {
      setError('Please upload an MP4 video (≤ 16 MB) before launching a Video broadcast.');
      return;
    }

    const sanitizedParam = broadcastBodyText
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/ {2,}/g, ' ')
      .trim();

    if (sendCustomBodyParam && !sanitizedParam) {
      setError('Please enter your custom broadcast message text.');
      return;
    }

    if (sendCustomBodyParam && sanitizedParam.length > 900) {
      setError(
        `Custom message text is ${sanitizedParam.length} characters. Please shorten it to 900 characters or fewer so the full Meta template stays under WhatsApp's 1,024-character limit (#132005).`
      );
      return;
    }

    const confirmed = window.confirm(
      `Confirm Launch: Send ${broadcastMediaType.toUpperCase()} WhatsApp campaign to ${parsedRecipients.length} recipients?\nEstimated Meta Cost: ~${(parsedRecipients.length * 13).toLocaleString()} PKR`
    );
    if (!confirmed) return;

    setIsBroadcasting(true);
    setError('');
    setSuccess('');
    cancelBroadcastRef.current = false;
    setBroadcastStats({ sent: 0, failed: 0, total: parsedRecipients.length });
    setBroadcastProgress(0);
    setBroadcastLogs([]);

    const batchSize = 25;
    const total = parsedRecipients.length;
    let sentAcc = 0;
    let failedAcc = 0;

    for (let i = 0; i < total; i += batchSize) {
      if (cancelBroadcastRef.current) {
        setError('Broadcast campaign was cancelled by user.');
        break;
      }

      const chunk = parsedRecipients.slice(i, i + batchSize);

      try {
        const response = await fetch('/api/sms/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipients: chunk,
            templateName: broadcastTemplate.trim() || 'solar_promotional_offer',
            mediaType: broadcastMediaType,
            headerImage: broadcastMediaType === 'image' ? (pamphletUrl || undefined) : undefined,
            headerDocument: broadcastMediaType === 'document' && documentUrl
              ? { link: documentUrl, filename: documentFilename || 'document.pdf' }
              : undefined,
            headerVideo: broadcastMediaType === 'video' ? (videoUrl || undefined) : undefined,
            bodyParams: sendCustomBodyParam && sanitizedParam ? [sanitizedParam] : [],
            campaignName
          })
        });

        const data = await response.json();

        if (data.results) {
          sentAcc += (data.sentCount || 0);
          failedAcc += (data.failedCount || 0);

          const nowTime = new Date().toLocaleTimeString();
          const mappedLogs: BroadcastResultItem[] = data.results.map((r: any) => ({
            phone: r.phone,
            status: r.status,
            error: r.error,
            timestamp: nowTime
          }));

          setBroadcastLogs(prev => [...mappedLogs, ...prev]);
        } else {
          failedAcc += chunk.length;
          const nowTime = new Date().toLocaleTimeString();
          const errorLogs: BroadcastResultItem[] = chunk.map(phone => ({
            phone,
            status: 'FAILED',
            error: data.error || 'Server rejected request',
            timestamp: nowTime
          }));
          setBroadcastLogs(prev => [...errorLogs, ...prev]);
        }
      } catch (err: any) {
        failedAcc += chunk.length;
        const nowTime = new Date().toLocaleTimeString();
        const errorLogs: BroadcastResultItem[] = chunk.map(phone => ({
          phone,
          status: 'FAILED',
          error: err.message || 'Network / connection error',
          timestamp: nowTime
        }));
        setBroadcastLogs(prev => [...errorLogs, ...prev]);
      }

      const processedSoFar = Math.min(i + batchSize, total);
      setBroadcastProgress(Math.round((processedSoFar / total) * 100));
      setBroadcastStats({ sent: sentAcc, failed: failedAcc, total });

      // Slight pacing delay between batches
      if (i + batchSize < total) {
        await new Promise(resolve => setTimeout(resolve, 600));
      }
    }

    setIsBroadcasting(false);
    setSuccess(`Campaign completed! Sent: ${sentAcc}, Failed: ${failedAcc} out of ${total} recipients.`);
    loadRecentLogs();
  };

  const handleStopCampaign = () => {
    cancelBroadcastRef.current = true;
  };

  // Test SMS sender
  const sendTestSMS = async () => {
    const needsCustomerId = ['REGISTRATION', 'SOLAR_REPORT'].includes(selectedTemplate);
    if (!selectedTemplate || (needsCustomerId && !customerId)) {
      setError('Please select a template and enter a customer ID or code');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload: any = {
        type: selectedTemplate
      };
      if (customerId) {
        payload.customerId = customerId;
      }

      if (selectedTemplate === 'INVOICE' || selectedTemplate === 'DUE_REMINDER') {
        if (!testData.invoiceId) {
          setError('Invoice ID or Number is required for invoice WhatsApp');
          setLoading(false);
          return;
        }
        payload.invoiceId = testData.invoiceId;
      } else if (selectedTemplate === 'PAYMENT_RECEIVED') {
        if (!testData.transactionId) {
          setError('Transaction ID is required for payment received WhatsApp');
          setLoading(false);
          return;
        }
        payload.transactionId = testData.transactionId;
      } else if (selectedTemplate === 'COMPLAINT_REGISTERED' || selectedTemplate === 'COMPLAINT_RESOLVED') {
        if (!testData.ticketId) {
          setError('Ticket ID or Number is required for complaint WhatsApp');
          setLoading(false);
          return;
        }
        payload.ticketId = testData.ticketId;
      } else if (selectedTemplate === 'SOLAR_REPORT') {
        payload.solarData = {
          todayUnits: testData.solarUnits.today,
          mtdUnits: testData.solarUnits.mtd,
          ytdUnits: testData.solarUnits.ytd
        };
      }

      const response = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      const nowTime = new Date().toLocaleTimeString();
      if (result.success) {
        setSuccess('WhatsApp message sent successfully!');
        setBroadcastLogs(prev => [
          {
            phone: `Customer: ${customerId}`,
            status: 'SENT',
            timestamp: nowTime
          },
          ...prev
        ]);
      } else {
        const errorMsg = result.error || 'Failed to send WhatsApp message';
        setError(errorMsg);
        setBroadcastLogs(prev => [
          {
            phone: `Customer: ${customerId}`,
            status: 'FAILED',
            error: errorMsg,
            timestamp: nowTime
          },
          ...prev
        ]);
      }
    } catch (err: any) {
      const errorMsg = 'Failed to send: ' + err.message;
      setError(errorMsg);
      const nowTime = new Date().toLocaleTimeString();
      setBroadcastLogs(prev => [
        {
          phone: `Customer: ${customerId}`,
          status: 'FAILED',
          error: errorMsg,
          timestamp: nowTime
        },
        ...prev
      ]);
    } finally {
      setLoading(false);
      loadRecentLogs();
    }
  };

  const sendBulkReminders = async () => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/cron/reminders', { method: 'GET' });
      const result = await response.json();
      if (result.success) {
        setSuccess(`Bulk reminders processed: ${result.remindersSent} reminders sent.`);
        loadRecentLogs();
      } else {
        setError('Failed to process bulk reminders');
      }
    } catch (err: any) {
      setError('Failed to process bulk reminders: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const estimatedPKR = Math.round(parsedRecipients.length * 13);

  const templateEntries = Object.entries(templates);
  const utilityCount = templateEntries.filter(([, t]) => t.category === 'UTILITY').length;
  const marketingCount = templateEntries.filter(([, t]) => t.category === 'MARKETING').length;

  const getLogSource = (type?: string) => {
    const t = (type || '').toUpperCase();
    if (['REPORT', 'DUE_REMINDER', 'OVERDUE_REMINDER', 'INVOICE'].includes(t)) {
      return { label: 'Cron Job', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    if (['MANUAL', 'BROADCAST'].includes(t)) {
      return { label: 'Manual', badgeClass: 'bg-slate-100 text-[#0F2942] border-slate-200' };
    }
    return { label: 'System', badgeClass: 'bg-slate-50 text-slate-700 border-slate-200' };
  };

  const filteredActivityLogs = logs.filter((log) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase().trim();
    const sourceLabel = getLogSource(log.type).label.toLowerCase();
    return (
      log.recipient?.toLowerCase().includes(q) ||
      log.customerName?.toLowerCase().includes(q) ||
      log.customerCode?.toLowerCase().includes(q) ||
      log.type?.toLowerCase().includes(q) ||
      sourceLabel.includes(q) ||
      log.status?.toLowerCase().includes(q) ||
      log.messageBody?.toLowerCase().includes(q) ||
      log.errorDetails?.toLowerCase().includes(q)
    );
  });

  const totalLogPages = Math.max(1, Math.ceil(filteredActivityLogs.length / LOGS_PER_PAGE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const paginatedLogs = filteredActivityLogs.slice(
    (safeLogPage - 1) * LOGS_PER_PAGE,
    safeLogPage * LOGS_PER_PAGE
  );

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#002868]">
            WhatsApp &amp; SMS Communications
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Dispatch bulk marketing campaigns, automated utility alerts, and customer notifications.
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={sendBulkReminders} 
            variant="outline"
            disabled={loading || isBroadcasting}
            className="h-9 px-4 rounded-full text-xs font-semibold border-slate-300 text-[#002868] hover:bg-slate-50 cursor-pointer"
          >
            {loading && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Trigger Monthly Due Reminders
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <CheckCircle className="h-4 w-4 text-emerald-600" />
          <AlertDescription className="font-medium">{success}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="broadcast" className="w-full" onValueChange={(val) => { if (val === 'logs') loadRecentLogs(); if (val === 'replies') loadReplies(); }}>
        <TabsList className="w-full justify-start gap-6 overflow-x-auto">
          <TabsTrigger value="broadcast" className="text-xs sm:text-sm">
            Marketing Broadcast
          </TabsTrigger>
          <TabsTrigger value="test" className="text-xs sm:text-sm">
            Single Test Send
          </TabsTrigger>
          <TabsTrigger value="templates" className="text-xs sm:text-sm">
            <span>Templates</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 font-mono">
              {templateEntries.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="logs" className="text-xs sm:text-sm">
            <span>Activity Logs</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 font-mono">
              {logs.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="replies" className="text-xs sm:text-sm">
            <span>Inbound Replies</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 font-mono">
              {replies.length}
            </span>
          </TabsTrigger>
        </TabsList>

        {/* 1. MARKETING BROADCAST TAB */}
        <TabsContent value="broadcast" className="space-y-6 pt-3">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left 2 Columns: Number Input & Campaign Config */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Card 1: Target Mobile Numbers */}
              <Card className="border-line shadow-xs bg-white">
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base font-bold text-[#002868]">
                        1. Target Contact Numbers (1,000 – 1,500 Leads)
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Enter numbers with or without country code. Pakistani formats (0300..., +92300..., 92300...) are automatically normalized.
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-4 border-b border-slate-200 text-xs font-medium shrink-0">
                      <button
                        type="button"
                        onClick={() => setBroadcastInputType('paste')}
                        className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${broadcastInputType === 'paste' ? 'border-[#002868] text-[#002868] font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                      >
                        Paste Numbers
                      </button>
                      <button
                        type="button"
                        onClick={() => setBroadcastInputType('file')}
                        className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${broadcastInputType === 'file' ? 'border-[#002868] text-[#002868] font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                      >
                        Upload CSV / File
                      </button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {broadcastInputType === 'paste' ? (
                    <div>
                      <Textarea
                        rows={6}
                        aria-label="Recipient mobile numbers"
                        placeholder="Paste up to 1,500 mobile numbers here (separated by new line, commas, or spaces)&#10;Example:&#10;03001234567&#10;03264022002&#10;+923219876543&#10;923335551234"
                        value={rawNumbersText}
                        onChange={handleRawTextChange}
                        disabled={isBroadcasting}
                        className="font-mono text-xs leading-relaxed"
                      />
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center hover:border-amber-400 transition-colors">
                      <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-gray-700">Upload CSV, Excel, or Text file</p>
                      <p className="text-xs text-gray-400 mt-0.5">Supports 1 column of Pakistani phone numbers</p>
                      <Input
                        type="file"
                        aria-label="Upload CSV or text file of phone numbers"
                        accept=".csv,.txt,.text"
                        onChange={handleFileUpload}
                        disabled={isBroadcasting}
                        className="mt-3 max-w-xs mx-auto text-xs"
                      />
                    </div>
                  )}

                  {/* Sanitization Stats Bar */}
                  <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div>
                      <span className="text-slate-500 block">Valid Unique</span>
                      <strong className="text-[#002868] text-sm font-bold font-mono">{parsedRecipients.length}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Duplicates Removed</span>
                      <strong className="text-amber-700 text-sm font-bold font-mono">{duplicateCount}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Invalid Filtered</span>
                      <strong className="text-rose-700 text-sm font-bold font-mono">{invalidCount}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Estimated Meta Cost</span>
                      <strong className="text-[#002868] text-sm font-bold font-mono">~{estimatedPKR.toLocaleString()} PKR</strong>
                    </div>
                  </div>

                  {parsedRecipients.length > 0 && (
                    <p className="text-[11px] text-slate-500">
                      Sample preview of first numbers: <span className="font-mono font-semibold text-slate-700">{parsedRecipients.slice(0, 5).join(', ')}</span>
                      {parsedRecipients.length > 5 && ` (+${parsedRecipients.length - 5} more)`}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Card 2: Campaign & Flyer Configuration */}
              <Card className="border-line shadow-xs bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold text-[#002868]">
                    2. Campaign Message &amp; Pamphlet Snapshot
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Configure the approved Meta marketing template and flyer snapshot.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs font-semibold">Campaign Name</Label>
                      <Input
                        value={campaignName}
                        onChange={(e) => setCampaignName(e.target.value)}
                        disabled={isBroadcasting}
                        placeholder="e.g. October Solar Discount Promotion"
                        className="text-xs mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold">Meta Template Name</Label>
                      <Input
                        value={broadcastTemplate}
                        onChange={(e) => setBroadcastTemplate(e.target.value)}
                        disabled={isBroadcasting}
                        placeholder="e.g. solar_promotional_offer"
                        className="text-xs mt-1 font-mono"
                      />
                    </div>
                  </div>

                  {/* 4-Button Broadcast Type Selector (Only 1 selectable at a time) */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-[#002868]">
                      Broadcast Message Type (Select One)
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'image', label: 'Image', icon: ImageIcon },
                          { id: 'text', label: 'Text', icon: MessageSquare },
                          { id: 'document', label: 'Document', icon: FileText },
                          { id: 'video', label: 'Video', icon: Film },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = broadcastMediaType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isBroadcasting}
                            onClick={() => {
                              setBroadcastMediaType(opt.id);
                              const templateMap: Record<typeof opt.id, { name: string; customParam: boolean }> = {
                                image: { name: 'solar_promotional_offer', customParam: true },
                                text: { name: 'custom_broadcast_text', customParam: true },
                                document: { name: 'custom_broadcast_document', customParam: true },
                                video: { name: 'custom_broadcast_video', customParam: true },
                              };
                              const next = templateMap[opt.id];
                              setBroadcastTemplate(next.name);
                              setSendCustomBodyParam(next.customParam);
                              setError('');
                            }}
                            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#0F2942] text-white border-[#0F2942] shadow-xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Media Upload Area based on selected Broadcast Type */}
                  {broadcastMediaType !== 'text' && (
                    <div className="space-y-2 p-3.5 bg-slate-50/70 rounded-lg border border-slate-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <Label className="text-xs font-semibold text-[#002868]">
                            {broadcastMediaType === 'image' && 'Campaign Flyer / Image'}
                            {broadcastMediaType === 'document' && 'Campaign PDF Document'}
                            {broadcastMediaType === 'video' && 'Campaign Video (Meta MP4 Format)'}
                          </Label>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {broadcastMediaType === 'image' &&
                              'Upload PNG, JPG, or WebP (max 5 MB). Attached to the top of each message.'}
                            {broadcastMediaType === 'document' &&
                              (documentFilename
                                ? `Selected: ${documentFilename}`
                                : 'Upload a PDF file (max 100 MB) for Document-header templates.')}
                            {broadcastMediaType === 'video' &&
                              (videoFilename
                                ? `Selected: ${videoFilename}`
                                : 'Meta requires MP4 (H.264 video + AAC audio), max 16 MB. Please upload only in MP4 format.')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="file"
                            ref={flyerInputRef}
                            onChange={handleBroadcastMediaUpload}
                            accept={
                              broadcastMediaType === 'image'
                                ? 'image/png,image/jpeg,image/webp'
                                : broadcastMediaType === 'document'
                                ? 'application/pdf'
                                : 'video/mp4'
                            }
                            className="hidden"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isUploadingFlyer || isBroadcasting}
                            onClick={() => flyerInputRef.current?.click()}
                            className="text-xs font-semibold h-8 px-4 rounded-full bg-white border-slate-300 text-[#002868] hover:bg-slate-50 cursor-pointer"
                          >
                            {isUploadingFlyer ? (
                              <>
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                {uploadProgress > 0 ? `Uploading ${uploadProgress}%` : 'Uploading...'}
                              </>
                            ) : (
                              <>
                                <Upload className="mr-1.5 h-3.5 w-3.5 text-amber-600" />
                                {broadcastMediaType === 'image' && 'Upload Image'}
                                {broadcastMediaType === 'document' && 'Upload PDF'}
                                {broadcastMediaType === 'video' && 'Upload MP4 Video'}
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {isUploadingFlyer && (
                        <div className="mt-2 p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-2 font-medium text-[#0F2942] truncate">
                              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-[#0F2942]" />
                              <span className="truncate">
                                Uploading {uploadingFileName || 'file'} — please wait...
                              </span>
                            </span>
                            <span className="font-mono font-bold text-[#0F2942] tabular-nums shrink-0">
                              {uploadProgress}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0F2942] rounded-full transition-all duration-200"
                              style={{ width: `${Math.max(5, uploadProgress)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Body Text Editor */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#002868]">
                        Broadcast Message Body Text
                      </Label>
                      <span
                        className={`text-[11px] font-mono ${
                          sendCustomBodyParam && broadcastBodyText.length > 900
                            ? 'text-rose-600 font-semibold'
                            : 'text-slate-500'
                        }`}
                      >
                        {broadcastBodyText.length} / {sendCustomBodyParam ? '900 chars (Meta {{1}} limit)' : '1024 chars'}
                      </span>
                    </div>
                    <Textarea
                      value={broadcastBodyText}
                      onChange={(e) => setBroadcastBodyText(e.target.value)}
                      disabled={isBroadcasting}
                      rows={6}
                      className="text-xs font-sans leading-relaxed resize-y"
                      placeholder="Enter custom broadcast message content..."
                    />
                    <label className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={sendCustomBodyParam}
                        onChange={(e) => setSendCustomBodyParam(e.target.checked)}
                        disabled={isBroadcasting}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F2942]"
                      />
                      <span className="text-[11px] text-slate-600 leading-snug">
                        <strong className="text-slate-800">Send custom text as Meta template variable (<code>{'{{1}}'}</code>):</strong>{' '}
                        Enable this when using a custom Meta template with a <code>{'{{1}}'}</code> body placeholder so your typed message is delivered. Keep unchecked for <code>solar_promotional_offer</code> (which has fixed text in Meta and no variables).
                      </span>
                    </label>
                  </div>

                  {/* Actions & Dispatch Trigger */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                    {!isBroadcasting ? (
                      <Button
                        onClick={handleStartCampaign}
                        disabled={parsedRecipients.length === 0 || isUploadingFlyer}
                        className="w-full sm:w-auto bg-[#002868] hover:bg-[#001d4a] text-white font-bold text-xs px-6 py-2.5 shadow-sm"
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Launch Campaign to {parsedRecipients.length} Numbers
                      </Button>
                    ) : (
                      <Button
                        onClick={handleStopCampaign}
                        variant="destructive"
                        className="w-full sm:w-auto font-bold text-xs px-6 py-2.5"
                      >
                        <RotateCcw className="mr-2 h-4 w-4 animate-spin" />
                        Pause / Stop Broadcast
                      </Button>
                    )}

                    <span className="text-xs text-gray-500">
                      Dispatched with automated rate pacing to ensure 100% Meta delivery compliance.
                    </span>
                  </div>
                </CardContent>
              </Card>

            </div>

            {/* Right Column: Live WhatsApp Mobile Preview & Progress */}
            <div className="space-y-6">
              
              {/* WhatsApp Mock Preview */}
              <Card className="border-line shadow-xs overflow-hidden bg-white">
                <div className="bg-[#002868] text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between">
                  <span>WhatsApp Message Preview</span>
                  <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-full uppercase">
                    {broadcastMediaType}
                  </span>
                </div>
                <CardContent className="p-3 bg-slate-100/70 space-y-3">
                  <div className="bg-white rounded-lg p-2.5 shadow-xs border border-slate-200 max-w-sm mx-auto space-y-2">
                    {/* Header Media Preview */}
                    {broadcastMediaType === 'image' && (
                      pamphletUrl ? (
                        <div className="relative rounded-md overflow-hidden bg-slate-100 aspect-16/10 border border-slate-200">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img 
                            src={pamphletUrl} 
                            alt="Flyer Preview" 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as any).src = 'https://crm.energygurus.online/solar_flyer.png';
                            }}
                          />
                        </div>
                      ) : (
                        <div className="h-28 bg-slate-100 rounded-md border border-dashed flex items-center justify-center text-slate-400 text-xs">
                          [ Image Header ]
                        </div>
                      )
                    )}

                    {broadcastMediaType === 'document' && (
                      <div className="p-3 bg-slate-50 rounded-md border border-slate-200 flex items-center gap-2.5">
                        <FileText className="h-6 w-6 text-[#0F2942] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {documentFilename || 'No PDF uploaded yet'}
                          </p>
                          <p className="text-[10px] text-slate-500">PDF Document Attachment</p>
                        </div>
                      </div>
                    )}

                    {broadcastMediaType === 'video' && (
                      videoUrl ? (
                        <div className="rounded-md overflow-hidden bg-black border border-slate-200">
                          <video src={videoUrl} controls className="w-full max-h-44" />
                        </div>
                      ) : (
                        <div className="h-28 bg-slate-100 rounded-md border border-dashed flex items-center justify-center text-slate-400 text-xs">
                          [ MP4 Video Header (≤ 16 MB) ]
                        </div>
                      )
                    )}

                    {/* Body Text */}
                    <div className="text-xs text-slate-800 leading-relaxed font-sans whitespace-pre-wrap">
                      {broadcastBodyText}
                    </div>

                    <div className="text-[10px] text-slate-400 text-right">
                      12:00 PM • Delivered
                    </div>

                    {/* Quick Reply Buttons */}
                    <div className="border-t border-slate-100 pt-2 space-y-1.5">
                      <div className="w-full text-center py-1.5 rounded-md bg-slate-50 border border-slate-200 text-[#002868] text-xs font-semibold">
                        Talk to Sales
                      </div>
                      <div className="w-full text-center py-1.5 rounded-md bg-slate-50 border border-slate-200 text-[#002868] text-xs font-semibold">
                        Interested
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Progress & Live Activity Box */}
              {(isBroadcasting || broadcastLogs.length > 0) && (
                <Card className="border shadow-2xs">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-bold">Campaign Progress</CardTitle>
                      <span className="text-xs font-mono font-bold text-gray-600">{broadcastProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden mt-1">
                      <div 
                        className="bg-emerald-500 h-full transition-all duration-300"
                        style={{ width: `${broadcastProgress}%` }}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    <div className="grid grid-cols-2 gap-2 text-center text-xs">
                      <div className="bg-emerald-50 p-2 rounded border border-emerald-100">
                        <span className="text-gray-500 block text-[10px]">Delivered</span>
                        <strong className="text-emerald-700 font-bold font-mono text-sm">{broadcastStats.sent}</strong>
                      </div>
                      <div className="bg-rose-50 p-2 rounded border border-rose-100">
                        <span className="text-gray-500 block text-[10px]">Failed</span>
                        <strong className="text-rose-700 font-bold font-mono text-sm">{broadcastStats.failed}</strong>
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs border rounded-md p-2 bg-gray-50/50">
                      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Live Dispatch Feed</p>
                      {broadcastLogs.map((log, idx) => (
                        <div key={idx} className="flex items-center justify-between py-1 border-b border-gray-100 last:border-none font-mono text-[11px]">
                          <span>{log.phone}</span>
                          <span className={log.status === 'SENT' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                            {log.status === 'SENT' ? '✓ Sent' : '✕ Failed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

            </div>

          </div>
        </TabsContent>

        {/* 2. TEST SMS TAB */}
        <TabsContent value="test" className="space-y-6 pt-3">
          <Card className="border-line shadow-xs bg-white">
            <CardHeader>
              <CardTitle className="text-base font-bold text-[#002868]">Send Single Test Message</CardTitle>
              <CardDescription className="text-xs">
                Test specific automated notification scenarios on individual customer numbers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="template" className="text-xs font-semibold text-slate-700">Message Template</Label>
                  <Select value={selectedTemplate} onValueChange={(val) => val && setSelectedTemplate(val)}>
                    <SelectTrigger className="mt-1 text-xs">
                      <SelectValue placeholder="Select a template" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="REGISTRATION">1. Registration Complete (CRF)</SelectItem>
                      <SelectItem value="INVOICE">2. Monthly Invoice Generated</SelectItem>
                      <SelectItem value="DUE_REMINDER">3. Payment Due Reminder</SelectItem>
                      <SelectItem value="PAYMENT_RECEIVED">5. Payment Received</SelectItem>
                      <SelectItem value="COMPLAINT_REGISTERED">10. Support Ticket Registered</SelectItem>
                      <SelectItem value="COMPLAINT_RESOLVED">11. Ticket Resolved</SelectItem>
                      <SelectItem value="SOLAR_REPORT">12. Solar Performance Report</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {(['INVOICE', 'DUE_REMINDER'].includes(selectedTemplate)) ? (
                  <div>
                    <Label htmlFor="invoiceId" className="text-xs font-semibold text-slate-700">Invoice ID / Number</Label>
                    <Input
                      id="invoiceId"
                      value={testData.invoiceId}
                      onChange={(e) => setTestData(prev => ({ ...prev, invoiceId: e.target.value }))}
                      placeholder="Enter invoice ID or number (e.g. INV-202611-101)"
                      className="mt-1 text-xs"
                    />
                  </div>
                ) : selectedTemplate === 'PAYMENT_RECEIVED' ? (
                  <div>
                    <Label htmlFor="transactionId" className="text-xs font-semibold text-slate-700">Transaction ID</Label>
                    <Input
                      id="transactionId"
                      value={testData.transactionId}
                      onChange={(e) => setTestData(prev => ({ ...prev, transactionId: e.target.value }))}
                      placeholder="Enter transaction ID"
                      className="mt-1 text-xs"
                    />
                  </div>
                ) : (['COMPLAINT_REGISTERED', 'COMPLAINT_RESOLVED'].includes(selectedTemplate)) ? (
                  <div>
                    <Label htmlFor="ticketId" className="text-xs font-semibold text-slate-700">Ticket ID / Number</Label>
                    <Input
                      id="ticketId"
                      value={testData.ticketId}
                      onChange={(e) => setTestData(prev => ({ ...prev, ticketId: e.target.value }))}
                      placeholder="Enter ticket ID or number"
                      className="mt-1 text-xs"
                    />
                  </div>
                ) : (
                  <div>
                    <Label htmlFor="customerId" className="text-xs font-semibold text-slate-700">Customer ID / Code</Label>
                    <Input
                      id="customerId"
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      placeholder="Enter customer ID or code (e.g. 101)"
                      className="mt-1 text-xs"
                    />
                  </div>
                )}
              </div>

              <Button 
                onClick={sendTestSMS} 
                disabled={
                  loading ||
                  !selectedTemplate ||
                  (['INVOICE', 'DUE_REMINDER'].includes(selectedTemplate) && !testData.invoiceId) ||
                  (selectedTemplate === 'PAYMENT_RECEIVED' && !testData.transactionId) ||
                  (['COMPLAINT_REGISTERED', 'COMPLAINT_RESOLVED'].includes(selectedTemplate) && !testData.ticketId) ||
                  (['REGISTRATION', 'SOLAR_REPORT'].includes(selectedTemplate) && !customerId)
                }
                className="w-full bg-[#002868] hover:bg-[#001d4a] text-white text-xs font-bold cursor-pointer"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Send Test Message
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. TEMPLATES TAB */}
        <TabsContent value="templates" className="space-y-6 pt-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              Showing all <strong>{templateEntries.length} WhatsApp templates</strong> configured for Energy Gurus CRM.
            </p>
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">{utilityCount} UTILITY</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">{marketingCount} MARKETING</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templateEntries.map(([key, template]) => (
              <Card key={key} className="flex flex-col justify-between border-line shadow-xs bg-white hover:shadow-sm transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-bold text-[#002868] leading-snug">{template.name}</CardTitle>
                    {template.category && (
                      <Badge variant="outline" className={template.category === 'UTILITY' ? 'rounded-full px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0 text-[11px] font-semibold' : 'rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-800 border-amber-200 shrink-0 text-[11px] font-semibold'}>
                        {template.category}
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs text-slate-500 mt-1">{template.description}</CardDescription>
                  <div className="flex flex-wrap gap-1.5 pt-2 text-[11px]">
                    {template.metaTemplateName && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-slate-700 font-medium">
                        Meta: {template.metaTemplateName}
                      </span>
                    )}
                    {template.headerType && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#002868] font-medium">
                        Header: {template.headerType}
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  <div className="bg-slate-50 p-3 rounded-md border border-slate-200/80">
                    <pre className="whitespace-pre-wrap text-xs font-mono text-slate-800 leading-relaxed">{template.sample}</pre>
                  </div>
                  {template.trigger && (
                    <p className="text-[11px] text-slate-500 italic">
                      Trigger: {template.trigger}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* 4. ACTIVITY LOGS TAB (Max 200 entries, paginated per page) */}
        <TabsContent value="logs" className="space-y-4 pt-3">
          <Card className="border-line shadow-xs bg-white overflow-hidden">
            <CardHeader className="pb-4 border-b border-slate-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold text-[#002868]">Activity Logs</CardTitle>
                  <CardDescription className="text-xs">
                    Recent WhatsApp &amp; SMS deliveries and errors (showing up to 200 most recent entries).
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-80">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Search recipient, customer, type, or error..."
                      value={logSearch}
                      onChange={(e) => {
                        setLogSearch(e.target.value);
                        setLogPage(1);
                      }}
                      className="pl-9 h-9 text-xs rounded-lg border-slate-200 bg-white shadow-2xs"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadRecentLogs}
                    disabled={logsLoading}
                    className="h-9 px-3.5 rounded-full text-xs font-semibold border-slate-300 text-[#002868] hover:bg-slate-50 gap-1.5 cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Date &amp; Time</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Message / Error Details</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logsLoading && logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-28 text-center text-xs text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-[#002868]" />
                          Loading activity logs...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : paginatedLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-28 text-center text-xs text-slate-500">
                        No communication activity logs found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedLogs.map((log) => {
                      const statusUpper = (log.status || '').toUpperCase();
                      const isSuccess = ['SENT', 'DELIVERED', 'READ'].includes(statusUpper);
                      const isFailed = statusUpper === 'FAILED';
                      const source = getLogSource(log.type);
                      return (
                        <TableRow key={log.id} className="text-xs">
                          <TableCell className="font-mono text-slate-600 whitespace-nowrap">
                            {formatDateTime(log.createdAt)}
                          </TableCell>
                          <TableCell>
                            <span className="font-bold text-slate-900 block">{log.customerName || 'Direct / Broadcast'}</span>
                            {log.customerCode && log.customerCode !== '—' && (
                              <span className="font-mono text-[11px] text-slate-500">ID: {log.customerCode}</span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-slate-700 whitespace-nowrap">
                            {log.recipient}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-[#002868] border-slate-200 text-[11px] font-semibold">
                              {log.type}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${source.badgeClass}`}>
                              {source.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[320px]">
                            <p className="text-slate-700 truncate" title={log.messageBody}>
                              {log.messageBody || '—'}
                            </p>
                            {log.errorDetails && (
                              <p className="text-[11px] text-rose-600 font-medium truncate mt-0.5" title={log.errorDetails}>
                                Error: {log.errorDetails}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                isSuccess
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : isFailed
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {statusUpper}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>

              {filteredActivityLogs.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200/80 bg-slate-50/50 text-xs text-slate-600">
                  <span>
                    Showing <strong>{(safeLogPage - 1) * LOGS_PER_PAGE + 1}</strong>–<strong>{Math.min(safeLogPage * LOGS_PER_PAGE, filteredActivityLogs.length)}</strong> of <strong>{filteredActivityLogs.length}</strong> entries
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                      disabled={safeLogPage <= 1}
                      className="h-8 px-3 rounded-full text-xs border-slate-300 text-slate-700 gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Previous
                    </Button>
                    <span className="font-mono font-semibold text-slate-700 px-1">
                      Page {safeLogPage} of {totalLogPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                      disabled={safeLogPage >= totalLogPages}
                      className="h-8 px-3 rounded-full text-xs border-slate-300 text-slate-700 gap-1 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. INBOUND REPLIES TAB */}
        <TabsContent value="replies" className="space-y-6 pt-3">
          <Card className="border-line shadow-xs bg-white">
            <CardHeader className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-[#002868]">Inbound WhatsApp Replies</CardTitle>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  Customer replies and button responses captured in real time via Meta Webhook.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={replySearch}
                    onChange={(e) => setReplySearch(e.target.value)}
                    placeholder="Search phone, customer, message..."
                    className="pl-8 h-8 text-xs border-slate-300"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={loadReplies}
                  disabled={repliesLoading}
                  className="h-8 px-3 rounded-full text-xs border-slate-300 text-slate-700 gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${repliesLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {(() => {
                const filteredReplies = replies.filter((r) => {
                  if (!replySearch.trim()) return true;
                  const q = replySearch.toLowerCase().trim();
                  return (
                    r.senderPhone.toLowerCase().includes(q) ||
                    (r.senderName || '').toLowerCase().includes(q) ||
                    (r.customer?.fullName || '').toLowerCase().includes(q) ||
                    (r.customer?.customerCode || '').toLowerCase().includes(q) ||
                    r.messageBody.toLowerCase().includes(q)
                  );
                });

                return (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[170px]">Received At</TableHead>
                        <TableHead>Sender</TableHead>
                        <TableHead>CRM Customer</TableHead>
                        <TableHead className="w-[100px]">Type</TableHead>
                        <TableHead>Message</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {repliesLoading && replies.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-xs text-slate-500">
                            <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                            Loading inbound replies...
                          </TableCell>
                        </TableRow>
                      ) : filteredReplies.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-xs text-slate-500">
                            No inbound WhatsApp replies recorded yet. Replies sent after this update will appear here automatically.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredReplies.map((reply) => (
                          <TableRow key={reply.id}>
                            <TableCell className="font-mono text-xs text-slate-600">
                              {formatDateTime(reply.receivedAt)}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                {reply.senderName && (
                                  <span className="text-xs font-semibold text-slate-800">{reply.senderName}</span>
                                )}
                                <span className="font-mono text-xs text-slate-600">{reply.senderPhone}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {reply.customer ? (
                                <a
                                  href={`/dashboard/customers/${reply.customer.id}`}
                                  className="text-xs font-semibold text-[#002868] hover:underline"
                                >
                                  {reply.customer.customerCode} — {reply.customer.fullName}
                                </a>
                              ) : (
                                <span className="text-xs text-slate-400">Unmatched Lead</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                                {reply.messageType}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-800 max-w-md whitespace-pre-wrap">
                              {reply.messageBody}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  );
}