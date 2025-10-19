import { Email } from '../types/email';

interface EmailDetailsProps {
  email: Email | null;
  onReply: (id: string) => void;
}

const EmailDetails = ({ email, onReply }: EmailDetailsProps) => {
  if (!email) return <div className="p-6 text-gray-500">Select an email to view</div>;

  return (
    <div className="p-6 bg-white shadow-lg rounded-lg h-[80vh] overflow-y-auto">
      <h2 className="text-2xl font-semibold text-gray-900 mb-4">{email.subject}</h2>
      <div className="space-y-2 text-gray-600">
        <p><strong>From:</strong> {email.from}</p>
        <p><strong>To:</strong> {email.to}</p>
        <p><strong>Date:</strong> {email.date instanceof Date ? email.date.toLocaleString() : new Date(email.date).toLocaleString()}</p>
        <p><strong>Folder:</strong> {email.folder}</p>
        <p><strong>Account:</strong> {email.accountId}</p>
      </div>
      <hr className="my-4 border-gray-200" />
      <div
        className="text-gray-800 prose max-w-none mb-6"
        dangerouslySetInnerHTML={{ __html: email.body || "" }}
      />
      {(email.label || email.category) && (
        <span className="inline-block bg-blue-100 text-blue-800 text-sm font-medium px-3 py-1 rounded-full">
          {email.label || email.category}
        </span>
      )}
      <div className="mt-6">
        <button
          onClick={() => onReply(email.id || "")}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors duration-200"
        >
          💡 Suggest Reply
        </button>
      </div>
    </div>
  );
};

export default EmailDetails;
