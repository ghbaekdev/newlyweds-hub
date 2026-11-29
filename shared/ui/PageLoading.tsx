import LoadingSkeleton from './LoadingSkeleton';

type Props = {
  title: string;
  label: string;
  catalog?: boolean;
};

export default function PageLoading({ title, label, catalog }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container pt-8 pb-14 sm:pt-10">
        <h1 className="mb-5 text-4xl font-bold tracking-tight sm:mb-7 sm:text-5xl">{title}</h1>
        <LoadingSkeleton label={label} variant={catalog ? 'catalog' : 'page'} />
      </div>
    </main>
  );
}
