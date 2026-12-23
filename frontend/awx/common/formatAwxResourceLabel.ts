/** AWX list resources that may include organization in summary_fields. */
export type AwxResourceWithOrganization = {
  id: number;
  name: string;
  description?: string | null;
  summary_fields?: {
    organization?: { name?: string } | null;
  };
};

/** Pipe-separated name + organization (matches credential multi-select style). */
export function formatNameWithOrganization(name: string, organizationName?: string | null): string {
  return organizationName ? `${name} | ${organizationName}` : name;
}

export function formatAwxResourceLabel(resource: AwxResourceWithOrganization): string {
  return formatNameWithOrganization(resource.name, resource.summary_fields?.organization?.name);
}

export function formatCredentialLabel(credential: {
  name: string;
  summary_fields: {
    credential_type: { name: string };
    organization?: { name?: string } | null;
  };
}): string {
  const typeName = credential.summary_fields.credential_type.name;
  const orgName = credential.summary_fields.organization?.name;
  return orgName
    ? `${credential.name} | ${typeName} | ${orgName}`
    : `${credential.name} | ${typeName}`;
}
