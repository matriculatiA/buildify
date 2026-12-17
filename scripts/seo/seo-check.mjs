import { google } from 'googleapis';
import { readFileSync } from 'fs';

const OAUTH_PATH = new URL('./oauth-credentials.json', import.meta.url);
const TOKEN_PATH = new URL('./oauth-token.json', import.meta.url);
const GA4_PROPERTY = '530332981';
const GSC_SITE = 'sc-domain:buildify.bg';

const { client_id, client_secret } = JSON.parse(readFileSync(OAUTH_PATH)).installed;
const tokens = JSON.parse(readFileSync(TOKEN_PATH));

const oauth2Client = new google.auth.OAuth2(client_id, client_secret, 'http://localhost:3333');
oauth2Client.setCredentials(tokens);

async function getGSCData() {
  const sc = google.searchconsole({ version: 'v1', auth: oauth2Client });

  const today = new Date();
  const endDate = today.toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  console.log('\n====== GOOGLE SEARCH CONSOLE (последните 28 дни) ======');

  const overall = await sc.searchanalytics.query({
    siteUrl: GSC_SITE,
    requestBody: { startDate, endDate, dimensions: [] },
  });

  const r = overall.data.rows?.[0] || {};
  console.log(`Impressions: ${r.impressions || 0}`);
  console.log(`Clicks:      ${r.clicks || 0}`);
  console.log(`CTR:         ${((r.ctr || 0) * 100).toFixed(2)}%`);
  console.log(`Position:    ${(r.position || 0).toFixed(1)}`);

  const pages = await sc.searchanalytics.query({
    siteUrl: GSC_SITE,
    requestBody: { startDate, endDate, dimensions: ['page'], rowLimit: 10 },
  });

  console.log('\n--- Top Pages ---');
  (pages.data.rows || []).forEach((row, i) => {
    const page = row.keys[0].replace('https://buildify.bg', '') || '/';
    console.log(`${i + 1}. ${page} — ${row.clicks} clicks, ${row.impressions} impr, pos ${row.position.toFixed(1)}`);
  });

  const keywords = await sc.searchanalytics.query({
    siteUrl: GSC_SITE,
    requestBody: { startDate, endDate, dimensions: ['query'], rowLimit: 15 },
  });

  console.log('\n--- Top Keywords ---');
  (keywords.data.rows || []).forEach((row, i) => {
    console.log(`${i + 1}. "${row.keys[0]}" — ${row.clicks} clicks, ${row.impressions} impr, pos ${row.position.toFixed(1)}`);
  });
}

async function getGA4Data() {
  const analyticsData = google.analyticsdata({ version: 'v1beta', auth: oauth2Client });

  console.log('\n====== GOOGLE ANALYTICS 4 (последните 28 дни) ======');

  const overview = await analyticsData.properties.runReport({
    property: `properties/${GA4_PROPERTY}`,
    requestBody: {
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      metrics: [
        { name: 'sessions' },
        { name: 'activeUsers' },
        { name: 'bounceRate' },
        { name: 'averageSessionDuration' },
      ],
    },
  });

  const m = overview.data.rows?.[0]?.metricValues || [];
  console.log(`Sessions:     ${m[0]?.value || 0}`);
  console.log(`Active users: ${m[1]?.value || 0}`);
  console.log(`Bounce rate:  ${(parseFloat(m[2]?.value || 0) * 100).toFixed(1)}%`);
  console.log(`Avg session:  ${Math.round(parseFloat(m[3]?.value || 0))}s`);

  const pagesReport = await analyticsData.properties.runReport({
    property: `properties/${GA4_PROPERTY}`,
    requestBody: {
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 10,
    },
  });

  console.log('\n--- Top Pages (GA4) ---');
  (pagesReport.data.rows || []).forEach((row, i) => {
    console.log(`${i + 1}. ${row.dimensionValues[0].value} — ${row.metricValues[0].value} sessions, ${row.metricValues[1].value} users`);
  });

  const sources = await analyticsData.properties.runReport({
    property: `properties/${GA4_PROPERTY}`,
    requestBody: {
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    },
  });

  console.log('\n--- Traffic Sources ---');
  (sources.data.rows || []).forEach((row, i) => {
    console.log(`${i + 1}. ${row.dimensionValues[0].value} — ${row.metricValues[0].value} sessions`);
  });
}

async function main() {
  try { await getGSCData(); } catch (e) { console.error('GSC грешка:', e.message); }
  try { await getGA4Data(); } catch (e) { console.error('GA4 грешка:', e.message); }
}

main();
