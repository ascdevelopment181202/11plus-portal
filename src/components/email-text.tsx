/**
 * An email address (or a child's username) that wraps tidily in a narrow space: it breaks
 * before the @ first, and only splits a word if one part is still too long to fit.
 */
export function EmailText({ value }: { value: string }) {
  const at = value.lastIndexOf("@");
  if (at <= 0) return <span className="[overflow-wrap:anywhere]">{value}</span>;
  return (
    <span className="[overflow-wrap:anywhere]">
      {value.slice(0, at)}
      <wbr />
      {value.slice(at)}
    </span>
  );
}
