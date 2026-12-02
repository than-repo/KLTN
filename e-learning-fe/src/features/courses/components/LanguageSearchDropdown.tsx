// components/LanguageSearchDropdown.tsx
"use client";

import { useId, useMemo, useState } from "react";

const LANGUAGES = [
  { label: "English", value: "English" },
  { label: "Vietnamese", value: "Vietnamese" },
] as const;

type Language = (typeof LANGUAGES)[number];

type LanguageSearchDropdownProps = {
  defaultValue?: string;
  inputClasses?: string;
};

export function LanguageSearchDropdown({
  defaultValue = "",
  inputClasses = "",
}: LanguageSearchDropdownProps) {
  const initialLanguage =
    LANGUAGES.find((language) => language.value === defaultValue) ?? null;

  const fieldId = useId();
  const listId = `${fieldId}-options`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [search, setSearch] = useState(initialLanguage?.label ?? "");
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(
    initialLanguage,
  );

  const filteredLanguages = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return LANGUAGES.filter(
      (language) =>
        language.label.toLowerCase().includes(keyword) ||
        language.value.toLowerCase().includes(keyword),
    );
  }, [search]);

  function selectLanguage(language: Language) {
    setSelectedLanguage(language);
    setSearch(language.label);
    setActiveIndex(-1);
    setOpen(false);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setSelectedLanguage(null);
    setActiveIndex(-1);
    setOpen(true);
  }

  function handleBlur() {
    setOpen(false);
    setActiveIndex(-1);
    setSearch(selectedLanguage?.label ?? "");
  }

  return (
    <div className="relative">
      <label className="text-sm font-semibold" htmlFor={fieldId}>
        Language
      </label>

      {/* This is the actual value submitted with the form */}
      <input
        name="language"
        type="hidden"
        value={selectedLanguage?.value ?? ""}
      />

      <input
        aria-activedescendant={
          open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        autoComplete="off"
        className={inputClasses}
        id={fieldId}
        onBlur={handleBlur}
        onChange={(event) => handleSearchChange(event.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            const count = filteredLanguages.length;
            if (!count) return;
            if (activeIndex < 0) {
              setActiveIndex(event.key === "ArrowDown" ? 0 : count - 1);
            } else {
              setActiveIndex(
                (activeIndex + (event.key === "ArrowDown" ? 1 : count - 1)) %
                  count,
              );
            }
          } else if (event.key === "Enter" && open) {
            const option =
              filteredLanguages[activeIndex] ?? filteredLanguages[0];
            if (option) {
              event.preventDefault();
              selectLanguage(option);
            }
          } else if (event.key === "Escape") {
            setOpen(false);
            setActiveIndex(-1);
            setSearch(selectedLanguage?.label ?? "");
          }
        }}
        placeholder="Search language..."
        role="combobox"
        type="text"
        value={search}
      />

      <div
        className="absolute z-10 mt-1 w-full rounded-md border bg-white shadow"
        hidden={!open}
      >
        <div id={listId} role="listbox" aria-label="Languages">
          {filteredLanguages.map((language, index) => (
            <button
              aria-selected={selectedLanguage?.value === language.value}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-100 ${index === activeIndex ? "bg-gray-100" : ""}`}
              id={`${listId}-${index}`}
              key={language.value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectLanguage(language)}
              role="option"
              tabIndex={-1}
              type="button"
            >
              <span>{language.label}</span>
            </button>
          ))}
        </div>
        {filteredLanguages.length === 0 && (
          <p className="px-3 py-2 text-sm text-gray-500" role="status">
            No language found
          </p>
        )}
      </div>
    </div>
  );
}
