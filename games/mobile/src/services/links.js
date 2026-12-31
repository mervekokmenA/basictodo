import * as WebBrowser from 'expo-web-browser';
import { report } from './logger';

export const openLink = (url) => WebBrowser.openBrowserAsync(url).catch((e) => report('link', e));
