import { can, PERMISSIONS, STAFF_ROLES, type Permission } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { shellStrings } from '@/components/admin/shell/strings';
import { teamStrings as words } from './strings';

const COLUMNS: DataTableColumn<Permission>[] = [
  {
    id: 'area',
    header: words.area,
    isRowHeader: true,
    cell: (permission) => words.permissions[permission],
  },
  ...STAFF_ROLES.map((role) => ({
    id: role,
    header: shellStrings.roles[role],
    cell: (permission: Permission) => (can(role, permission) ? words.yes : words.no),
  })),
];

/** Read only: the matrix is fixed in the code the API enforces. */
export function RoleMatrix() {
  return (
    <Card title={words.matrix}>
      <DataTable
        label={words.matrix}
        columns={COLUMNS}
        rows={PERMISSIONS}
        getRowKey={(permission) => permission}
      />
    </Card>
  );
}
