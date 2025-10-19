import { Email } from '../types/email';

interface EmailListProps {
  emails: Email[];
  onSelect: (email: Email) => void;
}

const EmailList = ({ emails, onSelect }: EmailListProps) => {
  // Safety check to ensure emails is always an array
  const safeEmails = Array.isArray(emails) ? emails : [];
  
  return (
    <div className="border rounded-lg p-4 bg-white shadow-lg h-[80vh] overflow-y-auto">
      {safeEmails.length === 0 ? (
        <div className="flex items-center justify-center h-full text-gray-500">
          No emails found
        </div>
      ) : (
        safeEmails.map((email) => (
          <div
            key={email.id}
            onClick={() => onSelect(email)}
            className="p-3 border-b cursor-pointer hover:bg-gray-50 transition-all duration-200"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-medium text-gray-800">{email.subject}</h3>
              <span className="text-sm text-gray-500">
                {email.date instanceof Date ? email.date.toLocaleDateString() : new Date(email.date).toLocaleDateString()}
              </span>
            </div>
            <p className="text-sm text-gray-600 mt-1">{email.from}</p>
            <p className="text-sm text-gray-500 truncate mt-1">
              {email.snippet || email.body?.substring(0, 100) + '...'}
            </p>
            {(email.label || email.category) && (
              <span
                className={`text-xs mt-2 inline-block rounded-full px-3 py-1 ${
                  (email.label || email.category) === "Interested"
                    ? "bg-green-100 text-green-800"
                    : (email.label || email.category) === "Spam"
                    ? "bg-red-100 text-red-800"
                    : "bg-gray-100 text-gray-800"
                }`}
              >
                {email.label || email.category}
              </span>
            )}
          </div>
        ))
      )}
    </div>
  );
};

export default EmailList;
