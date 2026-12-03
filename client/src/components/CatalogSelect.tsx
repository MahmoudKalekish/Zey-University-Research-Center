import { useFetch } from "../hooks/useFetch";

export type CatalogOption = {
  id: string;
  kind: "INSTITUTION" | "DEPARTMENT" | "POSITION" | "TOPIC";
  value: string;
  parentId: string | null;
  active: boolean;
};

export function CatalogSelect({ kind, value, onChange, required = false, parentValue }: {
  kind: CatalogOption["kind"];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  parentValue?: string;
}) {
  const { data, loading, error } = useFetch<CatalogOption[]>("/catalog-options");
  const parent = data?.find(option => option.kind === "INSTITUTION" && option.value === parentValue);
  const needsInstitution = kind === "DEPARTMENT" && !parentValue;
  const options = data?.filter(option => option.kind === kind && option.active &&
    (kind !== "DEPARTMENT" || option.parentId === parent?.id)) ?? [];
  return (
    <>
      <select required={required} value={value}
        disabled={loading || Boolean(error) || (kind === "DEPARTMENT" && !parent)}
        onChange={event => onChange(event.target.value)}>
        <option value="">{loading ? "Loading choices…" : needsInstitution ? "Select an institution first" : "Select an option"}</option>
        {value && !options.some(option => option.value === value) &&
          <option value={value} disabled>{value} (choose an active option)</option>}
        {options.map(option => <option key={option.id} value={option.value}>{option.value}</option>)}
      </select>
      {error && <small role="alert">Could not load choices: {error}</small>}
      {!loading && !error && needsInstitution &&
        <small>Choose your university or institution to see its departments and programs.</small>}
      {!loading && !error && kind === "DEPARTMENT" && parentValue && !parent &&
        <small>This institution is no longer available. Select an active institution from the list.</small>}
      {!loading && !error && !options.length && !needsInstitution &&
        (kind !== "DEPARTMENT" || parent) &&
        <small>{kind === "DEPARTMENT" ? `No departments or programs are configured for ${parent?.value}.` : "No choices available."} Contact the center administrator.</small>}
    </>
  );
}
