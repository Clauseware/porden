import type { ReactNode } from 'react';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export function isJsonValue(value: unknown): value is JsonValue {
  if (value === null) return true;
  const kind = typeof value;
  if (kind === 'string' || kind === 'number' || kind === 'boolean') return true;
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (isObject(value)) return isJsonObject(value);
  return false;
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

function isJsonObject(value: object): value is { [key: string]: JsonValue } {
  for (const key of Object.keys(value)) {
    if (!isJsonValue(readEntry(value, key))) return false;
  }
  return true;
}

function readEntry(value: object, key: string): unknown {
  return Object.getOwnPropertyDescriptor(value, key)?.value;
}

export default function JsonView({ value }: { value: JsonValue }) {
  return (
    <div className="text-sm leading-6">
      <JsonNode depth={0} value={value} />
    </div>
  );
}

function JsonNode({ depth, name, value }: { depth: number; name?: string; value: JsonValue }) {
  if (value === null) return <JsonRow label={name} value="null" />;
  if (typeof value === 'string') return <JsonString label={name} value={value} />;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return <JsonRow label={name} value={String(value)} />;
  }
  if (Array.isArray(value)) {
    return (
      <JsonGroup count={value.length} depth={depth} label={name} noun="item">
        {value.map(function renderArrayItem(item, index) {
          return (
            <JsonNode depth={depth + 1} key={index} name={itemLabel(item, index)} value={item} />
          );
        })}
      </JsonGroup>
    );
  }

  const entries = Object.entries(value);
  return (
    <JsonGroup count={entries.length} depth={depth} label={name} noun="field">
      {entries.map(function renderObjectEntry(entry) {
        return <JsonNode depth={depth + 1} key={entry[0]} name={entry[0]} value={entry[1]} />;
      })}
    </JsonGroup>
  );
}

function JsonGroup({
  children,
  count,
  depth,
  label,
  noun,
}: {
  children: ReactNode;
  count: number;
  depth: number;
  label?: string;
  noun: 'field' | 'item';
}) {
  const countLabel = count === 1 ? `1 ${noun}` : `${count} ${noun}s`;
  if (depth === 0) {
    return <div className="flex flex-col gap-3">{children}</div>;
  }
  if (count === 0) {
    return <JsonRow label={label} value="none" />;
  }

  return (
    <details className="group">
      <summary className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <span>{label ?? countLabel}</span>
        {label ? (
          <span className="text-muted-foreground group-open:hidden"> · {countLabel}</span>
        ) : null}
      </summary>
      <div className="mt-2 flex flex-col gap-2 border-l border-border pl-4">{children}</div>
    </details>
  );
}

function JsonString({ label, value }: { label?: string; value: string }) {
  const long = value.length > 120 || value.includes('\n');
  if (!long) return <JsonRow label={label} value={value} />;

  return (
    <details>
      <summary className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <span>{label}</span>
        <span className="text-muted-foreground"> · {preview(value)}</span>
      </summary>
      <p className="mt-2 whitespace-pre-wrap break-words border border-border p-3">{value}</p>
    </details>
  );
}

function JsonRow({ label, value }: { label?: string; value: string }) {
  return (
    <p className="flex flex-wrap gap-x-3">
      {label ? <span className="text-muted-foreground">{label}</span> : null}
      <span className="break-all">{value}</span>
    </p>
  );
}

function itemLabel(value: JsonValue, index: number) {
  if (isNamedRecord(value)) return value.name;
  if (isActionRecord(value)) return value.action;
  return `Item ${index + 1}`;
}

function isNamedRecord(value: JsonValue): value is { name: string; [key: string]: JsonValue } {
  return isShortField(value, 'name');
}

function isActionRecord(value: JsonValue): value is { action: string; [key: string]: JsonValue } {
  return isShortField(value, 'action');
}

function isShortField(
  value: JsonValue,
  key: 'action' | 'name',
): value is { [key: string]: JsonValue } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const field = value[key];
  return (
    typeof field === 'string' && field.length > 0 && field.length <= 80 && !field.includes('\n')
  );
}

function preview(value: string) {
  const flat = value.replace(/\s+/g, ' ').trim();
  if (flat.length <= 72) return flat;
  return `${flat.slice(0, 72)}…`;
}
