interface SearchBarProps {
  query: string;
  setQuery: (query: string) => void;
  category: string;
  setCategory: (category: string) => void;
  onSearch: () => void;
  onDebug?: () => void;
}

const SearchBar = ({ query, setQuery, category, setCategory, onSearch, onDebug }: SearchBarProps) => {
  return (
    <div className="flex items-center gap-4 mb-6 p-4 bg-white shadow rounded-lg">
      <input
        type="text"
        placeholder="Search emails..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="flex-1 border border-gray-300 p-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="border border-gray-300 p-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">All Categories</option>
        <option value="Interested">Interested</option>
        <option value="Meeting Booked">Meeting Booked</option>
        <option value="Not Interested">Not Interested</option>
        <option value="Spam">Spam</option>
        <option value="Out of Office">Out of Office</option>
      </select>
      <button
        onClick={onSearch}
        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors duration-200"
      >
        Search
      </button>
      {onDebug && (
        <button
          onClick={onDebug}
          className="bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 transition-colors duration-200 flex items-center gap-2"
        >
          🔍 Debug
        </button>
      )}
    </div>
  );
};

export default SearchBar;
