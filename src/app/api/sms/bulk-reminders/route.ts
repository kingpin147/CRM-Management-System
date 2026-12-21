import { NextResponse } from 'next/server';
import { notificationService } from '@/lib/notification-service';
import { createClient } from '@/utils/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await notificationService.sendBulkOverdueReminders();
    
    return NextResponse.json({
      success: true,
      message: `Sent ${result.sent} reminders, ${result.failed} failed`,
      sent: result.sent,
      failed: result.failed
    });
  } catch (error) {
    console.error('Bulk reminder error:', error);
    return NextResponse.json(
      { error: 'Failed to send bulk reminders' },
      { status: 500 }
    );
  }
}