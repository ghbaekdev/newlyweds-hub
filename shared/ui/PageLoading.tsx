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
        <h1 className="hub-page-heading border-hub-line mb-6 border-b pb-5 sm:mb-8 sm:pb-7">
          {title}
        </h1>
        <LoadingSkeleton label={label} variant={catalog ? 'catalog' : 'page'} />
      </div>
    </main>
  );
}
