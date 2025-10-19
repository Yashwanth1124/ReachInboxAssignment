interface Account {
  email: string;
  folders: string[];
}

interface SidebarProps {
  accounts: Account[];
  selected: { account: string; folder: string };
  onSelect: (account: string, folder: string) => void;
}

const Sidebar = ({ accounts, selected, onSelect }: SidebarProps) => {
  const renderIcon = (folder: string) => {
    if (folder === "Inbox") {
      return <span className="mr-2">📥</span>;
    } else {
      return <span className="mr-2">📤</span>;
    }
  };

  return (
    <div className="w-64 bg-white shadow-lg h-screen p-6 transition-all duration-300">
      <h2 className="text-xl font-semibold text-gray-800 mb-6 border-b pb-2">Accounts</h2>
      {accounts.map((acc) => (
        <div key={acc.email} className="mb-6">
          <h3 className="text-md font-medium text-gray-700 mb-3">{acc.email}</h3>
          {acc.folders.map((f) => (
            <button
              key={f}
              onClick={() => onSelect(acc.email, f)}
              className={`flex items-center w-full text-left p-2 rounded-lg mb-1 text-gray-600 hover:bg-blue-50 hover:text-blue-600 transition-colors duration-200 ${
                selected.account === acc.email && selected.folder === f
                  ? "bg-blue-100 text-blue-700 font-medium"
                  : ""
              }`}
            >
              {renderIcon(f)}
              {f}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
};

export default Sidebar;
