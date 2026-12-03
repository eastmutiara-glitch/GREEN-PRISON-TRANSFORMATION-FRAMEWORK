export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
      <div>
        <h1 className="font-display text-3xl font-bold leading-tight text-emerald md:text-[34px]">{title}</h1>
        <p className="text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}
