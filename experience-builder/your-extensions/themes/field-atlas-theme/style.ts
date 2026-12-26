import type { ThemeComponentStyleOptions } from 'jimu-theme'

export const Button: ThemeComponentStyleOptions['Button'] = {
  root: ({ styleState }) => {
    if (styleState.variant !== 'contained' || styleState.color !== 'primary') {
      return {}
    }

    return {
      borderRadius: '0.35rem',
      boxShadow: 'none',
      '&:hover': {
        boxShadow: 'none',
        filter: 'brightness(0.92)'
      }
    }
  }
}
