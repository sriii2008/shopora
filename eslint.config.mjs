import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'android/**/*',
      'functions/**/*',
      'catalog/**/*',
      'backend/**/*',
      'node_modules/**/*',
      'src/**/*'
    ]
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
