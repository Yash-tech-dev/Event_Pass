export default function CategoryFilter({ categories, selected, onSelect }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onSelect('')}
        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
          selected === ''
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
        }`}
      >
        All Categories
      </button>
      {categories.map((category) => (
        <button
          key={category}
          type="button"
          onClick={() => onSelect(category)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            selected === category
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          {category}
        </button>
      ))}
    </div>
  );
}
