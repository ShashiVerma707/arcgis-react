import { React, Immutable, type IMFieldSchema, type UseDataSource, DataSourceTypes, JimuFieldType } from 'jimu-core'
import type { AllWidgetSettingProps } from 'jimu-for-builder'
import { DataSourceSelector, FieldSelector } from 'jimu-ui/advanced/data-source-selector'

export default function Setting (props: AllWidgetSettingProps<unknown>) {
  const onFieldChange = (allSelectedFields: IMFieldSchema[]) => {
    const useDataSource = props.useDataSources?.[0]
    if (!useDataSource) {
      return
    }

    props.onSettingChange({
      id: props.id,
      useDataSources: [{
        ...useDataSource,
        fields: allSelectedFields.map((field) => field.jimuName)
      }]
    })
  }

  const onDataSourceChange = (useDataSources: UseDataSource[]) => {
    props.onSettingChange({
      id: props.id,
      useDataSources
    })
  }

  return (
    <div className="field-atlas-setting p-2">
      <DataSourceSelector
        types={Immutable([DataSourceTypes.FeatureLayer])}
        useDataSources={props.useDataSources}
        useDataSourcesEnabled={props.useDataSourcesEnabled}
        onToggleUseDataEnabled={(useDataSourcesEnabled) => {
          props.onSettingChange({
            id: props.id,
            useDataSourcesEnabled
          })
        }}
        onChange={onDataSourceChange}
        widgetId={props.id}
      />
      {props.useDataSources?.length > 0 && (
        <FieldSelector
          useDataSources={props.useDataSources}
          types={Immutable([JimuFieldType.String])}
          onChange={onFieldChange}
          selectedFields={props.useDataSources[0].fields || Immutable([])}
          useDefault
          isMultiple={false}
          aria-label="Feature label field"
        />
      )}
    </div>
  )
}
