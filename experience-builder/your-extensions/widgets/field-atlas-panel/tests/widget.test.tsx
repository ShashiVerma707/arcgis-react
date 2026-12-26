import { React, Immutable } from 'jimu-core'
import { widgetRender, wrapWidget } from 'jimu-for-test'
import Widget, { createFeatureQuery } from '../src/runtime/widget'

const render = widgetRender()

describe('Field Atlas Explorer', () => {
  it('escapes quotes when filtering a selected text field', () => {
    expect(createFeatureQuery('CITY_NAME', "O'Reilly")).toEqual({
      where: "CITY_NAME LIKE '%O''Reilly%'",
      outFields: ['CITY_NAME'],
      pageSize: 8
    })
  })

  it('uses an unfiltered query until a field and term are selected', () => {
    expect(createFeatureQuery(undefined, 'city')).toEqual({
      where: '1=1',
      outFields: ['*'],
      pageSize: 8
    })
  })

  it('prompts for a feature layer when none is configured', () => {
    const WrappedWidget = wrapWidget(Widget, {
      useDataSources: Immutable([])
    })

    const { getByRole } = render(<WrappedWidget widgetId="FieldAtlas_1" />)

    expect(getByRole('heading', { name: 'Feature explorer' })).toBeTruthy()
    expect(getByRole('paragraph').textContent).toContain('Connect a feature layer')
  })
})
