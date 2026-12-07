import { useEffect, useRef, useState } from "react";
import { FiChevronDown } from "react-icons/fi";

const LedgerNameDropdown = ({
  value = "",
  options = [],
  onChange,
  placeholder = "Select or type ledger",
  onAddNew,
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filteredOptions, setFilteredOptions] = useState(options);
  const [inputValue, setInputValue] = useState(value);
  const [highlight, setHighlight] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    const filter = inputValue.toLowerCase().trim();
    if (!filter) {
      setFilteredOptions(options);
    } else {
      setFilteredOptions(
        options.filter((opt) =>
          String(opt.name || opt).toLowerCase().includes(filter)
        )
      );
    }
  }, [inputValue, options]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleInputChange = (event) => {
    const newValue = event.target.value;
    setInputValue(newValue);
    setIsOpen(true);
    setHighlight(-1); // Enter only picks a match the user moved to with the arrows
    onChange?.(newValue);
  };

  const handleSelectOption = (optionValue) => {
    setInputValue(optionValue);
    setIsOpen(false);
    setHighlight(-1);
    onChange?.(optionValue);
    inputRef.current?.focus();
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const moveHighlight = (step) => {
    if (!filteredOptions.length) return;
    const next = Math.max(
      0,
      Math.min(filteredOptions.length - 1, highlight + step),
    );
    setHighlight(next);
    const items = listRef.current?.querySelectorAll("li");
    items?.[next]?.scrollIntoView({ block: "nearest" });
  };

  // Tally-style Enter: move on to the ledger cell in the next row.
  const focusNextCell = () => {
    const cells = [...document.querySelectorAll('[data-ledger-cell="true"]')];
    const next = cells[cells.indexOf(inputRef.current) + 1];
    if (next) {
      setIsOpen(false);
      next.focus();
      next.select?.();
    }
  };

  // Up/Down move through matches, Enter picks the highlighted one, Esc closes.
  const handleInputKeyDown = (event) => {
    if (event.key === "Escape") {
      if (isOpen) {
        // Close the list first; a second Esc leaves the field.
        event.preventDefault();
        setIsOpen(false);
        setHighlight(-1);
      } else {
        inputRef.current?.blur();
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Enter" && isOpen) {
      const picked =
        filteredOptions[highlight] ??
        (filteredOptions.length === 1 ? filteredOptions[0] : null);
      event.preventDefault();
      if (picked) handleSelectOption(picked?.name || picked);
      focusNextCell();
    } else if (event.key === "Enter") {
      event.preventDefault();
      focusNextCell();
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          role="combobox"
          data-ledger-cell="true"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          className="w-56 rounded-xl border border-slate-200 bg-white px-3 py-1 pr-8 text-xs focus:outline-none focus:ring-2 focus:ring-amber-200"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Show ledger names"
          onClick={() => setIsOpen(!isOpen)}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
        >
          <FiChevronDown
            className={`h-4 w-4 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-56 rounded-xl border border-slate-200 bg-white shadow-lg">
          <div
            ref={listRef}
            className="max-h-60 overflow-y-auto overscroll-contain"
          >
            {filteredOptions.length > 0 ? (
              <ul className="py-1" role="listbox">
                {filteredOptions.map((option, idx) => {
                  const optionValue = option?.name || option;
                  const optionId = option?._id || idx;
                  return (
                    <li
                      key={optionId}
                      role="option"
                      aria-selected={idx === highlight}
                      onMouseEnter={() => setHighlight(idx)}
                      onClick={() => handleSelectOption(optionValue)}
                      className={`cursor-pointer px-3 py-2 text-xs text-slate-700 hover:bg-teal-50 active:bg-amber-100 ${
                        idx === highlight ? "bg-teal-50" : ""
                      }`}
                    >
                      {optionValue}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-3 py-2 text-xs text-slate-500">
                No matches found
              </div>
            )}
            {onAddNew && inputValue.trim() && (
              <div className="border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    onAddNew(inputValue.trim());
                    setIsOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-teal-600 hover:bg-teal-50 active:bg-amber-100"
                >
                  + Add "{inputValue.trim()}"
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LedgerNameDropdown;

