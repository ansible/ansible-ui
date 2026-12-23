import { INVENTORYURLPATHS } from './constants';
import {
  LoadingPage,
  PageFormCheckbox,
  PageFormDataEditor,
  PageFormTextArea,
  PageHeader,
  PageLayout,
  useGetPageUrl,
  usePageNavigate,
  getValueToObjectParseError,
  valueToObject,
} from '@ansible/ansible-ui-framework';
import { PageFormGroup } from '@ansible/ansible-ui-framework/PageForm/Inputs/PageFormGroup';
import { PageFormSingleSelect } from '@ansible/ansible-ui-framework/PageForm/Inputs/PageFormSingleSelect';
import { PageFormTextInput } from '@ansible/ansible-ui-framework/PageForm/Inputs/PageFormTextInput';
import { PageFormSubmitHandler } from '@ansible/ansible-ui-framework/PageForm/PageForm';
import { PageFormSection } from '@ansible/ansible-ui-framework/PageForm/Utils/PageFormSection';
import { postRequest, requestGet, requestPatch } from '@ansible/common-ui/crud/Data';
import { useGet } from '@ansible/common-ui/crud/useGet';
import { usePostRequest } from '@ansible/common-ui/crud/usePostRequest';
import { useAwxGetAllPages } from '../../common/useAwxGetAllPages';
import { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { PageFormSelectOrganization } from '../../access/organizations/components/PageFormOrganizationSelect';
import { PageFormInstanceGroupSelect } from '../../administration/instance-groups/components/PageFormInstanceGroupSelect';
import { AwxError } from '../../common/AwxError';
import { AwxItemsResponse } from '../../common/AwxItemsResponse';
import { AwxPageForm } from '../../common/AwxPageForm';
import { PageFormLabelSelect } from '../../common/PageFormLabelSelect';
import { PageFormMultiSelectAwxResource } from '../../common/PageFormMultiSelectAwxResource';
import { awxAPI } from '../../common/api/awx-utils';
import { getAddedAndRemoved } from '../../common/util/getAddedAndRemoved';
import { InstanceGroup } from '../../interfaces/InstanceGroup';
import { Inventory } from '../../interfaces/Inventory';
import { Label } from '../../interfaces/Label';
import { AwxRoute } from '../../main/AwxRoutes';
import { ConstructedInventoryHint } from './components/ConstructedInventoryHint';
import { LabelHelp } from './components/LabelHelp';
import { useInventoriesColumns } from './hooks/useInventoriesColumns';
import { useInventoriesFilters } from './hooks/useInventoriesFilters';
import { PageFormProjectSelect } from '../projects/components/PageFormProjectSelect';
import jsyaml from 'js-yaml';

export type InventoryCreate = Inventory & {
  instanceGroups: InstanceGroup[];
  labels: Label[];
  inventories?: Inventory[];
  inputInventories?: InputInventory[];
};

export function CreateInventory(props: { inventoryKind: Inventory['kind'] }) {
  const { t } = useTranslation();
  const { inventoryKind } = props;
  const pageNavigate = usePageNavigate();
  const postRequest = usePostRequest<Inventory, Inventory>();

  const onSubmit: PageFormSubmitHandler<InventoryCreate> = async (data) => {
    const { instanceGroups, ...inventory } = data;

    let inputInventories: InputInventory[] = [];
    if (props.inventoryKind === 'constructed') {
      inputInventories = await loadInputInventories(data.inventories || [], t);
      data.inputInventories = inputInventories;
    }

    const urlType =
      props.inventoryKind === 'constructed' ? 'constructed_inventories' : 'inventories';
    const newInventory = await postRequest(awxAPI`/${urlType}/`, inventory);

    const promises: Promise<unknown>[] = [];
    // Update new inventory with selected instance groups
    if (instanceGroups?.length > 0)
      promises.push(submitInstanceGroups(newInventory, instanceGroups ?? [], []));

    // Update new inventory with selected input inventories
    if (
      props.inventoryKind === 'constructed' &&
      data?.inventories?.length &&
      data.inventories.length > 0
    ) {
      promises.push(submitInputInventories(newInventory, inputInventories || [], []));
    }

    // Update new inventory with selected labels
    if (newInventory.kind !== 'smart' && data.labels.length > 0)
      promises.push(submitLabels(newInventory, data.labels));

    await Promise.all(promises);

    pageNavigate(AwxRoute.InventoryDetails, {
      params: { inventory_type: INVENTORYURLPATHS[newInventory.kind], id: newInventory.id },
    });
  };

  const getPageUrl = useGetPageUrl();
  const title = {
    '': t('Create inventory'),
    smart: t('Create smart inventory'),
    project: t('Create project inventory'),
    constructed: t('Create constructed inventory'),
  }[inventoryKind];

  const defaultValue =
    inventoryKind === 'smart'
      ? {
          kind: inventoryKind,
          name: '',
          description: '',
          instanceGroups: [],
          variables: '---\n',
        }
      : inventoryKind === 'constructed'
        ? {
            kind: inventoryKind,
            name: '',
            description: '',
            instanceGroups: [],
            inputInventories: [],
            verbosity: 0,
            update_cache_timeout: 0,
            limit: '',
            source_vars: '',
            labels: [],
          }
        : {
            kind: inventoryKind,
            name: '',
            description: '',
            instanceGroups: [],
            labels: [],
            variables: inventoryKind === 'project' ? '' : '---\n',
            prevent_instance_group_fallback: false,
          };

  return (
    <PageLayout>
      <PageHeader
        title={title}
        breadcrumbs={[
          { label: t('Inventories'), to: getPageUrl(AwxRoute.Inventories) },
          { label: title },
        ]}
      />
      <AwxPageForm
        submitText={t('Create inventory')}
        onSubmit={onSubmit}
        disableSubmitOnEnter={true}
        onCancel={() => pageNavigate(AwxRoute.Inventories)}
        defaultValue={defaultValue}
        optionsUrl={
          inventoryKind === 'constructed'
            ? awxAPI`/constructed_inventories/`
            : awxAPI`/inventories/`
        }
      >
        <InventoryInputs inventoryKind={inventoryKind} />
      </AwxPageForm>
    </PageLayout>
  );
}

export function EditInventory() {
  const { t } = useTranslation();
  const pageNavigate = usePageNavigate();
  const params = useParams<{ id?: string; inventory_type: string }>();
  const id = Number(params.id);

  const urlType =
    params.inventory_type === 'constructed_inventory' ? 'constructed_inventories' : 'inventories';

  const inventoryRequest = useGet<Inventory>(awxAPI`/${urlType}/${id.toString()}/`);
  const iGroupsRequest = useGet<AwxItemsResponse<InstanceGroup>>(
    awxAPI`/inventories/${id.toString()}/instance_groups/`
  );
  const inventory = inventoryRequest.data;
  const igResponse = iGroupsRequest.data;

  const inputInventoriesUrl =
    params.inventory_type === 'constructed_inventory'
      ? awxAPI`/inventories/${id.toString()}/input_inventories/`
      : '';
  const {
    results: inputInventoriesResults,
    error: inputInventoriesError,
    isLoading: inputInventoriesLoading,
  } = useAwxGetAllPages<InputInventory>(inputInventoriesUrl);

  // Fetch instance groups associated with the inventory
  const originalInstanceGroups = igResponse?.results;

  const onSubmit: PageFormSubmitHandler<InventoryCreate> = async (data) => {
    const { labels, instanceGroups, ...editedInventory } = data;

    let inputInventories: InputInventory[] = [];
    if (params.inventory_type === 'constructed_inventory') {
      inputInventories = await loadInputInventories(data.inventories || [], t);
      data.inputInventories = inputInventories;
    }

    // Update the inventory
    const updatedInventory = await requestPatch<Inventory>(
      awxAPI`/${urlType}/${id.toString()}/`,
      editedInventory
    );
    const promises = [];
    // Update inventory with selected instance groups
    promises.push(
      submitInstanceGroups(updatedInventory, instanceGroups ?? [], originalInstanceGroups ?? [])
    );

    if (inventory && inventory.kind !== 'smart') {
      promises.push(submitLabels(inventory, labels || []));
    }

    // Update new inventory with selected input inventories
    if (
      params.inventory_type === 'constructed_inventory' &&
      data?.inventories?.length &&
      data.inventories.length > 0
    ) {
      promises.push(
        submitInputInventories(data, inputInventories || [], inputInventoriesResults || [])
      );
    }

    await Promise.all(promises);

    pageNavigate(AwxRoute.InventoryDetails, {
      params: { id: updatedInventory.id, inventory_type: params.inventory_type },
    });
  };

  const getPageUrl = useGetPageUrl();

  const inputInventoriesReady =
    params.inventory_type === 'constructed_inventory' ? !inputInventoriesLoading : true;
  const isLoaded = !!(inventory && igResponse && inputInventoriesReady);

  const isError = inventoryRequest.error || iGroupsRequest.error || inputInventoriesError;

  if (!isLoaded || !inventory || isError) {
    return (
      <PageLayout>
        <PageHeader
          breadcrumbs={[
            { label: t('Inventories'), to: getPageUrl(AwxRoute.Inventories) },
            { label: t('Edit Inventory') },
          ]}
        />
        {!isLoaded && !isError && <LoadingPage></LoadingPage>}
        {inventoryRequest.error && <AwxError error={inventoryRequest.error} />}
        {iGroupsRequest.error && <AwxError error={iGroupsRequest.error} />}
        {inputInventoriesError && <AwxError error={inputInventoriesError} />}
      </PageLayout>
    );
  }

  const defaultValue =
    inventory.kind === 'smart'
      ? { ...inventory, instanceGroups: originalInstanceGroups }
      : inventory.kind === 'constructed'
        ? {
            ...inventory,
            instanceGroups: originalInstanceGroups,
            inventories: (inputInventoriesResults ?? []) as Inventory[],
            labels: inventory.summary_fields?.labels?.results ?? [],
          }
        : {
            ...inventory,
            instanceGroups: originalInstanceGroups,
            labels: inventory.summary_fields?.labels?.results ?? [],
          };

  return (
    <PageLayout>
      <PageHeader
        title={
          inventory?.name
            ? t('Edit {{inventoryName}}', { inventoryName: inventory?.name })
            : t('Inventory')
        }
        breadcrumbs={[
          { label: t('Inventories'), to: getPageUrl(AwxRoute.Inventories) },
          {
            label: inventory?.name
              ? t('Edit {{inventoryName}}', { inventoryName: inventory?.name })
              : t('Inventory'),
          },
        ]}
      />
      <AwxPageForm<InventoryCreate>
        submitText={t('Save inventory')}
        onSubmit={onSubmit}
        disableSubmitOnEnter={true}
        onCancel={() =>
          pageNavigate(AwxRoute.InventoryDetails, {
            params: { id, inventory_type: INVENTORYURLPATHS[inventory.kind] },
          })
        }
        defaultValue={defaultValue}
        optionsUrl={
          inventory.kind === 'constructed'
            ? awxAPI`/constructed_inventories/`
            : awxAPI`/inventories/`
        }
      >
        <InventoryInputs inventoryKind={inventory.kind} />
      </AwxPageForm>
    </PageLayout>
  );
}

export function useInventoryFormDetailLabels() {
  const { t } = useTranslation();

  return {
    labels: t(
      `Optional labels that describe this inventory, such as "dev" or "test". Use labels to group and filter inventories and completed jobs.`
    ),
    verbosity: t(
      'Controls the level of output produced as the playbook executes inventory sources associated with the constructed inventory.'
    ),
    cache_timeout: t(
      `Number of seconds before you want the cache plugin data to timeout. Applies to constructed inventory only.`
    ),
    limit: t(
      `Restricts the returned hosts for the auto-created inventory source associated with the constructed inventory.`
    ),
    prevent_instance_group_fallback: t(
      `If enabled, the inventory will prevent adding any organization instance groups to the list of preferred instances groups to run associated job templates on. If you enable this and provide an empty list, the global instance groups will be applied.`
    ),
    input_inventories: t(
      `Input inventories for the constructed inventory plugin. The order of the displayed chips in the field will be the order of execution.`
    ),
    policy_enforcement: (
      <Trans>
        <p>The query path for the policy enforcement to evaluate prior to job execution.</p>
        <br />
        <p>
          If using OPA, the query path should be formatted as {`{`}package{'}'}/{'{'}rule{'}'}.
        </p>
      </Trans>
    ),
  };
}

function InventoryInputs(props: { inventoryKind: string }) {
  const { t } = useTranslation();
  const { inventoryKind } = props;
  const inventoryFormDetailLabels = useInventoryFormDetailLabels();
  return (
    <>
      <PageFormTextInput<InventoryCreate>
        name="name"
        label={t('Name')}
        placeholder={t('Enter inventory name')}
        isRequired
      />
      <PageFormTextArea<InventoryCreate>
        label={t('Description')}
        name="description"
        placeholder={t('Enter description')}
      />
      <PageFormSelectOrganization<InventoryCreate> name="organization" isRequired />
      {inventoryKind === 'project' && (
        <>
          <PageFormProjectSelect<InventoryCreate> name="inventory_project" isRequired />
          <PageFormTextInput<InventoryCreate>
            name="project_inventory_path"
            label={t('Inventory file')}
            labelHelp={t(
              'Enter a path relative to the project root. The job’s source control branch selects both this inventory and the playbook from the same commit.'
            )}
            placeholder={t('inventories/qat/hosts')}
            isRequired
          />
        </>
      )}
      {inventoryKind === 'smart' && (
        <PageFormTextInput<InventoryCreate>
          name="host_filter"
          label={t('Smart host filter')}
          labelHelp={
            <>
              <Trans>
                Populate the hosts for this inventory by using a search filter.
                <br />
                Example: {''}
                <br />
                <code>
                  <b>name__icontains=RedHat</b>
                </code>
                <br />
              </Trans>
              {t(
                'Note: Smart inventories have been deprecated in favor of constructed inventories. See the Ansible Controller documentation for more syntax and examples.'
              )}
            </>
          }
          placeholder={t('Enter smart host filter')}
          isRequired
        />
      )}
      <PageFormInstanceGroupSelect<InventoryCreate>
        name="instanceGroups"
        labelHelp={t(`Select the instance groups for this inventory to run on.`)}
      />
      {inventoryKind === 'constructed' && (
        <>
          <PageFormMultiSelectInventories />
          <PageFormTextInput
            name="update_cache_timeout"
            id="update_cache_timeout"
            type="number"
            label={t(`Cache timeout (seconds)`)}
            placeholder={t('Enter cache timeout (seconds)')}
            labelHelp={inventoryFormDetailLabels.cache_timeout}
            validate={(item) =>
              Number.parseFloat(item) >= 0
                ? undefined
                : t('This field must be a number and have a value between 0 and 2147483647')
            }
          />
          <PageFormSingleSelect
            name="verbosity"
            id="verbosity"
            label={t(`Verbosity`)}
            placeholder={t('Select verbosity')}
            labelHelp={inventoryFormDetailLabels.verbosity}
            options={[
              { value: 0, label: t('0 (Normal)') },
              { value: 1, label: t('1 (Verbose)') },
              { value: 2, label: t('2 (More Verbose)') },
              { value: 3, label: t('3 (Debug)') },
              { value: 4, label: t('4 (Connection Debug)') },
              { value: 5, label: t('5 (WinRM Debug)') },
            ]}
          />
          <PageFormSection singleColumn>
            <ConstructedInventoryHint />
          </PageFormSection>
          <PageFormTextInput
            name="limit"
            id="limit"
            label={t(`Limit`)}
            placeholder={t('Enter limit')}
            labelHelp={inventoryFormDetailLabels.limit}
          />
        </>
      )}
      {inventoryKind !== 'smart' && (
        <PageFormLabelSelect<InventoryCreate>
          labelHelpTitle={t('Labels')}
          labelHelp={inventoryFormDetailLabels.labels}
          name="labels"
        />
      )}
      <PageFormTextInput<InventoryCreate>
        name="opa_query_path"
        label={t('Policy enforcement')}
        labelHelpTitle={t('Policy enforcement')}
        labelHelp={inventoryFormDetailLabels.policy_enforcement}
        placeholder={t('Enter policy enforcement')}
      />
      {inventoryKind !== 'project' && (
        <PageFormSection singleColumn>
          <PageFormDataEditor<InventoryCreate>
            name={inventoryKind === 'constructed' ? 'source_vars' : 'variables'}
            label={inventoryKind === 'constructed' ? t('Source variables') : t('Variables')}
            format="yaml"
            isRequired={inventoryKind === 'constructed' ? true : false}
            labelHelp={<LabelHelp inventoryKind={inventoryKind} />}
            validate={(item) => {
              if (inventoryKind !== 'constructed') {
                return undefined;
              }
              const parseError = getValueToObjectParseError(item);
              if (parseError) {
                return parseError;
              }
              const obj = valueToObject(item) as {
                plugin?: unknown;
                __preserveYamlString?: string;
              };
              if (obj.__preserveYamlString) {
                // check if yaml string has plugin parameter
                const yamlString = obj.__preserveYamlString;
                const varsObject = jsyaml.load(yamlString) as { plugin?: unknown };

                if (varsObject.plugin) {
                  return undefined;
                } else {
                  return t(`The plugin parameter is required.`);
                }
              }
              if (obj.plugin) {
                return undefined;
              } else {
                return t(`The plugin parameter is required.`);
              }
            }}
          />
        </PageFormSection>
      )}
      {inventoryKind === '' && (
        <PageFormGroup label={t('Options')}>
          <PageFormCheckbox<InventoryCreate>
            label={t('Prevent instance group fallback')}
            labelHelpTitle={t('Prevent instance group fallback')}
            labelHelp={inventoryFormDetailLabels.prevent_instance_group_fallback}
            name="prevent_instance_group_fallback"
          />
        </PageFormGroup>
      )}
    </>
  );
}

async function submitLabels(inventory: Inventory, labels: Label[]) {
  const { added, removed } = getAddedAndRemoved(
    inventory.summary_fields?.labels?.results || ([] as Label[]),
    labels ?? ([] as Label[])
  );

  const disassociationPromises = removed.map((label: { id: number }) =>
    postRequest(awxAPI`/inventories/${inventory.id.toString()}/labels/`, {
      id: label.id,
      disassociate: true,
    })
  );
  const associationPromises = added.map((label: { name: string }) =>
    postRequest(awxAPI`/inventories/${inventory.id.toString()}/labels/`, {
      name: label.name,
      organization: inventory.organization,
    })
  );

  const results = await Promise.all([...disassociationPromises, ...associationPromises]);
  return results;
}

async function submitInstanceGroups(
  inventory: Inventory,
  currentInstanceGroups: InstanceGroup[],
  originalInstanceGroups: InstanceGroup[]
) {
  const { added, removed } = getAddedAndRemoved<InstanceGroup>(
    originalInstanceGroups,
    currentInstanceGroups
  );

  if (added.length === 0 && removed.length === 0) {
    return;
  }

  const disassociationPromises = removed.map((instanceGroup: { id: number }) =>
    postRequest(awxAPI`/inventories/${inventory.id.toString()}/instance_groups/`, {
      id: instanceGroup.id,
      disassociate: true,
    })
  );
  const associationPromises = added.map((instanceGroup: { id: number }) =>
    postRequest(awxAPI`/inventories/${inventory.id.toString()}/instance_groups/`, {
      id: instanceGroup.id,
    })
  );

  const results = await Promise.all([...disassociationPromises, ...associationPromises]);
  return results;
}

export async function submitInputInventories(
  inventory: Inventory,
  currentInputInventories: InputInventory[],
  originalInputInventories: InputInventory[]
) {
  for (const item of originalInputInventories) {
    await postRequest(awxAPI`/inventories/${inventory.id.toString()}/input_inventories/`, {
      id: item.id,
      disassociate: true,
    });
  }

  for (const item of currentInputInventories) {
    await postRequest(awxAPI`/inventories/${inventory.id.toString()}/input_inventories/`, {
      id: item.id,
    });
  }
}

type InputInventory = { id: number; url: string; type: string; name: string };

export async function loadInputInventories(
  inventories: Inventory[],
  t: TFunction<'translation', undefined>
) {
  const promises: unknown[] = [];
  const inventoriesData: InputInventory[] = inventories.map((inv) => {
    return { id: inv.id, url: '', type: '', name: '' };
  });
  inventories.forEach((inventory) => {
    const promise = requestGet<AwxItemsResponse<Inventory>>(
      awxAPI`/inventories/?id=${inventory.id.toString()}`
    )
      .then((result: AwxItemsResponse<Inventory>) => {
        if (result.results.length > 0) {
          const inv = inventoriesData.find((inv) => inv.id === inventory.id);
          if (inv) {
            inv.url = result.results[0].url || '';
            inv.type = result.results[0].type || '';
          }
        }
      })
      .catch(() => {
        throw new Error(t(`Error loading input inventory with id {{id}}.`, { id: inventory.id }));
      });

    promises.push(promise);
  });

  await Promise.all(promises);
  return inventoriesData;
}

function PageFormMultiSelectInventories() {
  const filters = useInventoriesFilters();
  const columns = useInventoriesColumns();
  const { t } = useTranslation();
  const labels = useInventoryFormDetailLabels();

  return (
    <PageFormMultiSelectAwxResource<Inventory>
      name={'inventories'}
      id={'inventories'}
      label={t('Input inventories')}
      placeholder={t('Select inventories')}
      queryPlaceholder={t('Loading inventories...')}
      queryErrorText={t('Error loading inventories')}
      isRequired={true}
      labelHelp={labels.input_inventories}
      url={awxAPI`/inventories/`}
      tableColumns={columns}
      toolbarFilters={filters}
      queryParams={{ kind: '' }}
      compareOptionValues={(originalInv: Inventory, selectedInv: Inventory) =>
        originalInv.id === selectedInv.id
      }
    />
  );
}
