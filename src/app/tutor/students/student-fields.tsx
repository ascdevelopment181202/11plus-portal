import type { Group } from "@/lib/students";

const YEARS = ["Year 2", "Year 3", "Year 4", "Year 5", "Year 6"];

export const labelClass = "mb-1.5 block text-[0.95rem] font-semibold";

/** The fields shared by "Add a student" and "Edit details". */
export function StudentFields({
  values,
  groups,
  selectedGroupIds = [],
}: {
  values?: Record<string, string>;
  groups: Group[];
  selectedGroupIds?: string[];
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="fullName" className={labelClass}>
          Student&apos;s name
        </label>
        <input id="fullName" name="fullName" className="field" defaultValue={values?.fullName} autoComplete="off" required />
      </div>
      <div>
        <label htmlFor="yearGroup" className={labelClass}>
          School year
        </label>
        <select id="yearGroup" name="yearGroup" className="field" defaultValue={values?.yearGroup ?? ""}>
          <option value="">Not set</option>
          {YEARS.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className={labelClass}>Groups</legend>
        <p className="-mt-1 mb-2.5 text-[0.9rem] text-ink-soft">
          Groups let you send work or a message to several students in one go.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {groups.map((group) => (
            <label
              key={group.id}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 font-semibold has-checked:border-pen has-checked:bg-pen-tint has-checked:text-pen-dark"
            >
              <input type="checkbox" name="groups" value={group.id} defaultChecked={selectedGroupIds.includes(group.id)} className="size-4 accent-(--color-pen)" />
              {group.name}
            </label>
          ))}
          <input name="newGroup" className="field h-11! max-w-56" placeholder="New group name" aria-label="New group name" defaultValue={values?.newGroup} autoComplete="off" />
        </div>
      </fieldset>

      <div className="sm:col-span-2">
        <label htmlFor="notes" className={labelClass}>
          Notes <span className="font-normal text-ink-soft">(only you can see these)</span>
        </label>
        <textarea id="notes" name="notes" rows={3} className="field h-auto! py-3" defaultValue={values?.notes} />
      </div>
    </div>
  );
}
