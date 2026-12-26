import { React, DataSourceComponent, DataSourceStatus, type AllWidgetProps, type DataSource, type FeatureLayerQueryParams, type IMDataSourceInfo } from 'jimu-core'
import './style.css'

const { useMemo, useState } = React

export function createFeatureQuery (fieldName: string | undefined, searchTerm: string): FeatureLayerQueryParams {
  const escapedSearchTerm = searchTerm.replace(/'/g, "''")

  return {
    where: fieldName && escapedSearchTerm
      ? `${fieldName} LIKE '%${escapedSearchTerm}%'`
      : '1=1',
    outFields: fieldName ? [fieldName] : ['*'],
    pageSize: 8
  }
}

export default function Widget (props: AllWidgetProps<unknown>) {
  const useDataSource = props.useDataSources?.[0]
  const fieldName = useDataSource?.fields?.[0]
  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const query = useMemo(
    () => createFeatureQuery(fieldName, searchTerm),
    [fieldName, searchTerm]
  )

  const renderData = (dataSource: DataSource, info: IMDataSourceInfo) => {
    const records = dataSource.getRecords()
    const isLoaded = dataSource.getStatus() === DataSourceStatus.Loaded

    return (
      <div className="field-atlas-content">
        <div className="field-atlas-count">
          <span className="field-atlas-count-value">{dataSource.count ?? '—'}</span>
          <span className="field-atlas-count-label">features</span>
        </div>

        {fieldName
          ? (
            <form
              className="field-atlas-search"
              onSubmit={(event) => {
                event.preventDefault()
                setSearchTerm(searchInput.trim())
              }}
            >
              <label className="field-atlas-visually-hidden" htmlFor={`${props.id}-search`}>
                Search features
              </label>
              <input
                id={`${props.id}-search`}
                type="search"
                value={searchInput}
                onChange={(event) => { setSearchInput(event.target.value) }}
                placeholder={`Search ${fieldName}`}
              />
              <button type="submit">Search</button>
            </form>
          )
          : (
            <p className="field-atlas-notice" role="note">
              Choose a text field in widget settings to display and search feature values.
            </p>
            )}

        {isLoaded && fieldName
          ? records.length > 0
            ? (
              <ul className="field-atlas-records" aria-label="Feature results">
                {records.map((record, index) => {
                  const value = record.getData()[fieldName]
                  const recordId = record.getId()

                  return (
                    <li className="field-atlas-record" key={recordId ?? index}>
                      <span>{value == null || value === '' ? '—' : String(value)}</span>
                    </li>
                  )
                })}
              </ul>
              )
            : (
              <p className="field-atlas-empty-results" role="status">
                No matching features found.
              </p>
              )
          : (
            <p className="field-atlas-status" role="status" aria-live="polite">
              {info.status === DataSourceStatus.Loading
                ? 'Loading features…'
                : `Layer status: ${String(info.status)}`}
            </p>
            )}
      </div>
    )
  }

  if (!useDataSource) {
    return (
      <div className="field-atlas-widget field-atlas-unconfigured">
        <span className="field-atlas-eyebrow">FIELD ATLAS</span>
        <h2>Feature explorer</h2>
        <p>Connect a feature layer in widget settings to browse its records.</p>
      </div>
    )
  }

  return (
    <section className="field-atlas-widget" aria-label="Field Atlas feature explorer">
      <header className="field-atlas-header">
        <div>
          <span className="field-atlas-eyebrow">FIELD ATLAS</span>
          <h2>Feature explorer</h2>
        </div>
        <span className="field-atlas-badge">FEATURE LAYER</span>
      </header>
      <DataSourceComponent
        useDataSource={useDataSource}
        query={query}
        widgetId={props.id}
        queryCount
      >
        {renderData}
      </DataSourceComponent>
    </section>
  )
}
