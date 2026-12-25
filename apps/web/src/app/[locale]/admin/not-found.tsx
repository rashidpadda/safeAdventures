import { PageHeader } from '@/components/admin/ui/page-header';
import { shellStrings } from '@/components/admin/shell/strings';

export default function NotFound() {
  return <PageHeader title={shellStrings.notFoundTitle} description={shellStrings.notFoundBody} />;
}
