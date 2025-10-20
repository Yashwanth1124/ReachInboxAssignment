import { useState, useEffect, useCallback } from "react";
import Sidebar from "../components/Sidebar";
import SearchBar from "../components/SearchBar";
import EmailList from "../components/EmailList";
import EmailDetails from "../components/EmailDetails";
import { getEmails, suggestReply } from "../api/emailApi";
import { Email } from "../types/email";

const InboxPage = () => {
  const [emails, setEmails] = useState<Email[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("knr73374@gmail.com");
  const [selectedFolder, setSelectedFolder] = useState("Inbox");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEmails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Map folder names to match backend expectations
      const folderMapping: { [key: string]: string } = {
        'Inbox': 'INBOX',
        'Sent': 'SENT'
      };
      
      const mappedFolder = selectedFolder ? folderMapping[selectedFolder] || selectedFolder : selectedFolder;
      
      // First try without filters to see all emails
      let filters = { 
        query, 
        category, 
        account: selectedAccount, 
        folder: mappedFolder 
      };
      
      console.log('🔍 Frontend filters:', filters); // Debug log
      let data = await getEmails(filters);
      console.log('📧 Frontend received emails with filters:', data); // Debug log
      
      // If no emails found with filters, try without filters to debug
      if (!data || data.length === 0) {
        console.log('🔍 No emails with filters, trying without filters...');
        data = await getEmails({});
        console.log('📧 Frontend received emails without filters:', data); // Debug log
      }
      
      // Ensure data is always an array
      setEmails(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load emails:', err);
      setError('Failed to load emails. Please check if the server is running.');
      // Set empty array as fallback
      setEmails([]);
    } finally {
      setLoading(false);
    }
  }, [query, category, selectedAccount, selectedFolder]);

  useEffect(() => {
    loadEmails();
  }, [loadEmails]);

  const handleReply = async (id: string) => {
    try {
      const res = await suggestReply(
        id,
        selectedEmail?.body || undefined,
        selectedEmail?.subject || undefined
      );
      console.log('📧 Full API response:', res);
      
      // Extract the reply text from the response structure
      const replyText = res.data && res.data.length > 0 ? res.data[0].text : 'No reply generated';
      
      alert("AI Suggested Reply:\n\n" + replyText);
    } catch (error) {
      console.error('❌ Reply generation error:', error);
      alert("Failed to generate reply. Please try again.");
    }
  };

  return (
    <div className="flex h-screen">
      <Sidebar
        accounts={[
          { email: "knr73374@gmail.com", folders: ["Inbox"] },
          { email: "yashwanth73374@gmail.com", folders: ["Inbox"] },
        ]}
        selected={{ account: selectedAccount, folder: selectedFolder }}
        onSelect={(account, folder) => {
          setSelectedAccount(account);
          setSelectedFolder(folder);
        }}
      />
      <div className="flex-1 p-6 overflow-hidden">
        <SearchBar
          query={query}
          setQuery={setQuery}
          category={category}
          setCategory={setCategory}
          onSearch={loadEmails}
          onDebug={async () => {
            try {
              const response = await fetch('http://localhost:3001/api/emails/debug');
              const data = await response.json();
              console.log('🔍 Debug API response:', data);
              alert(`Debug: Found ${data.total} total emails. Check console for details.`);
            } catch (error) {
              console.error('Debug API error:', error);
              alert('Debug API failed. Check console.');
            }
          }}
        />
        <div className="flex h-[calc(100%-2rem)] gap-6">
          <div className="w-1/2">
            {loading && (
              <div className="border rounded-lg p-4 bg-white shadow-lg h-[80vh] flex items-center justify-center">
                <div className="text-gray-500">Loading emails...</div>
              </div>
            )}
            {error && (
              <div className="border rounded-lg p-4 bg-white shadow-lg h-[80vh] flex items-center justify-center">
                <div className="text-gray-500">Nothing to display</div>
              </div>
            )}
            {!loading && !error && emails.length === 0 && (
              <div className="border rounded-lg p-4 bg-white shadow-lg h-[80vh] flex items-center justify-center">
                <div className="text-gray-500">Nothing to display</div>
              </div>
            )}
            {!loading && !error && emails.length > 0 && (
              <EmailList emails={emails} onSelect={setSelectedEmail} />
            )}
          </div>
          <div className="w-1/2">
            <EmailDetails email={selectedEmail} onReply={handleReply} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default InboxPage;
