"use client";

import { ChevronDown } from "lucide-react";
import { useId, useMemo, useState } from "react";
import styles from "./course-filters.module.css";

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
    <div className={styles.field}>
      <label htmlFor={fieldId}>Language</label>

      <input
        name="language"
        type="hidden"
        value={selectedLanguage?.value ?? ""}
      />

      <div className={styles.control}>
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
          placeholder="Any language"
          role="combobox"
          type="text"
          value={search}
        />
        <ChevronDown
          aria-hidden="true"
          className={styles.indicator}
          size={15}
        />
        <div className={styles.languageOptions} hidden={!open}>
          <div id={listId} role="listbox" aria-label="Languages">
            {filteredLanguages.map((language, index) => (
              <button
                aria-selected={selectedLanguage?.value === language.value}
                data-active={index === activeIndex || undefined}
                id={`${listId}-${index}`}
                key={language.value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectLanguage(language)}
                role="option"
                tabIndex={-1}
                type="button"
              >
                {language.label}
              </button>
            ))}
          </div>
          {filteredLanguages.length === 0 && (
            <p role="status">No language found</p>
          )}
        </div>
      </div>
    </div>
  );
}
