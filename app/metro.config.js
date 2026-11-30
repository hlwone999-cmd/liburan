// Izinkan Metro membaca kode bersama di ../shared (dipakai juga oleh Worker).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, '../shared')];
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  '@shared': path.resolve(__dirname, '../shared/src'),
};
module.exports = config;
