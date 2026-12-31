export const box = 'min-h-11 w-full rounded-lg border border-line bg-white px-3';

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="grid gap-1 text-sm">{label}<input className={box} {...props} /></label>;
}
export function Check({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex min-h-11 items-center gap-2"><input type="checkbox" {...props} />{label}</label>;
}
