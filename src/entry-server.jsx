// Turns every page into ready HTML at build time, so the first screen shows before any script runs.
import { renderToString } from 'react-dom/server';
import Store from './store/Store.jsx';
export const render = (url, data) => renderToString(<Store url={url} initial={data} />);
