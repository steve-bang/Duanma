// Metro: cho phép import các gói nguồn TypeScript ở thư mục cha (config, domain, data, i18n).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const root = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);
config.watchFolders = [root];
config.resolver.extraNodeModules = {
  '@pfm/config': path.join(root, 'config/src'),
  '@pfm/domain': path.join(root, 'domain/src'),
  '@pfm/data': path.join(root, 'data/src'),
  '@pfm/i18n': path.join(root, 'i18n/src'),
};
// Các gói nguồn phải dùng React/RN của app, không dùng bản ở thư mục cha.
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];
module.exports = config;
