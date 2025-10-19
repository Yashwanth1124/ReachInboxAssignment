import { IncomingWebhook } from '@slack/webhook';
import axios from 'axios';
import { Email, NotificationPayload, SlackMessage } from '../types/email';
import { webhookBackoff } from '../utils/backoff';

// Initialize Slack webhook
const slackWebhook = process.env.SLACK_WEBHOOK ? new IncomingWebhook(process.env.SLACK_WEBHOOK) : null;

/**
 * Send Slack notification for interested emails with exponential backoff
 */
export async function sendSlackNotification(email: Email, accountId: string): Promise<void> {
  if (!slackWebhook) {
    console.warn('⚠️ Slack webhook not configured, skipping notification');
    return;
  }

  try {
    await webhookBackoff.execute(async () => {
      const message: SlackMessage = {
        text: `🎉 *New Interested Email!*`,
        attachments: [
          {
            color: 'good',
            fields: [
              {
                title: 'Subject',
                value: email.subject || 'No Subject',
                short: true
              },
              {
                title: 'From',
                value: email.from,
                short: true
              },
              {
                title: 'Account',
                value: accountId,
                short: true
              },
              {
                title: 'Date',
                value: email.date.toLocaleString(),
                short: true
              },
              {
                title: 'Preview',
                value: email.body.substring(0, 200) + (email.body.length > 200 ? '...' : ''),
                short: false
              }
            ]
          }
        ]
      };

      await slackWebhook.send(message);
      console.log(`📢 Slack notification sent for email: ${email.subject}`);
    }, 'Slack notification');
  } catch (error) {
    console.error('❌ Error sending Slack notification after retries:', error);
    // Don't throw error to avoid blocking email processing
  }
}

/**
 * Send webhook notification to external service with exponential backoff
 */
export async function sendWebhookNotification(email: Email, accountId: string): Promise<void> {
  const webhookUrl = process.env.WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.warn('⚠️ Webhook URL not configured, skipping notification');
    return;
  }

  try {
    await webhookBackoff.execute(async () => {
      const payload: NotificationPayload = {
        event: 'interested',
        email: email,
        account: accountId
      };

      const response = await axios.post(webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReachInbox-Email-Onebox/1.0'
        },
        timeout: 10000 // 10 second timeout
      });

      console.log(`🔗 Webhook notification sent (status: ${response.status}) for email: ${email.subject}`);
    }, 'Webhook notification');
  } catch (error) {
    console.error('❌ Error sending webhook notification after retries:', error);
    // Don't throw error to avoid blocking email processing
  }
}

/**
 * Send both Slack and webhook notifications
 */
export async function sendNotifications(email: Email, accountId: string): Promise<void> {
  console.log(`📤 Sending notifications for interested email: ${email.subject}`);
  
  // Send both notifications in parallel
  const promises = [
    sendSlackNotification(email, accountId),
    sendWebhookNotification(email, accountId)
  ];

  try {
    await Promise.allSettled(promises);
    console.log(`✅ All notifications sent for email: ${email.subject}`);
  } catch (error) {
    console.error('❌ Error in notification sending:', error);
  }
}

/**
 * Test Slack webhook connection
 */
export async function testSlackConnection(): Promise<boolean> {
  if (!slackWebhook) {
    console.warn('⚠️ Slack webhook not configured');
    return false;
  }

  try {
    await slackWebhook.send({
      text: '🧪 ReachInbox Email Onebox - Test notification',
      attachments: [
        {
          color: 'good',
          fields: [
            {
              title: 'Status',
              value: 'Connection successful!',
              short: true
            },
            {
              title: 'Timestamp',
              value: new Date().toISOString(),
              short: true
            }
          ]
        }
      ]
    });
    
    console.log('✅ Slack connection test successful');
    return true;
  } catch (error) {
    console.error('❌ Slack connection test failed:', error);
    return false;
  }
}

/**
 * Test webhook connection
 */
export async function testWebhookConnection(): Promise<boolean> {
  const webhookUrl = process.env.WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.warn('⚠️ Webhook URL not configured');
    return false;
  }

  try {
    const testPayload = {
      event: 'test',
      message: 'ReachInbox Email Onebox - Test notification',
      timestamp: new Date().toISOString()
    };

    const response = await axios.post(webhookUrl, testPayload, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ReachInbox-Email-Onebox/1.0'
      },
      timeout: 10000
    });

    console.log(`✅ Webhook connection test successful (status: ${response.status})`);
    return true;
  } catch (error) {
    console.error('❌ Webhook connection test failed:', error);
    return false;
  }
}

/**
 * Test all notification services
 */
export async function testAllNotifications(): Promise<{
  slack: boolean;
  webhook: boolean;
}> {
  console.log('🧪 Testing notification services...');
  
  const results = await Promise.allSettled([
    testSlackConnection(),
    testWebhookConnection()
  ]);

  const slackResult = results[0].status === 'fulfilled' ? results[0].value : false;
  const webhookResult = results[1].status === 'fulfilled' ? results[1].value : false;

  console.log(`📊 Notification test results: Slack: ${slackResult ? '✅' : '❌'}, Webhook: ${webhookResult ? '✅' : '❌'}`);
  
  return {
    slack: slackResult,
    webhook: webhookResult
  };
}

/**
 * Get notification service status
 */
export function getNotificationStatus(): {
  slackConfigured: boolean;
  webhookConfigured: boolean;
} {
  return {
    slackConfigured: !!process.env.SLACK_WEBHOOK,
    webhookConfigured: !!process.env.WEBHOOK_URL
  };
}

/**
 * Send notification for different email labels (for testing)
 */
export async function sendTestNotification(label: string, email: Partial<Email>): Promise<void> {
  const testEmail: Email = {
    id: 'test-' + Date.now(),
    subject: `Test ${label} Email`,
    body: `This is a test email for ${label} category.`,
    from: 'test@example.com',
    to: 'recipient@example.com',
    date: new Date(),
    accountId: 'test-account',
    folder: 'INBOX',
    label: label as any,
    timestamp: new Date(),
    ...email
  };

  if (label === 'Interested') {
    await sendNotifications(testEmail, 'test-account');
  } else {
    console.log(`📧 Test email created for label: ${label} (notifications only sent for 'Interested')`);
  }
}
