import axios from "axios";

const API_BASE = "http://localhost:3001/api";

export const getEmails = async (filters?: any) => {
  try {
    const paramsObj: Record<string, string> = {} as any;
    const src = filters || {};
    // Map frontend 'category' to backend 'label'
    const label = src.category ?? src.label;
    const entries: [string, any][] = Object.entries({
      q: src.query,
      folder: src.folder,
      account: src.account,
      label,
      limit: src.limit,
      offset: src.offset,
    }).filter(([, v]) => v !== undefined && v !== null && v !== "");
    for (const [k, v] of entries) paramsObj[k] = String(v);
    const params = new URLSearchParams(paramsObj).toString();
    const res = await axios.get(`${API_BASE}/emails?${params}`);
    console.log('API Response:', res.data); // Debug log
    // Extract emails from the response structure
    const emails = res.data.success ? res.data.data.emails : [];
    console.log('Extracted emails:', emails); // Debug log
    return emails;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
};

export const categorizeEmail = async (emailId: string) => {
  try {
    const res = await axios.post(`${API_BASE}/categorize`, { emailId });
    return res.data;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
};

export const suggestReply = async (
  emailId: string,
  body?: string,
  subject?: string
) => {
  try {
    console.log('🚀 Making POST request to suggest-reply with emailId:', emailId);
    const res = await axios.post(`${API_BASE}/suggest-reply`, { emailId, body, subject });
    console.log('✅ Response received:', res.data);
    return res.data;
  } catch (error) {
    console.error('❌ API Error:', error);
    throw error;
  }
};
