import LoadingSkeleton from './LoadingSkeleton';

type Props = {
  title: string;
  label: string;
  catalog?: boolean;
};

export default function PageLoading({ title, label, catalog }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <h1 className="hub-page-heading mb-6 sm:mb-8">{title}</h1>
        <LoadingSkeleton label={label} variant={catalog ? 'catalog' : 'page'} />
      </div>
    </main>
  );
}
