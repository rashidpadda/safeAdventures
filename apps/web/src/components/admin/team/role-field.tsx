import { STAFF_ROLES, type StaffRole } from '@safeadventures/shared';
import { shellStrings } from '@/components/admin/shell/strings';
import { Field, Select } from '@/components/ui/field';
import { teamStrings as words } from './strings';

export function RoleField({
  value,
  onChange,
}: {
  value: StaffRole;
  onChange: (role: StaffRole) => void;
}) {
  return (
    <Field id="team-role" label={words.role}>
      {(field) => (
        <Select
          {...field}
          value={value}
          onChange={(event) => {
            const role = STAFF_ROLES.find((entry) => entry === event.target.value);
            if (role) onChange(role);
          }}
        >
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {shellStrings.roles[role]}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
