(function () {
    'use strict';

    const isNavigatorDefined = typeof navigator !== 'undefined';
    const userAgent = isNavigatorDefined ? (navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)) ?
        navigator.userAgentData.brands.map((brand) => `${brand.brand.toLowerCase()} ${brand.version}`).join(' ') : navigator.userAgent.toLowerCase()
        : 'some useragent';
    const platform = isNavigatorDefined ? (navigator.userAgentData && typeof navigator.userAgentData.platform === 'string') ?
        navigator.userAgentData.platform.toLowerCase() : navigator.platform.toLowerCase()
        : 'some platform';
    const isFirefox = (((false)));
    (userAgent.includes('vivaldi'));
    (userAgent.includes('yabrowser'));
    const isOpera = ((userAgent.includes('opr') || userAgent.includes('opera')));
    const isEdge = (userAgent.includes('edg'));
    const isWindows = platform.startsWith('win');
    const isMacOS = platform.startsWith('mac');
    const isMobile = (isNavigatorDefined && navigator.userAgentData) ? navigator.userAgentData.mobile : (userAgent.includes('mobile') || (false));
    // Return true if browser is known to have a bug with Media Queries, specifically Chromium on Linux and Kiwi on Android
    // We assume that if we are on Android, then we are running in Kiwi since it is the only mobile browser we can install Dark Reader in
    (((isNavigatorDefined && navigator.userAgentData) && ['Linux', 'Android'].includes(navigator.userAgentData.platform))
        || platform.startsWith('linux'));
    const chromiumVersion = (() => {
        const m = userAgent.match(/chrom(?:e|ium)(?:\/| )([^ ]+)/);
        if (m && m[1]) {
            return m[1];
        }
        return '';
    })();
    (() => {
        const m = userAgent.match(/(?:firefox|librewolf)(?:\/| )([^ ]+)/);
        if (m && m[1]) {
            return m[1];
        }
        return '';
    })();
    (() => {
        try {
            document.querySelector(':defined');
            return true;
        }
        catch (err) {
            return false;
        }
    })();
    function compareChromeVersions($a, $b) {
        const a = $a.split('.').map((x) => parseInt(x));
        const b = $b.split('.').map((x) => parseInt(x));
        for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) {
                return a[i] < b[i] ? -1 : 1;
            }
        }
        return 0;
    }
    const isXMLHttpRequestSupported = typeof XMLHttpRequest === 'function';
    const isFetchSupported = typeof fetch === 'function';
    const isCSSColorSchemePropSupported = (() => {
        try {
            if (typeof document === 'undefined') {
                return false;
            }
            const el = document.createElement('div');
            if (!el || typeof el.style !== 'object') {
                return false;
            }
            if (typeof el.style.colorScheme === 'string') {
                return true;
            }
            // TODO: remove the following code after enforcing strong CSP in all builds
            // This feature detection method requires weak or missing CSP in manifest.json
            el.setAttribute('style', 'color-scheme: dark');
            return el.style.colorScheme === 'dark';
        }
        catch (e) {
            return false;
        }
    })();

    function parse24HTime(time) {
        return time.split(':').map((x) => parseInt(x));
    }
    function compareTime(time1, time2) {
        if (time1[0] === time2[0] && time1[1] === time2[1]) {
            return 0;
        }
        if (time1[0] < time2[0] || (time1[0] === time2[0] && time1[1] < time2[1])) {
            return -1;
        }
        return 1;
    }
    function nextTimeInterval(time0, time1, date = new Date()) {
        const a = parse24HTime(time0);
        const b = parse24HTime(time1);
        const t = [date.getHours(), date.getMinutes()];
        // Ensure a <= b
        if (compareTime(a, b) > 0) {
            return nextTimeInterval(time1, time0, date);
        }
        if (compareTime(a, b) === 0) {
            return null;
        }
        if (compareTime(t, a) < 0) {
            // t < a <= b
            // Schedule for todate at time a
            date.setHours(a[0]);
            date.setMinutes(a[1]);
            date.setSeconds(0);
            date.setMilliseconds(0);
            return date.getTime();
        }
        if (compareTime(t, b) < 0) {
            // a <= t < b
            // Schedule for today at time b
            date.setHours(b[0]);
            date.setMinutes(b[1]);
            date.setSeconds(0);
            date.setMilliseconds(0);
            return date.getTime();
        }
        // a <= b <= t
        // Schedule for tomorrow at time a
        return (new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, a[0], a[1])).getTime();
    }
    function isInTimeIntervalLocal(time0, time1, date = new Date()) {
        const a = parse24HTime(time0);
        const b = parse24HTime(time1);
        const t = [date.getHours(), date.getMinutes()];
        if (compareTime(a, b) > 0) {
            return compareTime(a, t) <= 0 || compareTime(t, b) < 0;
        }
        return compareTime(a, t) <= 0 && compareTime(t, b) < 0;
    }
    function isInTimeIntervalUTC(time0, time1, timestamp) {
        if (time1 < time0) {
            return timestamp <= time1 || time0 <= timestamp;
        }
        return time0 < timestamp && timestamp < time1;
    }
    function getDuration(time) {
        let duration = 0;
        if (time.seconds) {
            duration += time.seconds * 1000;
        }
        if (time.minutes) {
            duration += time.minutes * 60 * 1000;
        }
        if (time.hours) {
            duration += time.hours * 60 * 60 * 1000;
        }
        if (time.days) {
            duration += time.days * 24 * 60 * 60 * 1000;
        }
        return duration;
    }
    function getDurationInMinutes(time) {
        return getDuration(time) / 1000 / 60;
    }
    function getSunsetSunriseUTCTime(latitude, longitude, date) {
        const dec31 = Date.UTC(date.getUTCFullYear(), 0, 0, 0, 0, 0, 0);
        const oneDay = getDuration({ days: 1 });
        const dayOfYear = Math.floor((date.getTime() - dec31) / oneDay);
        const zenith = 90.83333333333333;
        const D2R = Math.PI / 180;
        const R2D = 180 / Math.PI;
        // convert the longitude to hour value and calculate an approximate time
        const lnHour = longitude / 15;
        function getTime(isSunrise) {
            const t = dayOfYear + (((isSunrise ? 6 : 18) - lnHour) / 24);
            // calculate the Sun's mean anomaly
            const M = (0.9856 * t) - 3.289;
            // calculate the Sun's true longitude
            let L = M + (1.916 * Math.sin(M * D2R)) + (0.020 * Math.sin(2 * M * D2R)) + 282.634;
            if (L > 360) {
                L -= 360;
            }
            else if (L < 0) {
                L += 360;
            }
            // calculate the Sun's right ascension
            let RA = R2D * Math.atan(0.91764 * Math.tan(L * D2R));
            if (RA > 360) {
                RA -= 360;
            }
            else if (RA < 0) {
                RA += 360;
            }
            // right ascension value needs to be in the same qua
            const Lquadrant = (Math.floor(L / (90))) * 90;
            const RAquadrant = (Math.floor(RA / 90)) * 90;
            RA += (Lquadrant - RAquadrant);
            // right ascension value needs to be converted into hours
            RA /= 15;
            // calculate the Sun's declination
            const sinDec = 0.39782 * Math.sin(L * D2R);
            const cosDec = Math.cos(Math.asin(sinDec));
            // calculate the Sun's local hour angle
            const cosH = (Math.cos(zenith * D2R) - (sinDec * Math.sin(latitude * D2R))) / (cosDec * Math.cos(latitude * D2R));
            if (cosH > 1) {
                // always night
                return {
                    alwaysDay: false,
                    alwaysNight: true,
                    time: 0,
                };
            }
            else if (cosH < -1) {
                // always day
                return {
                    alwaysDay: true,
                    alwaysNight: false,
                    time: 0,
                };
            }
            const H = (isSunrise ? (360 - R2D * Math.acos(cosH)) : (R2D * Math.acos(cosH))) / 15;
            // calculate local mean time of rising/setting
            const T = H + RA - (0.06571 * t) - 6.622;
            // adjust back to UTC
            let UT = T - lnHour;
            if (UT > 24) {
                UT -= 24;
            }
            else if (UT < 0) {
                UT += 24;
            }
            // convert to milliseconds
            return {
                alwaysDay: false,
                alwaysNight: false,
                time: Math.round(UT * getDuration({ hours: 1 })),
            };
        }
        const sunriseTime = getTime(true);
        const sunsetTime = getTime(false);
        if (sunriseTime.alwaysDay || sunsetTime.alwaysDay) {
            return {
                alwaysDay: true,
                alwaysNight: false,
                sunriseTime: 0,
                sunsetTime: 0,
            };
        }
        else if (sunriseTime.alwaysNight || sunsetTime.alwaysNight) {
            return {
                alwaysDay: false,
                alwaysNight: true,
                sunriseTime: 0,
                sunsetTime: 0,
            };
        }
        return {
            alwaysDay: false,
            alwaysNight: false,
            sunriseTime: sunriseTime.time,
            sunsetTime: sunsetTime.time,
        };
    }
    function isNightAtLocation(latitude, longitude, date = new Date()) {
        const time = getSunsetSunriseUTCTime(latitude, longitude, date);
        if (time.alwaysDay) {
            return false;
        }
        else if (time.alwaysNight) {
            return true;
        }
        const sunriseTime = time.sunriseTime;
        const sunsetTime = time.sunsetTime;
        const currentTime = (date.getUTCHours() * getDuration({ hours: 1 }) +
            date.getUTCMinutes() * getDuration({ minutes: 1 }) +
            date.getUTCSeconds() * getDuration({ seconds: 1 }) +
            date.getUTCMilliseconds());
        return isInTimeIntervalUTC(sunsetTime, sunriseTime, currentTime);
    }
    function nextTimeChangeAtLocation(latitude, longitude, date = new Date()) {
        const time = getSunsetSunriseUTCTime(latitude, longitude, date);
        if (time.alwaysDay) {
            return date.getTime() + getDuration({ days: 1 });
        }
        else if (time.alwaysNight) {
            return date.getTime() + getDuration({ days: 1 });
        }
        const [firstTimeOnDay, lastTimeOnDay] = time.sunriseTime < time.sunsetTime ? [time.sunriseTime, time.sunsetTime] : [time.sunsetTime, time.sunriseTime];
        const currentTime = (date.getUTCHours() * getDuration({ hours: 1 }) +
            date.getUTCMinutes() * getDuration({ minutes: 1 }) +
            date.getUTCSeconds() * getDuration({ seconds: 1 }) +
            date.getUTCMilliseconds());
        if (currentTime <= firstTimeOnDay) {
            // Timeline:
            // --- firstTimeOnDay <---> lastTimeOnDay ---
            //  ^
            // Current time
            return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, firstTimeOnDay);
        }
        if (currentTime <= lastTimeOnDay) {
            // Timeline:
            // --- firstTimeOnDay <---> lastTimeOnDay ---
            //                      ^
            //                 Current time
            return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, lastTimeOnDay);
        }
        // Timeline:
        // --- firstTimeOnDay <---> lastTimeOnDay ---
        //                                         ^
        //                                    Current time
        return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0, firstTimeOnDay);
    }

    function cachedFactory(factory, size) {
        const cache = new Map();
        return (key) => {
            if (cache.has(key)) {
                return cache.get(key);
            }
            const value = factory(key);
            cache.set(key, value);
            if (cache.size > size) {
                const first = cache.keys().next().value;
                cache.delete(first);
            }
            return value;
        };
    }

    function getURLHostOrProtocol($url) {
        const url = new URL($url);
        if (url.host) {
            return url.host;
        }
        else if (url.protocol === 'file:') {
            return url.pathname;
        }
        return url.protocol;
    }
    function compareURLPatterns(a, b) {
        return a.localeCompare(b);
    }
    /**
     * Determines whether URL has a match in URL template list.
     * @param url Site URL.
     * @paramlist List to search into.
     */
    function isURLInList(url, list) {
        for (let i = 0; i < list.length; i++) {
            if (isURLMatched(url, list[i])) {
                return true;
            }
        }
        return false;
    }
    /**
     * Determines whether URL matches the template.
     * @param url URL.
     * @param urlTemplate URL template ("google.*", "youtube.com" etc).
     */
    function isURLMatched(url, urlTemplate) {
        if (isRegExp(urlTemplate)) {
            const regexp = createRegExp(urlTemplate);
            return regexp ? regexp.test(url) : false;
        }
        return matchURLPattern(url, urlTemplate);
    }
    const URL_CACHE_SIZE = 32;
    const prepareURL = cachedFactory((url) => {
        let parsed;
        try {
            parsed = new URL(url);
        }
        catch (err) {
            return null;
        }
        const { hostname, pathname, protocol, port } = parsed;
        const hostParts = hostname.split('.').reverse();
        const pathParts = pathname.split('/').slice(1);
        if (!pathParts[pathParts.length - 1]) {
            pathParts.splice(pathParts.length - 1, 1);
        }
        return {
            hostParts,
            pathParts,
            port,
            protocol,
        };
    }, URL_CACHE_SIZE);
    const URL_MATCH_CACHE_SIZE = 32 * 1024;
    const preparePattern = cachedFactory((pattern) => {
        if (!pattern) {
            return null;
        }
        const exactStart = pattern.startsWith('^');
        const exactEnd = pattern.endsWith('$');
        if (exactStart) {
            pattern = pattern.substring(1);
        }
        if (exactEnd) {
            pattern = pattern.substring(0, pattern.length - 1);
        }
        let protocol = '';
        const protocolIndex = pattern.indexOf('://');
        if (protocolIndex > 0) {
            protocol = pattern.substring(0, protocolIndex + 1);
            pattern = pattern.substring(protocolIndex + 3);
        }
        const slashIndex = pattern.indexOf('/');
        const host = slashIndex < 0 ? pattern : pattern.substring(0, slashIndex);
        let hostName = host;
        let isIPv6 = false;
        let ipV6End = -1;
        if (host.startsWith('[')) {
            ipV6End = host.indexOf(']');
            if (ipV6End > 0) {
                isIPv6 = true;
            }
        }
        let port = '*';
        const portIndex = host.lastIndexOf(':');
        if (portIndex >= 0 && (!isIPv6 || ipV6End < portIndex)) {
            hostName = host.substring(0, portIndex);
            port = host.substring(portIndex + 1);
        }
        if (isIPv6) {
            try {
                const ipV6URL = new URL(`http://${hostName}`);
                hostName = ipV6URL.hostname;
            }
            catch (err) {
            }
        }
        const hostParts = hostName.split('.').reverse();
        const path = slashIndex < 0 ? '' : pattern.substring(slashIndex + 1);
        const pathParts = path.split('/');
        if (!pathParts[pathParts.length - 1]) {
            pathParts.splice(pathParts.length - 1, 1);
        }
        return {
            hostParts,
            pathParts,
            port,
            exactStart,
            exactEnd,
            protocol,
        };
    }, URL_MATCH_CACHE_SIZE);
    function matchURLPattern(url, pattern) {
        const u = prepareURL(url);
        const p = preparePattern(pattern);
        if (!(u && p)
            || (p.hostParts.length > u.hostParts.length)
            || (p.exactStart && p.hostParts.length !== u.hostParts.length)
            || (p.exactEnd && p.pathParts.length !== u.pathParts.length)
            || (p.port !== '*' && p.port !== u.port)
            || (p.protocol && p.protocol !== u.protocol)) {
            return false;
        }
        for (let i = 0; i < p.hostParts.length; i++) {
            const pHostPart = p.hostParts[i];
            const uHostPart = u.hostParts[i];
            if (pHostPart !== '*' && pHostPart !== uHostPart) {
                return false;
            }
        }
        if (p.hostParts.length >= 2
            && p.hostParts.at(-1) !== '*'
            && (p.hostParts.length < u.hostParts.length - 1
                || (p.hostParts.length === u.hostParts.length - 1
                    && u.hostParts.at(-1) !== 'www'))) {
            return false;
        }
        if (p.pathParts.length === 0) {
            return true;
        }
        if (p.pathParts.length > u.pathParts.length) {
            return false;
        }
        for (let i = 0; i < p.pathParts.length; i++) {
            const pPathPart = p.pathParts[i];
            const uPathPart = u.pathParts[i];
            if (pPathPart !== '*' && pPathPart !== uPathPart) {
                return false;
            }
        }
        return true;
    }
    function isRegExp(pattern) {
        return pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2;
    }
    const REGEXP_CACHE_SIZE = 1024;
    const createRegExp = cachedFactory((pattern) => {
        if (pattern.startsWith('/')) {
            pattern = pattern.substring(1);
        }
        if (pattern.endsWith('/')) {
            pattern = pattern.substring(0, pattern.length - 1);
        }
        try {
            return new RegExp(pattern);
        }
        catch (err) {
            return null;
        }
    }, REGEXP_CACHE_SIZE);
    function isPDF(url) {
        try {
            const { hostname, pathname } = new URL(url);
            if (pathname.includes('.pdf')) {
                if ((hostname.match(/(wikipedia|wikimedia)\.org$/i) && pathname.match(/^\/.*\/[a-z]+\:[^\:\/]+\.pdf/i)) ||
                    (hostname.match(/timetravel\.mementoweb\.org$/i) && pathname.match(/^\/reconstruct/i) && pathname.match(/\.pdf$/i)) ||
                    (hostname.match(/dropbox\.com$/i) && pathname.match(/^\/s\//i) && pathname.match(/\.pdf$/i))) {
                    return false;
                }
                if (pathname.endsWith('.pdf')) {
                    for (let i = pathname.length; i >= 0; i--) {
                        if (pathname[i] === '=') {
                            return false;
                        }
                        else if (pathname[i] === '/') {
                            return true;
                        }
                    }
                }
                else {
                    return false;
                }
            }
        }
        catch (e) {
            // Do nothing
        }
        return false;
    }
    function isURLEnabled(url, userSettings, { isProtected, isInDarkList, isDarkThemeDetected }, isAllowedFileSchemeAccess = true) {
        if (isLocalFile(url) && !isAllowedFileSchemeAccess) {
            return false;
        }
        if (isProtected && !userSettings.enableForProtectedPages) {
            return false;
        }
        if (isPDF(url)) {
            return userSettings.enableForPDF;
        }
        const isURLInDisabledList = isURLInList(url, userSettings.disabledFor);
        const isURLInEnabledList = isURLInList(url, userSettings.enabledFor);
        if (!userSettings.enabledByDefault) {
            return isURLInEnabledList;
        }
        if (isURLInEnabledList) {
            return true;
        }
        if (isInDarkList || (userSettings.detectDarkTheme && isDarkThemeDetected)) {
            return false;
        }
        return !isURLInDisabledList;
    }
    function isFullyQualifiedDomain(candidate) {
        return /^[a-z0-9\.\-]+$/i.test(candidate) && candidate.indexOf('..') === -1;
    }
    function isFullyQualifiedDomainWildcard(candidate) {
        if (!candidate.includes('*') || !/^[a-z0-9\.\-\*]+$/i.test(candidate)) {
            return false;
        }
        const labels = candidate.split('.');
        for (const label of labels) {
            if (label !== '*' && !/^[a-z0-9\-]+$/i.test(label)) {
                return false;
            }
        }
        return true;
    }
    function fullyQualifiedDomainMatchesWildcard(wildcard, candidate) {
        const wildcardLabels = wildcard.toLowerCase().split('.');
        const candidateLabels = candidate.toLowerCase().split('.');
        if (candidateLabels.length < wildcardLabels.length) {
            return false;
        }
        while (wildcardLabels.length) {
            const wildcardLabel = wildcardLabels.pop();
            const candidateLabel = candidateLabels.pop();
            if (wildcardLabel !== '*' && wildcardLabel !== candidateLabel) {
                return false;
            }
        }
        return true;
    }
    function isLocalFile(url) {
        return Boolean(url) && url.startsWith('file:///');
    }

    function canInjectScript(url) {
        if (url === 'about:blank') {
            return false;
        }
        if (isEdge) {
            return Boolean(url
                && !url.startsWith('chrome')
                && !url.startsWith('data')
                && !url.startsWith('devtools')
                && !url.startsWith('edge')
                && !url.startsWith('https://chrome.google.com/webstore')
                && !url.startsWith('https://chromewebstore.google.com/')
                && !url.startsWith('https://microsoftedge.microsoft.com/addons')
                && !url.startsWith('view-source'));
        }
        return Boolean(url
            && !url.startsWith('chrome')
            && !url.startsWith('https://chrome.google.com/webstore')
            && !url.startsWith('https://chromewebstore.google.com/')
            && !url.startsWith('data')
            && !url.startsWith('devtools')
            && !url.startsWith('view-source'));
    }
    async function readSyncStorage(defaults) {
        return new Promise((resolve) => {
            chrome.storage.sync.get(null, (sync) => {
                if (chrome.runtime.lastError) {
                    console.error(chrome.runtime.lastError.message);
                    resolve(null);
                    return;
                }
                for (const key in sync) {
                    // Just to be sure: https://github.com/darkreader/darkreader/issues/7270
                    // The value of sync[key] shouldn't be null.
                    if (!sync[key]) {
                        continue;
                    }
                    const metaKeysCount = sync[key].__meta_split_count;
                    if (!metaKeysCount) {
                        continue;
                    }
                    let string = '';
                    for (let i = 0; i < metaKeysCount; i++) {
                        string += sync[`${key}_${i.toString(36)}`];
                        delete sync[`${key}_${i.toString(36)}`];
                    }
                    try {
                        sync[key] = JSON.parse(string);
                    }
                    catch (error) {
                        console.error(`sync[${key}]: Could not parse record from sync storage: ${string}`);
                        resolve(null);
                        return;
                    }
                }
                sync = {
                    ...defaults,
                    ...sync,
                };
                resolve(sync);
            });
        });
    }
    async function readLocalStorage(defaults) {
        return new Promise((resolve) => {
            chrome.storage.local.get(defaults, (local) => {
                if (chrome.runtime.lastError) {
                    console.error(chrome.runtime.lastError.message);
                    resolve(defaults);
                    return;
                }
                resolve(local);
            });
        });
    }
    function prepareSyncStorage(values) {
        for (const key in values) {
            const value = values[key];
            const string = JSON.stringify(value);
            // The maximum size of any one item that each extension is allowed to store in the sync storage area,
            // as measured by the JSON stringification of the item's value plus the length of its key.
            // Source: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/sync
            const totalLength = string.length + key.length;
            if (totalLength > chrome.storage.sync.QUOTA_BYTES_PER_ITEM) {
                // This length limit permits us to store up to 1000 = (parseInt('rr', 36) + 1) records.
                const maxLength = chrome.storage.sync.QUOTA_BYTES_PER_ITEM - key.length - 1 - 2;
                const minimalKeysNeeded = Math.ceil(string.length / maxLength);
                for (let i = 0; i < minimalKeysNeeded; i++) {
                    values[`${key}_${i.toString(36)}`] = string.substring(i * maxLength, (i + 1) * maxLength);
                }
                values[key] = {
                    __meta_split_count: minimalKeysNeeded,
                };
            }
        }
        return values;
    }
    async function writeSyncStorage(values) {
        return new Promise((resolve, reject) => {
            const packaged = prepareSyncStorage(values);
            chrome.storage.sync.set(packaged, () => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                    return;
                }
                resolve();
            });
        });
    }
    async function writeLocalStorage(values) {
        return new Promise((resolve) => {
            chrome.storage.local.set(values, () => {
                resolve();
            });
        });
    }
    async function removeSyncStorage(keys) {
        return new Promise((resolve) => {
            chrome.storage.sync.remove(keys, () => {
                resolve();
            });
        });
    }
    async function removeLocalStorage(keys) {
        return new Promise((resolve) => {
            chrome.storage.local.remove(keys, () => {
                resolve();
            });
        });
    }
    async function getCommands() {
        return new Promise((resolve) => {
            if (!chrome.commands) {
                resolve([]);
                return;
            }
            chrome.commands.getAll((commands) => {
                if (commands) {
                    resolve(commands);
                }
                else {
                    resolve([]);
                }
            });
        });
    }

    // Whitelabeled - external links removed
    const BLOG_URL = '#';
    const NEWS_URL = '#';
    const CONFIG_URL_BASE = '#';
    function getBlogPostURL(postId) {
        return BLOG_URL;
    }

    const isSystemDarkModeEnabled = () => (matchMedia('(prefers-color-scheme: dark)')).matches;

    var MessageTypeUItoBG;
    (function (MessageTypeUItoBG) {
        MessageTypeUItoBG["GET_DATA"] = "ui-bg-get-data";
        MessageTypeUItoBG["GET_DEVTOOLS_DATA"] = "ui-bg-get-devtools-data";
        MessageTypeUItoBG["SUBSCRIBE_TO_CHANGES"] = "ui-bg-subscribe-to-changes";
        MessageTypeUItoBG["UNSUBSCRIBE_FROM_CHANGES"] = "ui-bg-unsubscribe-from-changes";
        MessageTypeUItoBG["CHANGE_SETTINGS"] = "ui-bg-change-settings";
        MessageTypeUItoBG["SET_THEME"] = "ui-bg-set-theme";
        MessageTypeUItoBG["TOGGLE_ACTIVE_TAB"] = "ui-bg-toggle-active-tab";
        MessageTypeUItoBG["MARK_NEWS_AS_READ"] = "ui-bg-mark-news-as-read";
        MessageTypeUItoBG["MARK_NEWS_AS_DISPLAYED"] = "ui-bg-mark-news-as-displayed";
        MessageTypeUItoBG["LOAD_CONFIG"] = "ui-bg-load-config";
        MessageTypeUItoBG["APPLY_DEV_DYNAMIC_THEME_FIXES"] = "ui-bg-apply-dev-dynamic-theme-fixes";
        MessageTypeUItoBG["RESET_DEV_DYNAMIC_THEME_FIXES"] = "ui-bg-reset-dev-dynamic-theme-fixes";
        MessageTypeUItoBG["APPLY_DEV_INVERSION_FIXES"] = "ui-bg-apply-dev-inversion-fixes";
        MessageTypeUItoBG["RESET_DEV_INVERSION_FIXES"] = "ui-bg-reset-dev-inversion-fixes";
        MessageTypeUItoBG["APPLY_DEV_STATIC_THEMES"] = "ui-bg-apply-dev-static-themes";
        MessageTypeUItoBG["RESET_DEV_STATIC_THEMES"] = "ui-bg-reset-dev-static-themes";
        MessageTypeUItoBG["START_ACTIVATION"] = "ui-bg-start-activation";
        MessageTypeUItoBG["RESET_ACTIVATION"] = "ui-bg-reset-activation";
        MessageTypeUItoBG["COLOR_SCHEME_CHANGE"] = "ui-bg-color-scheme-change";
        MessageTypeUItoBG["HIDE_HIGHLIGHTS"] = "ui-bg-hide-highlights";
    })(MessageTypeUItoBG || (MessageTypeUItoBG = {}));
    var MessageTypeBGtoUI;
    (function (MessageTypeBGtoUI) {
        MessageTypeBGtoUI["CHANGES"] = "bg-ui-changes";
    })(MessageTypeBGtoUI || (MessageTypeBGtoUI = {}));
    var DebugMessageTypeBGtoUI;
    (function (DebugMessageTypeBGtoUI) {
        DebugMessageTypeBGtoUI["CSS_UPDATE"] = "debug-bg-ui-css-update";
        DebugMessageTypeBGtoUI["UPDATE"] = "debug-bg-ui-update";
    })(DebugMessageTypeBGtoUI || (DebugMessageTypeBGtoUI = {}));
    var MessageTypeBGtoCS;
    (function (MessageTypeBGtoCS) {
        MessageTypeBGtoCS["ADD_CSS_FILTER"] = "bg-cs-add-css-filter";
        MessageTypeBGtoCS["ADD_DYNAMIC_THEME"] = "bg-cs-add-dynamic-theme";
        MessageTypeBGtoCS["ADD_STATIC_THEME"] = "bg-cs-add-static-theme";
        MessageTypeBGtoCS["ADD_SVG_FILTER"] = "bg-cs-add-svg-filter";
        MessageTypeBGtoCS["CLEAN_UP"] = "bg-cs-clean-up";
        MessageTypeBGtoCS["FETCH_RESPONSE"] = "bg-cs-fetch-response";
        MessageTypeBGtoCS["UNSUPPORTED_SENDER"] = "bg-cs-unsupported-sender";
    })(MessageTypeBGtoCS || (MessageTypeBGtoCS = {}));
    var DebugMessageTypeBGtoCS;
    (function (DebugMessageTypeBGtoCS) {
        DebugMessageTypeBGtoCS["RELOAD"] = "debug-bg-cs-reload";
    })(DebugMessageTypeBGtoCS || (DebugMessageTypeBGtoCS = {}));
    var MessageTypeCStoBG;
    (function (MessageTypeCStoBG) {
        MessageTypeCStoBG["COLOR_SCHEME_CHANGE"] = "cs-bg-color-scheme-change";
        MessageTypeCStoBG["DARK_THEME_DETECTED"] = "cs-bg-dark-theme-detected";
        MessageTypeCStoBG["DARK_THEME_NOT_DETECTED"] = "cs-bg-dark-theme-not-detected";
        MessageTypeCStoBG["FETCH"] = "cs-bg-fetch";
        MessageTypeCStoBG["DOCUMENT_CONNECT"] = "cs-bg-document-connect";
        MessageTypeCStoBG["DOCUMENT_FORGET"] = "cs-bg-document-forget";
        MessageTypeCStoBG["DOCUMENT_FREEZE"] = "cs-bg-document-freeze";
        MessageTypeCStoBG["DOCUMENT_RESUME"] = "cs-bg-document-resume";
    })(MessageTypeCStoBG || (MessageTypeCStoBG = {}));
    var DebugMessageTypeCStoBG;
    (function (DebugMessageTypeCStoBG) {
        DebugMessageTypeCStoBG["LOG"] = "debug-cs-bg-log";
    })(DebugMessageTypeCStoBG || (DebugMessageTypeCStoBG = {}));
    var MessageTypeCStoUI;
    (function (MessageTypeCStoUI) {
        MessageTypeCStoUI["EXPORT_CSS_RESPONSE"] = "cs-ui-export-css-response";
    })(MessageTypeCStoUI || (MessageTypeCStoUI = {}));
    var MessageTypeUItoCS;
    (function (MessageTypeUItoCS) {
        MessageTypeUItoCS["EXPORT_CSS"] = "ui-cs-export-css";
    })(MessageTypeUItoCS || (MessageTypeUItoCS = {}));

    function parseArray(text) {
        return text.replace(/\r/g, '')
            .split('\n')
            .map((s) => s.trim())
            .filter((s) => s);
    }
    function formatArray(arr) {
        return arr.concat('').join('\n');
    }
    function getStringSize(value) {
        return value.length * 2;
    }
    function getParenthesesRange(input, searchStartIndex = 0) {
        return getOpenCloseRange(input, searchStartIndex, '(', ')', []);
    }
    function getOpenCloseRange(input, searchStartIndex, openToken, closeToken, excludeRanges) {
        let indexOf;
        if (excludeRanges.length === 0) {
            indexOf = (token, pos) => input.indexOf(token, pos);
        }
        else {
            indexOf = (token, pos) => indexOfExcluding(input, token, pos, excludeRanges);
        }
        const { length } = input;
        let depth = 0;
        let firstOpenIndex = -1;
        for (let i = searchStartIndex; i < length; i++) {
            if (depth === 0) {
                const openIndex = indexOf(openToken, i);
                if (openIndex < 0) {
                    break;
                }
                firstOpenIndex = openIndex;
                depth++;
                i = openIndex;
            }
            else {
                const closeIndex = indexOf(closeToken, i);
                if (closeIndex < 0) {
                    break;
                }
                const openIndex = indexOf(openToken, i);
                if (openIndex < 0 || closeIndex <= openIndex) {
                    depth--;
                    if (depth === 0) {
                        return { start: firstOpenIndex, end: closeIndex + 1 };
                    }
                    i = closeIndex;
                }
                else {
                    depth++;
                    i = openIndex;
                }
            }
        }
        return null;
    }
    function indexOfExcluding(input, search, position, excludeRanges) {
        const i = input.indexOf(search, position);
        const exclusion = excludeRanges.find((r) => i >= r.start && i < r.end);
        if (exclusion) {
            return indexOfExcluding(input, search, exclusion.end, excludeRanges);
        }
        return i;
    }
    function splitExcluding(input, separator, excludeRanges) {
        const parts = [];
        let commaIndex = -1;
        let currIndex = 0;
        while ((commaIndex = indexOfExcluding(input, separator, currIndex, excludeRanges)) >= 0) {
            parts.push(input.substring(currIndex, commaIndex).trim());
            currIndex = commaIndex + 1;
        }
        parts.push(input.substring(currIndex).trim());
        return parts;
    }

    // Exclude font libraries to preserve icons
    const excludedSelectors = [
        'pre', 'pre *', 'code',
        '[aria-hidden="true"]',
        // Font Awesome
        '[class*="fa-"]',
        '.fa', '.fab', '.fad', '.fal', '.far', '.fas', '.fass', '.fasr', '.fat',
        // Generic matches for icon/symbol fonts
        '.icofont', '[style*="font-"]',
        '[class*="icon"]', '[class*="Icon"]',
        '[class*="symbol"]', '[class*="Symbol"]',
        // Glyph Icons
        '.glyphicon',
        // Material Design
        '[class*="material-symbol"]', '[class*="material-icon"]',
        // MUI
        'mu', '[class*="mu-"]',
        // Typicons
        '.typcn',
        // Videojs font
        '[class*="vjs-"]',
    ];
    function createTextStyle(config) {
        const lines = [];
        lines.push(`*:not(${excludedSelectors.join(', ')}) {`);
        if (config.useFont && config.fontFamily) {
            lines.push(`  font-family: ${config.fontFamily} !important;`);
        }
        if (config.textStroke > 0) {
            lines.push(`  -webkit-text-stroke: ${config.textStroke}px !important;`);
            lines.push(`  text-stroke: ${config.textStroke}px !important;`);
        }
        lines.push('}');
        return lines.join('\n');
    }

    function isArrayLike(items) {
        return items.length != null;
    }
    // NOTE: Iterating Array-like items using `for .. of` is 3x slower in Firefox
    // https://jsben.ch/kidOp
    function forEach(items, iterator) {
        if (isArrayLike(items)) {
            for (let i = 0, len = items.length; i < len; i++) {
                iterator(items[i]);
            }
        }
        else {
            for (const item of items) {
                iterator(item);
            }
        }
    }
    // NOTE: Pushing items like `arr.push(...items)` is 3x slower in Firefox
    // https://jsben.ch/nr9OF
    function push(array, addition) {
        forEach(addition, (a) => array.push(a));
    }

    function formatSitesFixesConfig(fixes, options) {
        const lines = [];
        fixes.forEach((fix, i) => {
            push(lines, fix.url);
            options.props.forEach((prop) => {
                const command = options.getPropCommandName(prop);
                const value = fix[prop];
                if (options.shouldIgnoreProp(prop, value)) {
                    return;
                }
                lines.push('');
                lines.push(command);
                const formattedValue = options.formatPropValue(prop, value);
                if (formattedValue) {
                    lines.push(formattedValue);
                }
            });
            if (i < fixes.length - 1) {
                lines.push('');
                lines.push('='.repeat(32));
                lines.push('');
            }
        });
        lines.push('');
        return lines.join('\n');
    }

    function scale(x, inLow, inHigh, outLow, outHigh) {
        return (x - inLow) * (outHigh - outLow) / (inHigh - inLow) + outLow;
    }
    function clamp(x, min, max) {
        return Math.min(max, Math.max(min, x));
    }
    // Note: the caller is responsible for ensuring that matrix dimensions make sense
    function multiplyMatrices(m1, m2) {
        const result = [];
        for (let i = 0, len = m1.length; i < len; i++) {
            result[i] = [];
            for (let j = 0, len2 = m2[0].length; j < len2; j++) {
                let sum = 0;
                for (let k = 0, len3 = m1[0].length; k < len3; k++) {
                    sum += m1[i][k] * m2[k][j];
                }
                result[i][j] = sum;
            }
        }
        return result;
    }

    function createFilterMatrix(config) {
        let m = Matrix.identity();
        if (config.sepia !== 0) {
            m = multiplyMatrices(m, Matrix.sepia(config.sepia / 100));
        }
        if (config.grayscale !== 0) {
            m = multiplyMatrices(m, Matrix.grayscale(config.grayscale / 100));
        }
        if (config.contrast !== 100) {
            m = multiplyMatrices(m, Matrix.contrast(config.contrast / 100));
        }
        if (config.brightness !== 100) {
            m = multiplyMatrices(m, Matrix.brightness(config.brightness / 100));
        }
        if (config.mode === 1) {
            m = multiplyMatrices(m, Matrix.invertNHue());
        }
        return m;
    }
    function applyColorMatrix([r, g, b], matrix) {
        const rgb = [[r / 255], [g / 255], [b / 255], [1], [1]];
        const result = multiplyMatrices(matrix, rgb);
        return [0, 1, 2].map((i) => clamp(Math.round(result[i][0] * 255), 0, 255));
    }
    const Matrix = {
        identity() {
            return [
                [1, 0, 0, 0, 0],
                [0, 1, 0, 0, 0],
                [0, 0, 1, 0, 0],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
        invertNHue() {
            return [
                [0.333, -0.667, -0.667, 0, 1],
                [-0.667, 0.333, -0.667, 0, 1],
                [-0.667, -0.667, 0.333, 0, 1],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
        brightness(v) {
            return [
                [v, 0, 0, 0, 0],
                [0, v, 0, 0, 0],
                [0, 0, v, 0, 0],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
        contrast(v) {
            const t = (1 - v) / 2;
            return [
                [v, 0, 0, 0, t],
                [0, v, 0, 0, t],
                [0, 0, v, 0, t],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
        sepia(v) {
            return [
                [(0.393 + 0.607 * (1 - v)), (0.769 - 0.769 * (1 - v)), (0.189 - 0.189 * (1 - v)), 0, 0],
                [(0.349 - 0.349 * (1 - v)), (0.686 + 0.314 * (1 - v)), (0.168 - 0.168 * (1 - v)), 0, 0],
                [(0.272 - 0.272 * (1 - v)), (0.534 - 0.534 * (1 - v)), (0.131 + 0.869 * (1 - v)), 0, 0],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
        grayscale(v) {
            return [
                [(0.2126 + 0.7874 * (1 - v)), (0.7152 - 0.7152 * (1 - v)), (0.0722 - 0.0722 * (1 - v)), 0, 0],
                [(0.2126 - 0.2126 * (1 - v)), (0.7152 + 0.2848 * (1 - v)), (0.0722 - 0.0722 * (1 - v)), 0, 0],
                [(0.2126 - 0.2126 * (1 - v)), (0.7152 - 0.7152 * (1 - v)), (0.0722 + 0.9278 * (1 - v)), 0, 0],
                [0, 0, 0, 1, 0],
                [0, 0, 0, 0, 1],
            ];
        },
    };

    const INDEX_CACHE_CLEANUP_INTERVAL_IN_MS = 60000;
    function parseSitesFixesConfig(text, options) {
        const sites = [];
        const blocks = text.replace(/\r/g, '').split(/^\s*={2,}\s*$/gm);
        blocks.forEach((block) => {
            const lines = block.split('\n');
            const commandIndices = [];
            lines.forEach((ln, i) => {
                if (ln.match(/^[A-Z]+(\s[A-Z]+){0,2}$/)) {
                    commandIndices.push(i);
                }
            });
            if (commandIndices.length === 0) {
                return;
            }
            const siteFix = {
                url: parseArray(lines.slice(0, commandIndices[0]).join('\n')),
            };
            commandIndices.forEach((commandIndex, i) => {
                const command = lines[commandIndex].trim();
                const valueText = lines.slice(commandIndex + 1, i === commandIndices.length - 1 ? lines.length : commandIndices[i + 1]).join('\n');
                const prop = options.getCommandPropName(command);
                if (!prop) {
                    return;
                }
                const value = options.parseCommandValue(command, valueText);
                siteFix[prop] = value;
            });
            sites.push(siteFix);
        });
        return sites;
    }
    // URL patterns are guaranteed to not have protocol and leading '/'
    function getDomain(url) {
        try {
            return (new URL(url)).hostname.toLowerCase();
        }
        catch (error) {
            return url.split('/')[0].toLowerCase();
        }
    }
    /*
     * Encode all offsets into a string, where each record is 7 bytes long:
     *  - 4 bytes for start offset
     *  - 3 bytes for record length (end offset - start offset)
     * Both values are stored in base 36 (radix 36) notation.
     * Maximum supported numbers:
     *  - start offset must be no more than parseInt('zzzz', 36) = 1679615
     *  - length must be no more than parseInt('zzz', 36) = 46655
     *
     * We have to encode offsets into a string to be able to save them in
     * chrome.storage.local for use in non-persistent background contexts.
     */
    function encodeOffsets(offsets) {
        return offsets.map(([offset, length]) => {
            const stringOffset = offset.toString(36);
            const stringLength = length.toString(36);
            return '0'.repeat(4 - stringOffset.length) + stringOffset + '0'.repeat(3 - stringLength.length) + stringLength;
        }).join('');
    }
    function decodeOffset(offsets, index) {
        const base = (4 + 3) * index;
        const offset = parseInt(offsets.substring(base + 0, base + 4), 36);
        const length = parseInt(offsets.substring(base + 4, base + 4 + 3), 36);
        return [
            offset,
            offset + length,
        ];
    }
    function addLabel(set, label, index) {
        if (!set[label]) {
            set[label] = [index];
        }
        else if (!(set[label].includes(index))) {
            set[label].push(index);
        }
    }
    function extractDomainLabelsFromFullyQualifiedDomainWildcard(fullyQualifiedDomainWildcard) {
        const postfixStart = fullyQualifiedDomainWildcard.lastIndexOf('*');
        const postfix = fullyQualifiedDomainWildcard.substring(postfixStart + 2);
        if (postfixStart < 0 || postfix.length === 0) {
            return fullyQualifiedDomainWildcard.split('.');
        }
        const labels = [postfix];
        const prefix = fullyQualifiedDomainWildcard.substring(0, postfixStart);
        prefix.split('.').filter(Boolean).forEach((l) => labels.concat(l));
        return labels;
    }
    function indexConfigURLs(urls) {
        const domains = {};
        const domainLabels = {};
        const nonstandard = [];
        const domainLabelFrequencies = {};
        const domainLabelMembers = [];
        for (let index = 0; index < urls.length; index++) {
            const block = urls[index];
            const blockDomainLabels = new Set();
            for (const url of block) {
                const domain = getDomain(url);
                if (isFullyQualifiedDomain(domain)) {
                    addLabel(domains, domain, index);
                }
                else if (isFullyQualifiedDomainWildcard(domain)) {
                    const labels = extractDomainLabelsFromFullyQualifiedDomainWildcard(domain);
                    domainLabelMembers.push({ labels, index });
                    labels.forEach((l) => blockDomainLabels.add(l));
                }
                else {
                    // Sitefix parser encountered non-standard URL
                    nonstandard.push(index);
                    break;
                }
            }
            // Compute domain label frequencies, counting each label within each fix only once
            for (const label of blockDomainLabels) {
                if (domainLabelFrequencies[label]) {
                    domainLabelFrequencies[label]++;
                }
                else {
                    domainLabelFrequencies[label] = 1;
                }
            }
        }
        // For each domain name, find the most specific label
        for (const { labels, index } of domainLabelMembers) {
            let label = labels[0];
            for (const currLabel of labels) {
                if (domainLabelFrequencies[currLabel] < domainLabelFrequencies[label]) {
                    label = currLabel;
                }
            }
            addLabel(domainLabels, label, index);
        }
        return { domains, domainLabels, nonstandard };
    }
    function processSiteFixesConfigBlock(text, offsets, recordStart, recordEnd, urls) {
        // TODO: more formal definition of URLs and delimiters
        const block = text.substring(recordStart, recordEnd);
        const lines = block.split('\n');
        const commandIndices = [];
        lines.forEach((ln, i) => {
            if (ln.match(/^[A-Z]+(\s[A-Z]+){0,2}$/)) {
                commandIndices.push(i);
            }
        });
        if (commandIndices.length === 0) {
            return;
        }
        offsets.push([recordStart, recordEnd - recordStart]);
        const urls_ = parseArray(lines.slice(0, commandIndices[0]).join('\n'));
        urls.push(urls_);
    }
    function extractURLsFromSiteFixesConfig(text) {
        const urls = [];
        // Array of tuples, where first number is an offset of record start and second number is record length.
        const offsets = [];
        let recordStart = 0;
        // Delimiter between two blocks
        const delimiterRegex = /^\s*={2,}\s*$/gm;
        let delimiter;
        while ((delimiter = delimiterRegex.exec(text))) {
            const nextDelimiterStart = delimiter.index;
            const nextDelimiterEnd = delimiter.index + delimiter[0].length;
            processSiteFixesConfigBlock(text, offsets, recordStart, nextDelimiterStart, urls);
            recordStart = nextDelimiterEnd;
        }
        processSiteFixesConfigBlock(text, offsets, recordStart, text.length, urls);
        return { urls, offsets };
    }
    function indexSitesFixesConfig(text) {
        const { urls, offsets } = extractURLsFromSiteFixesConfig(text);
        const { domains, domainLabels, nonstandard } = indexConfigURLs(urls);
        return { offsets: encodeOffsets(offsets), domains, domainLabels, nonstandard, cacheDomainIndex: {}, cacheSiteFix: {}, cacheCleanupTimer: null };
    }
    function lookupConfigURLsInDomainLabels(domain, recordIds, currRecordIds, getAllRecordURLs) {
        for (const recordId of currRecordIds) {
            const recordURLs = getAllRecordURLs(recordId);
            for (const ruleUrl of recordURLs) {
                const wildcard = getDomain(ruleUrl);
                if (isFullyQualifiedDomainWildcard(wildcard) && fullyQualifiedDomainMatchesWildcard(wildcard, domain)) {
                    recordIds.push(recordId);
                }
            }
        }
    }
    function lookupConfigURLs(domain, index, getAllRecordURLs) {
        const labels = domain.split('.');
        let recordIds = [];
        // Common fix
        if (index.domainLabels.hasOwnProperty('*')) {
            recordIds = recordIds.concat(index.domainLabels['*']);
        }
        // Wildcard fixes
        for (const label of labels) {
            // We need to use in operator because ids are 0-based and 0 is falsy
            if (index.domainLabels.hasOwnProperty(label)) {
                const currRecordIds = index.domainLabels[label];
                lookupConfigURLsInDomainLabels(domain, recordIds, currRecordIds, getAllRecordURLs);
            }
        }
        for (let i = 0; i < labels.length; i++) {
            const substring = labels.slice(i).join('.');
            if (index.domains.hasOwnProperty(substring)) {
                recordIds = recordIds.concat(index.domains[substring]);
            }
            if (index.domainLabels.hasOwnProperty(substring)) {
                const currRecordIds = index.domainLabels[substring];
                lookupConfigURLsInDomainLabels(domain, recordIds, currRecordIds, getAllRecordURLs);
            }
        }
        // Backwards compatibility: check for nonssend over nonstandard patterns, which will be filtered out
        // via regex in content script
        if (index.nonstandard) {
            for (const currRecordId of index.nonstandard) {
                const urls = getAllRecordURLs(currRecordId);
                if (urls.some((url) => isURLMatched(domain, getDomain(url)))) {
                    recordIds.push(currRecordId);
                    continue;
                }
            }
        }
        // Deduplicate array elements
        recordIds = Array.from(new Set(recordIds));
        return recordIds;
    }
    /**
     * Extracts a single site fix and parses it (cached)
     * @param text the fix file
     * @param index site fix index
     * @param options fix parsing options
     * @param id numeric index of the fix
     * @returns a single fix
     */
    function getSiteFix(text, index, options, id) {
        if (index.cacheSiteFix.hasOwnProperty(id)) {
            return index.cacheSiteFix[id];
        }
        const [blockStart, blockEnd] = decodeOffset(index.offsets, id);
        const block = text.substring(blockStart, blockEnd);
        const fix = parseSitesFixesConfig(block, options)[0];
        index.cacheSiteFix[id] = fix;
        return fix;
    }
    /**
     * This function uses setTimeout instead of Alarms API so that background context can
     * go incative (resulting in cleanup of all context variables) and then not be awoken
     * by the alarm.
     * @param index
     */
    function scheduleCacheCleanup(index) {
        clearTimeout(index.cacheCleanupTimer);
        index.cacheCleanupTimer = setTimeout(() => {
            index.cacheCleanupTimer = null;
            index.cacheDomainIndex = {};
            index.cacheSiteFix = {};
        }, INDEX_CACHE_CLEANUP_INTERVAL_IN_MS);
    }
    /**
     * Given a URL, raw fixes, and an index, finds the applicable fixes.
     * Note that dependents assume that the first returned fix is a generic fix (has URL pattern '*').
     *
     * This method uses two levels of caching:
     *  - caching the site fixes keyed by a numeric id (to avoid re-parsing the site fixes)
     *  - caching the numeric ids keyed by domain (to avoid re-computing lists of site fixes for the same site,
     *    which is useful if user has multiple tabs of the same site and toggles Dark Reader on)
     */
    function getSitesFixesFor(url, text, index, options) {
        const records = [];
        const domain = getDomain(url);
        if (!index.cacheDomainIndex[domain]) {
            index.cacheDomainIndex[domain] = lookupConfigURLs(domain, index, (recordId) => getSiteFix(text, index, options, recordId).url);
        }
        const recordIds = index.cacheDomainIndex[domain];
        for (const recordId of recordIds) {
            const fix = getSiteFix(text, index, options, recordId);
            records.push(fix);
        }
        scheduleCacheCleanup(index);
        return records;
    }
    function indexSiteListConfig(text) {
        const urls = parseArray(text);
        const urls2D = urls.map((u) => [u]);
        const { domains, domainLabels, nonstandard } = indexConfigURLs(urls2D);
        return { domains, domainLabels, nonstandard, urls };
    }
    function getSiteListFor(url, index) {
        const domain = getDomain(url);
        const recordIds = lookupConfigURLs(domain, index, (recordId) => [index.urls[recordId]]);
        const result = [];
        for (const recordId of recordIds) {
            result.push(index.urls[recordId]);
        }
        return result;
    }
    function isURLInSiteList(url, index) {
        if (index === null) {
            return false;
        }
        const urls = getSiteListFor(url, index);
        return isURLInList(url, urls);
    }

    var FilterMode;
    (function (FilterMode) {
        FilterMode[FilterMode["light"] = 0] = "light";
        FilterMode[FilterMode["dark"] = 1] = "dark";
    })(FilterMode || (FilterMode = {}));
    /**
     * This checks if the current chromium version has the patch in it.
     * As of Chromium v81.0.4035.0 this has been the situation
     *
     * Bug report: https://bugs.chromium.org/p/chromium/issues/detail?id=501582
     * Patch: https://chromium-review.googlesource.com/c/chromium/src/+/1979258
     */
    function hasPatchForChromiumIssue501582() {
        return Boolean(compareChromeVersions(chromiumVersion, '81.0.4035.0') >= 0);
    }
    /**
     * Since Firefox v102.0, they have changed to the new root behavior.
     * This was already the case for Chromium v81.0.4035.0 and Firefox now
     * switched over as well.
     */
    function hasFirefoxNewRootBehavior() {
        return Boolean(isFirefox);
    }
    function createCSSFilterStyleSheet(config, url, isTopFrame, fixes, index) {
        const filterValue = getCSSFilterValue(config);
        const reverseFilterValue = 'invert(100%) hue-rotate(180deg)';
        return cssFilterStyleSheetTemplate('html', filterValue, reverseFilterValue, config, url, isTopFrame, fixes, index);
    }
    function cssFilterStyleSheetTemplate(filterRoot, filterValue, reverseFilterValue, config, url, isTopFrame, fixes, index) {
        const fix = getInversionFixesFor(url, fixes, index);
        const lines = [];
        lines.push('@media screen {');
        // Add leading rule
        if (filterValue && isTopFrame) {
            lines.push('');
            lines.push('/* Leading rule */');
            lines.push(createLeadingRule(filterRoot, filterValue));
        }
        if (config.mode === FilterMode.dark) {
            // Add reverse rule
            lines.push('');
            lines.push('/* Reverse rule */');
            lines.push(createReverseRule(reverseFilterValue, fix));
        }
        if (config.useFont || config.textStroke > 0) {
            // Add text rule
            lines.push('');
            lines.push('/* Font */');
            lines.push(createTextStyle(config));
        }
        // Fix bad font hinting after inversion
        lines.push('');
        lines.push('/* Text contrast */');
        lines.push('html {');
        lines.push('  text-shadow: 0 0 0 !important;');
        lines.push('}');
        // Full screen fix
        lines.push('');
        lines.push('/* Full screen */');
        [':-webkit-full-screen', ':-moz-full-screen', ':fullscreen'].forEach((fullScreen) => {
            lines.push(`${fullScreen}, ${fullScreen} * {`);
            lines.push('  -webkit-filter: none !important;');
            lines.push('  filter: none !important;');
            lines.push('}');
        });
        if (isTopFrame) {
            const light = [255, 255, 255];
            // If browser affected by Chromium Issue 501582, set dark background on html
            // Or if browser is Firefox v102+
            const bgColor = (!hasPatchForChromiumIssue501582() && !hasFirefoxNewRootBehavior()) && config.mode === FilterMode.dark ?
                applyColorMatrix(light, createFilterMatrix(config)).map(Math.round) :
                light;
            lines.push('');
            lines.push('/* Page background */');
            lines.push('html {');
            lines.push(`  background: rgb(${bgColor.join(',')}) !important;`);
            lines.push('}');
        }
        if (fix.css && fix.css.length > 0 && config.mode === FilterMode.dark) {
            lines.push('');
            lines.push('/* Custom rules */');
            lines.push(fix.css);
        }
        lines.push('');
        lines.push('}');
        return lines.join('\n');
    }
    function getCSSFilterValue(config) {
        const filters = [];
        if (config.mode === FilterMode.dark) {
            filters.push('invert(100%) hue-rotate(180deg)');
        }
        if (config.brightness !== 100) {
            filters.push(`brightness(${config.brightness}%)`);
        }
        if (config.contrast !== 100) {
            filters.push(`contrast(${config.contrast}%)`);
        }
        if (config.grayscale !== 0) {
            filters.push(`grayscale(${config.grayscale}%)`);
        }
        if (config.sepia !== 0) {
            filters.push(`sepia(${config.sepia}%)`);
        }
        if (filters.length === 0) {
            return null;
        }
        return filters.join(' ');
    }
    function createLeadingRule(filterRoot, filterValue) {
        return [
            `${filterRoot} {`,
            `  -webkit-filter: ${filterValue} !important;`,
            `  filter: ${filterValue} !important;`,
            '}',
        ].join('\n');
    }
    function joinSelectors(selectors) {
        return selectors.map((s) => s.replace(/\,$/, '')).join(',\n');
    }
    function createReverseRule(reverseFilterValue, fix) {
        const lines = [];
        if (fix.invert.length > 0) {
            lines.push(`${joinSelectors(fix.invert)} {`);
            lines.push(`  -webkit-filter: ${reverseFilterValue} !important;`);
            lines.push(`  filter: ${reverseFilterValue} !important;`);
            lines.push('}');
        }
        if (fix.noinvert.length > 0) {
            lines.push(`${joinSelectors(fix.noinvert)} {`);
            lines.push('  -webkit-filter: none !important;');
            lines.push('  filter: none !important;');
            lines.push('}');
        }
        if (fix.removebg.length > 0) {
            lines.push(`${joinSelectors(fix.removebg)} {`);
            lines.push('  background: white !important;');
            lines.push('}');
        }
        return lines.join('\n');
    }
    /**
    * Returns fixes for a given URL.
    * If no matches found, common fixes will be returned.
    * @param url Site URL.
    * @param inversionFixes List of inversion fixes.
    */
    function getInversionFixesFor(url, fixes, index) {
        const inversionFixes = getSitesFixesFor(url, fixes, index, {
            commands: Object.keys(inversionFixesCommands),
            getCommandPropName: (command) => inversionFixesCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'CSS') {
                    return value.trim();
                }
                return parseArray(value);
            },
        });
        const common = {
            url: inversionFixes[0].url,
            invert: inversionFixes[0].invert || [],
            noinvert: inversionFixes[0].noinvert || [],
            removebg: inversionFixes[0].removebg || [],
            css: inversionFixes[0].css || '',
        };
        if (url) {
            // Search for match with given URL
            const matches = inversionFixes
                .slice(1)
                .filter((s) => isURLInList(url, s.url))
                .sort((a, b) => b.url[0].length - a.url[0].length);
            if (matches.length > 0) {
                const found = matches[0];
                return {
                    url: found.url,
                    invert: common.invert.concat(found.invert || []),
                    noinvert: common.noinvert.concat(found.noinvert || []),
                    removebg: common.removebg.concat(found.removebg || []),
                    css: [common.css, found.css].filter((s) => s).join('\n'),
                };
            }
        }
        return common;
    }
    const inversionFixesCommands = {
        'INVERT': 'invert',
        'NO INVERT': 'noinvert',
        'REMOVE BG': 'removebg',
        'CSS': 'css',
    };
    function parseInversionFixes(text) {
        return parseSitesFixesConfig(text, {
            commands: Object.keys(inversionFixesCommands),
            getCommandPropName: (command) => inversionFixesCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'CSS') {
                    return value.trim();
                }
                return parseArray(value);
            },
        });
    }
    function formatInversionFixes(inversionFixes) {
        const fixes = inversionFixes.slice().sort((a, b) => compareURLPatterns(a.url[0], b.url[0]));
        return formatSitesFixesConfig(fixes, {
            props: Object.values(inversionFixesCommands),
            getPropCommandName: (prop) => Object.entries(inversionFixesCommands).find(([, p]) => p === prop)[0],
            formatPropValue: (prop, value) => {
                if (prop === 'css') {
                    return value.trim().replace(/\n+/g, '\n');
                }
                return formatArray(value).trim();
            },
            shouldIgnoreProp: (prop, value) => {
                if (prop === 'css') {
                    return !value;
                }
                return !(Array.isArray(value) && value.length > 0);
            },
        });
    }

    const detectorHintsCommands = {
        'TARGET': 'target',
        'MATCH': 'match',
        'NO DARK THEME': 'noDarkTheme',
        'SYSTEM THEME': 'systemTheme',
        'IFRAME': 'iframe',
    };
    const detectorParserOptions = {
        commands: Object.keys(detectorHintsCommands),
        getCommandPropName: (command) => detectorHintsCommands[command],
        parseCommandValue: (command, value) => {
            if (command === 'TARGET') {
                return value.trim();
            }
            if (command === 'NO DARK THEME' || command === 'SYSTEM THEME') {
                return true;
            }
            return parseArray(value);
        },
    };
    function getDetectorHintsFor(url, text, index) {
        const fixes = getSitesFixesFor(url, text, index, detectorParserOptions);
        if (fixes.length === 0) {
            return null;
        }
        return fixes;
    }

    const cssCommentsRegex = /\/\*[\s\S]*?\*\//g;
    function removeCSSComments(cssText) {
        return cssText.replace(cssCommentsRegex, '');
    }

    function parseCSS(cssText) {
        cssText = removeCSSComments(cssText);
        cssText = cssText.trim();
        if (!cssText) {
            return [];
        }
        const rules = [];
        // Find {...} ranges excluding inside of "...", [...] etc.
        const excludeRanges = getTokenExclusionRanges(cssText);
        const bracketRanges = getAllOpenCloseRanges(cssText, '{', '}', excludeRanges);
        let ruleStart = 0;
        bracketRanges.forEach((brackets) => {
            const key = cssText.substring(ruleStart, brackets.start).trim();
            const content = cssText.substring(brackets.start + 1, brackets.end - 1);
            if (key.startsWith('@')) {
                const typeEndIndex = key.search(/[\s\(]/);
                const rule = {
                    type: typeEndIndex < 0 ? key : key.substring(0, typeEndIndex),
                    query: typeEndIndex < 0 ? '' : key.substring(typeEndIndex).trim(),
                    rules: parseCSS(content),
                };
                rules.push(rule);
            }
            else {
                const rule = {
                    selectors: parseSelectors(key),
                    declarations: parseDeclarations(content),
                };
                rules.push(rule);
            }
            ruleStart = brackets.end;
        });
        return rules;
    }
    function getAllOpenCloseRanges(input, openToken, closeToken, excludeRanges = []) {
        const ranges = [];
        let i = 0;
        let range;
        while ((range = getOpenCloseRange(input, i, openToken, closeToken, excludeRanges))) {
            ranges.push(range);
            i = range.end;
        }
        return ranges;
    }
    function getTokenExclusionRanges(cssText) {
        const singleQuoteGoesFirst = cssText.indexOf("'") < cssText.indexOf('"');
        const firstQuote = singleQuoteGoesFirst ? "'" : '"';
        const secondQuote = singleQuoteGoesFirst ? '"' : "'";
        const excludeRanges = getAllOpenCloseRanges(cssText, firstQuote, firstQuote);
        excludeRanges.push(...getAllOpenCloseRanges(cssText, secondQuote, secondQuote, excludeRanges));
        excludeRanges.push(...getAllOpenCloseRanges(cssText, '[', ']', excludeRanges));
        excludeRanges.push(...getAllOpenCloseRanges(cssText, '(', ')', excludeRanges));
        return excludeRanges;
    }
    function parseSelectors(selectorText) {
        const excludeRanges = getTokenExclusionRanges(selectorText);
        return splitExcluding(selectorText, ',', excludeRanges);
    }
    function parseDeclarations(cssDeclarationsText) {
        const declarations = [];
        const excludeRanges = getTokenExclusionRanges(cssDeclarationsText);
        splitExcluding(cssDeclarationsText, ';', excludeRanges).forEach((part) => {
            const colonIndex = part.indexOf(':');
            if (colonIndex > 0) {
                const importantIndex = part.indexOf('!important');
                declarations.push({
                    property: part.substring(0, colonIndex).trim(),
                    value: part.substring(colonIndex + 1, importantIndex > 0 ? importantIndex : part.length).trim(),
                    important: importantIndex > 0,
                });
            }
        });
        return declarations;
    }
    function isParsedStyleRule(rule) {
        return 'selectors' in rule;
    }

    function formatCSS(cssText) {
        const parsed = parseCSS(cssText);
        return formatParsedCSS(parsed);
    }
    function formatParsedCSS(parsed) {
        const lines = [];
        const tab = '    ';
        function formatRule(rule, indent) {
            if (isParsedStyleRule(rule)) {
                formatStyleRule(rule, indent);
            }
            else {
                formatAtRule(rule, indent);
            }
        }
        function formatAtRule({ type, query, rules }, indent) {
            lines.push(`${indent}${type} ${query} {`);
            rules.forEach((child) => formatRule(child, `${indent}${tab}`));
            lines.push(`${indent}}`);
        }
        function formatStyleRule({ selectors, declarations }, indent) {
            const lastSelectorIndex = selectors.length - 1;
            selectors.forEach((selector, i) => {
                lines.push(`${indent}${selector}${i < lastSelectorIndex ? ',' : ' {'}`);
            });
            const sorted = sortDeclarations(declarations);
            sorted.forEach(({ property, value, important }) => {
                lines.push(`${indent}${tab}${property}: ${value}${important ? ' !important' : ''};`);
            });
            lines.push(`${indent}}`);
        }
        clearEmptyRules(parsed);
        parsed.forEach((rule) => formatRule(rule, ''));
        return lines.join('\n');
    }
    function sortDeclarations(declarations) {
        const prefixRegex = /^-[a-z]-/;
        return [...declarations].sort((a, b) => {
            var _a, _b, _c, _d;
            const aProp = a.property;
            const bProp = b.property;
            const aPrefix = (_b = (_a = aProp.match(prefixRegex)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : '';
            const bPrefix = (_d = (_c = bProp.match(prefixRegex)) === null || _c === void 0 ? void 0 : _c[0]) !== null && _d !== void 0 ? _d : '';
            const aNorm = aPrefix ? aProp.replace(prefixRegex, '') : aProp;
            const bNorm = bPrefix ? bProp.replace(prefixRegex, '') : bProp;
            if (aNorm === bNorm) {
                return aPrefix.localeCompare(bPrefix);
            }
            return aNorm.localeCompare(bNorm);
        });
    }
    function clearEmptyRules(rules) {
        for (let i = rules.length - 1; i >= 0; i--) {
            const rule = rules[i];
            if (isParsedStyleRule(rule)) {
                if (rule.declarations.length === 0) {
                    rules.splice(i, 1);
                }
            }
            else {
                clearEmptyRules(rule.rules);
                if (rule.rules.length === 0) {
                    rules.splice(i, 1);
                }
            }
        }
    }

    const dynamicThemeFixesCommands = {
        'INVERT': 'invert',
        'CSS': 'css',
        'IGNORE INLINE STYLE': 'ignoreInlineStyle',
        'IGNORE IMAGE ANALYSIS': 'ignoreImageAnalysis',
    };
    function parseDynamicThemeFixes(text) {
        return parseSitesFixesConfig(text, {
            commands: Object.keys(dynamicThemeFixesCommands),
            getCommandPropName: (command) => dynamicThemeFixesCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'CSS') {
                    return value.trim();
                }
                return parseArray(value);
            },
        });
    }
    function formatDynamicThemeFixes(dynamicThemeFixes) {
        const fixes = dynamicThemeFixes.slice().sort((a, b) => compareURLPatterns(a.url[0], b.url[0]));
        return formatSitesFixesConfig(fixes, {
            props: Object.values(dynamicThemeFixesCommands),
            getPropCommandName: (prop) => Object.entries(dynamicThemeFixesCommands).find(([, p]) => p === prop)[0],
            formatPropValue: (prop, value) => {
                if (prop === 'css') {
                    return formatCSS(value);
                }
                return formatArray(value).trim();
            },
            shouldIgnoreProp: (prop, value) => {
                if (prop === 'css') {
                    return !value;
                }
                return !(Array.isArray(value) && value.length > 0);
            },
        });
    }
    function getDynamicThemeFixesFor(url, isTopFrame, text, index, enabledForPDF) {
        const fixes = getSitesFixesFor(url, text, index, {
            commands: Object.keys(dynamicThemeFixesCommands),
            getCommandPropName: (command) => dynamicThemeFixesCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'CSS') {
                    return value.trim();
                }
                return parseArray(value);
            },
        });
        if (fixes.length === 0 || fixes[0].url[0] !== '*') {
            return null;
        }
        if (enabledForPDF) {
            // Copy part of fixes which will be mutated
            const commonFix = { ...fixes[0] };
            const pdfFixes = [
                commonFix,
                ...fixes.slice(1),
            ];
            const inversionFix = '\nembed[type="application/pdf"][src="about:blank"] { filter: invert(100%) contrast(90%); }' ;
            if (!commonFix.css.endsWith(inversionFix)) {
                commonFix.css += inversionFix;
            }
            if (['drive.google.com', 'mail.google.com'].includes(getDomain(url))) {
                const nestedInversionFix = 'div[role="dialog"] div[role="document"]';
                if (commonFix.invert.at(-1) !== nestedInversionFix) {
                    commonFix.invert.push(nestedInversionFix);
                }
            }
            return pdfFixes;
        }
        return fixes;
    }

    const darkTheme = {
        neutralBg: [16, 20, 23],
        neutralText: [167, 158, 139],
        redBg: [64, 12, 32],
        redText: [247, 142, 102],
        greenBg: [32, 64, 48],
        greenText: [128, 204, 148],
        blueBg: [32, 48, 64],
        blueText: [128, 182, 204],
        fadeBg: [16, 20, 23, 0.5],
        fadeText: [167, 158, 139, 0.5],
    };
    const lightTheme = {
        neutralBg: [255, 242, 228],
        neutralText: [0, 0, 0],
        redBg: [255, 85, 170],
        redText: [140, 14, 48],
        greenBg: [192, 255, 170],
        greenText: [0, 128, 0],
        blueBg: [173, 215, 229],
        blueText: [28, 16, 171],
        fadeBg: [0, 0, 0, 0.5],
        fadeText: [0, 0, 0, 0.5],
    };
    function rgb([r, g, b, a]) {
        if (typeof a === 'number') {
            return `rgba(${r}, ${g}, ${b}, ${a})`;
        }
        return `rgb(${r}, ${g}, ${b})`;
    }
    function mix(color1, color2, t) {
        return color1.map((c, i) => Math.round(c * (1 - t) + color2[i] * t));
    }
    function createStaticStylesheet(config, url, isTopFrame, staticThemes, staticThemesIndex) {
        const srcTheme = config.mode === 1 ? darkTheme : lightTheme;
        const theme = Object.entries(srcTheme).reduce((t, [prop, color]) => {
            const [r, g, b, a] = color;
            t[prop] = applyColorMatrix([r, g, b], createFilterMatrix({ ...config, mode: 0 }));
            if (a !== undefined) {
                t[prop].push(a);
            }
            return t;
        }, {});
        const commonTheme = getCommonTheme(staticThemes, staticThemesIndex);
        const siteTheme = getThemeFor(url, staticThemes, staticThemesIndex);
        const lines = [];
        if (!siteTheme || !siteTheme.noCommon) {
            lines.push('/* Common theme */');
            lines.push(...ruleGenerators.map((gen) => gen(commonTheme, theme)));
        }
        if (siteTheme) {
            lines.push(`/* Theme for ${siteTheme.url.join(' ')} */`);
            lines.push(...ruleGenerators.map((gen) => gen(siteTheme, theme)));
        }
        if (config.useFont || config.textStroke > 0) {
            lines.push('/* Font */');
            lines.push(createTextStyle(config));
        }
        return lines
            .filter((ln) => ln)
            .join('\n');
    }
    function createRuleGen(getSelectors, generateDeclarations, modifySelector = (s) => s) {
        return (siteTheme, themeColors) => {
            const selectors = getSelectors(siteTheme);
            if (selectors == null || selectors.length === 0) {
                return null;
            }
            const lines = [];
            selectors.forEach((s, i) => {
                let ln = modifySelector(s);
                if (i < selectors.length - 1) {
                    ln += ',';
                }
                else {
                    ln += ' {';
                }
                lines.push(ln);
            });
            const declarations = generateDeclarations(themeColors);
            declarations.forEach((d) => lines.push(`    ${d} !important;`));
            lines.push('}');
            return lines.join('\n');
        };
    }
    const mx = {
        bg: {
            hover: 0.075,
            active: 0.1,
        },
        fg: {
            hover: 0.25,
            active: 0.5,
        },
        border: 0.5,
    };
    const ruleGenerators = [
        createRuleGen((t) => t.neutralBg, (t) => [`background-color: ${rgb(t.neutralBg)}`]),
        createRuleGen((t) => t.neutralBgActive, (t) => [`background-color: ${rgb(t.neutralBg)}`]),
        createRuleGen((t) => t.neutralBgActive, (t) => [`background-color: ${rgb(mix(t.neutralBg, [255, 255, 255], mx.bg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.neutralBgActive, (t) => [`background-color: ${rgb(mix(t.neutralBg, [255, 255, 255], mx.bg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.neutralText, (t) => [`color: ${rgb(t.neutralText)}`]),
        createRuleGen((t) => t.neutralTextActive, (t) => [`color: ${rgb(t.neutralText)}`]),
        createRuleGen((t) => t.neutralTextActive, (t) => [`color: ${rgb(mix(t.neutralText, [255, 255, 255], mx.fg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.neutralTextActive, (t) => [`color: ${rgb(mix(t.neutralText, [255, 255, 255], mx.fg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.neutralBorder, (t) => [`border-color: ${rgb(mix(t.neutralBg, t.neutralText, mx.border))}`]),
        createRuleGen((t) => t.redBg, (t) => [`background-color: ${rgb(t.redBg)}`]),
        createRuleGen((t) => t.redBgActive, (t) => [`background-color: ${rgb(t.redBg)}`]),
        createRuleGen((t) => t.redBgActive, (t) => [`background-color: ${rgb(mix(t.redBg, [255, 0, 64], mx.bg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.redBgActive, (t) => [`background-color: ${rgb(mix(t.redBg, [255, 0, 64], mx.bg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.redText, (t) => [`color: ${rgb(t.redText)}`]),
        createRuleGen((t) => t.redTextActive, (t) => [`color: ${rgb(t.redText)}`]),
        createRuleGen((t) => t.redTextActive, (t) => [`color: ${rgb(mix(t.redText, [255, 255, 0], mx.fg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.redTextActive, (t) => [`color: ${rgb(mix(t.redText, [255, 255, 0], mx.fg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.redBorder, (t) => [`border-color: ${rgb(mix(t.redBg, t.redText, mx.border))}`]),
        createRuleGen((t) => t.greenBg, (t) => [`background-color: ${rgb(t.greenBg)}`]),
        createRuleGen((t) => t.greenBgActive, (t) => [`background-color: ${rgb(t.greenBg)}`]),
        createRuleGen((t) => t.greenBgActive, (t) => [`background-color: ${rgb(mix(t.greenBg, [128, 255, 182], mx.bg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.greenBgActive, (t) => [`background-color: ${rgb(mix(t.greenBg, [128, 255, 182], mx.bg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.greenText, (t) => [`color: ${rgb(t.greenText)}`]),
        createRuleGen((t) => t.greenTextActive, (t) => [`color: ${rgb(t.greenText)}`]),
        createRuleGen((t) => t.greenTextActive, (t) => [`color: ${rgb(mix(t.greenText, [182, 255, 224], mx.fg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.greenTextActive, (t) => [`color: ${rgb(mix(t.greenText, [182, 255, 224], mx.fg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.greenBorder, (t) => [`border-color: ${rgb(mix(t.greenBg, t.greenText, mx.border))}`]),
        createRuleGen((t) => t.blueBg, (t) => [`background-color: ${rgb(t.blueBg)}`]),
        createRuleGen((t) => t.blueBgActive, (t) => [`background-color: ${rgb(t.blueBg)}`]),
        createRuleGen((t) => t.blueBgActive, (t) => [`background-color: ${rgb(mix(t.blueBg, [0, 128, 255], mx.bg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.blueBgActive, (t) => [`background-color: ${rgb(mix(t.blueBg, [0, 128, 255], mx.bg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.blueText, (t) => [`color: ${rgb(t.blueText)}`]),
        createRuleGen((t) => t.blueTextActive, (t) => [`color: ${rgb(t.blueText)}`]),
        createRuleGen((t) => t.blueTextActive, (t) => [`color: ${rgb(mix(t.blueText, [182, 224, 255], mx.fg.hover))}`], (s) => `${s}:hover`),
        createRuleGen((t) => t.blueTextActive, (t) => [`color: ${rgb(mix(t.blueText, [182, 224, 255], mx.fg.active))}`], (s) => `${s}:active, ${s}:focus`),
        createRuleGen((t) => t.blueBorder, (t) => [`border-color: ${rgb(mix(t.blueBg, t.blueText, mx.border))}`]),
        createRuleGen((t) => t.fadeBg, (t) => [`background-color: ${rgb(t.fadeBg)}`]),
        createRuleGen((t) => t.fadeText, (t) => [`color: ${rgb(t.fadeText)}`]),
        createRuleGen((t) => t.transparentBg, () => ['background-color: transparent']),
        createRuleGen((t) => t.noImage, () => ['background-image: none']),
        createRuleGen((t) => t.invert, () => ['filter: invert(100%) hue-rotate(180deg)']),
    ];
    const staticThemeCommands = {
        'NO COMMON': 'noCommon',
        'NEUTRAL BG': 'neutralBg',
        'NEUTRAL BG ACTIVE': 'neutralBgActive',
        'NEUTRAL TEXT': 'neutralText',
        'NEUTRAL TEXT ACTIVE': 'neutralTextActive',
        'NEUTRAL BORDER': 'neutralBorder',
        'RED BG': 'redBg',
        'RED BG ACTIVE': 'redBgActive',
        'RED TEXT': 'redText',
        'RED TEXT ACTIVE': 'redTextActive',
        'RED BORDER': 'redBorder',
        'GREEN BG': 'greenBg',
        'GREEN BG ACTIVE': 'greenBgActive',
        'GREEN TEXT': 'greenText',
        'GREEN TEXT ACTIVE': 'greenTextActive',
        'GREEN BORDER': 'greenBorder',
        'BLUE BG': 'blueBg',
        'BLUE BG ACTIVE': 'blueBgActive',
        'BLUE TEXT': 'blueText',
        'BLUE TEXT ACTIVE': 'blueTextActive',
        'BLUE BORDER': 'blueBorder',
        'FADE BG': 'fadeBg',
        'FADE TEXT': 'fadeText',
        'TRANSPARENT BG': 'transparentBg',
        'NO IMAGE': 'noImage',
        'INVERT': 'invert',
    };
    function parseStaticThemes($themes) {
        return parseSitesFixesConfig($themes, {
            commands: Object.keys(staticThemeCommands),
            getCommandPropName: (command) => staticThemeCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'NO COMMON') {
                    return true;
                }
                return parseArray(value);
            },
        });
    }
    function camelCaseToUpperCase(text) {
        return text.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
    }
    function formatStaticThemes(staticThemes) {
        const themes = staticThemes.slice().sort((a, b) => compareURLPatterns(a.url[0], b.url[0]));
        return formatSitesFixesConfig(themes, {
            props: Object.values(staticThemeCommands),
            getPropCommandName: camelCaseToUpperCase,
            formatPropValue: (prop, value) => {
                if (prop === 'noCommon') {
                    return '';
                }
                return formatArray(value).trim();
            },
            shouldIgnoreProp: (prop, value) => {
                if (prop === 'noCommon') {
                    return !value;
                }
                return !(Array.isArray(value) && value.length > 0);
            },
        });
    }
    function getCommonTheme(staticThemes, staticThemesIndex) {
        const length = parseInt(staticThemesIndex.offsets.substring(4, 4 + 3), 36);
        const staticThemeText = staticThemes.substring(0, length);
        return parseStaticThemes(staticThemeText)[0];
    }
    function getThemeFor(url, staticThemes, staticThemesIndex) {
        const themes = getSitesFixesFor(url, staticThemes, staticThemesIndex, {
            commands: Object.keys(staticThemeCommands),
            getCommandPropName: (command) => staticThemeCommands[command],
            parseCommandValue: (command, value) => {
                if (command === 'NO COMMON') {
                    return true;
                }
                return parseArray(value);
            },
        });
        const sortedBySpecificity = themes
            .slice(1)
            .map((theme) => {
            return {
                specificity: isURLInList(url, theme.url) ? theme.url[0].length : 0,
                theme,
            };
        })
            .filter(({ specificity }) => specificity > 0)
            .sort((a, b) => b.specificity - a.specificity);
        if (sortedBySpecificity.length === 0) {
            return null;
        }
        return sortedBySpecificity[0].theme;
    }

    function createSVGFilterStylesheet(config, url, isTopFrame, fixes, index) {
        let filterValue;
        let reverseFilterValue;
        {
            // Chrome fails with "Unsafe attempt to load URL ... Domains, protocols and ports must match.
            filterValue = 'url(#dark-reader-filter)';
            reverseFilterValue = 'url(#dark-reader-reverse-filter)';
        }
        const filterRoot = 'html';
        return cssFilterStyleSheetTemplate(filterRoot, filterValue, reverseFilterValue, config, url, isTopFrame, fixes, index);
    }
    function toSVGMatrix(matrix) {
        return matrix.slice(0, 4).map((m) => m.map((m) => m.toFixed(3)).join(' ')).join(' ');
    }
    function getSVGFilterMatrixValue(config) {
        return toSVGMatrix(createFilterMatrix(config));
    }
    function getSVGReverseFilterMatrixValue() {
        return toSVGMatrix(Matrix.invertNHue());
    }

    var ThemeEngine;
    (function (ThemeEngine) {
        ThemeEngine["cssFilter"] = "cssFilter";
        ThemeEngine["svgFilter"] = "svgFilter";
        ThemeEngine["staticTheme"] = "staticTheme";
        ThemeEngine["dynamicTheme"] = "dynamicTheme";
    })(ThemeEngine || (ThemeEngine = {}));

    var AutomationMode;
    (function (AutomationMode) {
        AutomationMode["NONE"] = "";
        AutomationMode["TIME"] = "time";
        AutomationMode["SYSTEM"] = "system";
        AutomationMode["LOCATION"] = "location";
    })(AutomationMode || (AutomationMode = {}));

    function debounce(delay, fn) {
        let timeoutId = null;
        return ((...args) => {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
            timeoutId = setTimeout(() => {
                timeoutId = null;
                fn(...args);
            }, delay);
        });
    }

    class PromiseBarrier {
        constructor() {
            this.resolves = [];
            this.rejects = [];
            this.wasResolved = false;
            this.wasRejected = false;
        }
        async entry() {
            if (this.wasResolved) {
                return Promise.resolve(this.resolution);
            }
            if (this.wasRejected) {
                return Promise.reject(this.reason);
            }
            return new Promise((resolve, reject) => {
                this.resolves.push(resolve);
                this.rejects.push(reject);
            });
        }
        async resolve(value) {
            if (this.wasRejected || this.wasResolved) {
                return;
            }
            this.wasResolved = true;
            this.resolution = value;
            this.resolves.forEach((resolve) => resolve(value));
            this.resolves = [];
            this.rejects = [];
            return new Promise((resolve) => setTimeout(() => resolve()));
        }
        async reject(reason) {
            if (this.wasRejected || this.wasResolved) {
                return;
            }
            this.wasRejected = true;
            this.reason = reason;
            this.rejects.forEach((reject) => reject(reason));
            this.resolves = [];
            this.rejects = [];
            return new Promise((resolve) => setTimeout(() => resolve()));
        }
        isPending() {
            return !this.wasResolved && !this.wasRejected;
        }
        isFulfilled() {
            return this.wasResolved;
        }
        isRejected() {
            return this.wasRejected;
        }
    }

    var StateManagerImplState;
    (function (StateManagerImplState) {
        StateManagerImplState[StateManagerImplState["INITIAL"] = 0] = "INITIAL";
        StateManagerImplState[StateManagerImplState["LOADING"] = 1] = "LOADING";
        StateManagerImplState[StateManagerImplState["READY"] = 2] = "READY";
        StateManagerImplState[StateManagerImplState["SAVING"] = 3] = "SAVING";
        StateManagerImplState[StateManagerImplState["SAVING_OVERRIDE"] = 4] = "SAVING_OVERRIDE";
        StateManagerImplState[StateManagerImplState["ONCHANGE_RACE"] = 5] = "ONCHANGE_RACE";
        StateManagerImplState[StateManagerImplState["RECOVERY"] = 6] = "RECOVERY";
    })(StateManagerImplState || (StateManagerImplState = {}));

    /**
     * This class exists only to simplify Jest testing of the real implementation
     * which is in StateManagerImpl class.
     */
    class StateManager {
        constructor(localStorageKey, parent, defaults, logWarn) {
        }
        async saveState() {
            if (this.stateManager) {
                return this.stateManager.saveState();
            }
        }
        async loadState() {
            if (this.stateManager) {
                return this.stateManager.loadState();
            }
        }
    }

    // Promissified version of chrome.tabs.query
    async function queryTabs(query = {}) {
        return new Promise((resolve) => chrome.tabs.query(query, resolve));
    }
    /**
     * Attempts to find the current active tab
     * Despite all efforts, sometimes active tab may not be determined so we explicitly return nullable value,
     * and handle this case in callers explicitly
     */
    async function getActiveTab() {
        let log = null;
        let tab = (await queryTabs({
            active: true,
            lastFocusedWindow: true,
            // Explicitly exclude Dark Reader's Dev Tools and other special windows from the query
            windowType: 'normal',
        }))[0];
        if (!tab) {
            tab = (await queryTabs({
                active: true,
                lastFocusedWindow: true,
                windowType: 'app',
            }))[0];
        }
        if (!tab) {
            {
                log = 'method 1';
            }
            // When Dark Reader's DevTools are open, last focused window might be the DevTools window
            // so we lift this restriction and try again (with the best guess)
            tab = (await queryTabs({
                active: true,
                windowType: 'normal',
            }))[0];
        }
        if (!tab) {
            {
                log = 'method 2';
            }
            tab = (await queryTabs({
                active: true,
                windowType: 'app',
            }))[0];
        }
        if (log) {
            console.warn(`TabManager.getActiveTab() could not reliably find the active tab, picking the best guess ${log}`, tab);
        }
        // In rare cases tab can be null, despite what TypeScript says
        return tab || null;
    }

    const DEFAULT_COLORS = {
        darkScheme: {
            background: '#181a1b',
            text: '#e8e6e3',
        },
        lightScheme: {
            background: '#dcdad7',
            text: '#181a1b',
        },
    };
    const DEFAULT_THEME = {
        mode: 1,
        brightness: 100,
        contrast: 100,
        grayscale: 0,
        sepia: 0,
        useFont: false,
        fontFamily: isMacOS ? 'Helvetica Neue' : isWindows ? 'Segoe UI' : 'Open Sans',
        textStroke: 0,
        engine: ThemeEngine.dynamicTheme,
        stylesheet: '',
        darkSchemeBackgroundColor: DEFAULT_COLORS.darkScheme.background,
        darkSchemeTextColor: DEFAULT_COLORS.darkScheme.text,
        lightSchemeBackgroundColor: DEFAULT_COLORS.lightScheme.background,
        lightSchemeTextColor: DEFAULT_COLORS.lightScheme.text,
        scrollbarColor: '',
        selectionColor: 'auto',
        styleSystemControls: !isCSSColorSchemePropSupported,
        lightColorScheme: 'Default',
        darkColorScheme: 'Default',
        immediateModify: false,
    };
    const DEFAULT_COLORSCHEME = {
        light: {
            Default: {
                backgroundColor: DEFAULT_COLORS.lightScheme.background,
                textColor: DEFAULT_COLORS.lightScheme.text,
            },
        },
        dark: {
            Default: {
                backgroundColor: DEFAULT_COLORS.darkScheme.background,
                textColor: DEFAULT_COLORS.darkScheme.text,
            },
        },
    };
    const filterModeSites = [
        '*.officeapps.live.com',
        '*.sharepoint.com',
        'docs.google.com',
        'onedrive.live.com',
    ];
    const DEFAULT_SETTINGS = {
        schemeVersion: 0,
        enabled: true,
        fetchNews: true,
        theme: DEFAULT_THEME,
        presets: [],
        customThemes: filterModeSites.map((url) => {
            const engine = ThemeEngine.cssFilter;
            return {
                url: [url],
                theme: { ...DEFAULT_THEME, engine },
                builtIn: true,
            };
        }),
        enabledByDefault: true,
        enabledFor: [],
        disabledFor: [],
        changeBrowserTheme: false,
        syncSettings: true,
        syncSitesFixes: false,
        automation: {
            enabled: isEdge && isMobile ? true : false,
            mode: isEdge && isMobile ? AutomationMode.SYSTEM : AutomationMode.NONE,
            behavior: 'OnOff',
        },
        time: {
            activation: '18:00',
            deactivation: '9:00',
        },
        location: {
            latitude: null,
            longitude: null,
        },
        previewNewDesign: false,
        previewNewestDesign: false,
        enableForPDF: true,
        enableForProtectedPages: false,
        enableContextMenus: false,
        detectDarkTheme: true,
    };

    // Seperator is to indicate that the it should start with a new defined colorscheme.
    const SEPERATOR = '='.repeat(32);
    // Just a few constants to make the code more readable.
    const backgroundPropertyLength = 'background: '.length;
    const textPropertyLength = 'text: '.length;
    // Should return a humanized version of the given number.
    // For example:
    // humanizeNumber(0) => '0'
    // humanizeNumber(1) => '1st'
    // humanizeNumber(2) => '2nd'
    // humanizeNumber(3) => '3rd'
    // humanizeNumber(4) => '4th'
    // TODO(Anton): rewrite me with case-default
    // eslint-disable-next-line
    // @ts-ignore
    const humanizeNumber = (number) => {
        if (number > 3) {
            return `${number}th`;
        }
        switch (number) {
            case 0:
                return '0';
            case 1:
                return '1st';
            case 2:
                return '2nd';
            case 3:
                return '3rd';
        }
    };
    // Should return if the given string is a valid 3 or 6 digit hex color.
    const isValidHexColor = (color) => {
        return /^#([0-9a-fA-F]{3}){1,2}$/.test(color);
    };
    function parseColorSchemeConfig(config) {
        // Let's first get all "possible" sections of the text.
        // We're adding `\n` so the sections "first" word is the
        // name of the color scheme. We could remove this and
        // skip this in the process of parsing, but because
        // the first entry will not have this first '\n' it will
        // be more complicated to otherwise just add this '\n' here.
        const sections = config.split(`${SEPERATOR}\n\n`);
        const definedColorSchemeNames = new Set();
        let lastDefinedColorSchemeName = '';
        const definedColorSchemes = {
            light: {},
            dark: {},
        };
        // Define the interrupt and error variables.
        // Interrupt is to indicate that the parsing should stop.
        // But because we cannot break out of a forEach loop,
        // we need to use an interrupt variable.
        // The error is to indicate that there was an error.
        // And also the reason why the parsing failed.
        // It will be the first error that is found.
        let interrupt = false;
        let error = null;
        const throwError = (message) => {
            if (!interrupt) {
                interrupt = true;
                error = message;
            }
        };
        // Now we will iterate troughout each section.
        // We will always assume bad-faith and make sure to have
        // guards in place. As this could also be bad code.
        // We shouldn't rely on that the input is correct.
        sections.forEach((section) => {
            // Check if the interrupt variable is set.
            // If it is, we should stop parsing.
            if (interrupt) {
                return;
            }
            // First we split the section into lines.
            const lines = section.split('\n');
            // We have to make sure that the first line is a valid color scheme name.
            // We will also make sure that the name is not already defined.
            const name = lines[0];
            if (!name) {
                throwError('No color scheme name was found.');
                return;
            }
            if (definedColorSchemeNames.has(name)) {
                throwError(`The color scheme name "${name}" is already defined.`);
                return;
            }
            // Check if the name is on alphabetical order.
            if (lastDefinedColorSchemeName && lastDefinedColorSchemeName !== 'Default' && name.localeCompare(lastDefinedColorSchemeName) < 0) {
                throwError(`The color scheme name "${name}" is not in alphabetical order.`);
                return;
            }
            lastDefinedColorSchemeName = name;
            // Add the name to the set of defined color scheme names.
            definedColorSchemeNames.add(name);
            // Check if line[1] is empty, which is must be.
            if (lines[1]) {
                throwError(`The second line of the color scheme "${name}" is not empty.`);
                return;
            }
            const checkVariant = (lineIndex, isSecondVariant) => {
                // Get the possible variant name.
                const variant = lines[lineIndex];
                if (!variant) {
                    throwError(`The third line of the color scheme "${name}" is not defined.`);
                    return;
                }
                // Check if the variant is valid.
                // if isSecondVariant is true, then we will check if the variant is 'Light', 'Dark' is not considered valid.
                if (variant !== 'LIGHT' && variant !== 'DARK' && (isSecondVariant && variant === 'Light')) {
                    throwError(`The ${humanizeNumber(lineIndex)} line of the color scheme "${name}" is not a valid variant.`);
                    return;
                }
                // Get the possible background color.
                const firstProperty = lines[lineIndex + 1];
                if (!firstProperty) {
                    throwError(`The ${humanizeNumber(lineIndex + 1)} line of the color scheme "${name}" is not defined.`);
                    return;
                }
                // Check if the property is background color.
                if (!firstProperty.startsWith('background: ')) {
                    throwError(`The ${humanizeNumber(lineIndex + 1)} line of the color scheme "${name}" is not background-color property.`);
                    return;
                }
                // Get the background color and check if it is a valid hex color.
                const backgroundColor = firstProperty.slice(backgroundPropertyLength);
                if (!isValidHexColor(backgroundColor)) {
                    throwError(`The ${humanizeNumber(lineIndex + 1)} line of the color scheme "${name}" is not a valid hex color.`);
                    return;
                }
                // Get the possible text color.
                const secondProperty = lines[lineIndex + 2];
                if (!secondProperty) {
                    throwError(`The ${humanizeNumber(lineIndex + 2)} line of the color scheme "${name}" is not defined.`);
                    return;
                }
                // Check if the property is text color.
                if (!secondProperty.startsWith('text: ')) {
                    throwError(`The ${humanizeNumber(lineIndex + 2)} line of the color scheme "${name}" is not text-color property.`);
                    return;
                }
                // Get the text color and check if it is a valid hex color.
                const textColor = secondProperty.slice(textPropertyLength);
                if (!isValidHexColor(textColor)) {
                    throwError(`The ${humanizeNumber(lineIndex + 2)} line of the color scheme "${name}" is not a valid hex color.`);
                    return;
                }
                // If the variant is the second variant, then we will return the variant and the variant name.
                return {
                    backgroundColor,
                    textColor,
                    variant,
                };
            };
            const firstVariant = checkVariant(2, false);
            const isFirstVariantLight = firstVariant.variant === 'LIGHT';
            delete firstVariant.variant;
            // If the interrupt variable is set, we should stop parsing.
            if (interrupt) {
                return;
            }
            let secondVariant = null;
            let isSecondVariantLight = false;
            // Check if the 7th line is defined otherwise we should stop parsing.
            if (lines[6]) {
                secondVariant = checkVariant(6, true);
                isSecondVariantLight = secondVariant.variant === 'LIGHT';
                delete secondVariant.variant;
                // If the interrupt variable is set, we should stop parsing.
                if (interrupt) {
                    return;
                }
                // Must end with 1 new line(two Variants).
                if (lines.length > 11 || lines[9] || lines[10]) {
                    throwError(`The color scheme "${name}" doesn't end with 1 new line.`);
                    return;
                }
            }
            else if (lines.length > 7) {
                throwError(`The color scheme "${name}" doesn't end with 1 new line.`);
                return;
            }
            if (secondVariant) {
                if (isFirstVariantLight === isSecondVariantLight) {
                    throwError(`The color scheme "${name}" has the same variant twice.`);
                    return;
                }
                if (isFirstVariantLight) {
                    definedColorSchemes.light[name] = firstVariant;
                    definedColorSchemes.dark[name] = secondVariant;
                }
                else {
                    definedColorSchemes.light[name] = secondVariant;
                    definedColorSchemes.dark[name] = firstVariant;
                }
            }
            else if (isFirstVariantLight) {
                definedColorSchemes.light[name] = firstVariant;
            }
            else {
                definedColorSchemes.dark[name] = firstVariant;
            }
        });
        return { result: definedColorSchemes, error: error };
    }

    function isBoolean(x) {
        return typeof x === 'boolean';
    }
    function isPlainObject(x) {
        return typeof x === 'object' && x != null && !Array.isArray(x);
    }
    function isArray(x) {
        return Array.isArray(x);
    }
    function isString(x) {
        return typeof x === 'string';
    }
    function isNonEmptyString(x) {
        return x && isString(x);
    }
    function isNonEmptyArrayOfNonEmptyStrings(x) {
        return Array.isArray(x) && x.length > 0 && x.every((s) => isNonEmptyString(s));
    }
    function isRegExpMatch(regexp) {
        return (x) => {
            return isString(x) && x.match(regexp) != null;
        };
    }
    const isTime = isRegExpMatch(/^((0?[0-9])|(1[0-9])|(2[0-3])):([0-5][0-9])$/);
    function isNumber(x) {
        return typeof x === 'number' && !isNaN(x);
    }
    function isNumberBetween(min, max) {
        return (x) => {
            return isNumber(x) && x >= min && x <= max;
        };
    }
    function isOneOf(...values) {
        return (x) => values.includes(x);
    }
    function hasRequiredProperties(obj, keys) {
        return keys.every((key) => obj.hasOwnProperty(key));
    }
    function createValidator() {
        const errors = [];
        function validateProperty(obj, key, validator, fallback) {
            if (!obj.hasOwnProperty(key) || validator(obj[key])) {
                return;
            }
            errors.push(`Unexpected value for "${key}": ${JSON.stringify(obj[key])}`);
            obj[key] = fallback[key];
        }
        function validateArray(obj, key, validator) {
            if (!obj.hasOwnProperty(key)) {
                return;
            }
            const wrongValues = new Set();
            const arr = obj[key];
            for (let i = 0; i < arr.length; i++) {
                if (!validator(arr[i])) {
                    wrongValues.add(arr[i]);
                    arr.splice(i, 1);
                    i--;
                }
            }
            if (wrongValues.size > 0) {
                errors.push(`Array "${key}" has wrong values: ${Array.from(wrongValues).map((v) => JSON.stringify(v)).join('; ')}`);
            }
        }
        return { validateProperty, validateArray, errors };
    }
    function validateSettings(settings) {
        if (!isPlainObject(settings)) {
            return { errors: ['Settings are not a plain object'], settings: DEFAULT_SETTINGS };
        }
        const { validateProperty, validateArray, errors } = createValidator();
        const isValidPresetTheme = (theme) => {
            if (!isPlainObject(theme)) {
                return false;
            }
            const { errors: themeErrors } = validateTheme(theme);
            return themeErrors.length === 0;
        };
        validateProperty(settings, 'schemeVersion', isNumber, DEFAULT_SETTINGS);
        validateProperty(settings, 'enabled', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'fetchNews', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'theme', isPlainObject, DEFAULT_SETTINGS);
        const { errors: themeErrors } = validateTheme(settings.theme);
        errors.push(...themeErrors);
        validateProperty(settings, 'presets', isArray, DEFAULT_SETTINGS);
        validateArray(settings, 'presets', (preset) => {
            const presetValidator = createValidator();
            if (!(isPlainObject(preset) && hasRequiredProperties(preset, ['id', 'name', 'urls', 'theme']))) {
                return false;
            }
            presetValidator.validateProperty(preset, 'id', isNonEmptyString, preset);
            presetValidator.validateProperty(preset, 'name', isNonEmptyString, preset);
            presetValidator.validateProperty(preset, 'urls', isNonEmptyArrayOfNonEmptyStrings, preset);
            presetValidator.validateProperty(preset, 'theme', isValidPresetTheme, preset);
            return presetValidator.errors.length === 0;
        });
        validateProperty(settings, 'customThemes', isArray, DEFAULT_SETTINGS);
        validateArray(settings, 'customThemes', (custom) => {
            if (!(isPlainObject(custom) && hasRequiredProperties(custom, ['url', 'theme']))) {
                return false;
            }
            const presetValidator = createValidator();
            presetValidator.validateProperty(custom, 'url', isNonEmptyArrayOfNonEmptyStrings, custom);
            presetValidator.validateProperty(custom, 'theme', isValidPresetTheme, custom);
            return presetValidator.errors.length === 0;
        });
        validateProperty(settings, 'enabledFor', isArray, DEFAULT_SETTINGS);
        validateArray(settings, 'enabledFor', isNonEmptyString);
        validateProperty(settings, 'disabledFor', isArray, DEFAULT_SETTINGS);
        validateArray(settings, 'disabledFor', isNonEmptyString);
        validateProperty(settings, 'enabledByDefault', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'changeBrowserTheme', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'syncSettings', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'syncSitesFixes', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'automation', (automation) => {
            if (!isPlainObject(automation)) {
                return false;
            }
            const automationValidator = createValidator();
            automationValidator.validateProperty(automation, 'enabled', isBoolean, automation);
            automationValidator.validateProperty(automation, 'mode', isOneOf(AutomationMode.SYSTEM, AutomationMode.TIME, AutomationMode.LOCATION, AutomationMode.NONE), automation);
            automationValidator.validateProperty(automation, 'behavior', isOneOf('OnOff', 'Scheme'), automation);
            return automationValidator.errors.length === 0;
        }, DEFAULT_SETTINGS);
        validateProperty(settings, AutomationMode.TIME, (time) => {
            if (!isPlainObject(time)) {
                return false;
            }
            const timeValidator = createValidator();
            timeValidator.validateProperty(time, 'activation', isTime, time);
            timeValidator.validateProperty(time, 'deactivation', isTime, time);
            return timeValidator.errors.length === 0;
        }, DEFAULT_SETTINGS);
        validateProperty(settings, AutomationMode.LOCATION, (location) => {
            if (!isPlainObject(location)) {
                return false;
            }
            const locValidator = createValidator();
            const isValidLoc = (x) => x === null || isNumber(x);
            locValidator.validateProperty(location, 'latitude', isValidLoc, location);
            locValidator.validateProperty(location, 'longitude', isValidLoc, location);
            return locValidator.errors.length === 0;
        }, DEFAULT_SETTINGS);
        validateProperty(settings, 'previewNewDesign', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'previewNewestDesign', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'enableForPDF', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'enableForProtectedPages', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'enableContextMenus', isBoolean, DEFAULT_SETTINGS);
        validateProperty(settings, 'detectDarkTheme', isBoolean, DEFAULT_SETTINGS);
        return { errors, settings };
    }
    function validateTheme(theme) {
        if (!isPlainObject(theme)) {
            return { errors: ['Theme is not a plain object'], theme: DEFAULT_THEME };
        }
        const { validateProperty, errors } = createValidator();
        validateProperty(theme, 'mode', isOneOf(0, 1), DEFAULT_THEME);
        validateProperty(theme, 'brightness', isNumberBetween(0, 200), DEFAULT_THEME);
        validateProperty(theme, 'contrast', isNumberBetween(0, 200), DEFAULT_THEME);
        validateProperty(theme, 'grayscale', isNumberBetween(0, 100), DEFAULT_THEME);
        validateProperty(theme, 'sepia', isNumberBetween(0, 100), DEFAULT_THEME);
        validateProperty(theme, 'useFont', isBoolean, DEFAULT_THEME);
        validateProperty(theme, 'fontFamily', isNonEmptyString, DEFAULT_THEME);
        validateProperty(theme, 'textStroke', isNumberBetween(0, 1), DEFAULT_THEME);
        validateProperty(theme, 'engine', isOneOf('dynamicTheme', 'staticTheme', 'cssFilter', 'svgFilter'), DEFAULT_THEME);
        validateProperty(theme, 'stylesheet', isString, DEFAULT_THEME);
        validateProperty(theme, 'darkSchemeBackgroundColor', isRegExpMatch(/^#[0-9a-f]{6}$/i), DEFAULT_THEME);
        validateProperty(theme, 'darkSchemeTextColor', isRegExpMatch(/^#[0-9a-f]{6}$/i), DEFAULT_THEME);
        validateProperty(theme, 'lightSchemeBackgroundColor', isRegExpMatch(/^#[0-9a-f]{6}$/i), DEFAULT_THEME);
        validateProperty(theme, 'lightSchemeTextColor', isRegExpMatch(/^#[0-9a-f]{6}$/i), DEFAULT_THEME);
        validateProperty(theme, 'scrollbarColor', (x) => x === '' || isRegExpMatch(/^(auto)|(#[0-9a-f]{6})$/i)(x), DEFAULT_THEME);
        validateProperty(theme, 'selectionColor', isRegExpMatch(/^(auto)|(#[0-9a-f]{6})$/i), DEFAULT_THEME);
        validateProperty(theme, 'styleSystemControls', isBoolean, DEFAULT_THEME);
        validateProperty(theme, 'lightColorScheme', isNonEmptyString, DEFAULT_THEME);
        validateProperty(theme, 'darkColorScheme', isNonEmptyString, DEFAULT_THEME);
        validateProperty(theme, 'immediateModify', isBoolean, DEFAULT_THEME);
        return { errors, theme };
    }

    function sendLog(level, ...args) {
        {
            return;
        }
    }

    function logInfo(...args) {
        {
            console.info(...args);
            sendLog('info', args);
        }
    }
    function logWarn(...args) {
        {
            console.warn(...args);
            sendLog('warn', args);
        }
    }
    function logAssert(...args) {
        {
            console.assert(...args);
            sendLog('assert', ...args);
        }
    }
    function ASSERT(description, condition) {
        if ((typeof condition === 'function' && !condition()) || !condition) {
            logAssert(description);
        }
    }

    var _a$1;
    const SAVE_TIMEOUT = 1000;
    class UserStorage {
        static async loadSettings() {
            if (!_a$1.settings) {
                _a$1.settings = await _a$1.loadSettingsFromStorage();
            }
        }
        static fillDefaults(settings) {
            settings.theme = { ...DEFAULT_THEME, ...settings.theme };
            settings.time = { ...DEFAULT_SETTINGS.time, ...settings.time };
            settings.presets.forEach((preset) => {
                preset.theme = { ...DEFAULT_THEME, ...preset.theme };
            });
            settings.customThemes.forEach((site) => {
                site.theme = { ...DEFAULT_THEME, ...site.theme };
            });
            if (settings.customThemes.length === 0) {
                settings.customThemes = DEFAULT_SETTINGS.customThemes;
            }
        }
        // migrateAutomationSettings migrates old automation settings to the new interface.
        // It will move settings.automation & settings.automationBehavior into,
        // settings.automation = { enabled, mode, behavior }.
        // Remove this over two years(mid-2024).
        // This won't always work, because browsers can decide to instead use the default settings
        // when they notice a different type being requested for automation, in that case it's a data-loss
        // and not something we can encounter for, except for doing always two extra requests to explicitly
        // check for this case which is inefficient usage of requesting storage.
        static migrateAutomationSettings(settings) {
            if (typeof settings.automation === 'string') {
                const automationMode = settings.automation;
                const automationBehavior = settings.automationBehaviour;
                if (settings.automation === '') {
                    settings.automation = {
                        enabled: false,
                        mode: automationMode,
                        behavior: automationBehavior,
                    };
                }
                else {
                    settings.automation = {
                        enabled: true,
                        mode: automationMode,
                        behavior: automationBehavior,
                    };
                }
                delete settings.automationBehaviour;
            }
        }
        static migrateSiteListsV2(deprecated) {
            var _b, _c, _d;
            const settings = {};
            settings.enabledByDefault = !deprecated.applyToListedOnly;
            if (settings.enabledByDefault) {
                settings.disabledFor = (_b = deprecated.siteList) !== null && _b !== void 0 ? _b : [];
                settings.enabledFor = (_c = deprecated.siteListEnabled) !== null && _c !== void 0 ? _c : [];
            }
            else {
                settings.disabledFor = [];
                settings.enabledFor = (_d = deprecated.siteList) !== null && _d !== void 0 ? _d : [];
            }
            return settings;
        }
        static migrateBuiltInSVGFilterToCSSFilter(settings) {
            var _b;
            (_b = settings === null || settings === void 0 ? void 0 : settings.customThemes) === null || _b === void 0 ? void 0 : _b.forEach((c) => {
                var _b, _c;
                if (((_b = c === null || c === void 0 ? void 0 : c.theme) === null || _b === void 0 ? void 0 : _b.engine) === ThemeEngine.svgFilter &&
                    (c.builtIn || ((_c = c.url) === null || _c === void 0 ? void 0 : _c.includes('docs.google.com')))) {
                    c.theme.engine = ThemeEngine.cssFilter;
                }
            });
        }
        static async loadSettingsFromStorage() {
            if (_a$1.loadBarrier) {
                return await _a$1.loadBarrier.entry();
            }
            _a$1.loadBarrier = new PromiseBarrier();
            let local = await readLocalStorage(DEFAULT_SETTINGS);
            if (local.schemeVersion < 2) {
                const sync = await readSyncStorage({ schemeVersion: 0 });
                if (!sync || sync.schemeVersion < 2) {
                    const deprecatedDefaults = {
                        siteList: [],
                        siteListEnabled: [],
                        applyToListedOnly: false,
                    };
                    const localDeprecated = await readLocalStorage(deprecatedDefaults);
                    const localTransformed = _a$1.migrateSiteListsV2(localDeprecated);
                    await writeLocalStorage({ schemeVersion: 2, ...localTransformed });
                    await removeLocalStorage(Object.keys(deprecatedDefaults));
                    const syncDeprecated = await readSyncStorage(deprecatedDefaults);
                    const syncTransformed = _a$1.migrateSiteListsV2(syncDeprecated);
                    await writeSyncStorage({ schemeVersion: 2, ...syncTransformed });
                    await removeSyncStorage(Object.keys(deprecatedDefaults));
                    local = await readLocalStorage(DEFAULT_SETTINGS);
                }
            }
            const { errors: localCfgErrors } = validateSettings(local);
            localCfgErrors.forEach((err) => logWarn(err));
            if (local.syncSettings == null) {
                local.syncSettings = DEFAULT_SETTINGS.syncSettings;
            }
            if (!local.syncSettings) {
                _a$1.migrateAutomationSettings(local);
                _a$1.migrateBuiltInSVGFilterToCSSFilter(local);
                _a$1.fillDefaults(local);
                _a$1.loadBarrier.resolve(local);
                return local;
            }
            const $sync = await readSyncStorage(DEFAULT_SETTINGS);
            if (!$sync) {
                logWarn('Sync settings are missing');
                local.syncSettings = false;
                _a$1.set({ syncSettings: false });
                _a$1.saveSyncSetting(false);
                _a$1.loadBarrier.resolve(local);
                return local;
            }
            const { errors: syncCfgErrors } = validateSettings($sync);
            syncCfgErrors.forEach((err) => logWarn(err));
            _a$1.migrateAutomationSettings($sync);
            _a$1.migrateBuiltInSVGFilterToCSSFilter($sync);
            _a$1.fillDefaults($sync);
            _a$1.loadBarrier.resolve($sync);
            return $sync;
        }
        static async saveSettings() {
            if (!_a$1.settings) {
                // This path is never taken because Extension always calls UserStorage.loadSettings()
                // before calling UserStorage.saveSettings().
                logWarn('Could not save settings into storage because the settings are missing.');
                return;
            }
            await _a$1.saveSettingsIntoStorage();
        }
        static async saveSyncSetting(sync) {
            const obj = { syncSettings: sync };
            await writeLocalStorage(obj);
            try {
                await writeSyncStorage(obj);
            }
            catch (err) {
                logWarn('Settings synchronization was disabled due to error:', chrome.runtime.lastError);
                _a$1.set({ syncSettings: false });
            }
        }
        static set($settings) {
            if (!_a$1.settings) {
                // This path is never taken because Extension always calls UserStorage.loadSettings()
                // before calling UserStorage.set().
                logWarn('Could not modify settings because the settings are missing.');
                return;
            }
            const filterSiteList = (siteList) => {
                if (!Array.isArray(siteList)) {
                    const list = [];
                    for (const key in siteList) {
                        const index = Number(key);
                        if (!isNaN(index)) {
                            list[index] = siteList[key];
                        }
                    }
                    siteList = list;
                }
                return siteList.filter((pattern) => {
                    let isOK = false;
                    try {
                        isURLMatched('https://google.com/', pattern);
                        isURLMatched('[::1]:1337', pattern);
                        isOK = true;
                    }
                    catch (err) {
                        logWarn(`Pattern "${pattern}" excluded`);
                    }
                    return isOK && pattern !== '/';
                });
            };
            const { enabledFor, disabledFor } = $settings;
            const updatedSettings = { ..._a$1.settings, ...$settings };
            if (enabledFor) {
                updatedSettings.enabledFor = filterSiteList(enabledFor);
            }
            if (disabledFor) {
                updatedSettings.disabledFor = filterSiteList(disabledFor);
            }
            _a$1.settings = updatedSettings;
        }
    }
    _a$1 = UserStorage;
    UserStorage.saveSettingsIntoStorage = debounce(SAVE_TIMEOUT, async () => {
        if (_a$1.saveStorageBarrier) {
            await _a$1.saveStorageBarrier.entry();
            return;
        }
        _a$1.saveStorageBarrier = new PromiseBarrier();
        const settings = _a$1.settings;
        if (settings.syncSettings) {
            try {
                await writeSyncStorage(settings);
            }
            catch (err) {
                logWarn('Settings synchronization was disabled due to error:', chrome.runtime.lastError);
                _a$1.set({ syncSettings: false });
                await _a$1.saveSyncSetting(false);
                await writeLocalStorage(settings);
            }
        }
        else {
            await writeLocalStorage(settings);
        }
        _a$1.saveStorageBarrier.resolve();
        _a$1.saveStorageBarrier = null;
    });

    async function getOKResponse(url, mimeType, origin) {
        const credentials = origin && url.startsWith(`${origin}/`) ? undefined : 'omit';
        const response = await fetch(url, {
            cache: 'force-cache',
            credentials,
            referrer: origin,
        });
        if (mimeType && !response.headers.get('Content-Type').startsWith(mimeType)) {
            throw new Error(`Mime type mismatch when loading ${url}`);
        }
        if (!response.ok) {
            throw new Error(`Unable to load ${url} ${response.status} ${response.statusText}`);
        }
        return response;
    }
    async function loadAsDataURL(url, mimeType) {
        const response = await getOKResponse(url, mimeType);
        return await readResponseAsDataURL(response);
    }
    async function readResponseAsDataURL(response) {
        const blob = await response.blob();
        const dataURL = await (new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(blob);
        }));
        return dataURL;
    }
    async function loadAsText(url, mimeType, origin) {
        const response = await getOKResponse(url, mimeType, origin);
        return await response.text();
    }

    async function readText(params) {
        return new Promise((resolve, reject) => {
            if (isXMLHttpRequestSupported) {
                // Use XMLHttpRequest if it is available
                const request = new XMLHttpRequest();
                request.overrideMimeType('text/plain');
                request.open('GET', params.url, true);
                request.onload = () => {
                    if (request.status >= 200 && request.status < 300) {
                        resolve(request.responseText);
                    }
                    else {
                        reject(new Error(`${request.status}: ${request.statusText}`));
                    }
                };
                request.onerror = () => reject(new Error(`${request.status}: ${request.statusText}`));
                if (params.timeout) {
                    request.timeout = params.timeout;
                    request.ontimeout = () => reject(new Error('File loading stopped due to timeout'));
                }
                request.send();
            }
            else if (isFetchSupported) {
                // XMLHttpRequest is not available in Service Worker contexts like
                // Manifest V3 background context
                let abortController;
                let signal;
                let timedOut = false;
                if (params.timeout) {
                    abortController = new AbortController();
                    signal = abortController.signal;
                    setTimeout(() => {
                        abortController.abort();
                        timedOut = true;
                    }, params.timeout);
                }
                fetch(params.url, { signal })
                    .then((response) => {
                    if (response.status >= 200 && (response.status < 300)) {
                        resolve(response.text());
                    }
                    else {
                        reject(new Error(`${response.status}: ${response.statusText}`));
                    }
                }).catch((error) => {
                    if (timedOut) {
                        reject(new Error('File loading stopped due to timeout'));
                    }
                    else {
                        reject(error);
                    }
                });
            }
            else {
                reject(new Error(`Neither XMLHttpRequest nor Fetch API are accessible!`));
            }
        });
    }
    class LimitedCacheStorage {
        constructor() {
            this.bytesInUse = 0;
            this.records = new Map();
            chrome.alarms.onAlarm.addListener(async (alarm) => {
                if (alarm.name === LimitedCacheStorage.ALARM_NAME) {
                    // We schedule only one-time alarms, so once it goes off,
                    // there are no more alarms scheduled.
                    LimitedCacheStorage.alarmIsActive = false;
                    this.removeExpiredRecords();
                }
            });
        }
        static ensureAlarmIsScheduled() {
            if (!this.alarmIsActive) {
                chrome.alarms.create(LimitedCacheStorage.ALARM_NAME, { delayInMinutes: 1 });
                this.alarmIsActive = true;
            }
        }
        has(url) {
            return this.records.has(url);
        }
        get(url) {
            if (this.records.has(url)) {
                const record = this.records.get(url);
                record.expires = Date.now() + LimitedCacheStorage.TTL;
                this.records.delete(url);
                this.records.set(url, record);
                return record.value;
            }
            return null;
        }
        set(url, value) {
            LimitedCacheStorage.ensureAlarmIsScheduled();
            const size = getStringSize(value);
            if (size > LimitedCacheStorage.QUOTA_BYTES) {
                return;
            }
            for (const [url, record] of this.records) {
                if (this.bytesInUse + size > LimitedCacheStorage.QUOTA_BYTES) {
                    this.records.delete(url);
                    this.bytesInUse -= record.size;
                }
                else {
                    break;
                }
            }
            if (this.records.size === 0) {
                this.bytesInUse = 0;
            }
            const expires = Date.now() + LimitedCacheStorage.TTL;
            this.records.set(url, { url, value, size, expires });
            this.bytesInUse += size;
        }
        removeExpiredRecords() {
            const now = Date.now();
            for (const [url, record] of this.records) {
                if (record.expires < now) {
                    this.records.delete(url);
                    this.bytesInUse -= record.size;
                }
                else {
                    break;
                }
            }
            if (this.records.size === 0) {
                this.bytesInUse = 0;
            }
            else {
                LimitedCacheStorage.ensureAlarmIsScheduled();
            }
        }
    }
    // TODO: remove type cast after dependency update
    LimitedCacheStorage.QUOTA_BYTES = ((navigator.deviceMemory) || 4) * 16 * 1024 * 1024;
    LimitedCacheStorage.TTL = getDuration({ minutes: 10 });
    LimitedCacheStorage.ALARM_NAME = 'network';
    LimitedCacheStorage.alarmIsActive = false;
    function createLimiter() {
        const loadingUrls = new Set();
        const awaitingUrls = new Map();
        function loading(url) {
            const result = loadingUrls.has(url);
            loadingUrls.add(url);
            return result;
        }
        async function wait(url) {
            return new Promise((resolve) => {
                var _a;
                if (!awaitingUrls.has(url)) {
                    awaitingUrls.set(url, new Set());
                }
                (_a = awaitingUrls.get(url)) === null || _a === void 0 ? void 0 : _a.add(resolve);
            });
        }
        async function loaded(url, data) {
            loadingUrls.delete(url);
            if (awaitingUrls.has(url)) {
                const response = { data };
                awaitingUrls.get(url).forEach((callback) => callback(response));
                awaitingUrls.delete(url);
            }
        }
        async function failed(url, error) {
            loadingUrls.delete(url);
            if (awaitingUrls.has(url)) {
                const response = { error };
                awaitingUrls.get(url).forEach((callback) => callback(response));
                awaitingUrls.delete(url);
            }
        }
        return { loading, wait, loaded, failed };
    }
    function createFileLoader() {
        const caches = {
            'data-url': new LimitedCacheStorage(),
            'text': new LimitedCacheStorage(),
        };
        const loaders = {
            'data-url': loadAsDataURL,
            'text': loadAsText,
        };
        const limiters = {
            'data-url': createLimiter(),
            'text': createLimiter(),
        };
        async function get({ url, responseType, mimeType, origin }) {
            const cache = caches[responseType];
            const load = loaders[responseType];
            const limiter = limiters[responseType];
            if (cache.has(url)) {
                const data = cache.get(url);
                return { data };
            }
            if (limiter.loading(url)) {
                return limiter.wait(url);
            }
            try {
                const data = await load(url, mimeType, origin);
                cache.set(url, data);
                limiter.loaded(url, data);
                return { data };
            }
            catch (error) {
                limiter.failed(url, error);
                return { error };
            }
        }
        return { get };
    }

    const CONFIG_URLs = {
        darkSites: {
            remote: `${CONFIG_URL_BASE}/dark-sites.config`,
            local: '../config/dark-sites.config',
        },
        dynamicThemeFixes: {
            remote: `${CONFIG_URL_BASE}/dynamic-theme-fixes.config`,
            local: '../config/dynamic-theme-fixes.config',
        },
        inversionFixes: {
            remote: `${CONFIG_URL_BASE}/inversion-fixes.config`,
            local: '../config/inversion-fixes.config',
        },
        staticThemes: {
            remote: `${CONFIG_URL_BASE}/static-themes.config`,
            local: '../config/static-themes.config',
        },
        colorSchemes: {
            remote: `${CONFIG_URL_BASE}/color-schemes.drconf`,
            local: '../config/color-schemes.drconf',
        },
        detectorHints: {
            remote: `${CONFIG_URL_BASE}/detector-hints.config`,
            local: '../config/detector-hints.config',
        },
    };
    const REMOTE_TIMEOUT_MS = getDuration({ seconds: 10 });
    class ConfigManager {
        static async loadConfig({ name, local, localURL, remoteURL, }) {
            let $config;
            const loadLocal = async () => await readText({ url: localURL });
            if (local) {
                $config = await loadLocal();
            }
            else {
                try {
                    $config = await readText({
                        url: `${remoteURL}?nocache=${Date.now()}`,
                        timeout: REMOTE_TIMEOUT_MS,
                    });
                }
                catch (err) {
                    console.error(`${name} remote load error`, err);
                    $config = await loadLocal();
                }
            }
            return $config;
        }
        static async loadColorSchemes({ local }) {
            const $config = await ConfigManager.loadConfig({
                name: 'Color Schemes',
                local,
                localURL: CONFIG_URLs.colorSchemes.local,
                remoteURL: CONFIG_URLs.colorSchemes.remote,
            });
            ConfigManager.raw.colorSchemes = $config;
            ConfigManager.handleColorSchemes();
        }
        static async loadDarkSites({ local }) {
            const sites = await ConfigManager.loadConfig({
                name: 'Dark Sites',
                local,
                localURL: CONFIG_URLs.darkSites.local,
                remoteURL: CONFIG_URLs.darkSites.remote,
            });
            ConfigManager.raw.darkSites = sites;
            ConfigManager.handleDarkSites();
        }
        static async loadDetectorHints({ local }) {
            const $config = await ConfigManager.loadConfig({
                name: 'Detector Hints',
                local,
                localURL: CONFIG_URLs.detectorHints.local,
                remoteURL: CONFIG_URLs.detectorHints.remote,
            });
            ConfigManager.raw.detectorHints = $config;
            ConfigManager.handleDetectorHints();
        }
        static async loadDynamicThemeFixes({ local }) {
            const fixes = await ConfigManager.loadConfig({
                name: 'Dynamic Theme Fixes',
                local,
                localURL: CONFIG_URLs.dynamicThemeFixes.local,
                remoteURL: CONFIG_URLs.dynamicThemeFixes.remote,
            });
            ConfigManager.raw.dynamicThemeFixes = fixes;
            ConfigManager.handleDynamicThemeFixes();
        }
        static async loadInversionFixes({ local }) {
            const fixes = await ConfigManager.loadConfig({
                name: 'Inversion Fixes',
                local,
                localURL: CONFIG_URLs.inversionFixes.local,
                remoteURL: CONFIG_URLs.inversionFixes.remote,
            });
            ConfigManager.raw.inversionFixes = fixes;
            ConfigManager.handleInversionFixes();
        }
        static async loadStaticThemes({ local }) {
            const themes = await ConfigManager.loadConfig({
                name: 'Static Themes',
                local,
                localURL: CONFIG_URLs.staticThemes.local,
                remoteURL: CONFIG_URLs.staticThemes.remote,
            });
            ConfigManager.raw.staticThemes = themes;
            ConfigManager.handleStaticThemes();
        }
        static async load(config) {
            if (!config) {
                await UserStorage.loadSettings();
                config = {
                    local: !UserStorage.settings.syncSitesFixes,
                };
            }
            await Promise.all([
                ConfigManager.loadColorSchemes(config),
                ConfigManager.loadDarkSites(config),
                ConfigManager.loadDetectorHints(config),
                ConfigManager.loadDynamicThemeFixes(config),
                ConfigManager.loadInversionFixes(config),
                ConfigManager.loadStaticThemes(config),
            ]).catch((err) => console.error('Fatality', err));
        }
        static handleColorSchemes() {
            const $config = ConfigManager.raw.colorSchemes;
            const { result, error } = parseColorSchemeConfig($config || '');
            if (error) {
                logWarn(`Color Schemes parse error, defaulting to fallback. ${error}.`);
                ConfigManager.COLOR_SCHEMES_RAW = DEFAULT_COLORSCHEME;
                return;
            }
            ConfigManager.COLOR_SCHEMES_RAW = result;
        }
        static handleDarkSites() {
            const $sites = ConfigManager.overrides.darkSites || ConfigManager.raw.darkSites;
            ConfigManager.DARK_SITES_INDEX = indexSiteListConfig($sites || '');
        }
        static handleDetectorHints() {
            const $hints = ConfigManager.overrides.detectorHints || ConfigManager.raw.detectorHints || '';
            ConfigManager.DETECTOR_HINTS_INDEX = indexSitesFixesConfig($hints);
            ConfigManager.DETECTOR_HINTS_RAW = $hints;
        }
        static handleDynamicThemeFixes() {
            const $fixes = ConfigManager.overrides.dynamicThemeFixes || ConfigManager.raw.dynamicThemeFixes || '';
            ConfigManager.DYNAMIC_THEME_FIXES_INDEX = indexSitesFixesConfig($fixes);
            ConfigManager.DYNAMIC_THEME_FIXES_RAW = $fixes;
        }
        static handleInversionFixes() {
            const $fixes = ConfigManager.overrides.inversionFixes || ConfigManager.raw.inversionFixes || '';
            ConfigManager.INVERSION_FIXES_INDEX = indexSitesFixesConfig($fixes);
            ConfigManager.INVERSION_FIXES_RAW = $fixes;
        }
        static handleStaticThemes() {
            const $themes = ConfigManager.overrides.staticThemes || ConfigManager.raw.staticThemes || '';
            ConfigManager.STATIC_THEMES_INDEX = indexSitesFixesConfig($themes);
            ConfigManager.STATIC_THEMES_RAW = $themes;
        }
        static isURLInDarkList(url) {
            return isURLInSiteList(url, ConfigManager.DARK_SITES_INDEX);
        }
    }
    ConfigManager.raw = {
        darkSites: null,
        detectorHints: null,
        dynamicThemeFixes: null,
        inversionFixes: null,
        staticThemes: null,
        colorSchemes: null,
    };
    ConfigManager.overrides = {
        darkSites: null,
        detectorHints: null,
        dynamicThemeFixes: null,
        inversionFixes: null,
        staticThemes: null,
    };

    class PersistentStorageWrapper {
        constructor() {
            // Cache information within background context for future use without waiting.
            this.cache = {};
        }
        async get(key) {
            if (key in this.cache) {
                return this.cache[key];
            }
            return new Promise((resolve) => {
                chrome.storage.local.get(key, (result) => {
                    // If cache received a new value (from call to set())
                    // before we retrieved the old value from storage,
                    // return the new value.
                    if (key in this.cache) {
                        logInfo(`Key ${key} was written to during read operation.`);
                        resolve(this.cache[key]);
                        return;
                    }
                    if (chrome.runtime.lastError) {
                        console.error('Failed to query DevTools data', chrome.runtime.lastError);
                        resolve(null);
                        return;
                    }
                    this.cache[key] = result[key];
                    resolve(result[key]);
                });
            });
        }
        async set(key, value) {
            this.cache[key] = value;
            return new Promise((resolve) => chrome.storage.local.set({ [key]: value }, () => {
                if (chrome.runtime.lastError) {
                    console.error('Failed to write DevTools data', chrome.runtime.lastError);
                }
                else {
                    resolve();
                }
            }));
        }
        async remove(key) {
            this.cache[key] = null;
            return new Promise((resolve) => chrome.storage.local.remove(key, () => {
                if (chrome.runtime.lastError) {
                    console.error('Failed to delete DevTools data', chrome.runtime.lastError);
                }
                else {
                    resolve();
                }
            }));
        }
        async has(key) {
            return Boolean(await this.get(key));
        }
    }
    class TempStorage {
        constructor() {
            this.map = new Map();
        }
        async get(key) {
            return this.map.get(key) || null;
        }
        set(key, value) {
            this.map.set(key, value);
        }
        remove(key) {
            this.map.delete(key);
        }
        async has(key) {
            return this.map.has(key);
        }
    }
    class DevTools {
        static init(onChange) {
            // Firefox don't seem to like using storage.local to store big data on the background-extension.
            // Disabling it for now and defaulting back to localStorage.
            if (typeof chrome.storage.local !== 'undefined' && chrome.storage.local !== null) {
                DevTools.store = new PersistentStorageWrapper();
            }
            else {
                DevTools.store = new TempStorage();
            }
            DevTools.loadConfigOverrides();
            DevTools.onChange = onChange;
        }
        static async loadConfigOverrides() {
            const [dynamicThemeFixes, inversionFixes, staticThemes,] = await Promise.all([
                DevTools.getSavedDynamicThemeFixes(),
                DevTools.getSavedInversionFixes(),
                DevTools.getSavedStaticThemes(),
            ]);
            ConfigManager.overrides.dynamicThemeFixes = dynamicThemeFixes || null;
            ConfigManager.overrides.inversionFixes = inversionFixes || null;
            ConfigManager.overrides.staticThemes = staticThemes || null;
        }
        static async getSavedDynamicThemeFixes() {
            return DevTools.store.get(DevTools.KEY_DYNAMIC);
        }
        static saveDynamicThemeFixes(text) {
            DevTools.store.set(DevTools.KEY_DYNAMIC, text);
        }
        static async getDynamicThemeFixesText() {
            let rawFixes = await DevTools.getSavedDynamicThemeFixes();
            if (!rawFixes) {
                await ConfigManager.load();
                rawFixes = ConfigManager.DYNAMIC_THEME_FIXES_RAW || '';
            }
            const fixes = parseDynamicThemeFixes(rawFixes);
            return formatDynamicThemeFixes(fixes);
        }
        static resetDynamicThemeFixes() {
            DevTools.store.remove(DevTools.KEY_DYNAMIC);
            ConfigManager.overrides.dynamicThemeFixes = null;
            ConfigManager.handleDynamicThemeFixes();
            DevTools.onChange();
        }
        // TODO(Anton): remove any
        static applyDynamicThemeFixes(text) {
            try {
                const formatted = formatDynamicThemeFixes(parseDynamicThemeFixes(text));
                ConfigManager.overrides.dynamicThemeFixes = formatted;
                ConfigManager.handleDynamicThemeFixes();
                DevTools.saveDynamicThemeFixes(formatted);
                DevTools.onChange();
                return null;
            }
            catch (err) {
                return err;
            }
        }
        static async getSavedInversionFixes() {
            return this.store.get(DevTools.KEY_FILTER);
        }
        static saveInversionFixes(text) {
            this.store.set(DevTools.KEY_FILTER, text);
        }
        static async getInversionFixesText() {
            let rawFixes = await DevTools.getSavedInversionFixes();
            if (!rawFixes) {
                await ConfigManager.load();
                rawFixes = ConfigManager.INVERSION_FIXES_RAW || '';
            }
            const fixes = parseInversionFixes(rawFixes);
            return formatInversionFixes(fixes);
        }
        static resetInversionFixes() {
            DevTools.store.remove(DevTools.KEY_FILTER);
            ConfigManager.overrides.inversionFixes = null;
            ConfigManager.handleInversionFixes();
            DevTools.onChange();
        }
        // TODO(Anton): remove any
        static applyInversionFixes(text) {
            try {
                const formatted = formatInversionFixes(parseInversionFixes(text));
                ConfigManager.overrides.inversionFixes = formatted;
                ConfigManager.handleInversionFixes();
                DevTools.saveInversionFixes(formatted);
                DevTools.onChange();
                return null;
            }
            catch (err) {
                return err;
            }
        }
        static async getSavedStaticThemes() {
            return DevTools.store.get(DevTools.KEY_STATIC);
        }
        static saveStaticThemes(text) {
            DevTools.store.set(DevTools.KEY_STATIC, text);
        }
        static async getStaticThemesText() {
            let rawThemes = await DevTools.getSavedStaticThemes();
            if (!rawThemes) {
                await ConfigManager.load();
                rawThemes = ConfigManager.STATIC_THEMES_RAW || '';
            }
            const themes = parseStaticThemes(rawThemes);
            return formatStaticThemes(themes);
        }
        static resetStaticThemes() {
            DevTools.store.remove(DevTools.KEY_STATIC);
            ConfigManager.overrides.staticThemes = null;
            ConfigManager.handleStaticThemes();
            DevTools.onChange();
        }
        // TODO(Anton): remove any
        static applyStaticThemes(text) {
            try {
                const formatted = formatStaticThemes(parseStaticThemes(text));
                ConfigManager.overrides.staticThemes = formatted;
                ConfigManager.handleStaticThemes();
                DevTools.saveStaticThemes(formatted);
                DevTools.onChange();
                return null;
            }
            catch (err) {
                return err;
            }
        }
    }
    DevTools.KEY_DYNAMIC = 'dev_dynamic_theme_fixes';
    DevTools.KEY_FILTER = 'dev_inversion_fixes';
    DevTools.KEY_STATIC = 'dev_static_themes';

    class IconManager {
        static onStartup() {
            /**
             * This empty listener invokes extension background if extension has non-default
             * icon or badge. It is empty because all icon customizations will be initiated by
             * Extension class.
             * TODO: eventually, avoid running the whole Extension class on startup.
             */
        }
        /**
         * This method registers onStartup listener only if we are in non-persistent world and
         * icon is in non-default configuration.
         */
        static handleUpdate() {
            {
                return;
            }
        }
        static setIcon({ isActive = this.iconState.active, colorScheme = 'dark', tabId }) {
            if (!chrome.browserAction.setIcon) {
                // Fix for Firefox Android and Thunderbird.
                return;
            }
            if (tabId) {
                return;
            }
            this.iconState.active = isActive;
            let path = this.ICON_PATHS.activeDark;
            if (isActive) {
                // Temporary disable the gray icon
                // path = colorScheme === 'dark' ? IconManager.ICON_PATHS.activeDark : IconManager.ICON_PATHS.activeLight;
                path = IconManager.ICON_PATHS.activeDark;
            }
            else {
                // Temporary disable the gray icon
                // path = colorScheme === 'dark' ? IconManager.ICON_PATHS.inactiveDark : IconManager.ICON_PATHS.inactiveLight;
                path = IconManager.ICON_PATHS.activeLight;
            }
            // Temporary disable per-site icons
            /*
            if (tabId) {
                chrome.browserAction.setIcon({tabId, path});
            } else {
                chrome.browserAction.setIcon({path});
                IconManager.handleUpdate();
            }
            */
            chrome.browserAction.setIcon({ path });
        }
        static showBadge(text) {
            IconManager.iconState.badgeText = text;
            chrome.browserAction.setBadgeBackgroundColor({ color: '#e96c4c' });
            chrome.browserAction.setBadgeText({ text });
        }
        static hideBadge() {
            IconManager.iconState.badgeText = '';
            chrome.browserAction.setBadgeText({ text: '' });
        }
    }
    IconManager.ICON_PATHS = {
        activeDark: {
            19: '../icons/dr_active_19.png',
            38: '../icons/dr_active_38.png',
        },
        activeLight: {
            19: '../icons/dr_active_light_19.png',
            38: '../icons/dr_active_light_38.png',
        },
        // Temporary disable the gray icon
        /*
        inactiveDark: {
            19: '../icons/dr_inactive_dark_19.png',
            38: '../icons/dr_inactive_dark_38.png',
        },
        inactiveLight: {
            19: '../icons/dr_inactive_light_19.png',
            38: '../icons/dr_inactive_light_38.png',
        },
        */
    };
    IconManager.iconState = {
        badgeText: '',
        active: true,
    };

    class Messenger {
        static init(adapter) {
            Messenger.adapter = adapter;
            Messenger.changeListenerCount = 0;
            chrome.runtime.onMessage.addListener(Messenger.messageListener);
        }
        static messageListener(message, sender, sendResponse) {
            const allowedSenderURL = [
                chrome.runtime.getURL('/ui/popup/index.html'),
                chrome.runtime.getURL('/ui/devtools/index.html'),
                chrome.runtime.getURL('/ui/options/index.html'),
                chrome.runtime.getURL('/ui/stylesheet-editor/index.html'),
            ];
            if (allowedSenderURL.includes(sender.url) || (false)) {
                Messenger.onUIMessage(message, sendResponse);
                return ([
                    MessageTypeUItoBG.GET_DATA,
                    MessageTypeUItoBG.GET_DEVTOOLS_DATA,
                ].includes(message.type));
            }
        }
        static firefoxPortListener(port) {
            ASSERT('Messenger.firefoxPortListener() is used only on Firefox', isFirefox);
            {
                return;
            }
        }
        static onUIMessage({ type, data }, sendResponse) {
            switch (type) {
                case MessageTypeUItoBG.GET_DATA:
                    Messenger.adapter.collect().then((data) => sendResponse({ data }));
                    break;
                case MessageTypeUItoBG.GET_DEVTOOLS_DATA:
                    Messenger.adapter.collectDevToolsData().then((data) => sendResponse({ data }));
                    break;
                case MessageTypeUItoBG.SUBSCRIBE_TO_CHANGES:
                    Messenger.changeListenerCount++;
                    break;
                case MessageTypeUItoBG.UNSUBSCRIBE_FROM_CHANGES:
                    Messenger.changeListenerCount--;
                    break;
                case MessageTypeUItoBG.CHANGE_SETTINGS:
                    Messenger.adapter.changeSettings(data);
                    break;
                case MessageTypeUItoBG.SET_THEME:
                    Messenger.adapter.setTheme(data);
                    break;
                case MessageTypeUItoBG.TOGGLE_ACTIVE_TAB:
                    Messenger.adapter.toggleActiveTab();
                    break;
                case MessageTypeUItoBG.MARK_NEWS_AS_READ:
                    Messenger.adapter.markNewsAsRead(data);
                    break;
                case MessageTypeUItoBG.MARK_NEWS_AS_DISPLAYED:
                    Messenger.adapter.markNewsAsDisplayed(data);
                    break;
                case MessageTypeUItoBG.LOAD_CONFIG:
                    Messenger.adapter.loadConfig(data);
                    break;
                case MessageTypeUItoBG.APPLY_DEV_DYNAMIC_THEME_FIXES: {
                    const error = Messenger.adapter.applyDevDynamicThemeFixes(data);
                    sendResponse({ error: (error ? error.message : undefined) });
                    break;
                }
                case MessageTypeUItoBG.RESET_DEV_DYNAMIC_THEME_FIXES:
                    Messenger.adapter.resetDevDynamicThemeFixes();
                    break;
                case MessageTypeUItoBG.APPLY_DEV_INVERSION_FIXES: {
                    const error = Messenger.adapter.applyDevInversionFixes(data);
                    sendResponse({ error: (error ? error.message : undefined) });
                    break;
                }
                case MessageTypeUItoBG.RESET_DEV_INVERSION_FIXES:
                    Messenger.adapter.resetDevInversionFixes();
                    break;
                case MessageTypeUItoBG.APPLY_DEV_STATIC_THEMES: {
                    const error = Messenger.adapter.applyDevStaticThemes(data);
                    sendResponse({ error: error ? error.message : undefined });
                    break;
                }
                case MessageTypeUItoBG.RESET_DEV_STATIC_THEMES:
                    Messenger.adapter.resetDevStaticThemes();
                    break;
                case MessageTypeUItoBG.START_ACTIVATION:
                    Messenger.adapter.startActivation(data.email, data.key);
                    break;
                case MessageTypeUItoBG.RESET_ACTIVATION:
                    Messenger.adapter.resetActivation();
                    break;
                case MessageTypeUItoBG.HIDE_HIGHLIGHTS:
                    Messenger.adapter.hideHighlights(data);
                    break;
            }
        }
        static reportChanges(data) {
            if (Messenger.changeListenerCount > 0) {
                chrome.runtime.sendMessage({
                    type: MessageTypeBGtoUI.CHANGES,
                    data,
                });
            }
        }
    }

    class Newsmaker {
        static init() {
            if (Newsmaker.initialized) {
                // This path is never taken since Extension.constructor() ever creates one instance.
                logWarn('Attempting to re-initialize Newsmaker. Doing nothing.');
                return;
            }
            Newsmaker.initialized = true;
            Newsmaker.stateManager = new StateManager(Newsmaker.LOCAL_STORAGE_KEY, this, { latest: [], latestTimestamp: null }, logWarn);
            Newsmaker.latest = [];
            Newsmaker.latestTimestamp = null;
        }
        static onUpdate() {
            Newsmaker.init();
            const latestNews = Newsmaker.latest.length > 0 && Newsmaker.latest[0];
            if (latestNews && latestNews.badge && !latestNews.read && !latestNews.displayed) {
                IconManager.showBadge(latestNews.badge);
                return;
            }
            IconManager.hideBadge();
        }
        static async getLatest() {
            Newsmaker.init();
            await Newsmaker.stateManager.loadState();
            return Newsmaker.latest;
        }
        static subscribe() {
            Newsmaker.init();
            if ((Newsmaker.latestTimestamp === null) || (Newsmaker.latestTimestamp + Newsmaker.UPDATE_INTERVAL < Date.now())) {
                Newsmaker.updateNews();
            }
            chrome.alarms.onAlarm.addListener(Newsmaker.alarmListener);
            chrome.alarms.create(Newsmaker.ALARM_NAME, { periodInMinutes: Newsmaker.UPDATE_INTERVAL });
        }
        static unSubscribe() {
            // No need to call Newsmaker.init()
            chrome.alarms.onAlarm.removeListener(Newsmaker.alarmListener);
            chrome.alarms.clear(Newsmaker.ALARM_NAME);
        }
        static async updateNews() {
            Newsmaker.init();
            const news = await Newsmaker.getNews();
            if (Array.isArray(news)) {
                Newsmaker.latest = news;
                Newsmaker.latestTimestamp = Date.now();
                Newsmaker.onUpdate();
                await Newsmaker.stateManager.saveState();
            }
        }
        static async getReadNews() {
            Newsmaker.init();
            const [sync, local,] = await Promise.all([
                readSyncStorage({ readNews: [] }),
                readLocalStorage({ readNews: [] }),
            ]);
            return Array.from(new Set([
                ...sync ? sync.readNews : [],
                ...local ? local.readNews : [],
            ]));
        }
        static async getDisplayedNews() {
            Newsmaker.init();
            const [sync, local,] = await Promise.all([
                readSyncStorage({ displayedNews: [] }),
                readLocalStorage({ displayedNews: [] }),
            ]);
            return Array.from(new Set([
                ...sync ? sync.displayedNews : [],
                ...local ? local.displayedNews : [],
            ]));
        }
        static async getNews() {
            Newsmaker.init();
            try {
                const response = await fetch(NEWS_URL, { cache: 'no-cache' });
                const $news = await response.json();
                const readNews = await Newsmaker.getReadNews();
                const displayedNews = await Newsmaker.getDisplayedNews();
                const news = $news.map((n) => {
                    const url = getBlogPostURL(n.id);
                    const read = Newsmaker.wasRead(n.id, readNews);
                    const displayed = Newsmaker.wasDisplayed(n.id, displayedNews);
                    return { ...n, url, read, displayed };
                });
                for (let i = 0; i < news.length; i++) {
                    const date = new Date(news[i].date);
                    if (isNaN(date.getTime())) {
                        throw new Error(`Unable to parse date ${date}`);
                    }
                }
                return news;
            }
            catch (err) {
                console.error(err);
                return null;
            }
        }
        static async markAsRead(ids) {
            Newsmaker.init();
            const readNews = await Newsmaker.getReadNews();
            const results = readNews.slice();
            let changed = false;
            ids.forEach((id) => {
                if (readNews.indexOf(id) < 0) {
                    results.push(id);
                    changed = true;
                }
            });
            if (changed) {
                Newsmaker.latest = Newsmaker.latest.map((n) => {
                    const read = Newsmaker.wasRead(n.id, results);
                    return { ...n, read };
                });
                Newsmaker.onUpdate();
                const obj = { readNews: results };
                await Promise.all([
                    writeLocalStorage(obj),
                    writeSyncStorage(obj),
                    Newsmaker.stateManager.saveState(),
                ]);
            }
        }
        static async markAsDisplayed(ids) {
            Newsmaker.init();
            const displayedNews = await Newsmaker.getDisplayedNews();
            const results = displayedNews.slice();
            let changed = false;
            ids.forEach((id) => {
                if (displayedNews.indexOf(id) < 0) {
                    results.push(id);
                    changed = true;
                }
            });
            if (changed) {
                Newsmaker.latest = Newsmaker.latest.map((n) => {
                    const displayed = Newsmaker.wasDisplayed(n.id, results);
                    return { ...n, displayed };
                });
                Newsmaker.onUpdate();
                const obj = { displayedNews: results };
                await Promise.all([
                    writeLocalStorage(obj),
                    writeSyncStorage(obj),
                    Newsmaker.stateManager.saveState(),
                ]);
            }
        }
        static wasRead(id, readNews) {
            return readNews.includes(id);
        }
        static wasDisplayed(id, displayedNews) {
            return displayedNews.includes(id);
        }
    }
    Newsmaker.UPDATE_INTERVAL = getDurationInMinutes({ hours: 4 });
    Newsmaker.ALARM_NAME = 'newsmaker';
    Newsmaker.LOCAL_STORAGE_KEY = 'Newsmaker-state';
    Newsmaker.alarmListener = (alarm) => {
        Newsmaker.init();
        if (alarm.name === Newsmaker.ALARM_NAME) {
            Newsmaker.updateNews();
        }
    };

    // On Thunderbird, sometimes sender.tab is undefined but accessing it will throw a very nice error.
    // On Vivaldi, sometimes sender.tab is undefined as well, but error is not very helpful.
    // On Opera, sender.tab.index === -1.
    function isPanel(sender) {
        return typeof sender === 'undefined' || typeof sender.tab === 'undefined' || (isOpera && sender.tab.index === -1);
    }

    /**
     * These states correspond to possible document states in Page Lifecycle API:
     * https://developers.google.com/web/updates/2018/07/page-lifecycle-api#developer-recommendations-for-each-state
     * Some states are not currently used (they are declared for future-proofing).
     */
    var DocumentState;
    (function (DocumentState) {
        DocumentState[DocumentState["ACTIVE"] = 0] = "ACTIVE";
        DocumentState[DocumentState["PASSIVE"] = 1] = "PASSIVE";
        DocumentState[DocumentState["HIDDEN"] = 2] = "HIDDEN";
        DocumentState[DocumentState["FROZEN"] = 3] = "FROZEN";
        DocumentState[DocumentState["TERMINATED"] = 4] = "TERMINATED";
        DocumentState[DocumentState["DISCARDED"] = 5] = "DISCARDED";
    })(DocumentState || (DocumentState = {}));
    /**
     * Note: On Chromium builds, we use documentId if it is available.
     * We avoid messaging using frameId entirely since when document is pre-rendered, it gets a temporary frameId
     * and if we attempt to send to {frameId, documentId} with old frameId, then the message will be dropped.
     */
    class TabManager {
        static init({ getConnectionMessage, onColorSchemeChange, getTabMessage }) {
            TabManager.stateManager = new StateManager(TabManager.LOCAL_STORAGE_KEY, this, { tabs: {}, timestamp: 0 }, logWarn);
            TabManager.tabs = {};
            TabManager.onColorSchemeChange = onColorSchemeChange;
            TabManager.getTabMessage = getTabMessage;
            chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                switch (message.type) {
                    case MessageTypeCStoBG.DOCUMENT_CONNECT: {
                        TabManager.onColorSchemeMessage(message, sender);
                        const reply = (tabURL, url, isTopFrame, topFrameHasDarkTheme) => {
                            getConnectionMessage(tabURL, url, isTopFrame, topFrameHasDarkTheme).then((response) => {
                                if (!response) {
                                    return;
                                }
                                response.scriptId = message.scriptId;
                                TabManager.sendDocumentMessage(sender.tab.id, sender.documentId, response, sender.frameId);
                            });
                        };
                        if (isPanel(sender)) {
                            // NOTE: Vivaldi and Opera can show a page in a side panel,
                            // but it is not possible to handle messaging correctly (no tab ID, frame ID).
                            {
                                sendResponse('unsupportedSender');
                            }
                            return false;
                        }
                        const { frameId } = sender;
                        const isTopFrame = (frameId === 0 || message.data.isTopFrame) ;
                        const url = sender.url;
                        const tabId = sender.tab.id;
                        const scriptId = message.scriptId;
                        // Chromium 106+ may prerender frames resulting in top-level frames with chrome.runtime.MessageSender.tab.url
                        // set to chrome://newtab/ and positive chrome.runtime.MessageSender.frameId
                        const tabURL = (isTopFrame) ? url : sender.tab.url;
                        const documentId = (sender.documentId || null);
                        TabManager.stateManager.loadState().then(() => {
                            var _a, _b;
                            TabManager.addFrame(tabId, frameId, documentId, scriptId, url, isTopFrame);
                            const topFrameHasDarkTheme = isTopFrame ? false : (_b = (_a = TabManager.tabs[tabId]) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.darkThemeDetected;
                            reply(tabURL, url, isTopFrame, topFrameHasDarkTheme);
                            TabManager.stateManager.saveState();
                        });
                        break;
                    }
                    case MessageTypeCStoBG.DOCUMENT_FORGET:
                        if (!sender.tab) {
                            logWarn('Unexpected message', message, sender);
                            break;
                        }
                        ASSERT('Has a scriptId', () => Boolean(message.scriptId));
                        TabManager.removeFrame(sender.tab.id, sender.frameId);
                        break;
                    case MessageTypeCStoBG.DOCUMENT_FREEZE: {
                        TabManager.stateManager.loadState().then(() => {
                            const info = TabManager.tabs[sender.tab.id][sender.frameId];
                            info.state = DocumentState.FROZEN;
                            info.url = null;
                            TabManager.stateManager.saveState();
                        });
                        break;
                    }
                    case MessageTypeCStoBG.DOCUMENT_RESUME: {
                        TabManager.onColorSchemeMessage(message, sender);
                        const tabId = sender.tab.id;
                        const tabURL = sender.tab.url;
                        const frameId = sender.frameId;
                        const url = sender.url;
                        const documentId = (sender.documentId || null);
                        const isTopFrame = (frameId === 0 || message.data.isTopFrame) ;
                        TabManager.stateManager.loadState().then(() => {
                            if (TabManager.tabs[tabId][frameId].timestamp < TabManager.timestamp) {
                                const response = TabManager.getTabMessage(tabURL, url, isTopFrame);
                                response.scriptId = message.scriptId;
                                TabManager.sendDocumentMessage(tabId, documentId, response, frameId);
                            }
                            TabManager.tabs[sender.tab.id][sender.frameId] = {
                                documentId,
                                scriptId: message.scriptId,
                                url,
                                isTop: isTopFrame || undefined,
                                state: DocumentState.ACTIVE,
                                darkThemeDetected: false,
                                timestamp: TabManager.timestamp,
                            };
                            TabManager.stateManager.saveState();
                        });
                        break;
                    }
                    case MessageTypeCStoBG.DARK_THEME_DETECTED: {
                        const tabId = sender.tab.id;
                        const frames = TabManager.tabs[tabId];
                        if (!frames) {
                            break;
                        }
                        for (const entry of Object.entries(frames)) {
                            const frameId = Number(entry[0]);
                            const frame = entry[1];
                            frame.darkThemeDetected = true;
                            const { documentId, scriptId } = frame;
                            if (documentId) {
                                const message = {
                                    type: MessageTypeBGtoCS.CLEAN_UP,
                                    scriptId,
                                };
                                TabManager.sendDocumentMessage(tabId, documentId, message, frameId);
                            }
                            if (frameId === 0) {
                                IconManager.setIcon({ tabId, isActive: false });
                            }
                        }
                        break;
                    }
                    case MessageTypeCStoBG.FETCH: {
                        // Using custom response due to Chrome and Firefox incompatibility
                        // Sometimes fetch error behaves like synchronous and sends `undefined`
                        const id = message.id;
                        // We do not need to use scriptId here since every request has a unique id already
                        const sendResponse = (response) => {
                            TabManager.sendDocumentMessage(sender.tab.id, sender.documentId, { type: MessageTypeBGtoCS.FETCH_RESPONSE, id, ...response }, sender.frameId);
                        };
                        const { url, responseType, mimeType, origin } = message.data;
                        if (!TabManager.fileLoader) {
                            TabManager.fileLoader = createFileLoader();
                        }
                        TabManager.fileLoader.get({ url, responseType, mimeType, origin }).then((response) => {
                            var _a;
                            if (response.error) {
                                const err = response.error;
                                sendResponse({ error: (_a = err === null || err === void 0 ? void 0 : err.message) !== null && _a !== void 0 ? _a : err });
                            }
                            else {
                                sendResponse({ data: response.data });
                            }
                        });
                        return true;
                    }
                    case MessageTypeUItoBG.COLOR_SCHEME_CHANGE:
                    // fallthrough
                    case MessageTypeCStoBG.COLOR_SCHEME_CHANGE:
                        TabManager.onColorSchemeMessage(message, sender);
                        break;
                }
                return false;
            });
            chrome.tabs.onRemoved.addListener(async (tabId) => TabManager.removeFrame(tabId, 0));
        }
        static sendDocumentMessage(tabId, documentId, message, frameId) {
            var _a, _b, _c, _d, _e;
            if (frameId === 0) {
                const themeMessageTypes = [
                    MessageTypeBGtoCS.ADD_CSS_FILTER,
                    MessageTypeBGtoCS.ADD_DYNAMIC_THEME,
                    MessageTypeBGtoCS.ADD_STATIC_THEME,
                    MessageTypeBGtoCS.ADD_SVG_FILTER,
                ];
                if (themeMessageTypes.includes(message.type)) {
                    IconManager.setIcon({ tabId, isActive: true, colorScheme: ((_b = (_a = message.data) === null || _a === void 0 ? void 0 : _a.theme) === null || _b === void 0 ? void 0 : _b.mode) ? 'dark' : 'light' });
                }
                else if (message.type === MessageTypeBGtoCS.CLEAN_UP) {
                    const isActive = (_e = (_d = (_c = TabManager.tabs[tabId]) === null || _c === void 0 ? void 0 : _c[0]) === null || _d === void 0 ? void 0 : _d.url) === null || _e === void 0 ? void 0 : _e.startsWith('https://darkreader.org/');
                    IconManager.setIcon({ tabId, isActive });
                }
            }
            {
                chrome.tabs.sendMessage(tabId, message, documentId ? { documentId } : { frameId });
                return;
            }
        }
        static onColorSchemeMessage(message, sender) {
            ASSERT('TabManager.onColorSchemeMessage is set', () => Boolean(TabManager.onColorSchemeChange));
            // We honor only messages which come from tab's top frame
            // because sub-frames color scheme can be overridden by style with prefers-color-scheme
            // TODO(MV3): instead of dropping these messages, consider making a query to an authoritative source
            // like offscreen document
            if (sender && sender.frameId === 0) {
                TabManager.onColorSchemeChange(message.data.isDark);
            }
        }
        static addFrame(tabId, frameId, documentId, scriptId, url, isTop) {
            let frames;
            if (TabManager.tabs[tabId]) {
                frames = TabManager.tabs[tabId];
            }
            else {
                frames = {};
                TabManager.tabs[tabId] = frames;
            }
            frames[frameId] = {
                documentId,
                scriptId,
                url,
                isTop: isTop || undefined,
                state: DocumentState.ACTIVE,
                darkThemeDetected: false,
                timestamp: TabManager.timestamp,
            };
        }
        static async removeFrame(tabId, frameId) {
            await TabManager.stateManager.loadState();
            if (frameId === 0) {
                delete TabManager.tabs[tabId];
            }
            if (TabManager.tabs[tabId] && TabManager.tabs[tabId][frameId]) {
                // We need to use delete here because Object.entries()
                // in sendMessage() would enumerate undefined as well.
                delete TabManager.tabs[tabId][frameId];
            }
            TabManager.stateManager.saveState();
        }
        static async cleanState() {
            await TabManager.stateManager.loadState();
            const actualTabs = await queryTabs({});
            const tabIds = Object.keys(TabManager.tabs).map((id) => Number(id));
            const staleTabs = new Set(tabIds);
            actualTabs.forEach((actualTab) => {
                const tabId = actualTab.id;
                if (tabId) {
                    staleTabs.delete(tabId);
                }
            });
            staleTabs.forEach((staleTabId) => {
                if (TabManager.tabs[staleTabId]) {
                    delete TabManager.tabs[staleTabId];
                }
            });
            TabManager.stateManager.saveState();
        }
        static async getTabURL(tab) {
            // It can happen in cases whereby the tab.url is empty.
            // Luckily this only and will only happen on `about:blank`-like pages.
            // Due to this we can safely use `about:blank` as fallback value.
            // In some extraordinary circumstances tab may be undefined.
            return tab && tab.url || 'about:blank';
        }
        static async updateContentScript(options) {
            (await queryTabs({ discarded: false }))
                .filter((tab) => options.runOnProtectedPages || canInjectScript(tab.url))
                .filter((tab) => !TabManager.tabs[tab.id])
                .forEach((tab) => {
                {
                    chrome.tabs.executeScript(tab.id, {
                        runAt: 'document_start',
                        file: '/inject/index.js',
                        allFrames: true,
                        matchAboutBlank: true,
                    });
                }
            });
        }
        static async registerMailDisplayScript() {
            await chrome.messageDisplayScripts.register({
                js: [
                    { file: '/inject/fallback.js' },
                    { file: '/inject/index.js' },
                ],
            });
        }
        // sendMessage will send a tab messages to all active tabs and their frames.
        // If onlyUpdateActiveTab is specified, it will only send a new message to any
        // tab that matches the active tab's hostname. This is to ensure that when a user
        // has multiple tabs of the same website, every tab will receive the new message
        // and not just that tab as Dark Reader currently doesn't have per-tab operations,
        // this should be the expected behavior.
        static async sendMessage(onlyUpdateActiveTab = false) {
            TabManager.timestamp++;
            const activeTabHostname = onlyUpdateActiveTab ? getURLHostOrProtocol(await TabManager.getActiveTabURL()) : null;
            (await queryTabs({ discarded: false }))
                .filter((tab) => Boolean(TabManager.tabs[tab.id]))
                .forEach((tab) => {
                const frames = TabManager.tabs[tab.id];
                Object.entries(frames)
                    .filter(([, { state }]) => state === DocumentState.ACTIVE || state === DocumentState.PASSIVE)
                    .forEach(async ([id, { url, documentId, scriptId, isTop }]) => {
                    const frameId = Number(id);
                    const tabURL = await TabManager.getTabURL(tab);
                    // Check if hostname are equal when we only want to update active tab.
                    if (onlyUpdateActiveTab && getURLHostOrProtocol(tabURL) !== activeTabHostname) {
                        return;
                    }
                    const message = TabManager.getTabMessage(tabURL, url, isTop || false);
                    message.scriptId = scriptId;
                    if (tab.active && isTop) {
                        TabManager.sendDocumentMessage(tab.id, documentId, message, frameId);
                    }
                    else {
                        setTimeout(() => {
                            TabManager.sendDocumentMessage(tab.id, documentId, message, frameId);
                        });
                    }
                    if (TabManager.tabs[tab.id][frameId]) {
                        TabManager.tabs[tab.id][frameId].timestamp = TabManager.timestamp;
                    }
                });
            });
        }
        static canAccessTab(tab) {
            return tab && Boolean(TabManager.tabs[tab.id]) || false;
        }
        static getTabDocumentId(tab) {
            return tab && TabManager.tabs[tab.id] && TabManager.tabs[tab.id][0] && TabManager.tabs[tab.id][0].documentId;
        }
        static isTabDarkThemeDetected(tab) {
            return tab && TabManager.tabs[tab.id] && TabManager.tabs[tab.id][0] && TabManager.tabs[tab.id][0].darkThemeDetected || null;
        }
        static async getActiveTabURL() {
            return TabManager.getTabURL(await getActiveTab());
        }
    }
    TabManager.fileLoader = null;
    TabManager.LOCAL_STORAGE_KEY = 'TabManager-state';

    const proposedHighlights = [];
    const KEY_UI_HIDDEN_HIGHLIGHTS = 'ui-hidden-highlights';
    async function getHiddenHighlights() {
        const options = await readLocalStorage({ [KEY_UI_HIDDEN_HIGHLIGHTS]: [] });
        return options[KEY_UI_HIDDEN_HIGHLIGHTS];
    }
    async function getHighlightsToShow() {
        const hiddenHighlights = await getHiddenHighlights();
        return proposedHighlights.filter((h) => !hiddenHighlights.includes(h));
    }
    async function hideHighlights(keys) {
        const hiddenHighlights = await getHiddenHighlights();
        const update = Array.from(new Set([...hiddenHighlights, ...keys]));
        await writeLocalStorage({ [KEY_UI_HIDDEN_HIGHLIGHTS]: update });
    }
    async function restoreHighlights(keys) {
        const hiddenHighlights = await getHiddenHighlights();
        const update = Array.from(new Set([...hiddenHighlights.filter((h) => !keys.includes(h))]));
        await writeLocalStorage({ [KEY_UI_HIDDEN_HIGHLIGHTS]: update });
    }
    var UIHighlights = {
        getHighlightsToShow,
        hideHighlights,
        restoreHighlights,
    };

    // evalMath is a function that's able to evaluates a mathematical expression and return it's output.
    //
    // Internally it uses the Shunting Yard algorithm. First it produces a reverse polish notation(RPN) stack.
    // Example: 1 + 2 * 3 -> [1, 2, 3, *, +] which with parentheses means 1 (2 3 *) +
    //
    // Then it evaluates the RPN stack and returns the output.
    function evalMath(expression) {
        // Stack where operators & numbers are stored in RPN.
        const rpnStack = [];
        // The working stack where new tokens are pushed.
        const workingStack = [];
        let lastToken;
        // Iterate over the expression.
        for (let i = 0, len = expression.length; i < len; i++) {
            const token = expression[i];
            // Skip if the token is empty or a whitespace.
            if (!token || token === ' ') {
                continue;
            }
            // Is the token a operator?
            if (operators.has(token)) {
                const op = operators.get(token);
                // Go trough the workingstack and determine it's place in the workingStack
                while (workingStack.length) {
                    const currentOp = operators.get(workingStack[0]);
                    if (!currentOp) {
                        break;
                    }
                    // Is the current operation equal or less than the current operation?
                    // Then move that operation to the rpnStack.
                    if (op.lessOrEqualThan(currentOp)) {
                        rpnStack.push(workingStack.shift());
                    }
                    else {
                        break;
                    }
                }
                // Add the operation to the workingStack.
                workingStack.unshift(token);
                // Otherwise was the last token a operator?
            }
            else if (!lastToken || operators.has(lastToken)) {
                rpnStack.push(token);
                // Otherwise just append the result to the last token(e.g. multiple digits numbers).
            }
            else {
                rpnStack[rpnStack.length - 1] += token;
            }
            // Set the last token.
            lastToken = token;
        }
        // Push the working stack on top of the rpnStack.
        rpnStack.push(...workingStack);
        // Now evaluate the rpnStack.
        const stack = [];
        for (let i = 0, len = rpnStack.length; i < len; i++) {
            const op = operators.get(rpnStack[i]);
            if (op) {
                // Get the arguments of for the operation(first two in the stack).
                const args = stack.splice(0, 2);
                // Excute it, because of reverse notation we first pass second item then the first item.
                stack.push(op.exec(args[1], args[0]));
            }
            else {
                // Add the number to the stack.
                stack.unshift(parseFloat(rpnStack[i]));
            }
        }
        return stack[0];
    }
    // Operator class  defines a operator that can be parsed & evaluated by evalMath.
    class Operator {
        constructor(precedence, method) {
            this.precendce = precedence;
            this.execMethod = method;
        }
        exec(left, right) {
            return this.execMethod(left, right);
        }
        lessOrEqualThan(op) {
            return this.precendce <= op.precendce;
        }
    }
    const operators = new Map([
        ['+', new Operator(1, (left, right) => left + right)],
        ['-', new Operator(1, (left, right) => left - right)],
        ['*', new Operator(2, (left, right) => left * right)],
        ['/', new Operator(2, (left, right) => left / right)],
    ]);

    const hslaParseCache = new Map();
    const rgbaParseCache = new Map();
    function parseColorWithCache($color) {
        $color = $color.trim();
        if (rgbaParseCache.has($color)) {
            return rgbaParseCache.get($color);
        }
        // We cannot _really_ parse any color which has the calc() expression,
        // so we try our best to remove those and then parse the value.
        if ($color.includes('calc(')) {
            $color = lowerCalcExpression($color);
        }
        const color = parse($color);
        if (color) {
            rgbaParseCache.set($color, color);
            return color;
        }
        return null;
    }
    function parseToHSLWithCache(color) {
        if (hslaParseCache.has(color)) {
            return hslaParseCache.get(color);
        }
        const rgb = parseColorWithCache(color);
        if (!rgb) {
            return null;
        }
        const hsl = rgbToHSL(rgb);
        hslaParseCache.set(color, hsl);
        return hsl;
    }
    // https://en.wikipedia.org/wiki/HSL_and_HSV
    function hslToRGB({ h, s, l, a = 1 }) {
        if (s === 0) {
            const [r, b, g] = [l, l, l].map((x) => Math.round(x * 255));
            return { r, g, b, a };
        }
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        const [r, g, b] = (h < 60 ? [c, x, 0] :
            h < 120 ? [x, c, 0] :
                h < 180 ? [0, c, x] :
                    h < 240 ? [0, x, c] :
                        h < 300 ? [x, 0, c] :
                            [c, 0, x]).map((n) => Math.round((n + m) * 255));
        return { r, g, b, a };
    }
    // https://en.wikipedia.org/wiki/HSL_and_HSV
    function rgbToHSL({ r: r255, g: g255, b: b255, a = 1 }) {
        const r = r255 / 255;
        const g = g255 / 255;
        const b = b255 / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const c = max - min;
        const l = (max + min) / 2;
        if (c === 0) {
            return { h: 0, s: 0, l, a };
        }
        let h = (max === r ? (((g - b) / c) % 6) :
            max === g ? ((b - r) / c + 2) :
                ((r - g) / c + 4)) * 60;
        if (h < 0) {
            h += 360;
        }
        const s = c / (1 - Math.abs(2 * l - 1));
        return { h, s, l, a };
    }
    function toFixed(n, digits = 0) {
        const fixed = n.toFixed(digits);
        if (digits === 0) {
            return fixed;
        }
        const dot = fixed.indexOf('.');
        if (dot >= 0) {
            const zerosMatch = fixed.match(/0+$/);
            if (zerosMatch) {
                if (zerosMatch.index === dot + 1) {
                    return fixed.substring(0, dot);
                }
                return fixed.substring(0, zerosMatch.index);
            }
        }
        return fixed;
    }
    function rgbToString(rgb) {
        const { r, g, b, a } = rgb;
        if (a != null && a < 1) {
            return `rgba(${toFixed(r)}, ${toFixed(g)}, ${toFixed(b)}, ${toFixed(a, 2)})`;
        }
        return `rgb(${toFixed(r)}, ${toFixed(g)}, ${toFixed(b)})`;
    }
    function rgbToHexString({ r, g, b, a }) {
        return `#${(a != null && a < 1 ? [r, g, b, Math.round(a * 255)] : [r, g, b]).map((x) => {
        return `${x < 16 ? '0' : ''}${x.toString(16)}`;
    }).join('')}`;
    }
    const rgbMatch = /^rgba?\([^\(\)]+\)$/;
    const hslMatch = /^hsla?\([^\(\)]+\)$/;
    const hexMatch = /^#[0-9a-f]+$/i;
    const supportedColorFuncs = [
        'color',
        'color-mix',
        'hwb',
        'lab',
        'lch',
        'oklab',
        'oklch',
    ];
    function parse($color) {
        const c = $color.trim().toLowerCase();
        if (c.includes('(from ')) {
            if (c.indexOf('(from') !== c.lastIndexOf('(from')) {
                return null;
            }
            return domParseColor(c);
        }
        if (c.match(rgbMatch)) {
            if (c.startsWith('rgb(#') || c.startsWith('rgba(#')) {
                if (c.lastIndexOf('rgb') > 0) {
                    return null;
                }
                return domParseColor(c);
            }
            return parseRGB(c);
        }
        if (c.match(hslMatch)) {
            return parseHSL(c);
        }
        if (c.match(hexMatch)) {
            return parseHex(c);
        }
        if (knownColors.has(c)) {
            return getColorByName(c);
        }
        if (systemColors.has(c)) {
            return getSystemColor(c);
        }
        if (c === 'transparent') {
            return { r: 0, g: 0, b: 0, a: 0 };
        }
        if (c.endsWith(')') &&
            supportedColorFuncs.some((fn) => c.startsWith(fn) && c[fn.length] === '(' && c.lastIndexOf(fn) === 0)) {
            return domParseColor(c);
        }
        if (c.startsWith('light-dark(') && c.endsWith(')')) {
            // light-dark([color()], [color()])
            const match = c.match(/^light-dark\(\s*([a-z]+(\(.*\))?),\s*([a-z]+(\(.*\))?)\s*\)$/);
            if (match) {
                const schemeColor = isSystemDarkModeEnabled() ? match[3] : match[1];
                return parse(schemeColor);
            }
        }
        return null;
    }
    function getNumbers($color) {
        const numbers = [];
        let prevPos = 0;
        let isMining = false;
        // Get the first `(`.
        const startIndex = $color.indexOf('(');
        $color = $color.substring(startIndex + 1, $color.length - 1);
        for (let i = 0; i < $color.length; i++) {
            const c = $color[i];
            // Check if `c` is a digit.
            if (c >= '0' && c <= '9' || c === '.' || c === '+' || c === '-') {
                // Enable the mining flag.
                isMining = true;
            }
            else if (isMining && (c === ' ' || c === ',' || c === '/')) {
                // isMining is true and we got a terminating
                // character. So we can push the current number
                // into the array.
                numbers.push($color.substring(prevPos, i));
                // Disable the mining flag.
                isMining = false;
                // Ensure the prevPos is correct.
                prevPos = i + 1;
            }
            else if (!isMining) {
                // Ensure the prevPos is correct.
                prevPos = i + 1;
            }
        }
        // Push the last number.
        if (isMining) {
            numbers.push($color.substring(prevPos, $color.length));
        }
        return numbers;
    }
    function getNumbersFromString(str, range, units) {
        const raw = getNumbers(str);
        const unitsList = Object.entries(units);
        const numbers = raw.map((r) => r.trim()).map((r, i) => {
            let n;
            const unit = unitsList.find(([u]) => r.endsWith(u));
            if (unit) {
                n = parseFloat(r.substring(0, r.length - unit[0].length)) / unit[1] * range[i];
            }
            else {
                n = parseFloat(r);
            }
            if (range[i] > 1) {
                return Math.round(n);
            }
            return n;
        });
        return numbers;
    }
    const rgbRange = [255, 255, 255, 1];
    const rgbUnits = { '%': 100 };
    function parseRGB($rgb) {
        const [r, g, b, a = 1] = getNumbersFromString($rgb, rgbRange, rgbUnits);
        if (r == null || g == null || b == null || a == null) {
            return null;
        }
        return { r, g, b, a };
    }
    const hslRange = [360, 1, 1, 1];
    const hslUnits = { '%': 100, 'deg': 360, 'rad': 2 * Math.PI, 'turn': 1 };
    function parseHSL($hsl) {
        const [h, s, l, a = 1] = getNumbersFromString($hsl, hslRange, hslUnits);
        if (h == null || s == null || l == null || a == null) {
            return null;
        }
        return hslToRGB({ h, s, l, a });
    }
    function parseHex($hex) {
        const h = $hex.substring(1);
        switch (h.length) {
            case 3:
            case 4: {
                const [r, g, b] = [0, 1, 2].map((i) => parseInt(`${h[i]}${h[i]}`, 16));
                const a = h.length === 3 ? 1 : (parseInt(`${h[3]}${h[3]}`, 16) / 255);
                return { r, g, b, a };
            }
            case 6:
            case 8: {
                const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substring(i, i + 2), 16));
                const a = h.length === 6 ? 1 : (parseInt(h.substring(6, 8), 16) / 255);
                return { r, g, b, a };
            }
        }
        return null;
    }
    function getColorByName($color) {
        const n = knownColors.get($color);
        return {
            r: (n >> 16) & 255,
            g: (n >> 8) & 255,
            b: (n >> 0) & 255,
            a: 1,
        };
    }
    function getSystemColor($color) {
        const n = systemColors.get($color);
        return {
            r: (n >> 16) & 255,
            g: (n >> 8) & 255,
            b: (n >> 0) & 255,
            a: 1,
        };
    }
    // lowerCalcExpression is a helper function that tries to remove `calc(...)`
    // expressions from the given string. It can only lower expressions to a certain
    // degree so we can keep this function easy and simple to understand.
    function lowerCalcExpression(color) {
        // searchIndex will be used as searchIndex and as a "cursor" within
        // the calc(...) expression.
        let searchIndex = 0;
        // Replace the content between two indices.
        const replaceBetweenIndices = (start, end, replacement) => {
            color = color.substring(0, start) + replacement + color.substring(end);
        };
        // Run this code until it doesn't find any `calc(...)`.
        while ((searchIndex = color.indexOf('calc(')) !== -1) {
            // Get the parentheses ranges of `calc(...)`.
            const range = getParenthesesRange(color, searchIndex);
            if (!range) {
                break;
            }
            // Get the content between the parentheses.
            let slice = color.slice(range.start + 1, range.end - 1);
            // Does the content include a percentage?
            const includesPercentage = slice.includes('%');
            // Remove all percentages.
            slice = slice.split('%').join('');
            // Pass the content to the evalMath library and round its output.
            const output = Math.round(evalMath(slice));
            // Replace `calc(...)` with the result.
            replaceBetweenIndices(range.start - 4, range.end, output + (includesPercentage ? '%' : ''));
        }
        return color;
    }
    const knownColors = new Map(Object.entries({
        aliceblue: 0xf0f8ff,
        antiquewhite: 0xfaebd7,
        aqua: 0x00ffff,
        aquamarine: 0x7fffd4,
        azure: 0xf0ffff,
        beige: 0xf5f5dc,
        bisque: 0xffe4c4,
        black: 0x000000,
        blanchedalmond: 0xffebcd,
        blue: 0x0000ff,
        blueviolet: 0x8a2be2,
        brown: 0xa52a2a,
        burlywood: 0xdeb887,
        cadetblue: 0x5f9ea0,
        chartreuse: 0x7fff00,
        chocolate: 0xd2691e,
        coral: 0xff7f50,
        cornflowerblue: 0x6495ed,
        cornsilk: 0xfff8dc,
        crimson: 0xdc143c,
        cyan: 0x00ffff,
        darkblue: 0x00008b,
        darkcyan: 0x008b8b,
        darkgoldenrod: 0xb8860b,
        darkgray: 0xa9a9a9,
        darkgrey: 0xa9a9a9,
        darkgreen: 0x006400,
        darkkhaki: 0xbdb76b,
        darkmagenta: 0x8b008b,
        darkolivegreen: 0x556b2f,
        darkorange: 0xff8c00,
        darkorchid: 0x9932cc,
        darkred: 0x8b0000,
        darksalmon: 0xe9967a,
        darkseagreen: 0x8fbc8f,
        darkslateblue: 0x483d8b,
        darkslategray: 0x2f4f4f,
        darkslategrey: 0x2f4f4f,
        darkturquoise: 0x00ced1,
        darkviolet: 0x9400d3,
        deeppink: 0xff1493,
        deepskyblue: 0x00bfff,
        dimgray: 0x696969,
        dimgrey: 0x696969,
        dodgerblue: 0x1e90ff,
        firebrick: 0xb22222,
        floralwhite: 0xfffaf0,
        forestgreen: 0x228b22,
        fuchsia: 0xff00ff,
        gainsboro: 0xdcdcdc,
        ghostwhite: 0xf8f8ff,
        gold: 0xffd700,
        goldenrod: 0xdaa520,
        gray: 0x808080,
        grey: 0x808080,
        green: 0x008000,
        greenyellow: 0xadff2f,
        honeydew: 0xf0fff0,
        hotpink: 0xff69b4,
        indianred: 0xcd5c5c,
        indigo: 0x4b0082,
        ivory: 0xfffff0,
        khaki: 0xf0e68c,
        lavender: 0xe6e6fa,
        lavenderblush: 0xfff0f5,
        lawngreen: 0x7cfc00,
        lemonchiffon: 0xfffacd,
        lightblue: 0xadd8e6,
        lightcoral: 0xf08080,
        lightcyan: 0xe0ffff,
        lightgoldenrodyellow: 0xfafad2,
        lightgray: 0xd3d3d3,
        lightgrey: 0xd3d3d3,
        lightgreen: 0x90ee90,
        lightpink: 0xffb6c1,
        lightsalmon: 0xffa07a,
        lightseagreen: 0x20b2aa,
        lightskyblue: 0x87cefa,
        lightslategray: 0x778899,
        lightslategrey: 0x778899,
        lightsteelblue: 0xb0c4de,
        lightyellow: 0xffffe0,
        lime: 0x00ff00,
        limegreen: 0x32cd32,
        linen: 0xfaf0e6,
        magenta: 0xff00ff,
        maroon: 0x800000,
        mediumaquamarine: 0x66cdaa,
        mediumblue: 0x0000cd,
        mediumorchid: 0xba55d3,
        mediumpurple: 0x9370db,
        mediumseagreen: 0x3cb371,
        mediumslateblue: 0x7b68ee,
        mediumspringgreen: 0x00fa9a,
        mediumturquoise: 0x48d1cc,
        mediumvioletred: 0xc71585,
        midnightblue: 0x191970,
        mintcream: 0xf5fffa,
        mistyrose: 0xffe4e1,
        moccasin: 0xffe4b5,
        navajowhite: 0xffdead,
        navy: 0x000080,
        oldlace: 0xfdf5e6,
        olive: 0x808000,
        olivedrab: 0x6b8e23,
        orange: 0xffa500,
        orangered: 0xff4500,
        orchid: 0xda70d6,
        palegoldenrod: 0xeee8aa,
        palegreen: 0x98fb98,
        paleturquoise: 0xafeeee,
        palevioletred: 0xdb7093,
        papayawhip: 0xffefd5,
        peachpuff: 0xffdab9,
        peru: 0xcd853f,
        pink: 0xffc0cb,
        plum: 0xdda0dd,
        powderblue: 0xb0e0e6,
        purple: 0x800080,
        rebeccapurple: 0x663399,
        red: 0xff0000,
        rosybrown: 0xbc8f8f,
        royalblue: 0x4169e1,
        saddlebrown: 0x8b4513,
        salmon: 0xfa8072,
        sandybrown: 0xf4a460,
        seagreen: 0x2e8b57,
        seashell: 0xfff5ee,
        sienna: 0xa0522d,
        silver: 0xc0c0c0,
        skyblue: 0x87ceeb,
        slateblue: 0x6a5acd,
        slategray: 0x708090,
        slategrey: 0x708090,
        snow: 0xfffafa,
        springgreen: 0x00ff7f,
        steelblue: 0x4682b4,
        tan: 0xd2b48c,
        teal: 0x008080,
        thistle: 0xd8bfd8,
        tomato: 0xff6347,
        turquoise: 0x40e0d0,
        violet: 0xee82ee,
        wheat: 0xf5deb3,
        white: 0xffffff,
        whitesmoke: 0xf5f5f5,
        yellow: 0xffff00,
        yellowgreen: 0x9acd32,
    }));
    const systemColors = new Map(Object.entries({
        ActiveBorder: 0x3b99fc,
        ActiveCaption: 0x000000,
        AppWorkspace: 0xaaaaaa,
        Background: 0x6363ce,
        ButtonFace: 0xffffff,
        ButtonHighlight: 0xe9e9e9,
        ButtonShadow: 0x9fa09f,
        ButtonText: 0x000000,
        CaptionText: 0x000000,
        GrayText: 0x7f7f7f,
        Highlight: 0xb2d7ff,
        HighlightText: 0x000000,
        InactiveBorder: 0xffffff,
        InactiveCaption: 0xffffff,
        InactiveCaptionText: 0x000000,
        InfoBackground: 0xfbfcc5,
        InfoText: 0x000000,
        Menu: 0xf6f6f6,
        MenuText: 0xffffff,
        Scrollbar: 0xaaaaaa,
        ThreeDDarkShadow: 0x000000,
        ThreeDFace: 0xc0c0c0,
        ThreeDHighlight: 0xffffff,
        ThreeDLightShadow: 0xffffff,
        ThreeDShadow: 0x000000,
        Window: 0xececec,
        WindowFrame: 0xaaaaaa,
        WindowText: 0x000000,
        '-webkit-focus-ring-color': 0xe59700,
    }).map(([key, value]) => [key.toLowerCase(), value]));
    let canvas;
    let context;
    function domParseColor($color) {
        if (!context) {
            canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            context = canvas.getContext('2d', { willReadFrequently: true });
        }
        context.fillStyle = $color;
        context.fillRect(0, 0, 1, 1);
        const d = context.getImageData(0, 0, 1, 1).data;
        const color = `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(d[3] / 255).toFixed(2)})`;
        return parseRGB(color);
    }

    const registeredColors = new Map();
    function getRegisteredVariableValue(type, registered) {
        return `var(${registered[type].variable}, ${registered[type].value})`;
    }
    function getRegisteredColor(type, parsed) {
        const hex = rgbToHexString(parsed);
        const registered = registeredColors.get(hex);
        if (registered === null || registered === void 0 ? void 0 : registered[type]) {
            return getRegisteredVariableValue(type, registered);
        }
        return null;
    }
    function registerColor(type, parsed, value) {
        var _a;
        const hex = rgbToHexString(parsed);
        let registered;
        if (registeredColors.has(hex)) {
            registered = registeredColors.get(hex);
        }
        else {
            const parsed = parseColorWithCache(hex);
            registered = { parsed };
            registeredColors.set(hex, registered);
        }
        const variable = `--darkreader-${type}-${hex.replace('#', '')}`;
        registered[type] = { variable, value };
        if ((_a = void 0 ) === null || _a === void 0 ? void 0 : _a.style) {
            (void 0 ).style.setProperty(variable, value);
        }
        return getRegisteredVariableValue(type, registered);
    }

    function getBgPole(theme) {
        const isDarkScheme = theme.mode === 1;
        const prop = isDarkScheme ? 'darkSchemeBackgroundColor' : 'lightSchemeBackgroundColor';
        return theme[prop];
    }
    function getFgPole(theme) {
        const isDarkScheme = theme.mode === 1;
        const prop = isDarkScheme ? 'darkSchemeTextColor' : 'lightSchemeTextColor';
        return theme[prop];
    }
    const colorModificationCache = new Map();
    const rgbCacheKeys = ['r', 'g', 'b', 'a'];
    const themeCacheKeys = [
        'mode',
        'brightness',
        'contrast',
        'grayscale',
        'sepia',
        'darkSchemeBackgroundColor',
        'darkSchemeTextColor',
        'lightSchemeBackgroundColor',
        'lightSchemeTextColor',
    ];
    function getCacheId(rgb, theme) {
        let resultId = '';
        rgbCacheKeys.forEach((key) => {
            resultId += `${rgb[key]};`;
        });
        themeCacheKeys.forEach((key) => {
            resultId += `${theme[key]};`;
        });
        return resultId;
    }
    function modifyColorWithCache(rgb, theme, modifyHSL, poleColor, anotherPoleColor) {
        let fnCache;
        if (colorModificationCache.has(modifyHSL)) {
            fnCache = colorModificationCache.get(modifyHSL);
        }
        else {
            fnCache = new Map();
            colorModificationCache.set(modifyHSL, fnCache);
        }
        const id = getCacheId(rgb, theme);
        if (fnCache.has(id)) {
            return fnCache.get(id);
        }
        const hsl = rgbToHSL(rgb);
        const pole = poleColor == null ? null : parseToHSLWithCache(poleColor);
        const anotherPole = anotherPoleColor == null ? null : parseToHSLWithCache(anotherPoleColor);
        const modified = modifyHSL(hsl, pole, anotherPole);
        const { r, g, b, a } = hslToRGB(modified);
        const matrix = createFilterMatrix({ ...theme, mode: 0 });
        const [rf, gf, bf] = applyColorMatrix([r, g, b], matrix);
        const color = (a === 1 ?
            rgbToHexString({ r: rf, g: gf, b: bf }) :
            rgbToString({ r: rf, g: gf, b: bf, a }));
        fnCache.set(id, color);
        return color;
    }
    function modifyAndRegisterColor(type, rgb, theme, modifier) {
        const registered = getRegisteredColor(type, rgb);
        if (registered) {
            return registered;
        }
        const value = modifier(rgb, theme);
        return registerColor(type, rgb, value);
    }
    function modifyLightSchemeColor(rgb, theme) {
        const poleBg = getBgPole(theme);
        const poleFg = getFgPole(theme);
        return modifyColorWithCache(rgb, theme, modifyLightModeHSL, poleFg, poleBg);
    }
    function modifyLightModeHSL({ h, s, l, a }, poleFg, poleBg) {
        const isDark = l < 0.5;
        let isNeutral;
        if (isDark) {
            isNeutral = l < 0.2 || s < 0.12;
        }
        else {
            const isBlue = h > 200 && h < 280;
            isNeutral = s < 0.24 || (l > 0.8 && isBlue);
        }
        let hx = h;
        let sx = s;
        if (isNeutral) {
            if (isDark) {
                hx = poleFg.h;
                sx = poleFg.s;
            }
            else {
                hx = poleBg.h;
                sx = poleBg.s;
            }
        }
        const lx = scale(l, 0, 1, poleFg.l, poleBg.l);
        return { h: hx, s: sx, l: lx, a };
    }
    const MAX_BG_LIGHTNESS = 0.4;
    function modifyBgHSL({ h, s, l, a }, pole) {
        const isDark = l < 0.5;
        const isBlue = h > 200 && h < 280;
        const isNeutral = s < 0.12 || (l > 0.8 && isBlue);
        if (isDark) {
            const lx = scale(l, 0, 0.5, 0, MAX_BG_LIGHTNESS);
            if (isNeutral) {
                const hx = pole.h;
                const sx = pole.s;
                return { h: hx, s: sx, l: lx, a };
            }
            return { h, s, l: lx, a };
        }
        let lx = scale(l, 0.5, 1, MAX_BG_LIGHTNESS, pole.l);
        if (isNeutral) {
            const hx = pole.h;
            const sx = pole.s;
            return { h: hx, s: sx, l: lx, a };
        }
        let hx = h;
        const isYellow = h > 60 && h < 180;
        if (isYellow) {
            const isCloserToGreen = h > 120;
            if (isCloserToGreen) {
                hx = scale(h, 120, 180, 135, 180);
            }
            else {
                hx = scale(h, 60, 120, 60, 105);
            }
        }
        // Lower the lightness, if the resulting
        // hue is in lower yellow spectrum.
        if (hx > 40 && hx < 80) {
            lx *= 0.75;
        }
        return { h: hx, s, l: lx, a };
    }
    function _modifyBackgroundColor(rgb, theme) {
        if (theme.mode === 0) {
            return modifyLightSchemeColor(rgb, theme);
        }
        const pole = getBgPole(theme);
        return modifyColorWithCache(rgb, theme, modifyBgHSL, pole);
    }
    function modifyBackgroundColor(rgb, theme, shouldRegisterColorVariable = true) {
        if (!shouldRegisterColorVariable) {
            return _modifyBackgroundColor(rgb, theme);
        }
        return modifyAndRegisterColor('background', rgb, theme, _modifyBackgroundColor);
    }
    const MIN_FG_LIGHTNESS = 0.55;
    function modifyBlueFgHue(hue) {
        return scale(hue, 205, 245, 205, 220);
    }
    function modifyFgHSL({ h, s, l, a }, pole) {
        const isLight = l > 0.5;
        const isNeutral = l < 0.2 || s < 0.24;
        const isBlue = !isNeutral && h > 205 && h < 245;
        if (isLight) {
            const lx = scale(l, 0.5, 1, MIN_FG_LIGHTNESS, pole.l);
            if (isNeutral) {
                const hx = pole.h;
                const sx = pole.s;
                return { h: hx, s: sx, l: lx, a };
            }
            let hx = h;
            if (isBlue) {
                hx = modifyBlueFgHue(h);
            }
            return { h: hx, s, l: lx, a };
        }
        if (isNeutral) {
            const hx = pole.h;
            const sx = pole.s;
            const lx = scale(l, 0, 0.5, pole.l, MIN_FG_LIGHTNESS);
            return { h: hx, s: sx, l: lx, a };
        }
        let hx = h;
        let lx;
        if (isBlue) {
            hx = modifyBlueFgHue(h);
            lx = scale(l, 0, 0.5, pole.l, Math.min(1, MIN_FG_LIGHTNESS + 0.05));
        }
        else {
            lx = scale(l, 0, 0.5, pole.l, MIN_FG_LIGHTNESS);
        }
        return { h: hx, s, l: lx, a };
    }
    function _modifyForegroundColor(rgb, theme) {
        if (theme.mode === 0) {
            return modifyLightSchemeColor(rgb, theme);
        }
        const pole = getFgPole(theme);
        return modifyColorWithCache(rgb, theme, modifyFgHSL, pole);
    }
    function modifyForegroundColor(rgb, theme, shouldRegisterColorVariable = true) {
        if (!shouldRegisterColorVariable) {
            return _modifyForegroundColor(rgb, theme);
        }
        return modifyAndRegisterColor('text', rgb, theme, _modifyForegroundColor);
    }
    function modifyBorderHSL({ h, s, l, a }, poleFg, poleBg) {
        const isDark = l < 0.5;
        const isNeutral = l < 0.2 || s < 0.24;
        let hx = h;
        let sx = s;
        if (isNeutral) {
            if (isDark) {
                hx = poleFg.h;
                sx = poleFg.s;
            }
            else {
                hx = poleBg.h;
                sx = poleBg.s;
            }
        }
        const lx = scale(l, 0, 1, 0.5, 0.2);
        return { h: hx, s: sx, l: lx, a };
    }
    function _modifyBorderColor(rgb, theme) {
        if (theme.mode === 0) {
            return modifyLightSchemeColor(rgb, theme);
        }
        const poleFg = getFgPole(theme);
        const poleBg = getBgPole(theme);
        return modifyColorWithCache(rgb, theme, modifyBorderHSL, poleFg, poleBg);
    }
    function modifyBorderColor(rgb, theme, shouldRegisterColorVariable = true) {
        if (!shouldRegisterColorVariable) {
            return _modifyBorderColor(rgb, theme);
        }
        return modifyAndRegisterColor('border', rgb, theme, _modifyBorderColor);
    }

    const themeColorTypes = {
        accentcolor: 'bg',
        button_background_active: 'text',
        button_background_hover: 'text',
        frame: 'bg',
        icons: 'text',
        icons_attention: 'text',
        ntp_background: 'bg',
        ntp_text: 'text',
        popup: 'bg',
        popup_border: 'bg',
        popup_highlight: 'bg',
        popup_highlight_text: 'text',
        popup_text: 'text',
        sidebar: 'bg',
        sidebar_border: 'border',
        sidebar_text: 'text',
        tab_background_text: 'text',
        tab_line: 'bg',
        tab_loading: 'bg',
        tab_selected: 'bg',
        textcolor: 'text',
        toolbar: 'bg',
        toolbar_bottom_separator: 'border',
        toolbar_field: 'bg',
        toolbar_field_border: 'border',
        toolbar_field_border_focus: 'border',
        toolbar_field_focus: 'bg',
        toolbar_field_separator: 'border',
        toolbar_field_text: 'text',
        toolbar_field_text_focus: 'text',
        toolbar_text: 'text',
        toolbar_top_separator: 'border',
        toolbar_vertical_separator: 'border',
    };
    const $colors = {
        // 'accentcolor' is the deprecated predecessor of 'frame'.
        // https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/theme#colors
        accentcolor: '#111111',
        frame: '#111111',
        ntp_background: 'white',
        ntp_text: 'black',
        popup: '#cccccc',
        popup_text: 'black',
        sidebar: '#cccccc',
        sidebar_border: '#333',
        sidebar_text: 'black',
        tab_background_text: 'white',
        tab_loading: '#23aeff',
        // 'textcolor' is the predecessor of 'tab_background_text'.
        // https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/theme#colors
        textcolor: 'white',
        toolbar: '#707070',
        toolbar_field: 'lightgray',
        toolbar_field_text: 'black',
    };
    function setWindowTheme(theme) {
        const colors = Object.entries($colors).reduce((obj, [key, value]) => {
            const type = themeColorTypes[key];
            const modify = {
                'bg': modifyBackgroundColor,
                'text': modifyForegroundColor,
                'border': modifyBorderColor,
            }[type];
            const rgb = parseColorWithCache(value);
            const modified = modify(rgb, theme, false);
            obj[key] = modified;
            return obj;
        }, {});
        if (typeof browser !== 'undefined' && browser.theme && browser.theme.update) {
            browser.theme.update({ colors });
        }
    }
    function resetWindowTheme() {
        if (typeof browser !== 'undefined' && browser.theme && browser.theme.reset) {
            // BUG: resets browser theme to entire
            // https://bugzilla.mozilla.org/show_bug.cgi?id=1415267
            browser.theme.reset();
        }
    }

    var _a;
    class Extension {
        // This sync initializer needs to run on every BG restart before anything else can happen
        static init() {
            if (_a.initialized) {
                return;
            }
            _a.initialized = true;
            DevTools.init(_a.onSettingsChanged);
            Messenger.init(_a.getMessengerAdapter());
            TabManager.init({
                getConnectionMessage: _a.getConnectionMessage,
                getTabMessage: _a.getTabMessage,
                onColorSchemeChange: _a.onColorSchemeChange,
            });
            _a.startBarrier = new PromiseBarrier();
            _a.stateManager = new StateManager(_a.LOCAL_STORAGE_KEY, _a, {
                autoState: '',
                wasEnabledOnLastCheck: null,
                registeredContextMenus: null,
            }, logWarn);
            chrome.alarms.onAlarm.addListener(_a.alarmListener);
            if (chrome.commands) {
                // Firefox Android does not support chrome.commands
                {
                    chrome.commands.onCommand.addListener(async (command, tab) => _a.onCommand(command, tab && tab.id || null, 0, null));
                }
            }
            if (chrome.permissions.onRemoved) {
                chrome.permissions.onRemoved.addListener((permissions) => {
                    var _b;
                    // As far as we know, this code is never actually run because there
                    // is no browser UI for removing 'contextMenus' permission.
                    // This code exists for future-proofing in case browsers ever add such UI.
                    if (!((_b = permissions === null || permissions === void 0 ? void 0 : permissions.permissions) === null || _b === void 0 ? void 0 : _b.includes('contextMenus'))) {
                        _a.registeredContextMenus = false;
                    }
                });
            }
        }
        static async MV3syncSystemColorStateManager(isDark) {
            {
                return;
            }
        }
        static isExtensionSwitchedOn() {
            return (_a.autoState === 'turn-on' ||
                _a.autoState === 'scheme-dark' ||
                _a.autoState === 'scheme-light' ||
                (_a.autoState === '' && UserStorage.settings.enabled));
        }
        static updateAutoState() {
            const { mode, behavior, enabled } = UserStorage.settings.automation;
            let isAutoDark;
            let nextCheck;
            switch (mode) {
                case AutomationMode.TIME: {
                    const { time } = UserStorage.settings;
                    isAutoDark = isInTimeIntervalLocal(time.activation, time.deactivation);
                    nextCheck = nextTimeInterval(time.activation, time.deactivation);
                    break;
                }
                case AutomationMode.SYSTEM:
                    isAutoDark = _a.wasLastColorSchemeDark === null
                        ? isSystemDarkModeEnabled()
                        : _a.wasLastColorSchemeDark;
                    break;
                case AutomationMode.LOCATION: {
                    const { latitude, longitude } = UserStorage.settings.location;
                    if (latitude != null && longitude != null) {
                        isAutoDark = isNightAtLocation(latitude, longitude);
                        nextCheck = nextTimeChangeAtLocation(latitude, longitude);
                    }
                    break;
                }
                case AutomationMode.NONE:
                    break;
            }
            let state = '';
            if (enabled) {
                if (behavior === 'OnOff') {
                    state = isAutoDark ? 'turn-on' : 'turn-off';
                }
                else if (behavior === 'Scheme') {
                    state = isAutoDark ? 'scheme-dark' : 'scheme-light';
                }
            }
            _a.autoState = state;
            if (nextCheck) {
                if (nextCheck < Date.now()) {
                    logWarn(`Alarm is set in the past: ${nextCheck}. The time is: ${new Date()}. ISO: ${(new Date()).toISOString()}`);
                }
                else {
                    chrome.alarms.create(_a.ALARM_NAME, { when: nextCheck });
                }
            }
        }
        static runWakeDetector() {
            const WAKE_CHECK_INTERVAL = getDuration({ minutes: 1 });
            const WAKE_CHECK_INTERVAL_ERROR = getDuration({ seconds: 10 });
            if (this.wakeInterval >= 0) {
                clearInterval(this.wakeInterval);
            }
            let lastRun = Date.now();
            this.wakeInterval = setInterval(() => {
                const now = Date.now();
                if (now - lastRun > WAKE_CHECK_INTERVAL + WAKE_CHECK_INTERVAL_ERROR) {
                    _a.handleAutomationCheck();
                }
                lastRun = now;
            }, WAKE_CHECK_INTERVAL);
        }
        static async start() {
            _a.init();
            await TabManager.cleanState();
            await Promise.all([
                ConfigManager.load({ local: true }),
                _a.MV3syncSystemColorStateManager(null),
                UserStorage.loadSettings(),
            ]);
            if (UserStorage.settings.enableContextMenus && !_a.registeredContextMenus) {
                chrome.permissions.contains({ permissions: ['contextMenus'] }, (permitted) => {
                    if (permitted) {
                        _a.registerContextMenus();
                    }
                    else {
                        logWarn('User has enabled context menus, but did not provide permission.');
                    }
                });
            }
            if (UserStorage.settings.syncSitesFixes) {
                await ConfigManager.load({ local: false });
            }
            _a.updateAutoState();
            _a.runWakeDetector();
            _a.onAppToggle();
            logInfo('loaded', UserStorage.settings);
            {
                TabManager.updateContentScript({ runOnProtectedPages: UserStorage.settings.enableForProtectedPages });
            }
            UserStorage.settings.fetchNews && Newsmaker.subscribe();
            _a.startBarrier.resolve();
        }
        static getMessengerAdapter() {
            return {
                collect: async () => {
                    return await _a.collectData();
                },
                collectDevToolsData: async () => {
                    return await _a.collectDevToolsData();
                },
                changeSettings: _a.changeSettings,
                setTheme: _a.setTheme,
                toggleActiveTab: _a.toggleActiveTab,
                markNewsAsRead: Newsmaker.markAsRead,
                markNewsAsDisplayed: Newsmaker.markAsDisplayed,
                loadConfig: ConfigManager.load,
                applyDevDynamicThemeFixes: DevTools.applyDynamicThemeFixes,
                resetDevDynamicThemeFixes: DevTools.resetDynamicThemeFixes,
                applyDevInversionFixes: DevTools.applyInversionFixes,
                resetDevInversionFixes: DevTools.resetInversionFixes,
                applyDevStaticThemes: DevTools.applyStaticThemes,
                resetDevStaticThemes: DevTools.resetStaticThemes,
                startActivation: _a.startActivation,
                resetActivation: _a.resetActivation,
                hideHighlights: UIHighlights.hideHighlights,
            };
        }
        static registerContextMenus() {
            chrome.contextMenus.onClicked.addListener(async ({ menuItemId, frameId, frameUrl, pageUrl }, tab) => _a.onCommand(menuItemId, tab && tab.id || null, frameId || null, frameUrl || pageUrl || null));
            chrome.contextMenus.removeAll(() => {
                _a.registeredContextMenus = false;
                chrome.contextMenus.create({
                    id: 'DarkReader-top',
                    title: 'Darkyy',
                }, () => {
                    if (chrome.runtime.lastError) {
                        // Failed to create the context menu
                        return;
                    }
                    const msgToggle = chrome.i18n.getMessage('toggle_extension');
                    const msgAddSite = chrome.i18n.getMessage('toggle_current_site');
                    const msgSwitchEngine = chrome.i18n.getMessage('theme_generation_mode');
                    chrome.contextMenus.create({
                        id: 'toggle',
                        parentId: 'DarkReader-top',
                        title: msgToggle || 'Toggle everywhere',
                    });
                    chrome.contextMenus.create({
                        id: 'addSite',
                        parentId: 'DarkReader-top',
                        title: msgAddSite || 'Toggle for current site',
                    });
                    chrome.contextMenus.create({
                        id: 'switchEngine',
                        parentId: 'DarkReader-top',
                        title: msgSwitchEngine || 'Switch engine',
                    });
                    _a.registeredContextMenus = true;
                });
            });
        }
        static async getShortcuts() {
            const commands = await getCommands();
            return commands.reduce((map, cmd) => Object.assign(map, { [cmd.name]: cmd.shortcut }), {});
        }
        static async collectData() {
            await _a.loadData();
            const [news, shortcuts, activeTab, isAllowedFileSchemeAccess, uiHighlights,] = await Promise.all([
                Newsmaker.getLatest(),
                _a.getShortcuts(),
                _a.getActiveTabInfo(),
                new Promise((r) => chrome.extension.isAllowedFileSchemeAccess(r)),
                UIHighlights.getHighlightsToShow(),
            ]);
            return {
                isEnabled: _a.isExtensionSwitchedOn(),
                isReady: true,
                isAllowedFileSchemeAccess,
                settings: UserStorage.settings,
                news,
                shortcuts,
                colorScheme: ConfigManager.COLOR_SCHEMES_RAW,
                forcedScheme: _a.autoState === 'scheme-dark' ? 'dark' : _a.autoState === 'scheme-light' ? 'light' : null,
                activeTab,
                uiHighlights,
            };
        }
        static async collectDevToolsData() {
            const [dynamicFixesText, filterFixesText, staticThemesText,] = await Promise.all([
                DevTools.getDynamicThemeFixesText(),
                DevTools.getInversionFixesText(),
                DevTools.getStaticThemesText(),
            ]);
            return {
                dynamicFixesText,
                filterFixesText,
                staticThemesText,
            };
        }
        static async getActiveTabInfo() {
            await _a.loadData();
            const tab = await getActiveTab();
            const url = await TabManager.getTabURL(tab);
            const { isInDarkList, isProtected } = _a.getTabInfo(url);
            const isInjected = TabManager.canAccessTab(tab);
            const documentId = TabManager.getTabDocumentId(tab);
            let isDarkThemeDetected = null;
            if (UserStorage.settings.detectDarkTheme) {
                isDarkThemeDetected = TabManager.isTabDarkThemeDetected(tab);
            }
            const id = tab && tab.id || null;
            return {
                id,
                documentId,
                url,
                isInDarkList,
                isProtected,
                isInjected,
                isDarkThemeDetected,
            };
        }
        static async getConnectionMessage(tabURL, url, isTopFrame, topFrameHasDarkTheme) {
            await _a.loadData();
            return _a.getTabMessage(tabURL, url, isTopFrame, topFrameHasDarkTheme);
        }
        static async loadData() {
            _a.init();
            await Promise.all([
                _a.stateManager.loadState(),
                UserStorage.loadSettings(),
            ]);
        }
        static async changeSettings($settings, onlyUpdateActiveTab = false) {
            const promises = [];
            const prev = { ...UserStorage.settings };
            UserStorage.set($settings);
            if ((prev.enabled !== UserStorage.settings.enabled) ||
                (prev.automation.enabled !== UserStorage.settings.automation.enabled) ||
                (prev.automation.mode !== UserStorage.settings.automation.mode) ||
                (prev.automation.behavior !== UserStorage.settings.automation.behavior) ||
                (prev.time.activation !== UserStorage.settings.time.activation) ||
                (prev.time.deactivation !== UserStorage.settings.time.deactivation) ||
                (prev.location.latitude !== UserStorage.settings.location.latitude) ||
                (prev.location.longitude !== UserStorage.settings.location.longitude)) {
                _a.updateAutoState();
                _a.onAppToggle();
            }
            if (prev.syncSettings !== UserStorage.settings.syncSettings) {
                const promise = UserStorage.saveSyncSetting(UserStorage.settings.syncSettings);
                promises.push(promise);
            }
            if (_a.isExtensionSwitchedOn() && $settings.changeBrowserTheme != null && prev.changeBrowserTheme !== $settings.changeBrowserTheme) {
                if ($settings.changeBrowserTheme) {
                    setWindowTheme(UserStorage.settings.theme);
                }
                else {
                    resetWindowTheme();
                }
            }
            if (prev.fetchNews !== UserStorage.settings.fetchNews) {
                UserStorage.settings.fetchNews ? Newsmaker.subscribe() : Newsmaker.unSubscribe();
            }
            if (prev.enableContextMenus !== UserStorage.settings.enableContextMenus) {
                if (UserStorage.settings.enableContextMenus) {
                    _a.registerContextMenus();
                }
                else {
                    chrome.contextMenus.removeAll();
                }
            }
            const promise = _a.onSettingsChanged(onlyUpdateActiveTab);
            promises.push(promise);
            await Promise.all(promises);
        }
        static setTheme($theme) {
            UserStorage.set({ theme: { ...UserStorage.settings.theme, ...$theme } });
            if (_a.isExtensionSwitchedOn() && UserStorage.settings.changeBrowserTheme) {
                setWindowTheme(UserStorage.settings.theme);
            }
            _a.onSettingsChanged();
        }
        static async reportChanges() {
            const info = await _a.collectData();
            Messenger.reportChanges(info);
        }
        static async toggleActiveTab() {
            const settings = UserStorage.settings;
            const tab = await _a.getActiveTabInfo();
            if (!tab) {
                return;
            }
            const { url } = tab;
            const isInDarkList = ConfigManager.isURLInDarkList(url);
            const host = getURLHostOrProtocol(url);
            function getToggledList(sourceList) {
                const list = sourceList.slice();
                let index = list.indexOf(host);
                if (index < 0 && host.startsWith('www.')) {
                    const noWwwHost = host.substring(4);
                    index = list.indexOf(noWwwHost);
                }
                if (index < 0) {
                    list.push(host);
                }
                else {
                    list.splice(index, 1);
                }
                return list;
            }
            const darkThemeDetected = settings.enabledByDefault && settings.detectDarkTheme && tab.isDarkThemeDetected;
            if (!settings.enabledByDefault || isInDarkList || darkThemeDetected) {
                const toggledList = getToggledList(settings.enabledFor);
                _a.changeSettings({ enabledFor: toggledList }, true);
                return;
            }
            if (settings.enabledByDefault && settings.enabledFor.includes(host)) {
                const enabledFor = getToggledList(settings.enabledFor);
                const disabledFor = getToggledList(settings.disabledFor);
                _a.changeSettings({ enabledFor, disabledFor }, true);
                return;
            }
            const toggledList = getToggledList(settings.disabledFor);
            _a.changeSettings({ disabledFor: toggledList }, true);
        }
        //------------------------------------
        //
        //       Handle config changes
        //
        static onAppToggle() {
            if (_a.isExtensionSwitchedOn()) {
                IconManager.setIcon({ isActive: true, colorScheme: UserStorage.settings.theme.mode ? 'dark' : 'light' });
            }
            else {
                IconManager.setIcon({ isActive: false, colorScheme: UserStorage.settings.theme.mode ? 'dark' : 'light' });
            }
            if (UserStorage.settings.changeBrowserTheme) {
                if (_a.isExtensionSwitchedOn() && _a.autoState !== 'scheme-light') {
                    setWindowTheme(UserStorage.settings.theme);
                }
                else {
                    resetWindowTheme();
                }
            }
        }
        static async onSettingsChanged(onlyUpdateActiveTab = false) {
            await _a.loadData();
            _a.wasEnabledOnLastCheck = _a.isExtensionSwitchedOn();
            TabManager.sendMessage(onlyUpdateActiveTab);
            _a.saveUserSettings();
            _a.reportChanges();
            IconManager.setIcon({ colorScheme: UserStorage.settings.theme.mode ? 'dark' : 'light' });
            _a.stateManager.saveState();
        }
        static async startActivation(email, key) {
            const delay = 2000 + Math.round(Math.random() * 2000);
            const checkEmail = (email) => email && email.trim().includes('@');
            const checkKey = (key) => key.replaceAll('-', '').length === 25 && key.toLocaleLowerCase().startsWith('dr') && key.replaceAll('-', '').match(/^[0-9a-z]{25}$/i);
            setTimeout(async () => {
                await writeLocalStorage({ activationEmail: email, activationKey: key });
                if (checkEmail(email) && checkKey(key)) {
                    await UIHighlights.hideHighlights(['anniversary']);
                }
                _a.reportChanges();
            }, delay);
        }
        static async resetActivation() {
            await removeLocalStorage(['activationEmail', 'activationKey']);
            await UIHighlights.restoreHighlights(['anniversary']);
            _a.reportChanges();
        }
        //----------------------
        //
        // Add/remove css to tab
        //
        //----------------------
        static getTabInfo(tabURL) {
            const isInDarkList = ConfigManager.isURLInDarkList(tabURL);
            const isProtected = !canInjectScript(tabURL);
            return {
                isInDarkList,
                isProtected,
            };
        }
        //-------------------------------------
        //          User settings
        static async saveUserSettings() {
            await UserStorage.saveSettings();
            logInfo('saved', UserStorage.settings);
        }
    }
    _a = Extension;
    Extension.autoState = '';
    Extension.wasEnabledOnLastCheck = null;
    Extension.registeredContextMenus = null;
    /**
     * This value is used for two purposes:
     *  - to bypass Firefox bug
     *  - to filter out excessive Extension.onColorSchemeChange() invocations
     */
    Extension.wasLastColorSchemeDark = null;
    Extension.startBarrier = null;
    Extension.stateManager = null;
    Extension.ALARM_NAME = 'auto-time-alarm';
    Extension.LOCAL_STORAGE_KEY = 'Extension-state';
    // Store system color theme
    Extension.SYSTEM_COLOR_LOCAL_STORAGE_KEY = 'system-color-state';
    // Record whether Extension.init() already ran since the last GB start
    Extension.initialized = false;
    Extension.isFirstLoad = false;
    Extension.alarmListener = (alarm) => {
        if (alarm.name === _a.ALARM_NAME) {
            _a.loadData().then(() => _a.handleAutomationCheck());
        }
    };
    Extension.wakeInterval = -1;
    Extension.onCommandInternal = async (command, tabId, frameId, frameURL) => {
        if (_a.startBarrier.isPending()) {
            await _a.startBarrier.entry();
        }
        _a.stateManager.loadState();
        switch (command) {
            case 'toggle':
                logInfo('Toggle command entered');
                _a.changeSettings({
                    enabled: !_a.isExtensionSwitchedOn(),
                    automation: { ...UserStorage.settings.automation, ...{ enabled: false } },
                });
                break;
            case 'addSite': {
                logInfo('Add Site command entered');
                async function scriptPDF(tabId, frameId) {
                    // We can not detect PDF if we do not know where we are looking for it
                    if (!(Number.isInteger(tabId) && Number.isInteger(frameId))) {
                        return false;
                    }
                    function detectPDF() {
                        if (document.body.childElementCount !== 1) {
                            return false;
                        }
                        const { nodeName, type } = document.body.childNodes[0];
                        return nodeName === 'EMBED' && type === 'application/pdf';
                    }
                    {
                        return new Promise((resolve) => chrome.tabs.executeScript(tabId, {
                            frameId,
                            code: `(${detectPDF.toString()})()`,
                        }, (results) => resolve(results === null || results === void 0 ? void 0 : results[0])));
                    }
                }
                const pdf = async () => isPDF(frameURL || await TabManager.getActiveTabURL());
                if ((await scriptPDF(tabId, frameId)) || await pdf()) {
                    _a.changeSettings({ enableForPDF: !UserStorage.settings.enableForPDF });
                }
                else {
                    _a.toggleActiveTab();
                }
                break;
            }
            case 'switchEngine': {
                logInfo('Switch Engine command entered');
                const engines = Object.values(ThemeEngine);
                const index = engines.indexOf(UserStorage.settings.theme.engine);
                const next = engines[(index + 1) % engines.length];
                _a.setTheme({ engine: next });
                break;
            }
        }
    };
    // 75 is small enough to not notice it, and still catches when someone
    // is holding down a certain shortcut.
    Extension.onCommand = debounce(75, _a.onCommandInternal);
    Extension.onColorSchemeChange = async (isDark) => {
        if (_a.wasLastColorSchemeDark === isDark) {
            // If color scheme was already correct, we do not need to do anything
            return;
        }
        _a.wasLastColorSchemeDark = isDark;
        _a.MV3syncSystemColorStateManager(isDark);
        await _a.loadData();
        if (UserStorage.settings.automation.mode !== AutomationMode.SYSTEM) {
            return;
        }
        _a.handleAutomationCheck();
    };
    Extension.handleAutomationCheck = () => {
        _a.updateAutoState();
        const isSwitchedOn = _a.isExtensionSwitchedOn();
        if (_a.wasEnabledOnLastCheck === null ||
            _a.wasEnabledOnLastCheck !== isSwitchedOn ||
            _a.autoState === 'scheme-dark' ||
            _a.autoState === 'scheme-light') {
            _a.wasEnabledOnLastCheck = isSwitchedOn;
            _a.onAppToggle();
            TabManager.sendMessage();
            _a.reportChanges();
            _a.stateManager.saveState();
        }
    };
    Extension.getTabMessage = (tabURL, url, isTopFrame, topFrameHasDarkTheme) => {
        const settings = UserStorage.settings;
        const tabInfo = _a.getTabInfo(tabURL);
        if (_a.isExtensionSwitchedOn() && isURLEnabled(tabURL, settings, tabInfo) && !topFrameHasDarkTheme) {
            const custom = settings.customThemes.find(({ url: urlList }) => isURLInList(tabURL, urlList));
            const preset = custom ? null : settings.presets.find(({ urls }) => isURLInList(tabURL, urls));
            let theme = custom ? custom.theme : preset ? preset.theme : settings.theme;
            if (_a.autoState === 'scheme-dark' || _a.autoState === 'scheme-light') {
                const mode = _a.autoState === 'scheme-dark' ? 1 : 0;
                theme = { ...theme, mode };
            }
            const detectorHints = settings.detectDarkTheme ? getDetectorHintsFor(url, ConfigManager.DETECTOR_HINTS_RAW, ConfigManager.DETECTOR_HINTS_INDEX) : null;
            const detectDarkTheme = (settings.detectDarkTheme &&
                (isTopFrame || (detectorHints === null || detectorHints === void 0 ? void 0 : detectorHints.some((h) => h.iframe))) &&
                !isURLInList(tabURL, settings.enabledFor) &&
                !isPDF(tabURL));
            logInfo(`Creating CSS for url: ${url}`);
            logInfo(`Custom theme ${custom ? 'was found' : 'was not found'}, Preset theme ${preset ? 'was found' : 'was not found'}
            The theme(${custom ? 'custom' : preset ? 'preset' : 'global'} settings) used is: ${JSON.stringify(theme)}`);
            switch (theme.engine) {
                case ThemeEngine.cssFilter: {
                    return {
                        type: MessageTypeBGtoCS.ADD_CSS_FILTER,
                        data: {
                            css: createCSSFilterStyleSheet(theme, url, isTopFrame, ConfigManager.INVERSION_FIXES_RAW, ConfigManager.INVERSION_FIXES_INDEX),
                            detectDarkTheme,
                            detectorHints,
                            theme,
                        },
                    };
                }
                case ThemeEngine.svgFilter: {
                    return {
                        type: MessageTypeBGtoCS.ADD_SVG_FILTER,
                        data: {
                            css: createSVGFilterStylesheet(theme, url, isTopFrame, ConfigManager.INVERSION_FIXES_RAW, ConfigManager.INVERSION_FIXES_INDEX),
                            svgMatrix: getSVGFilterMatrixValue(theme),
                            svgReverseMatrix: getSVGReverseFilterMatrixValue(),
                            detectDarkTheme,
                            detectorHints,
                            theme,
                        },
                    };
                }
                case ThemeEngine.staticTheme: {
                    return {
                        type: MessageTypeBGtoCS.ADD_STATIC_THEME,
                        data: {
                            css: theme.stylesheet && theme.stylesheet.trim() ?
                                theme.stylesheet :
                                createStaticStylesheet(theme, url, isTopFrame, ConfigManager.STATIC_THEMES_RAW, ConfigManager.STATIC_THEMES_INDEX),
                            detectDarkTheme: settings.detectDarkTheme,
                            detectorHints,
                            theme,
                        },
                    };
                }
                case ThemeEngine.dynamicTheme: {
                    const fixes = getDynamicThemeFixesFor(url, isTopFrame, ConfigManager.DYNAMIC_THEME_FIXES_RAW, ConfigManager.DYNAMIC_THEME_FIXES_INDEX, UserStorage.settings.enableForPDF);
                    return {
                        type: MessageTypeBGtoCS.ADD_DYNAMIC_THEME,
                        data: {
                            theme,
                            fixes,
                            isIFrame: !isTopFrame,
                            detectDarkTheme,
                            detectorHints,
                        },
                    };
                }
                default:
                    throw new Error(`Unknown engine ${theme.engine}`);
            }
        }
        logInfo(`Site is not inverted: ${tabURL}`);
        return {
            type: MessageTypeBGtoCS.CLEAN_UP,
        };
    };

    // This function exists to prevent Chrome from logging an error about
    // closed conduit. It just sends a dummy message in response to incomming message
    // to utilise open conduit. This response message is not even used on the other side.
    function makeChromiumHappy() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (![
                // Messenger
                MessageTypeUItoBG.GET_DATA,
                MessageTypeUItoBG.GET_DEVTOOLS_DATA,
                MessageTypeUItoBG.APPLY_DEV_DYNAMIC_THEME_FIXES,
                MessageTypeUItoBG.APPLY_DEV_INVERSION_FIXES,
                MessageTypeUItoBG.APPLY_DEV_STATIC_THEMES,
            ].includes(message.type) &&
                (message.type !== MessageTypeCStoBG.DOCUMENT_CONNECT || !isPanel(sender))) {
                sendResponse({ type: '¯\\_(ツ)_/¯' });
            }
        });
    }

    // Start extension
    Extension.start();
    const welcome = `  /''''\\
 (0)==(0)
/__||||__\\
Welcome to Darkyy!`;
    console.log(welcome);
    makeChromiumHappy();
    function writeInstallationVersion(storage, details) {
        storage.get({ installation: { version: '' } }, (data) => {
            var _a, _b;
            if ((_a = data === null || data === void 0 ? void 0 : data.installation) === null || _a === void 0 ? void 0 : _a.version) {
                return;
            }
            storage.set({ installation: {
                    date: Date.now(),
                    reason: details.reason,
                    version: (_b = details.previousVersion) !== null && _b !== void 0 ? _b : chrome.runtime.getManifest().version,
                } });
        });
    }
    chrome.runtime.onInstalled.addListener((details) => {
        writeInstallationVersion(chrome.storage.local, details);
        writeInstallationVersion(chrome.storage.sync, details);
    });

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90aW1lLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2NhY2hlLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3VybC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9iYWNrZ3JvdW5kL3V0aWxzL2V4dGVuc2lvbi1hcGkudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbGlua3MudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVkaWEtcXVlcnkudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90ZXh0LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvdGV4dC1zdHlsZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9hcnJheS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3V0aWxzL2Zvcm1hdC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9tYXRoLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvdXRpbHMvbWF0cml4LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvdXRpbHMvcGFyc2UudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZ2VuZXJhdG9ycy9jc3MtZmlsdGVyLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvZGV0ZWN0b3ItaGludHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvY3NzLXRleHQvY3NzLXRleHQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvY3NzLXRleHQvcGFyc2UtY3NzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2Nzcy10ZXh0L2Zvcm1hdC1jc3MudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZ2VuZXJhdG9ycy9keW5hbWljLXRoZW1lLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvc3RhdGljLXRoZW1lLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvc3ZnLWZpbHRlci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvYXV0b21hdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9kZWJvdW5jZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wcm9taXNlLWJhcnJpZXIudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvc3RhdGUtbWFuYWdlci1pbXBsLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3N0YXRlLW1hbmFnZXIudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdGFicy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9kZWZhdWx0cy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jb2xvcnNjaGVtZS1wYXJzZXIudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdmFsaWRhdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9iYWNrZ3JvdW5kL3V0aWxzL3NlbmRMb2cudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC91dGlscy9sb2cudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC91c2VyLXN0b3JhZ2UudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbmV0d29yay50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9iYWNrZ3JvdW5kL3V0aWxzL25ldHdvcmsudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC9jb25maWctbWFuYWdlci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9iYWNrZ3JvdW5kL2RldnRvb2xzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvaWNvbi1tYW5hZ2VyLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvbWVzc2VuZ2VyLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvbmV3c21ha2VyLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvdXRpbHMvdGFiLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvdGFiLW1hbmFnZXIudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC91aS1oaWdobGlnaHRzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgtZXZhbC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jb2xvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9pbmplY3QvZHluYW1pYy10aGVtZS9wYWxldHRlLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2luamVjdC9keW5hbWljLXRoZW1lL21vZGlmeS1jb2xvcnMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC93aW5kb3ctdGhlbWUudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC9leHRlbnNpb24udHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvYmFja2dyb3VuZC9tYWtlLWNocm9taXVtLWhhcHB5LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2JhY2tncm91bmQvaW5kZXgudHMiXSwic291cmNlc0NvbnRlbnQiOlsiZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0ZJUkVGT1hfTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBVc2VyQWdlbnREYXRhIHtcbiAgICBicmFuZHM6IEFycmF5PHtcbiAgICAgICAgYnJhbmQ6IHN0cmluZztcbiAgICAgICAgdmVyc2lvbjogc3RyaW5nO1xuICAgIH0+O1xuICAgIG1vYmlsZTogYm9vbGVhbjtcbiAgICBwbGF0Zm9ybTogc3RyaW5nO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gICAgaW50ZXJmYWNlIE5hdmlnYXRvcklEIHtcbiAgICAgICAgdXNlckFnZW50RGF0YTogVXNlckFnZW50RGF0YTtcbiAgICB9XG59XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmNvbnN0IGlzTmF2aWdhdG9yRGVmaW5lZCA9IHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnO1xuY29uc3QgdXNlckFnZW50ID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIEFycmF5LmlzQXJyYXkobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzKSkgP1xuICAgIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLmJyYW5kcy5tYXAoKGJyYW5kKSA9PiBgJHticmFuZC5icmFuZC50b0xvd2VyQ2FzZSgpfSAke2JyYW5kLnZlcnNpb259YCkuam9pbignICcpIDogbmF2aWdhdG9yLnVzZXJBZ2VudC50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSB1c2VyYWdlbnQnO1xuXG5jb25zdCBwbGF0Zm9ybSA9IGlzTmF2aWdhdG9yRGVmaW5lZCA/IChuYXZpZ2F0b3IudXNlckFnZW50RGF0YSAmJiB0eXBlb2YgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0gPT09ICdzdHJpbmcnKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0udG9Mb3dlckNhc2UoKSA6IG5hdmlnYXRvci5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSBwbGF0Zm9ybSc7XG5cbi8vIE5vdGU6IGlmIHlvdSBhcmUgdXNpbmcgdGhlc2UgY29uc3RhbnRzIGluIHRlc3RzLCBtYWtlIHN1cmUgdGhleSBhcmUgbm90IGNvbXBpbGVkIG91dCBieSBhZGRpbmcgX19URVNUX18gdG8gdGhlbVxuZXhwb3J0IGNvbnN0IGlzQ2hyb21pdW0gPSBfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18gfHwgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdjaHJvbWUnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9taXVtJykpKTtcbmV4cG9ydCBjb25zdCBpc0ZpcmVmb3ggPSBfX0ZJUkVGT1hfTVYyX18gfHwgX19USFVOREVSQklSRF9fIHx8ICgoX19URVNUX18gfHwgKCFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fKSkgJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnZmlyZWZveCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygndGh1bmRlcmJpcmQnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2xpYnJld29sZicpKSk7XG5leHBvcnQgY29uc3QgaXNWaXZhbGRpID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3ZpdmFsZGknKSk7XG5leHBvcnQgY29uc3QgaXNZYUJyb3dzZXIgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygneWFicm93c2VyJykpO1xuZXhwb3J0IGNvbnN0IGlzT3BlcmEgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ29wcicpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnb3BlcmEnKSkpO1xuZXhwb3J0IGNvbnN0IGlzRWRnZSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdlZGcnKSk7XG5leHBvcnQgY29uc3QgaXNTYWZhcmkgPSAhX19DSFJPTUlVTV9NVjJfXyAmJiAhX19DSFJPTUlVTV9NVjNfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdzYWZhcmknKSAmJiAhaXNDaHJvbWl1bTtcbmV4cG9ydCBjb25zdCBpc1dpbmRvd3MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCd3aW4nKTtcbmV4cG9ydCBjb25zdCBpc01hY09TID0gcGxhdGZvcm0uc3RhcnRzV2l0aCgnbWFjJyk7XG5leHBvcnQgY29uc3QgaXNNb2JpbGUgPSAoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSA/IG5hdmlnYXRvci51c2VyQWdlbnREYXRhLm1vYmlsZSA6ICh1c2VyQWdlbnQuaW5jbHVkZXMoJ21vYmlsZScpIHx8IChfX1BMVVNfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZ2lvcycpKSk7XG5leHBvcnQgY29uc3QgaXNTaGFkb3dEb21TdXBwb3J0ZWQgPSB0eXBlb2YgU2hhZG93Um9vdCA9PT0gJ2Z1bmN0aW9uJztcbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkID0gX19DSFJPTUlVTV9NVjNfXyB8fCAoXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0ID09PSAnZnVuY3Rpb24nICYmXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0LnByb3RvdHlwZS5hZGRFdmVudExpc3RlbmVyID09PSAnZnVuY3Rpb24nXG4pO1xuZXhwb3J0IGNvbnN0IGlzTGF5ZXJSdWxlU3VwcG9ydGVkID0gdHlwZW9mIENTU0xheWVyQmxvY2tSdWxlID09PSAnZnVuY3Rpb24nO1xuLy8gUmV0dXJuIHRydWUgaWYgYnJvd3NlciBpcyBrbm93biB0byBoYXZlIGEgYnVnIHdpdGggTWVkaWEgUXVlcmllcywgc3BlY2lmaWNhbGx5IENocm9taXVtIG9uIExpbnV4IGFuZCBLaXdpIG9uIEFuZHJvaWRcbi8vIFdlIGFzc3VtZSB0aGF0IGlmIHdlIGFyZSBvbiBBbmRyb2lkLCB0aGVuIHdlIGFyZSBydW5uaW5nIGluIEtpd2kgc2luY2UgaXQgaXMgdGhlIG9ubHkgbW9iaWxlIGJyb3dzZXIgd2UgY2FuIGluc3RhbGwgRGFyayBSZWFkZXIgaW5cbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPSAhX19URVNUX18gJiYgIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmIChcbiAgICAoKGlzTmF2aWdhdG9yRGVmaW5lZCAmJiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YSkgJiYgWydMaW51eCcsICdBbmRyb2lkJ10uaW5jbHVkZXMobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0pKVxuICAgIHx8IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ2xpbnV4JykpO1xuLy8gTm90ZTogbWFrZSBzdXJlIHRoYXQgdGhpcyB2YWx1ZSBtYXRjaGVzIG1hbmlmZXN0Lmpzb24ga2V5c1xuZXhwb3J0IGNvbnN0IGlzTm9uUGVyc2lzdGVudCA9ICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAoX19DSFJPTUlVTV9NVjNfXyB8fCBpc1NhZmFyaSk7XG5cbmV4cG9ydCBjb25zdCBjaHJvbWl1bVZlcnNpb24gPSAoKCkgPT4ge1xuICAgIGNvbnN0IG0gPSB1c2VyQWdlbnQubWF0Y2goL2Nocm9tKD86ZXxpdW0pKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBmaXJlZm94VmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvKD86ZmlyZWZveHxsaWJyZXdvbGYpKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBpc0RlZmluZWRTZWxlY3RvclN1cHBvcnRlZCA9ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignOmRlZmluZWQnKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59KSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZUNocm9tZVZlcnNpb25zKCRhOiBzdHJpbmcsICRiOiBzdHJpbmcpOiAtMSB8IDAgfCAxIHtcbiAgICBjb25zdCBhID0gJGEuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBjb25zdCBiID0gJGIuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBhW2ldIDwgYltpXSA/IC0xIDogMTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gMDtcbn1cblxuZXhwb3J0IGNvbnN0IGlzWE1MSHR0cFJlcXVlc3RTdXBwb3J0ZWQgPSB0eXBlb2YgWE1MSHR0cFJlcXVlc3QgPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0ZldGNoU3VwcG9ydGVkID0gdHlwZW9mIGZldGNoID09PSAnZnVuY3Rpb24nO1xuXG5leHBvcnQgY29uc3QgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5zdHlsZSAhPT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodHlwZW9mIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBUT0RPOiByZW1vdmUgdGhlIGZvbGxvd2luZyBjb2RlIGFmdGVyIGVuZm9yY2luZyBzdHJvbmcgQ1NQIGluIGFsbCBidWlsZHNcbiAgICAgICAgLy8gVGhpcyBmZWF0dXJlIGRldGVjdGlvbiBtZXRob2QgcmVxdWlyZXMgd2VhayBvciBtaXNzaW5nIENTUCBpbiBtYW5pZmVzdC5qc29uXG4gICAgICAgIGVsLnNldEF0dHJpYnV0ZSgnc3R5bGUnLCAnY29sb3Itc2NoZW1lOiBkYXJrJyk7XG4gICAgICAgIHJldHVybiBlbC5zdHlsZS5jb2xvclNjaGVtZSA9PT0gJ2RhcmsnO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG4iLCJleHBvcnQgZnVuY3Rpb24gcGFyc2VUaW1lKCR0aW1lOiBzdHJpbmcpOiBbbnVtYmVyLCBudW1iZXJdIHtcbiAgICBjb25zdCBwYXJ0cyA9ICR0aW1lLnNwbGl0KCc6Jykuc2xpY2UoMCwgMik7XG4gICAgY29uc3QgbG93ZXJjYXNlZCA9ICR0aW1lLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGNvbnN0IGlzQU0gPSBsb3dlcmNhc2VkLmVuZHNXaXRoKCdhbScpIHx8IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ2EubS4nKTtcbiAgICBjb25zdCBpc1BNID0gbG93ZXJjYXNlZC5lbmRzV2l0aCgncG0nKSB8fCBsb3dlcmNhc2VkLmVuZHNXaXRoKCdwLm0uJyk7XG5cbiAgICBsZXQgaG91cnMgPSBwYXJ0cy5sZW5ndGggPiAwID8gcGFyc2VJbnQocGFydHNbMF0pIDogMDtcbiAgICBpZiAoaXNOYU4oaG91cnMpIHx8IGhvdXJzID4gMjMpIHtcbiAgICAgICAgaG91cnMgPSAwO1xuICAgIH1cbiAgICBpZiAoaXNBTSAmJiBob3VycyA9PT0gMTIpIHtcbiAgICAgICAgaG91cnMgPSAwO1xuICAgIH1cbiAgICBpZiAoaXNQTSAmJiBob3VycyA8IDEyKSB7XG4gICAgICAgIGhvdXJzICs9IDEyO1xuICAgIH1cblxuICAgIGxldCBtaW51dGVzID0gcGFydHMubGVuZ3RoID4gMSA/IHBhcnNlSW50KHBhcnRzWzFdKSA6IDA7XG4gICAgaWYgKGlzTmFOKG1pbnV0ZXMpIHx8IG1pbnV0ZXMgPiA1OSkge1xuICAgICAgICBtaW51dGVzID0gMDtcbiAgICB9XG5cbiAgICByZXR1cm4gW2hvdXJzLCBtaW51dGVzXTtcbn1cblxuZnVuY3Rpb24gcGFyc2UyNEhUaW1lKHRpbWU6IHN0cmluZyk6IG51bWJlcltdIHtcbiAgICByZXR1cm4gdGltZS5zcGxpdCgnOicpLm1hcCgoeCkgPT4gcGFyc2VJbnQoeCkpO1xufVxuXG5mdW5jdGlvbiBjb21wYXJlVGltZSh0aW1lMTogbnVtYmVyW10sIHRpbWUyOiBudW1iZXJbXSk6IC0xIHwgMCB8IDEge1xuICAgIGlmICh0aW1lMVswXSA9PT0gdGltZTJbMF0gJiYgdGltZTFbMV0gPT09IHRpbWUyWzFdKSB7XG4gICAgICAgIHJldHVybiAwO1xuICAgIH1cbiAgICBpZiAodGltZTFbMF0gPCB0aW1lMlswXSB8fCAodGltZTFbMF0gPT09IHRpbWUyWzBdICYmIHRpbWUxWzFdIDwgdGltZTJbMV0pKSB7XG4gICAgICAgIHJldHVybiAtMTtcbiAgICB9XG4gICAgcmV0dXJuIDE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBuZXh0VGltZUludGVydmFsKHRpbWUwOiBzdHJpbmcsIHRpbWUxOiBzdHJpbmcsIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpKTogbnVtYmVyIHwgbnVsbCB7XG4gICAgY29uc3QgYSA9IHBhcnNlMjRIVGltZSh0aW1lMCk7XG4gICAgY29uc3QgYiA9IHBhcnNlMjRIVGltZSh0aW1lMSk7XG4gICAgY29uc3QgdCA9IFtkYXRlLmdldEhvdXJzKCksIGRhdGUuZ2V0TWludXRlcygpXTtcblxuICAgIC8vIEVuc3VyZSBhIDw9IGJcbiAgICBpZiAoY29tcGFyZVRpbWUoYSwgYikgPiAwKSB7XG4gICAgICAgIHJldHVybiBuZXh0VGltZUludGVydmFsKHRpbWUxLCB0aW1lMCwgZGF0ZSk7XG4gICAgfVxuXG4gICAgaWYgKGNvbXBhcmVUaW1lKGEsIGIpID09PSAwKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGlmIChjb21wYXJlVGltZSh0LCBhKSA8IDApIHtcbiAgICAgICAgLy8gdCA8IGEgPD0gYlxuICAgICAgICAvLyBTY2hlZHVsZSBmb3IgdG9kYXRlIGF0IHRpbWUgYVxuICAgICAgICBkYXRlLnNldEhvdXJzKGFbMF0pO1xuICAgICAgICBkYXRlLnNldE1pbnV0ZXMoYVsxXSk7XG4gICAgICAgIGRhdGUuc2V0U2Vjb25kcygwKTtcbiAgICAgICAgZGF0ZS5zZXRNaWxsaXNlY29uZHMoMCk7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKTtcbiAgICB9XG5cbiAgICBpZiAoY29tcGFyZVRpbWUodCwgYikgPCAwKSB7XG4gICAgICAgIC8vIGEgPD0gdCA8IGJcbiAgICAgICAgLy8gU2NoZWR1bGUgZm9yIHRvZGF5IGF0IHRpbWUgYlxuICAgICAgICBkYXRlLnNldEhvdXJzKGJbMF0pO1xuICAgICAgICBkYXRlLnNldE1pbnV0ZXMoYlsxXSk7XG4gICAgICAgIGRhdGUuc2V0U2Vjb25kcygwKTtcbiAgICAgICAgZGF0ZS5zZXRNaWxsaXNlY29uZHMoMCk7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKTtcbiAgICB9XG5cbiAgICAvLyBhIDw9IGIgPD0gdFxuICAgIC8vIFNjaGVkdWxlIGZvciB0b21vcnJvdyBhdCB0aW1lIGFcbiAgICByZXR1cm4gKG5ldyBEYXRlKGRhdGUuZ2V0RnVsbFllYXIoKSwgZGF0ZS5nZXRNb250aCgpLCBkYXRlLmdldERhdGUoKSArIDEsIGFbMF0sIGFbMV0pKS5nZXRUaW1lKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0luVGltZUludGVydmFsTG9jYWwodGltZTA6IHN0cmluZywgdGltZTE6IHN0cmluZywgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCkpOiBib29sZWFuIHtcbiAgICBjb25zdCBhID0gcGFyc2UyNEhUaW1lKHRpbWUwKTtcbiAgICBjb25zdCBiID0gcGFyc2UyNEhUaW1lKHRpbWUxKTtcbiAgICBjb25zdCB0ID0gW2RhdGUuZ2V0SG91cnMoKSwgZGF0ZS5nZXRNaW51dGVzKCldO1xuICAgIGlmIChjb21wYXJlVGltZShhLCBiKSA+IDApIHtcbiAgICAgICAgcmV0dXJuIGNvbXBhcmVUaW1lKGEsIHQpIDw9IDAgfHwgY29tcGFyZVRpbWUodCwgYikgPCAwO1xuICAgIH1cbiAgICByZXR1cm4gY29tcGFyZVRpbWUoYSwgdCkgPD0gMCAmJiBjb21wYXJlVGltZSh0LCBiKSA8IDA7XG59XG5cbmZ1bmN0aW9uIGlzSW5UaW1lSW50ZXJ2YWxVVEModGltZTA6IG51bWJlciwgdGltZTE6IG51bWJlciwgdGltZXN0YW1wOiBudW1iZXIpOiBib29sZWFuIHtcbiAgICBpZiAodGltZTEgPCB0aW1lMCkge1xuICAgICAgICByZXR1cm4gdGltZXN0YW1wIDw9IHRpbWUxIHx8IHRpbWUwIDw9IHRpbWVzdGFtcDtcbiAgICB9XG4gICAgcmV0dXJuIHRpbWUwIDwgdGltZXN0YW1wICYmIHRpbWVzdGFtcCA8IHRpbWUxO1xufVxuXG5pbnRlcmZhY2UgRHVyYXRpb24ge1xuICAgIGRheXM/OiBudW1iZXI7XG4gICAgaG91cnM/OiBudW1iZXI7XG4gICAgbWludXRlcz86IG51bWJlcjtcbiAgICBzZWNvbmRzPzogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RHVyYXRpb24odGltZTogRHVyYXRpb24pOiBudW1iZXIge1xuICAgIGxldCBkdXJhdGlvbiA9IDA7XG4gICAgaWYgKHRpbWUuc2Vjb25kcykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLnNlY29uZHMgKiAxMDAwO1xuICAgIH1cbiAgICBpZiAodGltZS5taW51dGVzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUubWludXRlcyAqIDYwICogMTAwMDtcbiAgICB9XG4gICAgaWYgKHRpbWUuaG91cnMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5ob3VycyAqIDYwICogNjAgKiAxMDAwO1xuICAgIH1cbiAgICBpZiAodGltZS5kYXlzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUuZGF5cyAqIDI0ICogNjAgKiA2MCAqIDEwMDA7XG4gICAgfVxuICAgIHJldHVybiBkdXJhdGlvbjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldER1cmF0aW9uSW5NaW51dGVzKHRpbWU6IER1cmF0aW9uKTogbnVtYmVyIHtcbiAgICByZXR1cm4gZ2V0RHVyYXRpb24odGltZSkgLyAxMDAwIC8gNjA7XG59XG5cbmZ1bmN0aW9uIGdldFN1bnNldFN1bnJpc2VVVENUaW1lKFxuICAgIGxhdGl0dWRlOiBudW1iZXIsXG4gICAgbG9uZ2l0dWRlOiBudW1iZXIsXG4gICAgZGF0ZTogRGF0ZSxcbikge1xuICAgIGNvbnN0IGRlYzMxID0gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCAwLCAwLCAwLCAwLCAwLCAwKTtcbiAgICBjb25zdCBvbmVEYXkgPSBnZXREdXJhdGlvbih7ZGF5czogMX0pO1xuICAgIGNvbnN0IGRheU9mWWVhciA9IE1hdGguZmxvb3IoKGRhdGUuZ2V0VGltZSgpIC0gZGVjMzEpIC8gb25lRGF5KTtcblxuICAgIGNvbnN0IHplbml0aCA9IDkwLjgzMzMzMzMzMzMzMzMzO1xuICAgIGNvbnN0IEQyUiA9IE1hdGguUEkgLyAxODA7XG4gICAgY29uc3QgUjJEID0gMTgwIC8gTWF0aC5QSTtcblxuICAgIC8vIGNvbnZlcnQgdGhlIGxvbmdpdHVkZSB0byBob3VyIHZhbHVlIGFuZCBjYWxjdWxhdGUgYW4gYXBwcm94aW1hdGUgdGltZVxuICAgIGNvbnN0IGxuSG91ciA9IGxvbmdpdHVkZSAvIDE1O1xuXG4gICAgZnVuY3Rpb24gZ2V0VGltZShpc1N1bnJpc2U6IGJvb2xlYW4pIHtcbiAgICAgICAgY29uc3QgdCA9IGRheU9mWWVhciArICgoKGlzU3VucmlzZSA/IDYgOiAxOCkgLSBsbkhvdXIpIC8gMjQpO1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgbWVhbiBhbm9tYWx5XG4gICAgICAgIGNvbnN0IE0gPSAoMC45ODU2ICogdCkgLSAzLjI4OTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIHRydWUgbG9uZ2l0dWRlXG4gICAgICAgIGxldCBMID0gTSArICgxLjkxNiAqIE1hdGguc2luKE0gKiBEMlIpKSArICgwLjAyMCAqIE1hdGguc2luKDIgKiBNICogRDJSKSkgKyAyODIuNjM0O1xuICAgICAgICBpZiAoTCA+IDM2MCkge1xuICAgICAgICAgICAgTCAtPSAzNjA7XG4gICAgICAgIH0gZWxzZSBpZiAoTCA8IDApIHtcbiAgICAgICAgICAgIEwgKz0gMzYwO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyByaWdodCBhc2NlbnNpb25cbiAgICAgICAgbGV0IFJBID0gUjJEICogTWF0aC5hdGFuKDAuOTE3NjQgKiBNYXRoLnRhbihMICogRDJSKSk7XG4gICAgICAgIGlmIChSQSA+IDM2MCkge1xuICAgICAgICAgICAgUkEgLT0gMzYwO1xuICAgICAgICB9IGVsc2UgaWYgKFJBIDwgMCkge1xuICAgICAgICAgICAgUkEgKz0gMzYwO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gcmlnaHQgYXNjZW5zaW9uIHZhbHVlIG5lZWRzIHRvIGJlIGluIHRoZSBzYW1lIHF1YVxuICAgICAgICBjb25zdCBMcXVhZHJhbnQgPSAoTWF0aC5mbG9vcihMIC8gKDkwKSkpICogOTA7XG4gICAgICAgIGNvbnN0IFJBcXVhZHJhbnQgPSAoTWF0aC5mbG9vcihSQSAvIDkwKSkgKiA5MDtcbiAgICAgICAgUkEgKz0gKExxdWFkcmFudCAtIFJBcXVhZHJhbnQpO1xuXG4gICAgICAgIC8vIHJpZ2h0IGFzY2Vuc2lvbiB2YWx1ZSBuZWVkcyB0byBiZSBjb252ZXJ0ZWQgaW50byBob3Vyc1xuICAgICAgICBSQSAvPSAxNTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIGRlY2xpbmF0aW9uXG4gICAgICAgIGNvbnN0IHNpbkRlYyA9IDAuMzk3ODIgKiBNYXRoLnNpbihMICogRDJSKTtcbiAgICAgICAgY29uc3QgY29zRGVjID0gTWF0aC5jb3MoTWF0aC5hc2luKHNpbkRlYykpO1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgbG9jYWwgaG91ciBhbmdsZVxuICAgICAgICBjb25zdCBjb3NIID0gKE1hdGguY29zKHplbml0aCAqIEQyUikgLSAoc2luRGVjICogTWF0aC5zaW4obGF0aXR1ZGUgKiBEMlIpKSkgLyAoY29zRGVjICogTWF0aC5jb3MobGF0aXR1ZGUgKiBEMlIpKTtcbiAgICAgICAgaWYgKGNvc0ggPiAxKSB7XG4gICAgICAgICAgICAvLyBhbHdheXMgbmlnaHRcbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgICAgICAgICBhbHdheXNOaWdodDogdHJ1ZSxcbiAgICAgICAgICAgICAgICB0aW1lOiAwLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfSBlbHNlIGlmIChjb3NIIDwgLTEpIHtcbiAgICAgICAgICAgIC8vIGFsd2F5cyBkYXlcbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgYWx3YXlzRGF5OiB0cnVlLFxuICAgICAgICAgICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgICAgICAgICB0aW1lOiAwLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IEggPSAoaXNTdW5yaXNlID8gKDM2MCAtIFIyRCAqIE1hdGguYWNvcyhjb3NIKSkgOiAoUjJEICogTWF0aC5hY29zKGNvc0gpKSkgLyAxNTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgbG9jYWwgbWVhbiB0aW1lIG9mIHJpc2luZy9zZXR0aW5nXG4gICAgICAgIGNvbnN0IFQgPSBIICsgUkEgLSAoMC4wNjU3MSAqIHQpIC0gNi42MjI7XG5cbiAgICAgICAgLy8gYWRqdXN0IGJhY2sgdG8gVVRDXG4gICAgICAgIGxldCBVVCA9IFQgLSBsbkhvdXI7XG4gICAgICAgIGlmIChVVCA+IDI0KSB7XG4gICAgICAgICAgICBVVCAtPSAyNDtcbiAgICAgICAgfSBlbHNlIGlmIChVVCA8IDApIHtcbiAgICAgICAgICAgIFVUICs9IDI0O1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gY29udmVydCB0byBtaWxsaXNlY29uZHNcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgICAgICB0aW1lOiBNYXRoLnJvdW5kKFVUICogZ2V0RHVyYXRpb24oe2hvdXJzOiAxfSkpLFxuICAgICAgICB9O1xuICAgIH1cblxuICAgIGNvbnN0IHN1bnJpc2VUaW1lID0gZ2V0VGltZSh0cnVlKTtcbiAgICBjb25zdCBzdW5zZXRUaW1lID0gZ2V0VGltZShmYWxzZSk7XG5cbiAgICBpZiAoc3VucmlzZVRpbWUuYWx3YXlzRGF5IHx8IHN1bnNldFRpbWUuYWx3YXlzRGF5KSB7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBhbHdheXNEYXk6IHRydWUsXG4gICAgICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgICAgICBzdW5yaXNlVGltZTogMCxcbiAgICAgICAgICAgIHN1bnNldFRpbWU6IDAsXG4gICAgICAgIH07XG4gICAgfSBlbHNlIGlmIChzdW5yaXNlVGltZS5hbHdheXNOaWdodCB8fCBzdW5zZXRUaW1lLmFsd2F5c05pZ2h0KSB7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IHRydWUsXG4gICAgICAgICAgICBzdW5yaXNlVGltZTogMCxcbiAgICAgICAgICAgIHN1bnNldFRpbWU6IDAsXG4gICAgICAgIH07XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICBzdW5yaXNlVGltZTogc3VucmlzZVRpbWUudGltZSxcbiAgICAgICAgc3Vuc2V0VGltZTogc3Vuc2V0VGltZS50aW1lLFxuICAgIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc05pZ2h0QXRMb2NhdGlvbihcbiAgICBsYXRpdHVkZTogbnVtYmVyLFxuICAgIGxvbmdpdHVkZTogbnVtYmVyLFxuICAgIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpLFxuKTogYm9vbGVhbiB7XG4gICAgY29uc3QgdGltZSA9IGdldFN1bnNldFN1bnJpc2VVVENUaW1lKGxhdGl0dWRlLCBsb25naXR1ZGUsIGRhdGUpO1xuXG4gICAgaWYgKHRpbWUuYWx3YXlzRGF5KSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9IGVsc2UgaWYgKHRpbWUuYWx3YXlzTmlnaHQpIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgY29uc3Qgc3VucmlzZVRpbWUgPSB0aW1lLnN1bnJpc2VUaW1lO1xuICAgIGNvbnN0IHN1bnNldFRpbWUgPSB0aW1lLnN1bnNldFRpbWU7XG4gICAgY29uc3QgY3VycmVudFRpbWUgPSAoXG4gICAgICAgIGRhdGUuZ2V0VVRDSG91cnMoKSAqIGdldER1cmF0aW9uKHtob3VyczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaW51dGVzKCkgKiBnZXREdXJhdGlvbih7bWludXRlczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENTZWNvbmRzKCkgKiBnZXREdXJhdGlvbih7c2Vjb25kczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaWxsaXNlY29uZHMoKVxuICAgICk7XG5cbiAgICByZXR1cm4gaXNJblRpbWVJbnRlcnZhbFVUQyhzdW5zZXRUaW1lLCBzdW5yaXNlVGltZSwgY3VycmVudFRpbWUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbmV4dFRpbWVDaGFuZ2VBdExvY2F0aW9uKFxuICAgIGxhdGl0dWRlOiBudW1iZXIsXG4gICAgbG9uZ2l0dWRlOiBudW1iZXIsXG4gICAgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCksXG4pOiBudW1iZXIge1xuICAgIGNvbnN0IHRpbWUgPSBnZXRTdW5zZXRTdW5yaXNlVVRDVGltZShsYXRpdHVkZSwgbG9uZ2l0dWRlLCBkYXRlKTtcblxuICAgIGlmICh0aW1lLmFsd2F5c0RheSkge1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCkgKyBnZXREdXJhdGlvbih7ZGF5czogMX0pO1xuICAgIH0gZWxzZSBpZiAodGltZS5hbHdheXNOaWdodCkge1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCkgKyBnZXREdXJhdGlvbih7ZGF5czogMX0pO1xuICAgIH1cblxuICAgIGNvbnN0IFtmaXJzdFRpbWVPbkRheSwgbGFzdFRpbWVPbkRheV0gPSB0aW1lLnN1bnJpc2VUaW1lIDwgdGltZS5zdW5zZXRUaW1lID8gW3RpbWUuc3VucmlzZVRpbWUsIHRpbWUuc3Vuc2V0VGltZV0gOiBbdGltZS5zdW5zZXRUaW1lLCB0aW1lLnN1bnJpc2VUaW1lXTtcbiAgICBjb25zdCBjdXJyZW50VGltZSA9IChcbiAgICAgICAgZGF0ZS5nZXRVVENIb3VycygpICogZ2V0RHVyYXRpb24oe2hvdXJzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbnV0ZXMoKSAqIGdldER1cmF0aW9uKHttaW51dGVzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ1NlY29uZHMoKSAqIGdldER1cmF0aW9uKHtzZWNvbmRzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbGxpc2Vjb25kcygpXG4gICAgKTtcblxuICAgIGlmIChjdXJyZW50VGltZSA8PSBmaXJzdFRpbWVPbkRheSEpIHtcbiAgICAgICAgLy8gVGltZWxpbmU6XG4gICAgICAgIC8vIC0tLSBmaXJzdFRpbWVPbkRheSA8LS0tPiBsYXN0VGltZU9uRGF5IC0tLVxuICAgICAgICAvLyAgXlxuICAgICAgICAvLyBDdXJyZW50IHRpbWVcbiAgICAgICAgcmV0dXJuIERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgZGF0ZS5nZXRVVENNb250aCgpLCBkYXRlLmdldFVUQ0RhdGUoKSwgMCwgMCwgMCwgZmlyc3RUaW1lT25EYXkpO1xuICAgIH1cbiAgICBpZiAoY3VycmVudFRpbWUgPD0gbGFzdFRpbWVPbkRheSEpIHtcbiAgICAgICAgLy8gVGltZWxpbmU6XG4gICAgICAgIC8vIC0tLSBmaXJzdFRpbWVPbkRheSA8LS0tPiBsYXN0VGltZU9uRGF5IC0tLVxuICAgICAgICAvLyAgICAgICAgICAgICAgICAgICAgICBeXG4gICAgICAgIC8vICAgICAgICAgICAgICAgICBDdXJyZW50IHRpbWVcbiAgICAgICAgcmV0dXJuIERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgZGF0ZS5nZXRVVENNb250aCgpLCBkYXRlLmdldFVUQ0RhdGUoKSwgMCwgMCwgMCwgbGFzdFRpbWVPbkRheSk7XG4gICAgfVxuICAgIC8vIFRpbWVsaW5lOlxuICAgIC8vIC0tLSBmaXJzdFRpbWVPbkRheSA8LS0tPiBsYXN0VGltZU9uRGF5IC0tLVxuICAgIC8vICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBeXG4gICAgLy8gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBDdXJyZW50IHRpbWVcbiAgICByZXR1cm4gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCBkYXRlLmdldFVUQ01vbnRoKCksIGRhdGUuZ2V0VVRDRGF0ZSgpICsgMSwgMCwgMCwgMCwgZmlyc3RUaW1lT25EYXkpO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIGNhY2hlZEZhY3Rvcnk8SywgVj4oZmFjdG9yeTogKGtleTogSykgPT4gViwgc2l6ZTogbnVtYmVyKTogKGtleTogSykgPT4gViB7XG4gICAgY29uc3QgY2FjaGUgPSBuZXcgTWFwPEssIFY+KCk7XG5cbiAgICByZXR1cm4gKGtleTogSykgPT4ge1xuICAgICAgICBpZiAoY2FjaGUuaGFzKGtleSkpIHtcbiAgICAgICAgICAgIHJldHVybiBjYWNoZS5nZXQoa2V5KSE7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgdmFsdWUgPSBmYWN0b3J5KGtleSk7XG4gICAgICAgIGNhY2hlLnNldChrZXksIHZhbHVlKTtcbiAgICAgICAgaWYgKGNhY2hlLnNpemUgPiBzaXplKSB7XG4gICAgICAgICAgICBjb25zdCBmaXJzdCA9IGNhY2hlLmtleXMoKS5uZXh0KCkudmFsdWU7XG4gICAgICAgICAgICBjYWNoZS5kZWxldGUoZmlyc3QpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9O1xufVxuIiwiaW1wb3J0IHR5cGUge1VzZXJTZXR0aW5ncywgVGFiSW5mb30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge2NhY2hlZEZhY3Rvcnl9IGZyb20gJy4vY2FjaGUnO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcblxubGV0IGFuY2hvcjogSFRNTEFuY2hvckVsZW1lbnQ7XG5cbmV4cG9ydCBjb25zdCBwYXJzZWRVUkxDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBVUkw+KCk7XG5cbmZ1bmN0aW9uIGZpeEJhc2VVUkwoJHVybDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoIWFuY2hvcikge1xuICAgICAgICBhbmNob3IgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgfVxuICAgIGFuY2hvci5ocmVmID0gJHVybDtcbiAgICByZXR1cm4gYW5jaG9yLmhyZWY7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVVSTCgkdXJsOiBzdHJpbmcsICRiYXNlOiBzdHJpbmcgfCBudWxsID0gbnVsbCk6IFVSTCB7XG4gICAgY29uc3Qga2V5ID0gYCR7JHVybH0keyRiYXNlID8gYDskeyRiYXNlfWAgOiAnJ31gO1xuICAgIGlmIChwYXJzZWRVUkxDYWNoZS5oYXMoa2V5KSkge1xuICAgICAgICByZXR1cm4gcGFyc2VkVVJMQ2FjaGUuZ2V0KGtleSkhO1xuICAgIH1cbiAgICBpZiAoJGJhc2UpIHtcbiAgICAgICAgY29uc3QgcGFyc2VkVVJMID0gbmV3IFVSTCgkdXJsLCBmaXhCYXNlVVJMKCRiYXNlKSk7XG4gICAgICAgIHBhcnNlZFVSTENhY2hlLnNldChrZXksIHBhcnNlZFVSTCk7XG4gICAgICAgIHJldHVybiBwYXJzZWRVUkw7XG4gICAgfVxuICAgIGNvbnN0IHBhcnNlZFVSTCA9IG5ldyBVUkwoZml4QmFzZVVSTCgkdXJsKSk7XG4gICAgcGFyc2VkVVJMQ2FjaGUuc2V0KCR1cmwsIHBhcnNlZFVSTCk7XG4gICAgcmV0dXJuIHBhcnNlZFVSTDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFic29sdXRlVVJMKCRiYXNlOiBzdHJpbmcsICRyZWxhdGl2ZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoJHJlbGF0aXZlLm1hdGNoKC9eZGF0YVxcXFw/XFw6LykpIHtcbiAgICAgICAgcmV0dXJuICRyZWxhdGl2ZTtcbiAgICB9XG4gICAgLy8gQ2hlY2sgaWYgcmVsYXRpdmUgc3RhcnRzIHdpdGggYC8vaG9zdG5hbWUuLi5gLlxuICAgIC8vIFdlIGhhdmUgdG8gYWRkIGEgcHJvdG9jb2wgdG8gbWFrZSBpdCBhYnNvbHV0ZS5cbiAgICBpZiAoL15cXC9cXC8vLnRlc3QoJHJlbGF0aXZlKSkge1xuICAgICAgICByZXR1cm4gYCR7bG9jYXRpb24ucHJvdG9jb2x9JHskcmVsYXRpdmV9YDtcbiAgICB9XG4gICAgY29uc3QgYiA9IHBhcnNlVVJMKCRiYXNlKTtcbiAgICBjb25zdCBhID0gcGFyc2VVUkwoJHJlbGF0aXZlLCBiLmhyZWYpO1xuICAgIHJldHVybiBhLmhyZWY7XG59XG5cbi8vIENoZWNrIGlmIGFueSByZWxhdGl2ZSBVUkwgaXMgb24gdGhlIHdpbmRvdy5sb2NhdGlvbjtcbi8vIFNvIHRoYXQgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHdvdWxkIHJldHVybiB0cnVlIG9uIGh0dHBzOi8vZHVjay5jb20vXG4vLyBCdXQgaHR0cHM6Ly9kdWNrLmNvbS9zdHlsZXMvZXh0LmNzcyB3b3VsZCByZXR1cm4gZmFsc2Ugb24gaHR0cHM6Ly9kdWNrLmNvbS9cbi8vIFZpc2EgdmVyc2EgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHNob3VsZCByZXR1cm4gZmFzbGUgb24gaHR0cHM6Ly9kdWNrLmNvbS9zZWFyY2gvXG4vLyBXZSdyZSBjaGVja2luZyBpZiBhbnkgcmVsYXRpdmUgdmFsdWUgd2l0aGluIGV4dC5jc3MgY291bGQgcG90ZW50aWFsbHkgbm90IGJlIG9uIHRoZSBzYW1lIHBhdGguXG5leHBvcnQgZnVuY3Rpb24gaXNSZWxhdGl2ZUhyZWZPbkFic29sdXRlUGF0aChocmVmOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaHJlZi5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBjb25zdCB1cmwgPSBwYXJzZVVSTChocmVmKTtcblxuICAgIGlmICh1cmwucHJvdG9jb2wgIT09IGxvY2F0aW9uLnByb3RvY29sKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHVybC5ob3N0bmFtZSAhPT0gbG9jYXRpb24uaG9zdG5hbWUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAodXJsLnBvcnQgIT09IGxvY2F0aW9uLnBvcnQpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvLyBOb3cgY2hlY2sgaWYgdGhlIHBhdGggaXMgb24gdGhlIHNhbWUgcGF0aCBhcyB0aGUgYmFzZVxuICAgIC8vIFdlIGRvIHRoaXMgYnkgZ2V0dGluZyB0aGUgcGF0aG5hbWUgdXAgdW50aWwgdGhlIGxhc3Qgc2xhc2guXG4gICAgcmV0dXJuIHVybC5wYXRobmFtZSA9PT0gbG9jYXRpb24ucGF0aG5hbWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRVUkxIb3N0T3JQcm90b2NvbCgkdXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IHVybCA9IG5ldyBVUkwoJHVybCk7XG4gICAgaWYgKHVybC5ob3N0KSB7XG4gICAgICAgIHJldHVybiB1cmwuaG9zdDtcbiAgICB9IGVsc2UgaWYgKHVybC5wcm90b2NvbCA9PT0gJ2ZpbGU6Jykge1xuICAgICAgICByZXR1cm4gdXJsLnBhdGhuYW1lO1xuICAgIH1cbiAgICByZXR1cm4gdXJsLnByb3RvY29sO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZVVSTFBhdHRlcm5zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgICByZXR1cm4gYS5sb2NhbGVDb21wYXJlKGIpO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgaGFzIGEgbWF0Y2ggaW4gVVJMIHRlbXBsYXRlIGxpc3QuXG4gKiBAcGFyYW0gdXJsIFNpdGUgVVJMLlxuICogQHBhcmFtbGlzdCBMaXN0IHRvIHNlYXJjaCBpbnRvLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxJbkxpc3QodXJsOiBzdHJpbmcsIGxpc3Q6IHN0cmluZ1tdKTogYm9vbGVhbiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsaXN0Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmIChpc1VSTE1hdGNoZWQodXJsLCBsaXN0W2ldKSkge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgbWF0Y2hlcyB0aGUgdGVtcGxhdGUuXG4gKiBAcGFyYW0gdXJsIFVSTC5cbiAqIEBwYXJhbSB1cmxUZW1wbGF0ZSBVUkwgdGVtcGxhdGUgKFwiZ29vZ2xlLipcIiwgXCJ5b3V0dWJlLmNvbVwiIGV0YykuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTE1hdGNoZWQodXJsOiBzdHJpbmcsIHVybFRlbXBsYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaXNSZWdFeHAodXJsVGVtcGxhdGUpKSB7XG4gICAgICAgIGNvbnN0IHJlZ2V4cCA9IGNyZWF0ZVJlZ0V4cCh1cmxUZW1wbGF0ZSk7XG4gICAgICAgIHJldHVybiByZWdleHAgPyByZWdleHAudGVzdCh1cmwpIDogZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaFVSTFBhdHRlcm4odXJsLCB1cmxUZW1wbGF0ZSk7XG59XG5cbmNvbnN0IFVSTF9DQUNIRV9TSVpFID0gMzI7XG5jb25zdCBwcmVwYXJlVVJMID0gY2FjaGVkRmFjdG9yeSgodXJsOiBzdHJpbmcpID0+IHtcbiAgICBsZXQgcGFyc2VkOiBVUkw7XG4gICAgdHJ5IHtcbiAgICAgICAgcGFyc2VkID0gbmV3IFVSTCh1cmwpO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3Qge2hvc3RuYW1lLCBwYXRobmFtZSwgcHJvdG9jb2wsIHBvcnR9ID0gcGFyc2VkO1xuICAgIGNvbnN0IGhvc3RQYXJ0cyA9IGhvc3RuYW1lLnNwbGl0KCcuJykucmV2ZXJzZSgpO1xuICAgIGNvbnN0IHBhdGhQYXJ0cyA9IHBhdGhuYW1lLnNwbGl0KCcvJykuc2xpY2UoMSk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cbiAgICByZXR1cm4ge1xuICAgICAgICBob3N0UGFydHMsXG4gICAgICAgIHBhdGhQYXJ0cyxcbiAgICAgICAgcG9ydCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9DQUNIRV9TSVpFKTtcblxuY29uc3QgVVJMX01BVENIX0NBQ0hFX1NJWkUgPSAzMiAqIDEwMjQ7XG5jb25zdCBwcmVwYXJlUGF0dGVybiA9IGNhY2hlZEZhY3RvcnkoKHBhdHRlcm46IHN0cmluZykgPT4ge1xuICAgIGlmICghcGF0dGVybikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBleGFjdFN0YXJ0ID0gcGF0dGVybi5zdGFydHNXaXRoKCdeJyk7XG4gICAgY29uc3QgZXhhY3RFbmQgPSBwYXR0ZXJuLmVuZHNXaXRoKCckJyk7XG4gICAgaWYgKGV4YWN0U3RhcnQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAoZXhhY3RFbmQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDAsIHBhdHRlcm4ubGVuZ3RoIC0gMSk7XG4gICAgfVxuXG4gICAgbGV0IHByb3RvY29sID0gJyc7XG4gICAgY29uc3QgcHJvdG9jb2xJbmRleCA9IHBhdHRlcm4uaW5kZXhPZignOi8vJyk7XG4gICAgaWYgKHByb3RvY29sSW5kZXggPiAwKSB7XG4gICAgICAgIHByb3RvY29sID0gcGF0dGVybi5zdWJzdHJpbmcoMCwgcHJvdG9jb2xJbmRleCArIDEpO1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcocHJvdG9jb2xJbmRleCArIDMpO1xuICAgIH1cblxuICAgIGNvbnN0IHNsYXNoSW5kZXggPSBwYXR0ZXJuLmluZGV4T2YoJy8nKTtcbiAgICBjb25zdCBob3N0ID0gc2xhc2hJbmRleCA8IDAgPyBwYXR0ZXJuIDogcGF0dGVybi5zdWJzdHJpbmcoMCwgc2xhc2hJbmRleCk7XG5cbiAgICBsZXQgaG9zdE5hbWUgPSBob3N0O1xuXG4gICAgbGV0IGlzSVB2NiA9IGZhbHNlO1xuICAgIGxldCBpcFY2RW5kID0gLTE7XG4gICAgaWYgKGhvc3Quc3RhcnRzV2l0aCgnWycpKSB7XG4gICAgICAgIGlwVjZFbmQgPSBob3N0LmluZGV4T2YoJ10nKTtcbiAgICAgICAgaWYgKGlwVjZFbmQgPiAwKSB7XG4gICAgICAgICAgICBpc0lQdjYgPSB0cnVlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgbGV0IHBvcnQgPSAnKic7XG4gICAgY29uc3QgcG9ydEluZGV4ID0gaG9zdC5sYXN0SW5kZXhPZignOicpO1xuICAgIGlmIChwb3J0SW5kZXggPj0gMCAmJiAoIWlzSVB2NiB8fCBpcFY2RW5kIDwgcG9ydEluZGV4KSkge1xuICAgICAgICBob3N0TmFtZSA9IGhvc3Quc3Vic3RyaW5nKDAsIHBvcnRJbmRleCk7XG4gICAgICAgIHBvcnQgPSBob3N0LnN1YnN0cmluZyhwb3J0SW5kZXggKyAxKTtcbiAgICB9XG5cbiAgICBpZiAoaXNJUHY2KSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBpcFY2VVJMID0gbmV3IFVSTChgaHR0cDovLyR7aG9zdE5hbWV9YCk7XG4gICAgICAgICAgICBob3N0TmFtZSA9IGlwVjZVUkwuaG9zdG5hbWU7XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgaG9zdFBhcnRzID0gaG9zdE5hbWUuc3BsaXQoJy4nKS5yZXZlcnNlKCk7XG5cbiAgICBjb25zdCBwYXRoID0gc2xhc2hJbmRleCA8IDAgPyAnJyA6IHBhdHRlcm4uc3Vic3RyaW5nKHNsYXNoSW5kZXggKyAxKTtcbiAgICBjb25zdCBwYXRoUGFydHMgPSBwYXRoLnNwbGl0KCcvJyk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIGhvc3RQYXJ0cyxcbiAgICAgICAgcGF0aFBhcnRzLFxuICAgICAgICBwb3J0LFxuICAgICAgICBleGFjdFN0YXJ0LFxuICAgICAgICBleGFjdEVuZCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9NQVRDSF9DQUNIRV9TSVpFKTtcblxuZnVuY3Rpb24gbWF0Y2hVUkxQYXR0ZXJuKHVybDogc3RyaW5nLCBwYXR0ZXJuOiBzdHJpbmcpIHtcbiAgICBjb25zdCB1ID0gcHJlcGFyZVVSTCh1cmwpO1xuICAgIGNvbnN0IHAgPSBwcmVwYXJlUGF0dGVybihwYXR0ZXJuKTtcblxuICAgIGlmIChcbiAgICAgICAgISh1ICYmIHApXG4gICAgICAgIHx8IChwLmhvc3RQYXJ0cy5sZW5ndGggPiB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0U3RhcnQgJiYgcC5ob3N0UGFydHMubGVuZ3RoICE9PSB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0RW5kICYmIHAucGF0aFBhcnRzLmxlbmd0aCAhPT0gdS5wYXRoUGFydHMubGVuZ3RoKVxuICAgICAgICB8fCAocC5wb3J0ICE9PSAnKicgJiYgcC5wb3J0ICE9PSB1LnBvcnQpXG4gICAgICAgIHx8IChwLnByb3RvY29sICYmIHAucHJvdG9jb2wgIT09IHUucHJvdG9jb2wpXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAuaG9zdFBhcnRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHBIb3N0UGFydCA9IHAuaG9zdFBhcnRzW2ldO1xuICAgICAgICBjb25zdCB1SG9zdFBhcnQgPSB1Lmhvc3RQYXJ0c1tpXTtcbiAgICAgICAgaWYgKHBIb3N0UGFydCAhPT0gJyonICYmIHBIb3N0UGFydCAhPT0gdUhvc3RQYXJ0KSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoXG4gICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA+PSAyXG4gICAgICAgICYmIHAuaG9zdFBhcnRzLmF0KC0xKSAhPT0gJyonXG4gICAgICAgICYmIChcbiAgICAgICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA8IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgIHx8IChcbiAgICAgICAgICAgICAgICBwLmhvc3RQYXJ0cy5sZW5ndGggPT09IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgICAgICAmJiB1Lmhvc3RQYXJ0cy5hdCgtMSkgIT09ICd3d3cnXG4gICAgICAgICAgICApXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIGlmIChwLnBhdGhQYXJ0cy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKHAucGF0aFBhcnRzLmxlbmd0aCA+IHUucGF0aFBhcnRzLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwLnBhdGhQYXJ0cy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBwUGF0aFBhcnQgPSBwLnBhdGhQYXJ0c1tpXTtcbiAgICAgICAgY29uc3QgdVBhdGhQYXJ0ID0gdS5wYXRoUGFydHNbaV07XG4gICAgICAgIGlmIChwUGF0aFBhcnQgIT09ICcqJyAmJiBwUGF0aFBhcnQgIT09IHVQYXRoUGFydCkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmZ1bmN0aW9uIGlzUmVnRXhwKHBhdHRlcm46IHN0cmluZykge1xuICAgIHJldHVybiBwYXR0ZXJuLnN0YXJ0c1dpdGgoJy8nKSAmJiBwYXR0ZXJuLmVuZHNXaXRoKCcvJykgJiYgcGF0dGVybi5sZW5ndGggPiAyO1xufVxuXG5jb25zdCBSRUdFWFBfQ0FDSEVfU0laRSA9IDEwMjQ7XG5jb25zdCBjcmVhdGVSZWdFeHAgPSBjYWNoZWRGYWN0b3J5KChwYXR0ZXJuOiBzdHJpbmcpID0+IHtcbiAgICBpZiAocGF0dGVybi5zdGFydHNXaXRoKCcvJykpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAocGF0dGVybi5lbmRzV2l0aCgnLycpKSB7XG4gICAgICAgIHBhdHRlcm4gPSBwYXR0ZXJuLnN1YnN0cmluZygwLCBwYXR0ZXJuLmxlbmd0aCAtIDEpO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgICByZXR1cm4gbmV3IFJlZ0V4cChwYXR0ZXJuKTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxufSwgUkVHRVhQX0NBQ0hFX1NJWkUpO1xuXG5leHBvcnQgZnVuY3Rpb24gaXNQREYodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICB0cnkge1xuICAgICAgICBjb25zdCB7aG9zdG5hbWUsIHBhdGhuYW1lfSA9IG5ldyBVUkwodXJsKTtcbiAgICAgICAgaWYgKHBhdGhuYW1lLmluY2x1ZGVzKCcucGRmJykpIHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goLyh3aWtpcGVkaWF8d2lraW1lZGlhKVxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC8uKlxcL1thLXpdK1xcOlteXFw6XFwvXStcXC5wZGYvaSkpIHx8XG4gICAgICAgICAgICAgICAgKGhvc3RuYW1lLm1hdGNoKC90aW1ldHJhdmVsXFwubWVtZW50b3dlYlxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC9yZWNvbnN0cnVjdC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSkgfHxcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goL2Ryb3Bib3hcXC5jb20kL2kpICYmIHBhdGhuYW1lLm1hdGNoKC9eXFwvc1xcLy9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSlcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChwYXRobmFtZS5lbmRzV2l0aCgnLnBkZicpKSB7XG4gICAgICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBhdGhuYW1lLmxlbmd0aDsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHBhdGhuYW1lW2ldID09PSAnPScpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgfSBlbHNlIGlmIChwYXRobmFtZVtpXSA9PT0gJy8nKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgICAvLyBEbyBub3RoaW5nXG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzVVJMRW5hYmxlZCh1cmw6IHN0cmluZywgdXNlclNldHRpbmdzOiBVc2VyU2V0dGluZ3MsIHtpc1Byb3RlY3RlZCwgaXNJbkRhcmtMaXN0LCBpc0RhcmtUaGVtZURldGVjdGVkfTogUGFydGlhbDxUYWJJbmZvPiwgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcyA9IHRydWUpOiBib29sZWFuIHtcbiAgICBpZiAoaXNMb2NhbEZpbGUodXJsKSAmJiAhaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzcykge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChpc1Byb3RlY3RlZCAmJiAhdXNlclNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgLy8gT25seSBVUkwncyB3aXRoIGVtYWlscyBhcmUgZ2V0dGluZyBoZXJlIG9uIHRodW5kZXJiaXJkXG4gICAgLy8gU28gd2UgY2FuIHNraXAgdGhlIGNoZWNrcyBhbmQganVzdCByZXR1cm4gdHJ1ZS5cbiAgICBpZiAoX19USFVOREVSQklSRF9fKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBpZiAoaXNQREYodXJsKSkge1xuICAgICAgICByZXR1cm4gdXNlclNldHRpbmdzLmVuYWJsZUZvclBERjtcbiAgICB9XG4gICAgY29uc3QgaXNVUkxJbkRpc2FibGVkTGlzdCA9IGlzVVJMSW5MaXN0KHVybCwgdXNlclNldHRpbmdzLmRpc2FibGVkRm9yKTtcbiAgICBjb25zdCBpc1VSTEluRW5hYmxlZExpc3QgPSBpc1VSTEluTGlzdCh1cmwsIHVzZXJTZXR0aW5ncy5lbmFibGVkRm9yKTtcblxuICAgIGlmICghdXNlclNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHQpIHtcbiAgICAgICAgcmV0dXJuIGlzVVJMSW5FbmFibGVkTGlzdDtcbiAgICB9XG4gICAgaWYgKGlzVVJMSW5FbmFibGVkTGlzdCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKGlzSW5EYXJrTGlzdCB8fCAodXNlclNldHRpbmdzLmRldGVjdERhcmtUaGVtZSAmJiBpc0RhcmtUaGVtZURldGVjdGVkKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiAhaXNVUkxJbkRpc2FibGVkTGlzdDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW4oY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gL15bYS16MC05XFwuXFwtXSskL2kudGVzdChjYW5kaWRhdGUpICYmIGNhbmRpZGF0ZS5pbmRleE9mKCcuLicpID09PSAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZChjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmICghY2FuZGlkYXRlLmluY2x1ZGVzKCcqJykgfHwgIS9eW2EtejAtOVxcLlxcLVxcKl0rJC9pLnRlc3QoY2FuZGlkYXRlKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IGxhYmVscyA9IGNhbmRpZGF0ZS5zcGxpdCgnLicpO1xuICAgIGZvciAoY29uc3QgbGFiZWwgb2YgbGFiZWxzKSB7XG4gICAgICAgIGlmIChsYWJlbCAhPT0gJyonICYmICEvXlthLXowLTlcXC1dKyQvaS50ZXN0KGxhYmVsKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZnVsbHlRdWFsaWZpZWREb21haW5NYXRjaGVzV2lsZGNhcmQod2lsZGNhcmQ6IHN0cmluZywgY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBjb25zdCB3aWxkY2FyZExhYmVscyA9IHdpbGRjYXJkLnRvTG93ZXJDYXNlKCkuc3BsaXQoJy4nKTtcbiAgICBjb25zdCBjYW5kaWRhdGVMYWJlbHMgPSBjYW5kaWRhdGUudG9Mb3dlckNhc2UoKS5zcGxpdCgnLicpO1xuICAgIGlmIChjYW5kaWRhdGVMYWJlbHMubGVuZ3RoIDwgd2lsZGNhcmRMYWJlbHMubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgd2hpbGUgKHdpbGRjYXJkTGFiZWxzLmxlbmd0aCkge1xuICAgICAgICBjb25zdCB3aWxkY2FyZExhYmVsID0gd2lsZGNhcmRMYWJlbHMucG9wKCk7XG4gICAgICAgIGNvbnN0IGNhbmRpZGF0ZUxhYmVsID0gY2FuZGlkYXRlTGFiZWxzLnBvcCgpO1xuICAgICAgICBpZiAod2lsZGNhcmRMYWJlbCAhPT0gJyonICYmIHdpbGRjYXJkTGFiZWwgIT09IGNhbmRpZGF0ZUxhYmVsKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0xvY2FsRmlsZSh1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBCb29sZWFuKHVybCkgJiYgdXJsLnN0YXJ0c1dpdGgoJ2ZpbGU6Ly8vJyk7XG59XG4iLCJpbXBvcnQge2lzRmlyZWZveCwgaXNFZGdlfSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge2dldER1cmF0aW9ufSBmcm9tICcuLi8uLi91dGlscy90aW1lJztcbmltcG9ydCB7aXNQREZ9IGZyb20gJy4uLy4uL3V0aWxzL3VybCc7XG5cbmV4cG9ydCBmdW5jdGlvbiBjYW5JbmplY3RTY3JpcHQodXJsOiBzdHJpbmcgfCBudWxsIHwgdW5kZWZpbmVkKTogYm9vbGVhbiB7XG4gICAgaWYgKHVybCA9PT0gJ2Fib3V0OmJsYW5rJykge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgcmV0dXJuIEJvb2xlYW4odXJsXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2Fib3V0OicpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ21veicpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ3ZpZXctc291cmNlOicpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ3Jlc291cmNlOicpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2Nocm9tZTonKVxuICAgICAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdqYXI6JylcbiAgICAgICAgICAgICYmICF1cmwuc3RhcnRzV2l0aCgnaHR0cHM6Ly9hZGRvbnMubW96aWxsYS5vcmcvJylcbiAgICAgICAgICAgICYmICFpc1BERih1cmwpXG4gICAgICAgICk7XG4gICAgfVxuICAgIGlmIChpc0VkZ2UpIHtcbiAgICAgICAgcmV0dXJuIEJvb2xlYW4odXJsXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2Nocm9tZScpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2RhdGEnKVxuICAgICAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdkZXZ0b29scycpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2VkZ2UnKVxuICAgICAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdodHRwczovL2Nocm9tZS5nb29nbGUuY29tL3dlYnN0b3JlJylcbiAgICAgICAgICAgICYmICF1cmwuc3RhcnRzV2l0aCgnaHR0cHM6Ly9jaHJvbWV3ZWJzdG9yZS5nb29nbGUuY29tLycpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ2h0dHBzOi8vbWljcm9zb2Z0ZWRnZS5taWNyb3NvZnQuY29tL2FkZG9ucycpXG4gICAgICAgICAgICAmJiAhdXJsLnN0YXJ0c1dpdGgoJ3ZpZXctc291cmNlJylcbiAgICAgICAgKTtcbiAgICB9XG4gICAgcmV0dXJuIEJvb2xlYW4odXJsXG4gICAgICAgICYmICF1cmwuc3RhcnRzV2l0aCgnY2hyb21lJylcbiAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdodHRwczovL2Nocm9tZS5nb29nbGUuY29tL3dlYnN0b3JlJylcbiAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdodHRwczovL2Nocm9tZXdlYnN0b3JlLmdvb2dsZS5jb20vJylcbiAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdkYXRhJylcbiAgICAgICAgJiYgIXVybC5zdGFydHNXaXRoKCdkZXZ0b29scycpXG4gICAgICAgICYmICF1cmwuc3RhcnRzV2l0aCgndmlldy1zb3VyY2UnKVxuICAgICk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkU3luY1N0b3JhZ2U8VCBleHRlbmRzIHtba2V5OiBzdHJpbmddOiBhbnl9PihkZWZhdWx0czogVCk6IFByb21pc2U8VCB8IG51bGw+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8VCB8IG51bGw+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGNocm9tZS5zdG9yYWdlLnN5bmMuZ2V0KG51bGwsIChzeW5jOiBhbnkpID0+IHtcbiAgICAgICAgICAgIGlmIChjaHJvbWUucnVudGltZS5sYXN0RXJyb3IpIHtcbiAgICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKGNocm9tZS5ydW50aW1lLmxhc3RFcnJvci5tZXNzYWdlKTtcbiAgICAgICAgICAgICAgICByZXNvbHZlKG51bGwpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgZm9yIChjb25zdCBrZXkgaW4gc3luYykge1xuICAgICAgICAgICAgICAgIC8vIEp1c3QgdG8gYmUgc3VyZTogaHR0cHM6Ly9naXRodWIuY29tL2RhcmtyZWFkZXIvZGFya3JlYWRlci9pc3N1ZXMvNzI3MFxuICAgICAgICAgICAgICAgIC8vIFRoZSB2YWx1ZSBvZiBzeW5jW2tleV0gc2hvdWxkbid0IGJlIG51bGwuXG4gICAgICAgICAgICAgICAgaWYgKCFzeW5jW2tleV0pIHtcbiAgICAgICAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IG1ldGFLZXlzQ291bnQgPSBzeW5jW2tleV0uX19tZXRhX3NwbGl0X2NvdW50O1xuICAgICAgICAgICAgICAgIGlmICghbWV0YUtleXNDb3VudCkge1xuICAgICAgICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICBsZXQgc3RyaW5nID0gJyc7XG4gICAgICAgICAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBtZXRhS2V5c0NvdW50OyBpKyspIHtcbiAgICAgICAgICAgICAgICAgICAgc3RyaW5nICs9IHN5bmNbYCR7a2V5fV8ke2kudG9TdHJpbmcoMzYpfWBdO1xuICAgICAgICAgICAgICAgICAgICBkZWxldGUgc3luY1tgJHtrZXl9XyR7aS50b1N0cmluZygzNil9YF07XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgIHN5bmNba2V5XSA9IEpTT04ucGFyc2Uoc3RyaW5nKTtcbiAgICAgICAgICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKGBzeW5jWyR7a2V5fV06IENvdWxkIG5vdCBwYXJzZSByZWNvcmQgZnJvbSBzeW5jIHN0b3JhZ2U6ICR7c3RyaW5nfWApO1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKG51bGwpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBzeW5jID0ge1xuICAgICAgICAgICAgICAgIC4uLmRlZmF1bHRzLFxuICAgICAgICAgICAgICAgIC4uLnN5bmMsXG4gICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICByZXNvbHZlKHN5bmMpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VCBleHRlbmRzIHtba2V5OiBzdHJpbmddOiBhbnl9PihkZWZhdWx0czogVCk6IFByb21pc2U8VD4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUuc3RvcmFnZS5sb2NhbC5nZXQoZGVmYXVsdHMsIChsb2NhbDogVCkgPT4ge1xuICAgICAgICAgICAgaWYgKGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcikge1xuICAgICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoY2hyb21lLnJ1bnRpbWUubGFzdEVycm9yLm1lc3NhZ2UpO1xuICAgICAgICAgICAgICAgIHJlc29sdmUoZGVmYXVsdHMpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc29sdmUobG9jYWwpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuZnVuY3Rpb24gcHJlcGFyZVN5bmNTdG9yYWdlPFQgZXh0ZW5kcyB7W2tleTogc3RyaW5nXTogYW55fT4odmFsdWVzOiBUKToge1trZXk6IHN0cmluZ106IGFueX0ge1xuICAgIGZvciAoY29uc3Qga2V5IGluIHZhbHVlcykge1xuICAgICAgICBjb25zdCB2YWx1ZSA9IHZhbHVlc1trZXldO1xuICAgICAgICBjb25zdCBzdHJpbmcgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgICAgIC8vIFRoZSBtYXhpbXVtIHNpemUgb2YgYW55IG9uZSBpdGVtIHRoYXQgZWFjaCBleHRlbnNpb24gaXMgYWxsb3dlZCB0byBzdG9yZSBpbiB0aGUgc3luYyBzdG9yYWdlIGFyZWEsXG4gICAgICAgIC8vIGFzIG1lYXN1cmVkIGJ5IHRoZSBKU09OIHN0cmluZ2lmaWNhdGlvbiBvZiB0aGUgaXRlbSdzIHZhbHVlIHBsdXMgdGhlIGxlbmd0aCBvZiBpdHMga2V5LlxuICAgICAgICAvLyBTb3VyY2U6IGh0dHBzOi8vZGV2ZWxvcGVyLm1vemlsbGEub3JnL2VuLVVTL2RvY3MvTW96aWxsYS9BZGQtb25zL1dlYkV4dGVuc2lvbnMvQVBJL3N0b3JhZ2Uvc3luY1xuICAgICAgICBjb25zdCB0b3RhbExlbmd0aCA9IHN0cmluZy5sZW5ndGggKyBrZXkubGVuZ3RoO1xuICAgICAgICBpZiAodG90YWxMZW5ndGggPiBjaHJvbWUuc3RvcmFnZS5zeW5jLlFVT1RBX0JZVEVTX1BFUl9JVEVNKSB7XG4gICAgICAgICAgICAvLyBUaGlzIGxlbmd0aCBsaW1pdCBwZXJtaXRzIHVzIHRvIHN0b3JlIHVwIHRvIDEwMDAgPSAocGFyc2VJbnQoJ3JyJywgMzYpICsgMSkgcmVjb3Jkcy5cbiAgICAgICAgICAgIGNvbnN0IG1heExlbmd0aCA9IGNocm9tZS5zdG9yYWdlLnN5bmMuUVVPVEFfQllURVNfUEVSX0lURU0gLSBrZXkubGVuZ3RoIC0gMSAtIDI7XG4gICAgICAgICAgICBjb25zdCBtaW5pbWFsS2V5c05lZWRlZCA9IE1hdGguY2VpbChzdHJpbmcubGVuZ3RoIC8gbWF4TGVuZ3RoKTtcbiAgICAgICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbWluaW1hbEtleXNOZWVkZWQ7IGkrKykge1xuICAgICAgICAgICAgICAgICh2YWx1ZXMgYXMgYW55KVtgJHtrZXl9XyR7aS50b1N0cmluZygzNil9YF0gPSBzdHJpbmcuc3Vic3RyaW5nKGkgKiBtYXhMZW5ndGgsIChpICsgMSkgKiBtYXhMZW5ndGgpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgKHZhbHVlcyBhcyBhbnkpW2tleV0gPSB7XG4gICAgICAgICAgICAgICAgX19tZXRhX3NwbGl0X2NvdW50OiBtaW5pbWFsS2V5c05lZWRlZCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHZhbHVlcztcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHdyaXRlU3luY1N0b3JhZ2U8VCBleHRlbmRzIHtba2V5OiBzdHJpbmddOiBhbnl9Pih2YWx1ZXM6IFQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICBjb25zdCBwYWNrYWdlZCA9IHByZXBhcmVTeW5jU3RvcmFnZSh2YWx1ZXMpO1xuICAgICAgICBjaHJvbWUuc3RvcmFnZS5zeW5jLnNldChwYWNrYWdlZCwgKCkgPT4ge1xuICAgICAgICAgICAgaWYgKGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcikge1xuICAgICAgICAgICAgICAgIHJlamVjdChjaHJvbWUucnVudGltZS5sYXN0RXJyb3IpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc29sdmUoKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZTxUIGV4dGVuZHMge1trZXk6IHN0cmluZ106IGFueX0+KHZhbHVlczogVCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUuc3RvcmFnZS5sb2NhbC5zZXQodmFsdWVzLCAoKSA9PiB7XG4gICAgICAgICAgICByZXNvbHZlKCk7XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3ZlU3luY1N0b3JhZ2Uoa2V5czogc3RyaW5nW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLnN0b3JhZ2Uuc3luYy5yZW1vdmUoa2V5cywgKCkgPT4ge1xuICAgICAgICAgICAgcmVzb2x2ZSgpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlbW92ZUxvY2FsU3RvcmFnZShrZXlzOiBzdHJpbmdbXSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUuc3RvcmFnZS5sb2NhbC5yZW1vdmUoa2V5cywgKCkgPT4ge1xuICAgICAgICAgICAgcmVzb2x2ZSgpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldENvbW1hbmRzKCk6IFByb21pc2U8Y2hyb21lLmNvbW1hbmRzLkNvbW1hbmRbXT4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTxjaHJvbWUuY29tbWFuZHMuQ29tbWFuZFtdPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBpZiAoIWNocm9tZS5jb21tYW5kcykge1xuICAgICAgICAgICAgcmVzb2x2ZShbXSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY2hyb21lLmNvbW1hbmRzLmdldEFsbCgoY29tbWFuZHMpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kcykge1xuICAgICAgICAgICAgICAgIHJlc29sdmUoY29tbWFuZHMpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICByZXNvbHZlKFtdKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBrZWVwTGlzdGVuaW5nVG9FdmVudHMoKTogKCkgPT4gdm9pZCB7XG4gICAgbGV0IGludGVydmFsSWQgPSAwO1xuICAgIGNvbnN0IGtlZXBIb3BlQWxpdmUgPSAoKSA9PiB7XG4gICAgICAgIGludGVydmFsSWQgPSBzZXRJbnRlcnZhbChjaHJvbWUucnVudGltZS5nZXRQbGF0Zm9ybUluZm8sIGdldER1cmF0aW9uKHtzZWNvbmRzOiAxMH0pKTtcbiAgICB9O1xuICAgIGNocm9tZS5ydW50aW1lLm9uU3RhcnR1cC5hZGRMaXN0ZW5lcihrZWVwSG9wZUFsaXZlKTtcbiAgICBrZWVwSG9wZUFsaXZlKCk7XG4gICAgY29uc3Qgc3RvcExpc3RlbmluZyA9ICgpID0+IHtcbiAgICAgICAgY2xlYXJJbnRlcnZhbChpbnRlcnZhbElkKTtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUub25TdGFydHVwLnJlbW92ZUxpc3RlbmVyKGtlZXBIb3BlQWxpdmUpO1xuICAgIH07XG4gICAgcmV0dXJuIHN0b3BMaXN0ZW5pbmc7XG59XG4iLCJpbXBvcnQge2dldFVJTGFuZ3VhZ2V9IGZyb20gJy4vbG9jYWxlcyc7XG5pbXBvcnQge2lzRWRnZSwgaXNNb2JpbGV9IGZyb20gJy4vcGxhdGZvcm0nO1xuXG4vLyBXaGl0ZWxhYmVsZWQgLSBleHRlcm5hbCBsaW5rcyByZW1vdmVkXG5leHBvcnQgY29uc3QgSE9NRVBBR0VfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IEJMT0dfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IE5FV1NfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IERFVlRPT0xTX0RPQ1NfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IERPTkFURV9VUkwgPSAnIyc7XG5leHBvcnQgY29uc3QgR0lUSFVCX1VSTCA9ICcjJztcbmV4cG9ydCBjb25zdCBNT0JJTEVfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IFBSSVZBQ1lfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IFRXSVRURVJfVVJMID0gJyMnO1xuZXhwb3J0IGNvbnN0IFVOSU5TVEFMTF9VUkwgPSAnIyc7XG5leHBvcnQgY29uc3QgSEVMUF9VUkwgPSAnIyc7XG5leHBvcnQgY29uc3QgQ09ORklHX1VSTF9CQVNFID0gJyMnO1xuXG5jb25zdCBoZWxwTG9jYWxlcyA9IFtcbiAgICAnYmUnLFxuICAgICdjcycsXG4gICAgJ2RlJyxcbiAgICAnZW4nLFxuICAgICdlcycsXG4gICAgJ2ZyJyxcbiAgICAnaXQnLFxuICAgICdqYScsXG4gICAgJ25sJyxcbiAgICAncHQnLFxuICAgICdydScsXG4gICAgJ3NyJyxcbiAgICAndHInLFxuICAgICd6aC1DTicsXG4gICAgJ3poLVRXJyxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRIZWxwVVJMKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIEhFTFBfVVJMO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QmxvZ1Bvc3RVUkwocG9zdElkOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBCTE9HX1VSTDtcbn1cbiIsImltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZH0gZnJvbSAnLi9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5sZXQgb3ZlcnJpZGU6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcblxubGV0IHF1ZXJ5OiBNZWRpYVF1ZXJ5TGlzdCB8IG51bGwgPSBudWxsO1xuY29uc3Qgb25DaGFuZ2U6ICh7bWF0Y2hlc306IHttYXRjaGVzOiBib29sZWFufSkgPT4gdm9pZCA9ICh7bWF0Y2hlc30pID0+IGxpc3RlbmVycy5mb3JFYWNoKChsaXN0ZW5lcikgPT4gbGlzdGVuZXIobWF0Y2hlcykpO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDwoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3RvcihjYWxsYmFjazogKGlzRGFyazogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICAgIGxpc3RlbmVycy5hZGQoY2FsbGJhY2spO1xuICAgIGlmIChxdWVyeSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIHF1ZXJ5ID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpO1xuICAgIGlmIChpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkKSB7XG4gICAgICAgIC8vIE1lZGlhUXVlcnlMaXN0IGNoYW5nZSBldmVudCBpcyBub3QgY2FuY2VsbGFibGUgYW5kIGRvZXMgbm90IGJ1YmJsZVxuICAgICAgICBxdWVyeS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkuYWRkTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHN0b3BDb2xvclNjaGVtZUNoYW5nZURldGVjdG9yKCk6IHZvaWQge1xuICAgIGlmICghcXVlcnkgfHwgIW9uQ2hhbmdlKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgb25DaGFuZ2UpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIHF1ZXJ5LnJlbW92ZUxpc3RlbmVyKG9uQ2hhbmdlKTtcbiAgICB9XG4gICAgbGlzdGVuZXJzLmNsZWFyKCk7XG4gICAgcXVlcnkgPSBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZW11bGF0ZUNvbG9yU2NoZW1lKGNvbG9yU2NoZW1lOiAnbGlnaHQnIHwgJ2RhcmsnKTogdm9pZCB7XG4gICAgaWYgKF9fVEVTVF9fKSB7XG4gICAgICAgIGNvbnN0IGlzRGFyayA9IGNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgICAgIG92ZXJyaWRlID0gaXNEYXJrO1xuICAgICAgICBsaXN0ZW5lcnMuZm9yRWFjaCgobCkgPT4gbChpc0RhcmspKTtcbiAgICB9XG59XG5cbmV4cG9ydCBjb25zdCBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCA9ICgpOiBib29sZWFuID0+IChfX1RFU1RfXyAmJiB0eXBlb2Ygb3ZlcnJpZGUgPT09ICdib29sZWFuJykgPyBvdmVycmlkZSA6IChxdWVyeSB8fCBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJykpLm1hdGNoZXM7XG4iLCJleHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9CRyB7XG4gICAgR0VUX0RBVEEgPSAndWktYmctZ2V0LWRhdGEnLFxuICAgIEdFVF9ERVZUT09MU19EQVRBID0gJ3VpLWJnLWdldC1kZXZ0b29scy1kYXRhJyxcbiAgICBTVUJTQ1JJQkVfVE9fQ0hBTkdFUyA9ICd1aS1iZy1zdWJzY3JpYmUtdG8tY2hhbmdlcycsXG4gICAgVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTID0gJ3VpLWJnLXVuc3Vic2NyaWJlLWZyb20tY2hhbmdlcycsXG4gICAgQ0hBTkdFX1NFVFRJTkdTID0gJ3VpLWJnLWNoYW5nZS1zZXR0aW5ncycsXG4gICAgU0VUX1RIRU1FID0gJ3VpLWJnLXNldC10aGVtZScsXG4gICAgVE9HR0xFX0FDVElWRV9UQUIgPSAndWktYmctdG9nZ2xlLWFjdGl2ZS10YWInLFxuICAgIE1BUktfTkVXU19BU19SRUFEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1yZWFkJyxcbiAgICBNQVJLX05FV1NfQVNfRElTUExBWUVEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1kaXNwbGF5ZWQnLFxuICAgIExPQURfQ09ORklHID0gJ3VpLWJnLWxvYWQtY29uZmlnJyxcbiAgICBBUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMgPSAndWktYmctcmVzZXQtZGV2LWR5bmFtaWMtdGhlbWUtZml4ZXMnLFxuICAgIEFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMgPSAndWktYmctYXBwbHktZGV2LWludmVyc2lvbi1maXhlcycsXG4gICAgUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBBUFBMWV9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1hcHBseS1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgUkVTRVRfREVWX1NUQVRJQ19USEVNRVMgPSAndWktYmctcmVzZXQtZGV2LXN0YXRpYy10aGVtZXMnLFxuICAgIFNUQVJUX0FDVElWQVRJT04gPSAndWktYmctc3RhcnQtYWN0aXZhdGlvbicsXG4gICAgUkVTRVRfQUNUSVZBVElPTiA9ICd1aS1iZy1yZXNldC1hY3RpdmF0aW9uJyxcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ3VpLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIEhJREVfSElHSExJR0hUUyA9ICd1aS1iZy1oaWRlLWhpZ2hsaWdodHMnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQkd0b1VJIHtcbiAgICBDSEFOR0VTID0gJ2JnLXVpLWNoYW5nZXMnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENTU19VUERBVEUgPSAnZGVidWctYmctdWktY3NzLXVwZGF0ZScsXG4gICAgVVBEQVRFID0gJ2RlYnVnLWJnLXVpLXVwZGF0ZSdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIEFERF9DU1NfRklMVEVSID0gJ2JnLWNzLWFkZC1jc3MtZmlsdGVyJyxcbiAgICBBRERfRFlOQU1JQ19USEVNRSA9ICdiZy1jcy1hZGQtZHluYW1pYy10aGVtZScsXG4gICAgQUREX1NUQVRJQ19USEVNRSA9ICdiZy1jcy1hZGQtc3RhdGljLXRoZW1lJyxcbiAgICBBRERfU1ZHX0ZJTFRFUiA9ICdiZy1jcy1hZGQtc3ZnLWZpbHRlcicsXG4gICAgQ0xFQU5fVVAgPSAnYmctY3MtY2xlYW4tdXAnLFxuICAgIEZFVENIX1JFU1BPTlNFID0gJ2JnLWNzLWZldGNoLXJlc3BvbnNlJyxcbiAgICBVTlNVUFBPUlRFRF9TRU5ERVIgPSAnYmctY3MtdW5zdXBwb3J0ZWQtc2VuZGVyJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b0NTIHtcbiAgICBSRUxPQUQgPSAnZGVidWctYmctY3MtcmVsb2FkJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9CRyB7XG4gICAgQ09MT1JfU0NIRU1FX0NIQU5HRSA9ICdjcy1iZy1jb2xvci1zY2hlbWUtY2hhbmdlJyxcbiAgICBEQVJLX1RIRU1FX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtZGV0ZWN0ZWQnLFxuICAgIERBUktfVEhFTUVfTk9UX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtbm90LWRldGVjdGVkJyxcbiAgICBGRVRDSCA9ICdjcy1iZy1mZXRjaCcsXG4gICAgRE9DVU1FTlRfQ09OTkVDVCA9ICdjcy1iZy1kb2N1bWVudC1jb25uZWN0JyxcbiAgICBET0NVTUVOVF9GT1JHRVQgPSAnY3MtYmctZG9jdW1lbnQtZm9yZ2V0JyxcbiAgICBET0NVTUVOVF9GUkVFWkUgPSAnY3MtYmctZG9jdW1lbnQtZnJlZXplJyxcbiAgICBET0NVTUVOVF9SRVNVTUUgPSAnY3MtYmctZG9jdW1lbnQtcmVzdW1lJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBMT0cgPSAnZGVidWctY3MtYmctbG9nJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9VSSB7XG4gICAgRVhQT1JUX0NTU19SRVNQT05TRSA9ICdjcy11aS1leHBvcnQtY3NzLXJlc3BvbnNlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9DUyB7XG4gICAgRVhQT1JUX0NTUyA9ICd1aS1jcy1leHBvcnQtY3NzJ1xufVxuIiwiZXhwb3J0IGludGVyZmFjZSBUZXh0UmFuZ2Uge1xuICAgIHN0YXJ0OiBudW1iZXI7XG4gICAgZW5kOiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRUZXh0UG9zaXRpb25NZXNzYWdlKHRleHQ6IHN0cmluZywgaW5kZXg6IG51bWJlcik6IHN0cmluZyB7XG4gICAgaWYgKCFpc0Zpbml0ZShpbmRleCkpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBXcm9uZyBjaGFyIGluZGV4ICR7aW5kZXh9YCk7XG4gICAgfVxuICAgIGxldCBtZXNzYWdlID0gJyc7XG4gICAgbGV0IGxpbmUgPSAwO1xuICAgIGxldCBwcmV2TG46IG51bWJlcjtcbiAgICBsZXQgbmV4dExuID0gMDtcbiAgICBkbyB7XG4gICAgICAgIGxpbmUrKztcbiAgICAgICAgcHJldkxuID0gbmV4dExuO1xuICAgICAgICBuZXh0TG4gPSB0ZXh0LmluZGV4T2YoJ1xcbicsIHByZXZMbiArIDEpO1xuICAgIH0gd2hpbGUgKG5leHRMbiA+PSAwICYmIG5leHRMbiA8PSBpbmRleCk7XG4gICAgY29uc3QgY29sdW1uID0gaW5kZXggLSBwcmV2TG47XG4gICAgbWVzc2FnZSArPSBgbGluZSAke2xpbmV9LCBjb2x1bW4gJHtjb2x1bW59YDtcbiAgICBtZXNzYWdlICs9ICdcXG4nO1xuICAgIGlmIChpbmRleCA8IHRleHQubGVuZ3RoKSB7XG4gICAgICAgIG1lc3NhZ2UgKz0gdGV4dC5zdWJzdHJpbmcocHJldkxuICsgMSwgbmV4dExuKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBtZXNzYWdlICs9IHRleHQuc3Vic3RyaW5nKHRleHQubGFzdEluZGV4T2YoJ1xcbicpICsgMSk7XG4gICAgfVxuICAgIG1lc3NhZ2UgKz0gJ1xcbic7XG4gICAgbWVzc2FnZSArPSBgJHtuZXcgQXJyYXkoY29sdW1uKS5qb2luKCctJyl9XmA7XG4gICAgcmV0dXJuIG1lc3NhZ2U7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRUZXh0RGlmZkluZGV4KGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgICBjb25zdCBzaG9ydCA9IE1hdGgubWluKGEubGVuZ3RoLCBiLmxlbmd0aCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzaG9ydDsgaSsrKSB7XG4gICAgICAgIGlmIChhW2ldICE9PSBiW2ldKSB7XG4gICAgICAgICAgICByZXR1cm4gaTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBpZiAoYS5sZW5ndGggIT09IGIubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBzaG9ydDtcbiAgICB9XG4gICAgcmV0dXJuIC0xO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VBcnJheSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gICAgcmV0dXJuIHRleHQucmVwbGFjZSgvXFxyL2csICcnKVxuICAgICAgICAuc3BsaXQoJ1xcbicpXG4gICAgICAgIC5tYXAoKHMpID0+IHMudHJpbSgpKVxuICAgICAgICAuZmlsdGVyKChzKSA9PiBzKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdEFycmF5KGFycjogcmVhZG9ubHkgc3RyaW5nW10pOiBzdHJpbmcge1xuICAgIHJldHVybiBhcnIuY29uY2F0KCcnKS5qb2luKCdcXG4nKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldE1hdGNoZXMocmVnZXg6IFJlZ0V4cCwgaW5wdXQ6IHN0cmluZywgZ3JvdXAgPSAwKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IG1hdGNoZXM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IG06IFJlZ0V4cE1hdGNoQXJyYXkgfCBudWxsO1xuICAgIHdoaWxlICgobSA9IHJlZ2V4LmV4ZWMoaW5wdXQpKSkge1xuICAgICAgICBtYXRjaGVzLnB1c2gobVtncm91cF0pO1xuICAgIH1cbiAgICByZXR1cm4gbWF0Y2hlcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldE1hdGNoZXNXaXRoT2Zmc2V0cyhyZWdleDogUmVnRXhwLCBpbnB1dDogc3RyaW5nLCBncm91cCA9IDApOiBBcnJheTx7dGV4dDogc3RyaW5nOyBvZmZzZXQ6IG51bWJlcn0+IHtcbiAgICBjb25zdCBtYXRjaGVzOiBBcnJheTx7dGV4dDogc3RyaW5nOyBvZmZzZXQ6IG51bWJlcn0+ID0gW107XG4gICAgbGV0IG06IFJlZ0V4cE1hdGNoQXJyYXkgfCBudWxsO1xuICAgIHdoaWxlICgobSA9IHJlZ2V4LmV4ZWMoaW5wdXQpKSkge1xuICAgICAgICBtYXRjaGVzLnB1c2goe3RleHQ6IG1bZ3JvdXBdLCBvZmZzZXQ6IG0uaW5kZXghfSk7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaGVzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0U3RyaW5nU2l6ZSh2YWx1ZTogc3RyaW5nKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdmFsdWUubGVuZ3RoICogMjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEhhc2hDb2RlKHRleHQ6IHN0cmluZyk6IG51bWJlciB7XG4gICAgY29uc3QgbGVuID0gdGV4dC5sZW5ndGg7XG4gICAgbGV0IGhhc2ggPSAwO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3QgYyA9IHRleHQuY2hhckNvZGVBdChpKTtcbiAgICAgICAgaGFzaCA9ICgoaGFzaCA8PCA1KSAtIGhhc2ggKyBjKSAmIDQyOTQ5NjcyOTU7XG4gICAgfVxuICAgIHJldHVybiBoYXNoO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZXNjYXBlUmVnRXhwU3BlY2lhbENoYXJzKGlucHV0OiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBpbnB1dC5yZXBsYWNlQWxsKC9bXFxeJC4qKz9cXChcXClcXFtcXF17fXxcXC1cXFxcXS9nLCAnXFxcXCQmJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRQYXJlbnRoZXNlc1JhbmdlKGlucHV0OiBzdHJpbmcsIHNlYXJjaFN0YXJ0SW5kZXggPSAwKTogVGV4dFJhbmdlIHwgbnVsbCB7XG4gICAgcmV0dXJuIGdldE9wZW5DbG9zZVJhbmdlKGlucHV0LCBzZWFyY2hTdGFydEluZGV4LCAnKCcsICcpJywgW10pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0T3BlbkNsb3NlUmFuZ2UoXG4gICAgaW5wdXQ6IHN0cmluZyxcbiAgICBzZWFyY2hTdGFydEluZGV4OiBudW1iZXIsXG4gICAgb3BlblRva2VuOiBzdHJpbmcsXG4gICAgY2xvc2VUb2tlbjogc3RyaW5nLFxuICAgIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdLFxuKTogVGV4dFJhbmdlIHwgbnVsbCB7XG4gICAgbGV0IGluZGV4T2Y6ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gbnVtYmVyO1xuICAgIGlmIChleGNsdWRlUmFuZ2VzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICBpbmRleE9mID0gKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBpbnB1dC5pbmRleE9mKHRva2VuLCBwb3MpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIGluZGV4T2YgPSAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQsIHRva2VuLCBwb3MsIGV4Y2x1ZGVSYW5nZXMpO1xuICAgIH1cblxuICAgIGNvbnN0IHtsZW5ndGh9ID0gaW5wdXQ7XG4gICAgbGV0IGRlcHRoID0gMDtcbiAgICBsZXQgZmlyc3RPcGVuSW5kZXggPSAtMTtcbiAgICBmb3IgKGxldCBpID0gc2VhcmNoU3RhcnRJbmRleDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmIChkZXB0aCA9PT0gMCkge1xuICAgICAgICAgICAgY29uc3Qgb3BlbkluZGV4ID0gaW5kZXhPZihvcGVuVG9rZW4sIGkpO1xuICAgICAgICAgICAgaWYgKG9wZW5JbmRleCA8IDApIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGZpcnN0T3BlbkluZGV4ID0gb3BlbkluZGV4O1xuICAgICAgICAgICAgZGVwdGgrKztcbiAgICAgICAgICAgIGkgPSBvcGVuSW5kZXg7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBjbG9zZUluZGV4ID0gaW5kZXhPZihjbG9zZVRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChjbG9zZUluZGV4IDwgMCkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3Qgb3BlbkluZGV4ID0gaW5kZXhPZihvcGVuVG9rZW4sIGkpO1xuICAgICAgICAgICAgaWYgKG9wZW5JbmRleCA8IDAgfHwgY2xvc2VJbmRleCA8PSBvcGVuSW5kZXgpIHtcbiAgICAgICAgICAgICAgICBkZXB0aC0tO1xuICAgICAgICAgICAgICAgIGlmIChkZXB0aCA9PT0gMCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4ge3N0YXJ0OiBmaXJzdE9wZW5JbmRleCwgZW5kOiBjbG9zZUluZGV4ICsgMX07XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGkgPSBjbG9zZUluZGV4O1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBkZXB0aCsrO1xuICAgICAgICAgICAgICAgIGkgPSBvcGVuSW5kZXg7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmZ1bmN0aW9uIGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQ6IHN0cmluZywgc2VhcmNoOiBzdHJpbmcsIHBvc2l0aW9uOiBudW1iZXIsIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdKSB7XG4gICAgY29uc3QgaSA9IGlucHV0LmluZGV4T2Yoc2VhcmNoLCBwb3NpdGlvbik7XG4gICAgY29uc3QgZXhjbHVzaW9uID0gZXhjbHVkZVJhbmdlcy5maW5kKChyKSA9PiBpID49IHIuc3RhcnQgJiYgaSA8IHIuZW5kKTtcbiAgICBpZiAoZXhjbHVzaW9uKSB7XG4gICAgICAgIHJldHVybiBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCBzZWFyY2gsIGV4Y2x1c2lvbi5lbmQsIGV4Y2x1ZGVSYW5nZXMpO1xuICAgIH1cbiAgICByZXR1cm4gaTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0RXhjbHVkaW5nKGlucHV0OiBzdHJpbmcsIHNlcGFyYXRvcjogc3RyaW5nLCBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBwYXJ0czogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgY29tbWFJbmRleCA9IC0xO1xuICAgIGxldCBjdXJySW5kZXggPSAwO1xuICAgIHdoaWxlICgoY29tbWFJbmRleCA9IGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQsIHNlcGFyYXRvciwgY3VyckluZGV4LCBleGNsdWRlUmFuZ2VzKSkgPj0gMCkge1xuICAgICAgICBwYXJ0cy5wdXNoKGlucHV0LnN1YnN0cmluZyhjdXJySW5kZXgsIGNvbW1hSW5kZXgpLnRyaW0oKSk7XG4gICAgICAgIGN1cnJJbmRleCA9IGNvbW1hSW5kZXggKyAxO1xuICAgIH1cbiAgICBwYXJ0cy5wdXNoKGlucHV0LnN1YnN0cmluZyhjdXJySW5kZXgpLnRyaW0oKSk7XG4gICAgcmV0dXJuIHBhcnRzO1xufVxuIiwiaW1wb3J0IHR5cGUge1RoZW1lfSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5cbi8vIEV4Y2x1ZGUgZm9udCBsaWJyYXJpZXMgdG8gcHJlc2VydmUgaWNvbnNcbmNvbnN0IGV4Y2x1ZGVkU2VsZWN0b3JzID0gW1xuICAgICdwcmUnLCAncHJlIConLCAnY29kZScsXG4gICAgJ1thcmlhLWhpZGRlbj1cInRydWVcIl0nLFxuXG4gICAgLy8gRm9udCBBd2Vzb21lXG4gICAgJ1tjbGFzcyo9XCJmYS1cIl0nLFxuICAgICcuZmEnLCAnLmZhYicsICcuZmFkJywgJy5mYWwnLCAnLmZhcicsICcuZmFzJywgJy5mYXNzJywgJy5mYXNyJywgJy5mYXQnLFxuXG4gICAgLy8gR2VuZXJpYyBtYXRjaGVzIGZvciBpY29uL3N5bWJvbCBmb250c1xuICAgICcuaWNvZm9udCcsICdbc3R5bGUqPVwiZm9udC1cIl0nLFxuICAgICdbY2xhc3MqPVwiaWNvblwiXScsICdbY2xhc3MqPVwiSWNvblwiXScsXG4gICAgJ1tjbGFzcyo9XCJzeW1ib2xcIl0nLCAnW2NsYXNzKj1cIlN5bWJvbFwiXScsXG5cbiAgICAvLyBHbHlwaCBJY29uc1xuICAgICcuZ2x5cGhpY29uJyxcblxuICAgIC8vIE1hdGVyaWFsIERlc2lnblxuICAgICdbY2xhc3MqPVwibWF0ZXJpYWwtc3ltYm9sXCJdJywgJ1tjbGFzcyo9XCJtYXRlcmlhbC1pY29uXCJdJyxcblxuICAgIC8vIE1VSVxuICAgICdtdScsICdbY2xhc3MqPVwibXUtXCJdJyxcblxuICAgIC8vIFR5cGljb25zXG4gICAgJy50eXBjbicsXG5cbiAgICAvLyBWaWRlb2pzIGZvbnRcbiAgICAnW2NsYXNzKj1cInZqcy1cIl0nLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVRleHRTdHlsZShjb25maWc6IFRoZW1lKTogc3RyaW5nIHtcbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcbiAgICBsaW5lcy5wdXNoKGAqOm5vdCgke2V4Y2x1ZGVkU2VsZWN0b3JzLmpvaW4oJywgJyl9KSB7YCk7XG5cbiAgICBpZiAoY29uZmlnLnVzZUZvbnQgJiYgY29uZmlnLmZvbnRGYW1pbHkpIHtcbiAgICAgICAgbGluZXMucHVzaChgICBmb250LWZhbWlseTogJHtjb25maWcuZm9udEZhbWlseX0gIWltcG9ydGFudDtgKTtcbiAgICB9XG5cbiAgICBpZiAoY29uZmlnLnRleHRTdHJva2UgPiAwKSB7XG4gICAgICAgIGxpbmVzLnB1c2goYCAgLXdlYmtpdC10ZXh0LXN0cm9rZTogJHtjb25maWcudGV4dFN0cm9rZX1weCAhaW1wb3J0YW50O2ApO1xuICAgICAgICBsaW5lcy5wdXNoKGAgIHRleHQtc3Ryb2tlOiAke2NvbmZpZy50ZXh0U3Ryb2tlfXB4ICFpbXBvcnRhbnQ7YCk7XG4gICAgfVxuXG4gICAgbGluZXMucHVzaCgnfScpO1xuXG4gICAgcmV0dXJuIGxpbmVzLmpvaW4oJ1xcbicpO1xufVxuIiwiZnVuY3Rpb24gaXNBcnJheUxpa2U8VD4oaXRlbXM6IEl0ZXJhYmxlPFQ+IHwgQXJyYXlMaWtlPFQ+KTogaXRlbXMgaXMgQXJyYXlMaWtlPFQ+IHtcbiAgICByZXR1cm4gKGl0ZW1zIGFzIEFycmF5TGlrZTxUPikubGVuZ3RoICE9IG51bGw7XG59XG5cbi8vIE5PVEU6IEl0ZXJhdGluZyBBcnJheS1saWtlIGl0ZW1zIHVzaW5nIGBmb3IgLi4gb2ZgIGlzIDN4IHNsb3dlciBpbiBGaXJlZm94XG4vLyBodHRwczovL2pzYmVuLmNoL2tpZE9wXG5leHBvcnQgZnVuY3Rpb24gZm9yRWFjaDxUPihpdGVtczogSXRlcmFibGU8VD4gfCBBcnJheUxpa2U8VD4gfCBTZXQ8VD4sIGl0ZXJhdG9yOiAoaXRlbTogVCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIGlmIChpc0FycmF5TGlrZShpdGVtcykpIHtcbiAgICAgICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IGl0ZW1zLmxlbmd0aDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgICAgICBpdGVyYXRvcihpdGVtc1tpXSk7XG4gICAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgICAgICAgIGl0ZXJhdG9yKGl0ZW0pO1xuICAgICAgICB9XG4gICAgfVxufVxuXG4vLyBOT1RFOiBQdXNoaW5nIGl0ZW1zIGxpa2UgYGFyci5wdXNoKC4uLml0ZW1zKWAgaXMgM3ggc2xvd2VyIGluIEZpcmVmb3hcbi8vIGh0dHBzOi8vanNiZW4uY2gvbnI5T0ZcbmV4cG9ydCBmdW5jdGlvbiBwdXNoPFQ+KGFycmF5OiBUW10sIGFkZGl0aW9uOiBJdGVyYWJsZTxUPiB8IEFycmF5TGlrZTxUPik6IHZvaWQge1xuICAgIGZvckVhY2goYWRkaXRpb24sIChhKSA9PiBhcnJheS5wdXNoKGEpKTtcbn1cblxuLy8gTk9URTogVXNpbmcgYEFycmF5LmZyb20oKWAgaXMgMnggKEZGKSDigJQgNXggKENocm9tZSkgc2xvd2VyIGZvciBBcnJheUxpa2UgKG5vdCBmb3IgSXRlcmFibGUpXG4vLyBodHRwczovL2pzYmVuLmNoL0ZKMW1PXG4vLyBodHRwczovL2pzYmVuLmNoL1ptVmlMXG5leHBvcnQgZnVuY3Rpb24gdG9BcnJheTxUPihpdGVtczogQXJyYXlMaWtlPFQ+KTogVFtdIHtcbiAgICBjb25zdCByZXN1bHRzOiBUW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gaXRlbXMubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgcmVzdWx0cy5wdXNoKGl0ZW1zW2ldKTtcbiAgICB9XG4gICAgcmV0dXJuIHJlc3VsdHM7XG59XG4iLCJpbXBvcnQge3B1c2h9IGZyb20gJy4uLy4uL3V0aWxzL2FycmF5JztcblxuaW50ZXJmYWNlIFNpdGVGaXgge1xuICAgIHVybDogc3RyaW5nW107XG4gICAgW3Byb3A6IHN0cmluZ106IGFueTtcbn1cblxuaW50ZXJmYWNlIFNpdGVzRml4ZXNGb3JtYXRPcHRpb25zIHtcbiAgICBwcm9wczogc3RyaW5nW107XG4gICAgZ2V0UHJvcENvbW1hbmROYW1lOiAocHJvcDogc3RyaW5nKSA9PiBzdHJpbmc7XG4gICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcDogc3RyaW5nLCB2YWx1ZTogc3RyaW5nIHwgc3RyaW5nW10pID0+IHN0cmluZztcbiAgICBzaG91bGRJZ25vcmVQcm9wOiAocHJvcDogc3RyaW5nLCB2YWx1ZTogc3RyaW5nIHwgc3RyaW5nW10pID0+IGJvb2xlYW47XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRTaXRlc0ZpeGVzQ29uZmlnKGZpeGVzOiBTaXRlRml4W10sIG9wdGlvbnM6IFNpdGVzRml4ZXNGb3JtYXRPcHRpb25zKTogc3RyaW5nIHtcbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblxuICAgIGZpeGVzLmZvckVhY2goKGZpeCwgaSkgPT4ge1xuICAgICAgICBwdXNoKGxpbmVzLCBmaXgudXJsKTtcbiAgICAgICAgb3B0aW9ucy5wcm9wcy5mb3JFYWNoKChwcm9wKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBjb21tYW5kID0gb3B0aW9ucy5nZXRQcm9wQ29tbWFuZE5hbWUocHJvcCk7XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IGZpeFtwcm9wXTtcbiAgICAgICAgICAgIGlmIChvcHRpb25zLnNob3VsZElnbm9yZVByb3AocHJvcCwgdmFsdWUpKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgbGluZXMucHVzaCgnJyk7XG4gICAgICAgICAgICBsaW5lcy5wdXNoKGNvbW1hbmQpO1xuICAgICAgICAgICAgY29uc3QgZm9ybWF0dGVkVmFsdWUgPSBvcHRpb25zLmZvcm1hdFByb3BWYWx1ZShwcm9wLCB2YWx1ZSk7XG4gICAgICAgICAgICBpZiAoZm9ybWF0dGVkVmFsdWUpIHtcbiAgICAgICAgICAgICAgICBsaW5lcy5wdXNoKGZvcm1hdHRlZFZhbHVlKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICAgIGlmIChpIDwgZml4ZXMubGVuZ3RoIC0gMSkge1xuICAgICAgICAgICAgbGluZXMucHVzaCgnJyk7XG4gICAgICAgICAgICBsaW5lcy5wdXNoKCc9Jy5yZXBlYXQoMzIpKTtcbiAgICAgICAgICAgIGxpbmVzLnB1c2goJycpO1xuICAgICAgICB9XG4gICAgfSk7XG5cbiAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICByZXR1cm4gbGluZXMuam9pbignXFxuJyk7XG59XG4iLCJleHBvcnQgdHlwZSBNYXRyaXg1eDUgPSBbXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdXG5dO1xuXG5leHBvcnQgdHlwZSBNYXRyaXg1eDEgPSBbXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeCA9IE1hdHJpeDV4NSB8IE1hdHJpeDV4MTtcblxuZXhwb3J0IGZ1bmN0aW9uIHNjYWxlKHg6IG51bWJlciwgaW5Mb3c6IG51bWJlciwgaW5IaWdoOiBudW1iZXIsIG91dExvdzogbnVtYmVyLCBvdXRIaWdoOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoeCAtIGluTG93KSAqIChvdXRIaWdoIC0gb3V0TG93KSAvIChpbkhpZ2ggLSBpbkxvdykgKyBvdXRMb3c7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFtcCh4OiBudW1iZXIsIG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWluKG1heCwgTWF0aC5tYXgobWluLCB4KSk7XG59XG5cbi8vIE5vdGU6IHRoZSBjYWxsZXIgaXMgcmVzcG9uc2libGUgZm9yIGVuc3VyaW5nIHRoYXQgbWF0cml4IGRpbWVuc2lvbnMgbWFrZSBzZW5zZVxuZXhwb3J0IGZ1bmN0aW9uIG11bHRpcGx5TWF0cmljZXM8TSBleHRlbmRzIE1hdHJpeD4obTE6IE1hdHJpeDV4NSwgbTI6IE1hdHJpeDV4NSB8IE1hdHJpeDV4MSk6IE0ge1xuICAgIGNvbnN0IHJlc3VsdDogbnVtYmVyW11bXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBtMS5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICByZXN1bHRbaV0gPSBbXTtcbiAgICAgICAgZm9yIChsZXQgaiA9IDAsIGxlbjIgPSBtMlswXS5sZW5ndGg7IGogPCBsZW4yOyBqKyspIHtcbiAgICAgICAgICAgIGxldCBzdW0gPSAwO1xuICAgICAgICAgICAgZm9yIChsZXQgayA9IDAsIGxlbjMgPSBtMVswXS5sZW5ndGg7IGsgPCBsZW4zOyBrKyspIHtcbiAgICAgICAgICAgICAgICBzdW0gKz0gbTFbaV1ba10gKiBtMltrXVtqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc3VsdFtpXVtqXSA9IHN1bTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0IGFzIE07XG59XG4iLCJpbXBvcnQgdHlwZSB7VGhlbWV9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Y2xhbXAsIG11bHRpcGx5TWF0cmljZXN9IGZyb20gJy4uLy4uL3V0aWxzL21hdGgnO1xuaW1wb3J0IHR5cGUge01hdHJpeDV4MSwgTWF0cml4NXg1fSBmcm9tICcuLi8uLi91dGlscy9tYXRoJztcblxuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRmlsdGVyTWF0cml4KGNvbmZpZzogVGhlbWUpOiBNYXRyaXg1eDUge1xuICAgIGxldCBtOiBNYXRyaXg1eDUgPSBNYXRyaXguaWRlbnRpdHkoKTtcbiAgICBpZiAoY29uZmlnLnNlcGlhICE9PSAwKSB7XG4gICAgICAgIG0gPSBtdWx0aXBseU1hdHJpY2VzKG0sIE1hdHJpeC5zZXBpYShjb25maWcuc2VwaWEgLyAxMDApKTtcbiAgICB9XG4gICAgaWYgKGNvbmZpZy5ncmF5c2NhbGUgIT09IDApIHtcbiAgICAgICAgbSA9IG11bHRpcGx5TWF0cmljZXMobSwgTWF0cml4LmdyYXlzY2FsZShjb25maWcuZ3JheXNjYWxlIC8gMTAwKSk7XG4gICAgfVxuICAgIGlmIChjb25maWcuY29udHJhc3QgIT09IDEwMCkge1xuICAgICAgICBtID0gbXVsdGlwbHlNYXRyaWNlcyhtLCBNYXRyaXguY29udHJhc3QoY29uZmlnLmNvbnRyYXN0IC8gMTAwKSk7XG4gICAgfVxuICAgIGlmIChjb25maWcuYnJpZ2h0bmVzcyAhPT0gMTAwKSB7XG4gICAgICAgIG0gPSBtdWx0aXBseU1hdHJpY2VzKG0sIE1hdHJpeC5icmlnaHRuZXNzKGNvbmZpZy5icmlnaHRuZXNzIC8gMTAwKSk7XG4gICAgfVxuICAgIGlmIChjb25maWcubW9kZSA9PT0gMSkge1xuICAgICAgICBtID0gbXVsdGlwbHlNYXRyaWNlcyhtLCBNYXRyaXguaW52ZXJ0Tkh1ZSgpKTtcbiAgICB9XG4gICAgcmV0dXJuIG07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhcHBseUNvbG9yTWF0cml4KFtyLCBnLCBiXTogW251bWJlciwgbnVtYmVyLCBudW1iZXJdLCBtYXRyaXg6IE1hdHJpeDV4NSk6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSB7XG4gICAgY29uc3QgcmdiOiBNYXRyaXg1eDEgPSBbW3IgLyAyNTVdLCBbZyAvIDI1NV0sIFtiIC8gMjU1XSwgWzFdLCBbMV1dO1xuICAgIGNvbnN0IHJlc3VsdCA9IG11bHRpcGx5TWF0cmljZXM8TWF0cml4NXgxPihtYXRyaXgsIHJnYik7XG4gICAgcmV0dXJuIFswLCAxLCAyXS5tYXAoKGkpID0+IGNsYW1wKE1hdGgucm91bmQocmVzdWx0W2ldWzBdICogMjU1KSwgMCwgMjU1KSkgYXMgW251bWJlciwgbnVtYmVyLCBudW1iZXJdO1xufVxuXG5leHBvcnQgY29uc3QgTWF0cml4ID0ge1xuXG4gICAgaWRlbnRpdHkoKTogTWF0cml4NXg1IHtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIFsxLCAwLCAwLCAwLCAwXSxcbiAgICAgICAgICAgIFswLCAxLCAwLCAwLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAxLCAwLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAxLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAwLCAxXSxcbiAgICAgICAgXTtcbiAgICB9LFxuXG4gICAgaW52ZXJ0Tkh1ZSgpOiBNYXRyaXg1eDUge1xuICAgICAgICByZXR1cm4gW1xuICAgICAgICAgICAgWzAuMzMzLCAtMC42NjcsIC0wLjY2NywgMCwgMV0sXG4gICAgICAgICAgICBbLTAuNjY3LCAwLjMzMywgLTAuNjY3LCAwLCAxXSxcbiAgICAgICAgICAgIFstMC42NjcsIC0wLjY2NywgMC4zMzMsIDAsIDFdLFxuICAgICAgICAgICAgWzAsIDAsIDAsIDEsIDBdLFxuICAgICAgICAgICAgWzAsIDAsIDAsIDAsIDFdLFxuICAgICAgICBdO1xuICAgIH0sXG5cbiAgICBicmlnaHRuZXNzKHY6IG51bWJlcik6IE1hdHJpeDV4NSB7XG4gICAgICAgIHJldHVybiBbXG4gICAgICAgICAgICBbdiwgMCwgMCwgMCwgMF0sXG4gICAgICAgICAgICBbMCwgdiwgMCwgMCwgMF0sXG4gICAgICAgICAgICBbMCwgMCwgdiwgMCwgMF0sXG4gICAgICAgICAgICBbMCwgMCwgMCwgMSwgMF0sXG4gICAgICAgICAgICBbMCwgMCwgMCwgMCwgMV0sXG4gICAgICAgIF07XG4gICAgfSxcblxuICAgIGNvbnRyYXN0KHY6IG51bWJlcik6IE1hdHJpeDV4NSB7XG4gICAgICAgIGNvbnN0IHQgPSAoMSAtIHYpIC8gMjtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIFt2LCAwLCAwLCAwLCB0XSxcbiAgICAgICAgICAgIFswLCB2LCAwLCAwLCB0XSxcbiAgICAgICAgICAgIFswLCAwLCB2LCAwLCB0XSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAxLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAwLCAxXSxcbiAgICAgICAgXTtcbiAgICB9LFxuXG4gICAgc2VwaWEodjogbnVtYmVyKTogTWF0cml4NXg1IHtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIFsoMC4zOTMgKyAwLjYwNyAqICgxIC0gdikpLCAoMC43NjkgLSAwLjc2OSAqICgxIC0gdikpLCAoMC4xODkgLSAwLjE4OSAqICgxIC0gdikpLCAwLCAwXSxcbiAgICAgICAgICAgIFsoMC4zNDkgLSAwLjM0OSAqICgxIC0gdikpLCAoMC42ODYgKyAwLjMxNCAqICgxIC0gdikpLCAoMC4xNjggLSAwLjE2OCAqICgxIC0gdikpLCAwLCAwXSxcbiAgICAgICAgICAgIFsoMC4yNzIgLSAwLjI3MiAqICgxIC0gdikpLCAoMC41MzQgLSAwLjUzNCAqICgxIC0gdikpLCAoMC4xMzEgKyAwLjg2OSAqICgxIC0gdikpLCAwLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAxLCAwXSxcbiAgICAgICAgICAgIFswLCAwLCAwLCAwLCAxXSxcbiAgICAgICAgXTtcbiAgICB9LFxuXG4gICAgZ3JheXNjYWxlKHY6IG51bWJlcik6IE1hdHJpeDV4NSB7XG4gICAgICAgIHJldHVybiBbXG4gICAgICAgICAgICBbKDAuMjEyNiArIDAuNzg3NCAqICgxIC0gdikpLCAoMC43MTUyIC0gMC43MTUyICogKDEgLSB2KSksICgwLjA3MjIgLSAwLjA3MjIgKiAoMSAtIHYpKSwgMCwgMF0sXG4gICAgICAgICAgICBbKDAuMjEyNiAtIDAuMjEyNiAqICgxIC0gdikpLCAoMC43MTUyICsgMC4yODQ4ICogKDEgLSB2KSksICgwLjA3MjIgLSAwLjA3MjIgKiAoMSAtIHYpKSwgMCwgMF0sXG4gICAgICAgICAgICBbKDAuMjEyNiAtIDAuMjEyNiAqICgxIC0gdikpLCAoMC43MTUyIC0gMC43MTUyICogKDEgLSB2KSksICgwLjA3MjIgKyAwLjkyNzggKiAoMSAtIHYpKSwgMCwgMF0sXG4gICAgICAgICAgICBbMCwgMCwgMCwgMSwgMF0sXG4gICAgICAgICAgICBbMCwgMCwgMCwgMCwgMV0sXG4gICAgICAgIF07XG4gICAgfSxcbn07XG4iLCJpbXBvcnQge3BhcnNlQXJyYXl9IGZyb20gJy4uLy4uL3V0aWxzL3RleHQnO1xuaW1wb3J0IHtpc0Z1bGx5UXVhbGlmaWVkRG9tYWluLCBpc0Z1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQsIGZ1bGx5UXVhbGlmaWVkRG9tYWluTWF0Y2hlc1dpbGRjYXJkLCBpc1VSTEluTGlzdCwgaXNVUkxNYXRjaGVkfSBmcm9tICcuLi8uLi91dGlscy91cmwnO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEVTVF9fOiBib29sZWFuO1xuXG5jb25zdCBJTkRFWF9DQUNIRV9DTEVBTlVQX0lOVEVSVkFMX0lOX01TID0gNjAwMDA7XG5cbi8vIFRPRE86IHJlbW92ZSBjYXN0IG9uY2UgdHlwZXMgYXJlIHVwZGF0ZWRcbmRlY2xhcmUgZnVuY3Rpb24gY2xlYXJUaW1lb3V0KGlkOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0PiB8IG51bGwgfCB1bmRlZmluZWQpOiB2b2lkO1xuXG5pbnRlcmZhY2UgU2l0ZVByb3BzTXV0IHtcbiAgICB1cmw6IHJlYWRvbmx5IHN0cmluZ1tdO1xufVxuXG50eXBlIFNpdGVQcm9wcyA9IFJlYWRvbmx5PFNpdGVQcm9wc011dD47XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2l0ZVByb3BzSW5kZXg8U2l0ZUZpeCBleHRlbmRzIFNpdGVQcm9wcz4ge1xuICAgIG9mZnNldHM6IFJlYWRvbmx5PHN0cmluZz47XG4gICAgZG9tYWluczogUmVhZG9ubHk8e1tkb21haW46IHN0cmluZ106IHJlYWRvbmx5IG51bWJlcltdfT47XG4gICAgZG9tYWluTGFiZWxzOiBSZWFkb25seTx7W2RvbWFpbkxhYmVsOiBzdHJpbmddOiByZWFkb25seSBudW1iZXJbXX0+O1xuICAgIG5vbnN0YW5kYXJkOiByZWFkb25seSBudW1iZXJbXTtcbiAgICBjYWNoZVNpdGVGaXg6IHtbb2Zmc2V0SWQ6IG51bWJlcl06IFJlYWRvbmx5PFNpdGVGaXg+fTtcbiAgICBjYWNoZURvbWFpbkluZGV4OiB7W2RvbWFpbjogc3RyaW5nXTogcmVhZG9ubHkgbnVtYmVyW119O1xuICAgIGNhY2hlQ2xlYW51cFRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0PiB8IG51bGw7XG59XG5cbmludGVyZmFjZSBDb25maWdJbmRleCB7XG4gICAgZG9tYWluczogUmVhZG9ubHk8e1tkb21haW46IHN0cmluZ106IHJlYWRvbmx5IG51bWJlcltdfT47XG4gICAgZG9tYWluTGFiZWxzOiBSZWFkb25seTx7W2RvbWFpbkxhYmVsOiBzdHJpbmddOiByZWFkb25seSBudW1iZXJbXX0+O1xuICAgIG5vbnN0YW5kYXJkOiBSZWFkb25seTxudW1iZXJbXSB8IG51bGw+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNpdGVMaXN0SW5kZXgge1xuICAgIHVybHM6IHJlYWRvbmx5IHN0cmluZ1tdO1xuICAgIGRvbWFpbnM6IFJlYWRvbmx5PHtbZG9tYWluOiBzdHJpbmddOiBudW1iZXJbXX0+O1xuICAgIGRvbWFpbkxhYmVsczogUmVhZG9ubHk8e1tkb21haW5MYWJlbDogc3RyaW5nXTogcmVhZG9ubHkgbnVtYmVyW119PjtcbiAgICBub25zdGFuZGFyZDogcmVhZG9ubHkgbnVtYmVyW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnM8VD4ge1xuICAgIGNvbW1hbmRzOiByZWFkb25seSBzdHJpbmdbXTtcbiAgICBnZXRDb21tYW5kUHJvcE5hbWU6IChjb21tYW5kOiBzdHJpbmcpID0+IGtleW9mIFQ7XG4gICAgcGFyc2VDb21tYW5kVmFsdWU6IChjb21tYW5kOiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcpID0+IGFueTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU2l0ZXNGaXhlc0NvbmZpZzxUIGV4dGVuZHMgU2l0ZVByb3BzPih0ZXh0OiBzdHJpbmcsIG9wdGlvbnM6IFNpdGVzRml4ZXNQYXJzZXJPcHRpb25zPFQ+KTogVFtdIHtcbiAgICBjb25zdCBzaXRlczogVFtdID0gW107XG5cbiAgICBjb25zdCBibG9ja3MgPSB0ZXh0LnJlcGxhY2UoL1xcci9nLCAnJykuc3BsaXQoL15cXHMqPXsyLH1cXHMqJC9nbSk7XG4gICAgYmxvY2tzLmZvckVhY2goKGJsb2NrKSA9PiB7XG4gICAgICAgIGNvbnN0IGxpbmVzID0gYmxvY2suc3BsaXQoJ1xcbicpO1xuICAgICAgICBjb25zdCBjb21tYW5kSW5kaWNlczogbnVtYmVyW10gPSBbXTtcbiAgICAgICAgbGluZXMuZm9yRWFjaCgobG4sIGkpID0+IHtcbiAgICAgICAgICAgIGlmIChsbi5tYXRjaCgvXltBLVpdKyhcXHNbQS1aXSspezAsMn0kLykpIHtcbiAgICAgICAgICAgICAgICBjb21tYW5kSW5kaWNlcy5wdXNoKGkpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoY29tbWFuZEluZGljZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBzaXRlRml4ID0ge1xuICAgICAgICAgICAgdXJsOiBwYXJzZUFycmF5KGxpbmVzLnNsaWNlKDAsIGNvbW1hbmRJbmRpY2VzWzBdKS5qb2luKCdcXG4nKSkgYXMgcmVhZG9ubHkgc3RyaW5nW10sXG4gICAgICAgIH0gYXMgVDtcblxuICAgICAgICBjb21tYW5kSW5kaWNlcy5mb3JFYWNoKChjb21tYW5kSW5kZXgsIGkpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGNvbW1hbmQgPSBsaW5lc1tjb21tYW5kSW5kZXhdLnRyaW0oKTtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlVGV4dCA9IGxpbmVzLnNsaWNlKGNvbW1hbmRJbmRleCArIDEsIGkgPT09IGNvbW1hbmRJbmRpY2VzLmxlbmd0aCAtIDEgPyBsaW5lcy5sZW5ndGggOiBjb21tYW5kSW5kaWNlc1tpICsgMV0pLmpvaW4oJ1xcbicpO1xuICAgICAgICAgICAgY29uc3QgcHJvcCA9IG9wdGlvbnMuZ2V0Q29tbWFuZFByb3BOYW1lKGNvbW1hbmQpO1xuICAgICAgICAgICAgaWYgKCFwcm9wKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3QgdmFsdWUgPSBvcHRpb25zLnBhcnNlQ29tbWFuZFZhbHVlKGNvbW1hbmQsIHZhbHVlVGV4dCk7XG4gICAgICAgICAgICBzaXRlRml4W3Byb3BdID0gdmFsdWU7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIHNpdGVzLnB1c2goc2l0ZUZpeCk7XG4gICAgfSk7XG5cbiAgICByZXR1cm4gc2l0ZXM7XG59XG5cbi8vIFVSTCBwYXR0ZXJucyBhcmUgZ3VhcmFudGVlZCB0byBub3QgaGF2ZSBwcm90b2NvbCBhbmQgbGVhZGluZyAnLydcbmV4cG9ydCBmdW5jdGlvbiBnZXREb21haW4odXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHRyeSB7XG4gICAgICAgIHJldHVybiAobmV3IFVSTCh1cmwpKS5ob3N0bmFtZS50b0xvd2VyQ2FzZSgpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgIHJldHVybiB1cmwuc3BsaXQoJy8nKVswXS50b0xvd2VyQ2FzZSgpO1xuICAgIH1cbn1cblxuLypcbiAqIEVuY29kZSBhbGwgb2Zmc2V0cyBpbnRvIGEgc3RyaW5nLCB3aGVyZSBlYWNoIHJlY29yZCBpcyA3IGJ5dGVzIGxvbmc6XG4gKiAgLSA0IGJ5dGVzIGZvciBzdGFydCBvZmZzZXRcbiAqICAtIDMgYnl0ZXMgZm9yIHJlY29yZCBsZW5ndGggKGVuZCBvZmZzZXQgLSBzdGFydCBvZmZzZXQpXG4gKiBCb3RoIHZhbHVlcyBhcmUgc3RvcmVkIGluIGJhc2UgMzYgKHJhZGl4IDM2KSBub3RhdGlvbi5cbiAqIE1heGltdW0gc3VwcG9ydGVkIG51bWJlcnM6XG4gKiAgLSBzdGFydCBvZmZzZXQgbXVzdCBiZSBubyBtb3JlIHRoYW4gcGFyc2VJbnQoJ3p6enonLCAzNikgPSAxNjc5NjE1XG4gKiAgLSBsZW5ndGggbXVzdCBiZSBubyBtb3JlIHRoYW4gcGFyc2VJbnQoJ3p6eicsIDM2KSA9IDQ2NjU1XG4gKlxuICogV2UgaGF2ZSB0byBlbmNvZGUgb2Zmc2V0cyBpbnRvIGEgc3RyaW5nIHRvIGJlIGFibGUgdG8gc2F2ZSB0aGVtIGluXG4gKiBjaHJvbWUuc3RvcmFnZS5sb2NhbCBmb3IgdXNlIGluIG5vbi1wZXJzaXN0ZW50IGJhY2tncm91bmQgY29udGV4dHMuXG4gKi9cbmZ1bmN0aW9uIGVuY29kZU9mZnNldHMob2Zmc2V0czogQXJyYXk8W251bWJlciwgbnVtYmVyXT4pOiBzdHJpbmcge1xuICAgIHJldHVybiBvZmZzZXRzLm1hcCgoW29mZnNldCwgbGVuZ3RoXSkgPT4ge1xuICAgICAgICBjb25zdCBzdHJpbmdPZmZzZXQgPSBvZmZzZXQudG9TdHJpbmcoMzYpO1xuICAgICAgICBjb25zdCBzdHJpbmdMZW5ndGggPSBsZW5ndGgudG9TdHJpbmcoMzYpO1xuICAgICAgICByZXR1cm4gJzAnLnJlcGVhdCg0IC0gc3RyaW5nT2Zmc2V0Lmxlbmd0aCkgKyBzdHJpbmdPZmZzZXQgKyAnMCcucmVwZWF0KDMgLSBzdHJpbmdMZW5ndGgubGVuZ3RoKSArIHN0cmluZ0xlbmd0aDtcbiAgICB9KS5qb2luKCcnKTtcbn1cblxuZnVuY3Rpb24gZGVjb2RlT2Zmc2V0KG9mZnNldHM6IHN0cmluZywgaW5kZXg6IG51bWJlcik6IFtudW1iZXIsIG51bWJlcl0ge1xuICAgIGNvbnN0IGJhc2UgPSAoNCArIDMpICogaW5kZXg7XG4gICAgY29uc3Qgb2Zmc2V0ID0gcGFyc2VJbnQob2Zmc2V0cy5zdWJzdHJpbmcoYmFzZSArIDAsIGJhc2UgKyA0KSwgMzYpO1xuICAgIGNvbnN0IGxlbmd0aCA9IHBhcnNlSW50KG9mZnNldHMuc3Vic3RyaW5nKGJhc2UgKyA0LCBiYXNlICsgNCArIDMpLCAzNik7XG4gICAgcmV0dXJuIFtcbiAgICAgICAgb2Zmc2V0LFxuICAgICAgICBvZmZzZXQgKyBsZW5ndGgsXG4gICAgXTtcbn1cblxuZnVuY3Rpb24gYWRkTGFiZWwoc2V0OiB7IFtsYWJlbDogc3RyaW5nXTogbnVtYmVyW10gfSwgbGFiZWw6IHN0cmluZywgaW5kZXg6IG51bWJlcikge1xuICAgIGlmICghc2V0W2xhYmVsXSkge1xuICAgICAgICBzZXRbbGFiZWxdID0gW2luZGV4XTtcbiAgICB9IGVsc2UgaWYgKCEoc2V0W2xhYmVsXS5pbmNsdWRlcyhpbmRleCkpKSB7XG4gICAgICAgIHNldFtsYWJlbF0ucHVzaChpbmRleCk7XG4gICAgfVxufVxuXG5mdW5jdGlvbiBleHRyYWN0RG9tYWluTGFiZWxzRnJvbUZ1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQoZnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZDogc3RyaW5nKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IHBvc3RmaXhTdGFydCA9IGZ1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQubGFzdEluZGV4T2YoJyonKTtcbiAgICBjb25zdCBwb3N0Zml4ID0gZnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZC5zdWJzdHJpbmcocG9zdGZpeFN0YXJ0ICsgMik7XG4gICAgaWYgKHBvc3RmaXhTdGFydCA8IDAgfHwgcG9zdGZpeC5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuIGZ1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQuc3BsaXQoJy4nKTtcbiAgICB9XG4gICAgY29uc3QgbGFiZWxzID0gW3Bvc3RmaXhdO1xuICAgIGNvbnN0IHByZWZpeCA9IGZ1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQuc3Vic3RyaW5nKDAsIHBvc3RmaXhTdGFydCk7XG4gICAgcHJlZml4LnNwbGl0KCcuJykuZmlsdGVyKEJvb2xlYW4pLmZvckVhY2goKGwpID0+IGxhYmVscy5jb25jYXQobCkpO1xuICAgIHJldHVybiBsYWJlbHM7XG59XG5cbmZ1bmN0aW9uIGluZGV4Q29uZmlnVVJMcyh1cmxzOiBzdHJpbmdbXVtdKToge2RvbWFpbnM6IHsgW2RvbWFpbjogc3RyaW5nXTogbnVtYmVyW10gfTsgZG9tYWluTGFiZWxzOiB7IFtkb21haW5MYWJlbDogc3RyaW5nXTogbnVtYmVyW10gfTsgbm9uc3RhbmRhcmQ6IG51bWJlcltdfSB7XG4gICAgY29uc3QgZG9tYWluczogeyBbZG9tYWluOiBzdHJpbmddOiBudW1iZXJbXSB9ID0ge307XG4gICAgY29uc3QgZG9tYWluTGFiZWxzOiB7IFtkb21haW5MYWJlbDogc3RyaW5nXTogbnVtYmVyW10gfSA9IHt9O1xuICAgIGNvbnN0IG5vbnN0YW5kYXJkOiBudW1iZXJbXSA9IFtdO1xuXG4gICAgY29uc3QgZG9tYWluTGFiZWxGcmVxdWVuY2llczogeyBbZG9tYWluTGFiZWw6IHN0cmluZ106IG51bWJlciB9ID0ge307XG4gICAgY29uc3QgZG9tYWluTGFiZWxNZW1iZXJzOiBBcnJheTx7IGxhYmVsczogc3RyaW5nW107IGluZGV4OiBudW1iZXIgfT4gPSBbXTtcblxuICAgIGZvciAobGV0IGluZGV4ID0gMDsgaW5kZXggPCB1cmxzLmxlbmd0aDsgaW5kZXgrKykge1xuICAgICAgICBjb25zdCBibG9jayA9IHVybHNbaW5kZXhdO1xuICAgICAgICBjb25zdCBibG9ja0RvbWFpbkxhYmVscyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICAgICAgICBmb3IgKGNvbnN0IHVybCBvZiBibG9jaykge1xuICAgICAgICAgICAgY29uc3QgZG9tYWluID0gZ2V0RG9tYWluKHVybCk7XG4gICAgICAgICAgICBpZiAoaXNGdWxseVF1YWxpZmllZERvbWFpbihkb21haW4pKSB7XG4gICAgICAgICAgICAgICAgYWRkTGFiZWwoZG9tYWlucywgZG9tYWluLCBpbmRleCk7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZChkb21haW4pKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgbGFiZWxzID0gZXh0cmFjdERvbWFpbkxhYmVsc0Zyb21GdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkKGRvbWFpbik7XG4gICAgICAgICAgICAgICAgZG9tYWluTGFiZWxNZW1iZXJzLnB1c2goe2xhYmVscywgaW5kZXh9KTtcbiAgICAgICAgICAgICAgICBsYWJlbHMuZm9yRWFjaCgobCkgPT4gYmxvY2tEb21haW5MYWJlbHMuYWRkKGwpKTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgLy8gU2l0ZWZpeCBwYXJzZXIgZW5jb3VudGVyZWQgbm9uLXN0YW5kYXJkIFVSTFxuICAgICAgICAgICAgICAgIG5vbnN0YW5kYXJkLnB1c2goaW5kZXgpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gQ29tcHV0ZSBkb21haW4gbGFiZWwgZnJlcXVlbmNpZXMsIGNvdW50aW5nIGVhY2ggbGFiZWwgd2l0aGluIGVhY2ggZml4IG9ubHkgb25jZVxuICAgICAgICBmb3IgKGNvbnN0IGxhYmVsIG9mIGJsb2NrRG9tYWluTGFiZWxzKSB7XG4gICAgICAgICAgICBpZiAoZG9tYWluTGFiZWxGcmVxdWVuY2llc1tsYWJlbF0pIHtcbiAgICAgICAgICAgICAgICBkb21haW5MYWJlbEZyZXF1ZW5jaWVzW2xhYmVsXSsrO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBkb21haW5MYWJlbEZyZXF1ZW5jaWVzW2xhYmVsXSA9IDE7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBGb3IgZWFjaCBkb21haW4gbmFtZSwgZmluZCB0aGUgbW9zdCBzcGVjaWZpYyBsYWJlbFxuICAgIGZvciAoY29uc3Qge2xhYmVscywgaW5kZXh9IG9mIGRvbWFpbkxhYmVsTWVtYmVycykge1xuICAgICAgICBsZXQgbGFiZWwgPSBsYWJlbHNbMF07XG4gICAgICAgIGZvciAoY29uc3QgY3VyckxhYmVsIG9mIGxhYmVscykge1xuICAgICAgICAgICAgaWYgKGRvbWFpbkxhYmVsRnJlcXVlbmNpZXNbY3VyckxhYmVsXSA8IGRvbWFpbkxhYmVsRnJlcXVlbmNpZXNbbGFiZWxdKSB7XG4gICAgICAgICAgICAgICAgbGFiZWwgPSBjdXJyTGFiZWw7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgYWRkTGFiZWwoZG9tYWluTGFiZWxzLCBsYWJlbCwgaW5kZXgpO1xuICAgIH1cblxuICAgIHJldHVybiB7ZG9tYWlucywgZG9tYWluTGFiZWxzLCBub25zdGFuZGFyZH07XG59XG5cbmZ1bmN0aW9uIHByb2Nlc3NTaXRlRml4ZXNDb25maWdCbG9jayh0ZXh0OiBzdHJpbmcsIG9mZnNldHM6IEFycmF5PFtudW1iZXIsIG51bWJlcl0+LCByZWNvcmRTdGFydDogbnVtYmVyLCByZWNvcmRFbmQ6IG51bWJlciwgdXJsczogQXJyYXk8cmVhZG9ubHkgc3RyaW5nW10+KSB7XG4gICAgLy8gVE9ETzogbW9yZSBmb3JtYWwgZGVmaW5pdGlvbiBvZiBVUkxzIGFuZCBkZWxpbWl0ZXJzXG4gICAgY29uc3QgYmxvY2sgPSB0ZXh0LnN1YnN0cmluZyhyZWNvcmRTdGFydCwgcmVjb3JkRW5kKTtcbiAgICBjb25zdCBsaW5lcyA9IGJsb2NrLnNwbGl0KCdcXG4nKTtcbiAgICBjb25zdCBjb21tYW5kSW5kaWNlczogbnVtYmVyW10gPSBbXTtcbiAgICBsaW5lcy5mb3JFYWNoKChsbiwgaSkgPT4ge1xuICAgICAgICBpZiAobG4ubWF0Y2goL15bQS1aXSsoXFxzW0EtWl0rKXswLDJ9JC8pKSB7XG4gICAgICAgICAgICBjb21tYW5kSW5kaWNlcy5wdXNoKGkpO1xuICAgICAgICB9XG4gICAgfSk7XG5cbiAgICBpZiAoY29tbWFuZEluZGljZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBvZmZzZXRzLnB1c2goW3JlY29yZFN0YXJ0LCByZWNvcmRFbmQgLSByZWNvcmRTdGFydF0pO1xuXG4gICAgY29uc3QgdXJsc18gPSBwYXJzZUFycmF5KGxpbmVzLnNsaWNlKDAsIGNvbW1hbmRJbmRpY2VzWzBdKS5qb2luKCdcXG4nKSk7XG4gICAgdXJscy5wdXNoKHVybHNfKTtcbn1cblxuZnVuY3Rpb24gZXh0cmFjdFVSTHNGcm9tU2l0ZUZpeGVzQ29uZmlnKHRleHQ6IHN0cmluZyk6IHt1cmxzOiBzdHJpbmdbXVtdOyBvZmZzZXRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXJdPn0ge1xuICAgIGNvbnN0IHVybHM6IHN0cmluZ1tdW10gPSBbXTtcbiAgICAvLyBBcnJheSBvZiB0dXBsZXMsIHdoZXJlIGZpcnN0IG51bWJlciBpcyBhbiBvZmZzZXQgb2YgcmVjb3JkIHN0YXJ0IGFuZCBzZWNvbmQgbnVtYmVyIGlzIHJlY29yZCBsZW5ndGguXG4gICAgY29uc3Qgb2Zmc2V0czogQXJyYXk8W251bWJlciwgbnVtYmVyXT4gPSBbXTtcblxuICAgIGxldCByZWNvcmRTdGFydCA9IDA7XG4gICAgLy8gRGVsaW1pdGVyIGJldHdlZW4gdHdvIGJsb2Nrc1xuICAgIGNvbnN0IGRlbGltaXRlclJlZ2V4ID0gL15cXHMqPXsyLH1cXHMqJC9nbTtcbiAgICBsZXQgZGVsaW1pdGVyOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKGRlbGltaXRlciA9IGRlbGltaXRlclJlZ2V4LmV4ZWModGV4dCkpKSB7XG4gICAgICAgIGNvbnN0IG5leHREZWxpbWl0ZXJTdGFydCA9IGRlbGltaXRlci5pbmRleCE7XG4gICAgICAgIGNvbnN0IG5leHREZWxpbWl0ZXJFbmQgPSBkZWxpbWl0ZXIuaW5kZXghICsgZGVsaW1pdGVyWzBdLmxlbmd0aDtcbiAgICAgICAgcHJvY2Vzc1NpdGVGaXhlc0NvbmZpZ0Jsb2NrKHRleHQsIG9mZnNldHMsIHJlY29yZFN0YXJ0LCBuZXh0RGVsaW1pdGVyU3RhcnQsIHVybHMpO1xuICAgICAgICByZWNvcmRTdGFydCA9IG5leHREZWxpbWl0ZXJFbmQ7XG4gICAgfVxuICAgIHByb2Nlc3NTaXRlRml4ZXNDb25maWdCbG9jayh0ZXh0LCBvZmZzZXRzLCByZWNvcmRTdGFydCwgdGV4dC5sZW5ndGgsIHVybHMpO1xuXG4gICAgcmV0dXJuIHt1cmxzLCBvZmZzZXRzfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGluZGV4U2l0ZXNGaXhlc0NvbmZpZzxUIGV4dGVuZHMgU2l0ZVByb3BzPih0ZXh0OiBzdHJpbmcpOiBTaXRlUHJvcHNJbmRleDxUPiB7XG4gICAgY29uc3Qge3VybHMsIG9mZnNldHN9ID0gZXh0cmFjdFVSTHNGcm9tU2l0ZUZpeGVzQ29uZmlnKHRleHQpO1xuICAgIGNvbnN0IHtkb21haW5zLCBkb21haW5MYWJlbHMsIG5vbnN0YW5kYXJkfSA9IGluZGV4Q29uZmlnVVJMcyh1cmxzKTtcbiAgICByZXR1cm4ge29mZnNldHM6IGVuY29kZU9mZnNldHMob2Zmc2V0cyksIGRvbWFpbnMsIGRvbWFpbkxhYmVscywgbm9uc3RhbmRhcmQsIGNhY2hlRG9tYWluSW5kZXg6IHt9LCBjYWNoZVNpdGVGaXg6IHt9LCBjYWNoZUNsZWFudXBUaW1lcjogbnVsbH07XG59XG5cbmZ1bmN0aW9uIGxvb2t1cENvbmZpZ1VSTHNJbkRvbWFpbkxhYmVscyhkb21haW46IHN0cmluZywgcmVjb3JkSWRzOiBudW1iZXJbXSwgY3VyclJlY29yZElkczogcmVhZG9ubHkgbnVtYmVyW10sIGdldEFsbFJlY29yZFVSTHM6IChpZDogbnVtYmVyKSA9PiByZWFkb25seSBzdHJpbmdbXSkge1xuICAgIGZvciAoY29uc3QgcmVjb3JkSWQgb2YgY3VyclJlY29yZElkcykge1xuICAgICAgICBjb25zdCByZWNvcmRVUkxzID0gZ2V0QWxsUmVjb3JkVVJMcyhyZWNvcmRJZCk7XG4gICAgICAgIGZvciAoY29uc3QgcnVsZVVybCBvZiByZWNvcmRVUkxzKSB7XG4gICAgICAgICAgICBjb25zdCB3aWxkY2FyZCA9IGdldERvbWFpbihydWxlVXJsKTtcbiAgICAgICAgICAgIGlmIChpc0Z1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQod2lsZGNhcmQpICYmIGZ1bGx5UXVhbGlmaWVkRG9tYWluTWF0Y2hlc1dpbGRjYXJkKHdpbGRjYXJkLCBkb21haW4pKSB7XG4gICAgICAgICAgICAgICAgcmVjb3JkSWRzLnB1c2gocmVjb3JkSWQpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAvLyBTa2lwIHRoaXMgcnVsZSwgc2luY2UgdGhlIGxhYmVsIG1hdGNoIG11c3QgaGF2ZSBjb21lIGZyb20gYSBkaWZmZXJlbnQgVVJMXG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG59XG5cbmZ1bmN0aW9uIGxvb2t1cENvbmZpZ1VSTHMoZG9tYWluOiBzdHJpbmcsIGluZGV4OiBDb25maWdJbmRleCwgZ2V0QWxsUmVjb3JkVVJMczogKGlkOiBudW1iZXIpID0+IHJlYWRvbmx5IHN0cmluZ1tdKTogbnVtYmVyW10ge1xuICAgIGNvbnN0IGxhYmVscyA9IGRvbWFpbi5zcGxpdCgnLicpO1xuICAgIGxldCByZWNvcmRJZHM6IG51bWJlcltdID0gW107XG5cbiAgICAvLyBDb21tb24gZml4XG4gICAgaWYgKGluZGV4LmRvbWFpbkxhYmVscy5oYXNPd25Qcm9wZXJ0eSgnKicpKSB7XG4gICAgICAgIHJlY29yZElkcyA9IHJlY29yZElkcy5jb25jYXQoaW5kZXguZG9tYWluTGFiZWxzWycqJ10pO1xuICAgIH1cblxuICAgIC8vIFdpbGRjYXJkIGZpeGVzXG4gICAgZm9yIChjb25zdCBsYWJlbCBvZiBsYWJlbHMpIHtcbiAgICAgICAgLy8gV2UgbmVlZCB0byB1c2UgaW4gb3BlcmF0b3IgYmVjYXVzZSBpZHMgYXJlIDAtYmFzZWQgYW5kIDAgaXMgZmFsc3lcbiAgICAgICAgaWYgKGluZGV4LmRvbWFpbkxhYmVscy5oYXNPd25Qcm9wZXJ0eShsYWJlbCkpIHtcbiAgICAgICAgICAgIGNvbnN0IGN1cnJSZWNvcmRJZHMgPSBpbmRleC5kb21haW5MYWJlbHNbbGFiZWxdO1xuICAgICAgICAgICAgbG9va3VwQ29uZmlnVVJMc0luRG9tYWluTGFiZWxzKGRvbWFpbiwgcmVjb3JkSWRzLCBjdXJyUmVjb3JkSWRzLCBnZXRBbGxSZWNvcmRVUkxzKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGFiZWxzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHN1YnN0cmluZyA9IGxhYmVscy5zbGljZShpKS5qb2luKCcuJyk7XG4gICAgICAgIGlmIChpbmRleC5kb21haW5zLmhhc093blByb3BlcnR5KHN1YnN0cmluZykpIHtcbiAgICAgICAgICAgIHJlY29yZElkcyA9IHJlY29yZElkcy5jb25jYXQoaW5kZXguZG9tYWluc1tzdWJzdHJpbmddKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoaW5kZXguZG9tYWluTGFiZWxzLmhhc093blByb3BlcnR5KHN1YnN0cmluZykpIHtcbiAgICAgICAgICAgIGNvbnN0IGN1cnJSZWNvcmRJZHMgPSBpbmRleC5kb21haW5MYWJlbHNbc3Vic3RyaW5nXTtcbiAgICAgICAgICAgIGxvb2t1cENvbmZpZ1VSTHNJbkRvbWFpbkxhYmVscyhkb21haW4sIHJlY29yZElkcywgY3VyclJlY29yZElkcywgZ2V0QWxsUmVjb3JkVVJMcyk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBCYWNrd2FyZHMgY29tcGF0aWJpbGl0eTogY2hlY2sgZm9yIG5vbnNzZW5kIG92ZXIgbm9uc3RhbmRhcmQgcGF0dGVybnMsIHdoaWNoIHdpbGwgYmUgZmlsdGVyZWQgb3V0XG4gICAgLy8gdmlhIHJlZ2V4IGluIGNvbnRlbnQgc2NyaXB0XG4gICAgaWYgKGluZGV4Lm5vbnN0YW5kYXJkKSB7XG4gICAgICAgIGZvciAoY29uc3QgY3VyclJlY29yZElkIG9mIGluZGV4Lm5vbnN0YW5kYXJkKSB7XG4gICAgICAgICAgICBjb25zdCB1cmxzID0gZ2V0QWxsUmVjb3JkVVJMcyhjdXJyUmVjb3JkSWQpO1xuICAgICAgICAgICAgaWYgKHVybHMuc29tZSgodXJsKSA9PiBpc1VSTE1hdGNoZWQoZG9tYWluLCBnZXREb21haW4odXJsKSkpKSB7XG4gICAgICAgICAgICAgICAgcmVjb3JkSWRzLnB1c2goY3VyclJlY29yZElkKTtcbiAgICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8vIERlZHVwbGljYXRlIGFycmF5IGVsZW1lbnRzXG4gICAgcmVjb3JkSWRzID0gQXJyYXkuZnJvbShuZXcgU2V0KHJlY29yZElkcykpO1xuXG4gICAgcmV0dXJuIHJlY29yZElkcztcbn1cblxuLyoqXG4gKiBFeHRyYWN0cyBhIHNpbmdsZSBzaXRlIGZpeCBhbmQgcGFyc2VzIGl0IChjYWNoZWQpXG4gKiBAcGFyYW0gdGV4dCB0aGUgZml4IGZpbGVcbiAqIEBwYXJhbSBpbmRleCBzaXRlIGZpeCBpbmRleFxuICogQHBhcmFtIG9wdGlvbnMgZml4IHBhcnNpbmcgb3B0aW9uc1xuICogQHBhcmFtIGlkIG51bWVyaWMgaW5kZXggb2YgdGhlIGZpeFxuICogQHJldHVybnMgYSBzaW5nbGUgZml4XG4gKi9cbmZ1bmN0aW9uIGdldFNpdGVGaXg8VCBleHRlbmRzIFNpdGVQcm9wcz4odGV4dDogc3RyaW5nLCBpbmRleDogU2l0ZVByb3BzSW5kZXg8VD4sIG9wdGlvbnM6IFNpdGVzRml4ZXNQYXJzZXJPcHRpb25zPFQ+LCBpZDogbnVtYmVyKTogUmVhZG9ubHk8VD4ge1xuICAgIGlmIChpbmRleC5jYWNoZVNpdGVGaXguaGFzT3duUHJvcGVydHkoaWQpKSB7XG4gICAgICAgIHJldHVybiBpbmRleC5jYWNoZVNpdGVGaXhbaWRdO1xuICAgIH1cblxuICAgIGNvbnN0IFtibG9ja1N0YXJ0LCBibG9ja0VuZF0gPSBkZWNvZGVPZmZzZXQoaW5kZXgub2Zmc2V0cywgaWQpO1xuICAgIGNvbnN0IGJsb2NrID0gdGV4dC5zdWJzdHJpbmcoYmxvY2tTdGFydCwgYmxvY2tFbmQpO1xuICAgIGNvbnN0IGZpeCA9IHBhcnNlU2l0ZXNGaXhlc0NvbmZpZzxUPihibG9jaywgb3B0aW9ucylbMF07XG4gICAgaW5kZXguY2FjaGVTaXRlRml4W2lkXSA9IGZpeDtcbiAgICByZXR1cm4gZml4O1xufVxuXG4vKipcbiAqIFRoaXMgZnVuY3Rpb24gdXNlcyBzZXRUaW1lb3V0IGluc3RlYWQgb2YgQWxhcm1zIEFQSSBzbyB0aGF0IGJhY2tncm91bmQgY29udGV4dCBjYW5cbiAqIGdvIGluY2F0aXZlIChyZXN1bHRpbmcgaW4gY2xlYW51cCBvZiBhbGwgY29udGV4dCB2YXJpYWJsZXMpIGFuZCB0aGVuIG5vdCBiZSBhd29rZW5cbiAqIGJ5IHRoZSBhbGFybS5cbiAqIEBwYXJhbSBpbmRleFxuICovXG5mdW5jdGlvbiBzY2hlZHVsZUNhY2hlQ2xlYW51cDxUIGV4dGVuZHMgU2l0ZVByb3BzPihpbmRleDogU2l0ZVByb3BzSW5kZXg8VD4pIHtcbiAgICBpZiAoX19URVNUX18pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjbGVhclRpbWVvdXQoaW5kZXguY2FjaGVDbGVhbnVwVGltZXIpO1xuICAgIGluZGV4LmNhY2hlQ2xlYW51cFRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIGluZGV4LmNhY2hlQ2xlYW51cFRpbWVyID0gbnVsbDtcbiAgICAgICAgaW5kZXguY2FjaGVEb21haW5JbmRleCA9IHt9O1xuICAgICAgICBpbmRleC5jYWNoZVNpdGVGaXggPSB7fTtcbiAgICB9LCBJTkRFWF9DQUNIRV9DTEVBTlVQX0lOVEVSVkFMX0lOX01TKTtcbn1cblxuLyoqXG4gKiBHaXZlbiBhIFVSTCwgcmF3IGZpeGVzLCBhbmQgYW4gaW5kZXgsIGZpbmRzIHRoZSBhcHBsaWNhYmxlIGZpeGVzLlxuICogTm90ZSB0aGF0IGRlcGVuZGVudHMgYXNzdW1lIHRoYXQgdGhlIGZpcnN0IHJldHVybmVkIGZpeCBpcyBhIGdlbmVyaWMgZml4IChoYXMgVVJMIHBhdHRlcm4gJyonKS5cbiAqXG4gKiBUaGlzIG1ldGhvZCB1c2VzIHR3byBsZXZlbHMgb2YgY2FjaGluZzpcbiAqICAtIGNhY2hpbmcgdGhlIHNpdGUgZml4ZXMga2V5ZWQgYnkgYSBudW1lcmljIGlkICh0byBhdm9pZCByZS1wYXJzaW5nIHRoZSBzaXRlIGZpeGVzKVxuICogIC0gY2FjaGluZyB0aGUgbnVtZXJpYyBpZHMga2V5ZWQgYnkgZG9tYWluICh0byBhdm9pZCByZS1jb21wdXRpbmcgbGlzdHMgb2Ygc2l0ZSBmaXhlcyBmb3IgdGhlIHNhbWUgc2l0ZSxcbiAqICAgIHdoaWNoIGlzIHVzZWZ1bCBpZiB1c2VyIGhhcyBtdWx0aXBsZSB0YWJzIG9mIHRoZSBzYW1lIHNpdGUgYW5kIHRvZ2dsZXMgRGFyayBSZWFkZXIgb24pXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRTaXRlc0ZpeGVzRm9yPFQgZXh0ZW5kcyBTaXRlUHJvcHM+KHVybDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIGluZGV4OiBTaXRlUHJvcHNJbmRleDxUPiwgb3B0aW9uczogU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnM8VD4pOiBBcnJheTxSZWFkb25seTxUPj4ge1xuICAgIGNvbnN0IHJlY29yZHM6IFRbXSA9IFtdO1xuICAgIGNvbnN0IGRvbWFpbiA9IGdldERvbWFpbih1cmwpO1xuXG4gICAgaWYgKCFpbmRleC5jYWNoZURvbWFpbkluZGV4W2RvbWFpbl0pIHtcbiAgICAgICAgaW5kZXguY2FjaGVEb21haW5JbmRleFtkb21haW5dID0gbG9va3VwQ29uZmlnVVJMcyhkb21haW4sIGluZGV4LCAocmVjb3JkSWQpID0+IGdldFNpdGVGaXg8VD4odGV4dCwgaW5kZXgsIG9wdGlvbnMsIHJlY29yZElkKS51cmwpO1xuICAgIH1cblxuICAgIGNvbnN0IHJlY29yZElkcyA9IGluZGV4LmNhY2hlRG9tYWluSW5kZXhbZG9tYWluXTtcbiAgICBmb3IgKGNvbnN0IHJlY29yZElkIG9mIHJlY29yZElkcykge1xuICAgICAgICBjb25zdCBmaXggPSBnZXRTaXRlRml4PFQ+KHRleHQsIGluZGV4LCBvcHRpb25zLCByZWNvcmRJZCk7XG4gICAgICAgIHJlY29yZHMucHVzaChmaXgpO1xuICAgIH1cblxuICAgIHNjaGVkdWxlQ2FjaGVDbGVhbnVwKGluZGV4KTtcbiAgICByZXR1cm4gcmVjb3Jkcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGluZGV4U2l0ZUxpc3RDb25maWcodGV4dDogc3RyaW5nKTogU2l0ZUxpc3RJbmRleCB7XG4gICAgY29uc3QgdXJscyA9IHBhcnNlQXJyYXkodGV4dCk7XG4gICAgY29uc3QgdXJsczJEID0gdXJscy5tYXAoKHUpID0+IFt1XSk7XG4gICAgY29uc3Qge2RvbWFpbnMsIGRvbWFpbkxhYmVscywgbm9uc3RhbmRhcmR9ID0gaW5kZXhDb25maWdVUkxzKHVybHMyRCk7XG4gICAgcmV0dXJuIHtkb21haW5zLCBkb21haW5MYWJlbHMsIG5vbnN0YW5kYXJkLCB1cmxzfTtcbn1cblxuZnVuY3Rpb24gZ2V0U2l0ZUxpc3RGb3IodXJsOiBzdHJpbmcsIGluZGV4OiBTaXRlTGlzdEluZGV4KTogc3RyaW5nW10ge1xuICAgIGNvbnN0IGRvbWFpbiA9IGdldERvbWFpbih1cmwpO1xuICAgIGNvbnN0IHJlY29yZElkcyA9IGxvb2t1cENvbmZpZ1VSTHMoZG9tYWluLCBpbmRleCwgKHJlY29yZElkKSA9PiBbaW5kZXgudXJsc1tyZWNvcmRJZF1dKTtcbiAgICBjb25zdCByZXN1bHQ6IHN0cmluZ1tdID0gW107XG4gICAgZm9yIChjb25zdCByZWNvcmRJZCBvZiByZWNvcmRJZHMpIHtcbiAgICAgICAgcmVzdWx0LnB1c2goaW5kZXgudXJsc1tyZWNvcmRJZF0pO1xuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxJblNpdGVMaXN0KHVybDogc3RyaW5nLCBpbmRleDogU2l0ZUxpc3RJbmRleCB8IG51bGwpOiBib29sZWFuIHtcbiAgICBpZiAoaW5kZXggPT09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBjb25zdCB1cmxzID0gZ2V0U2l0ZUxpc3RGb3IodXJsLCBpbmRleCk7XG4gICAgcmV0dXJuIGlzVVJMSW5MaXN0KHVybCwgdXJscyk7XG59XG4iLCJpbXBvcnQgdHlwZSB7VGhlbWUsIEludmVyc2lvbkZpeH0gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtjb21wYXJlQ2hyb21lVmVyc2lvbnMsIGNocm9taXVtVmVyc2lvbiwgaXNGaXJlZm94LCBmaXJlZm94VmVyc2lvbn0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtwYXJzZUFycmF5LCBmb3JtYXRBcnJheX0gZnJvbSAnLi4vdXRpbHMvdGV4dCc7XG5pbXBvcnQge2NvbXBhcmVVUkxQYXR0ZXJucywgaXNVUkxJbkxpc3R9IGZyb20gJy4uL3V0aWxzL3VybCc7XG5cbmltcG9ydCB7Y3JlYXRlVGV4dFN0eWxlfSBmcm9tICcuL3RleHQtc3R5bGUnO1xuaW1wb3J0IHtmb3JtYXRTaXRlc0ZpeGVzQ29uZmlnfSBmcm9tICcuL3V0aWxzL2Zvcm1hdCc7XG5pbXBvcnQge2FwcGx5Q29sb3JNYXRyaXgsIGNyZWF0ZUZpbHRlck1hdHJpeH0gZnJvbSAnLi91dGlscy9tYXRyaXgnO1xuaW1wb3J0IHtwYXJzZVNpdGVzRml4ZXNDb25maWcsIGdldFNpdGVzRml4ZXNGb3J9IGZyb20gJy4vdXRpbHMvcGFyc2UnO1xuaW1wb3J0IHR5cGUge1NpdGVQcm9wc0luZGV4fSBmcm9tICcuL3V0aWxzL3BhcnNlJztcblxuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbmV4cG9ydCBlbnVtIEZpbHRlck1vZGUge1xuICAgIGxpZ2h0ID0gMCxcbiAgICBkYXJrID0gMVxufVxuXG4vKipcbiAqIFRoaXMgY2hlY2tzIGlmIHRoZSBjdXJyZW50IGNocm9taXVtIHZlcnNpb24gaGFzIHRoZSBwYXRjaCBpbiBpdC5cbiAqIEFzIG9mIENocm9taXVtIHY4MS4wLjQwMzUuMCB0aGlzIGhhcyBiZWVuIHRoZSBzaXR1YXRpb25cbiAqXG4gKiBCdWcgcmVwb3J0OiBodHRwczovL2J1Z3MuY2hyb21pdW0ub3JnL3AvY2hyb21pdW0vaXNzdWVzL2RldGFpbD9pZD01MDE1ODJcbiAqIFBhdGNoOiBodHRwczovL2Nocm9taXVtLXJldmlldy5nb29nbGVzb3VyY2UuY29tL2MvY2hyb21pdW0vc3JjLysvMTk3OTI1OFxuICovXG5leHBvcnQgZnVuY3Rpb24gaGFzUGF0Y2hGb3JDaHJvbWl1bUlzc3VlNTAxNTgyKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBfX0NIUk9NSVVNX01WM19fIHx8IEJvb2xlYW4oXG4gICAgICAgIF9fQ0hST01JVU1fTVYyX18gJiZcbiAgICAgICAgY29tcGFyZUNocm9tZVZlcnNpb25zKGNocm9taXVtVmVyc2lvbiwgJzgxLjAuNDAzNS4wJykgPj0gMFxuICAgICk7XG59XG5cbi8qKlxuICogU2luY2UgRmlyZWZveCB2MTAyLjAsIHRoZXkgaGF2ZSBjaGFuZ2VkIHRvIHRoZSBuZXcgcm9vdCBiZWhhdmlvci5cbiAqIFRoaXMgd2FzIGFscmVhZHkgdGhlIGNhc2UgZm9yIENocm9taXVtIHY4MS4wLjQwMzUuMCBhbmQgRmlyZWZveCBub3dcbiAqIHN3aXRjaGVkIG92ZXIgYXMgd2VsbC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGhhc0ZpcmVmb3hOZXdSb290QmVoYXZpb3IoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIEJvb2xlYW4oXG4gICAgICAgIGlzRmlyZWZveCAmJlxuICAgICAgICBjb21wYXJlQ2hyb21lVmVyc2lvbnMoZmlyZWZveFZlcnNpb24sICcxMDIuMCcpID49IDBcbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBjcmVhdGVDU1NGaWx0ZXJTdHlsZVNoZWV0KGNvbmZpZzogVGhlbWUsIHVybDogc3RyaW5nLCBpc1RvcEZyYW1lOiBib29sZWFuLCBmaXhlczogc3RyaW5nLCBpbmRleDogU2l0ZVByb3BzSW5kZXg8SW52ZXJzaW9uRml4Pik6IHN0cmluZyB7XG4gICAgY29uc3QgZmlsdGVyVmFsdWUgPSBnZXRDU1NGaWx0ZXJWYWx1ZShjb25maWcpITtcbiAgICBjb25zdCByZXZlcnNlRmlsdGVyVmFsdWUgPSAnaW52ZXJ0KDEwMCUpIGh1ZS1yb3RhdGUoMTgwZGVnKSc7XG4gICAgcmV0dXJuIGNzc0ZpbHRlclN0eWxlU2hlZXRUZW1wbGF0ZSgnaHRtbCcsIGZpbHRlclZhbHVlLCByZXZlcnNlRmlsdGVyVmFsdWUsIGNvbmZpZywgdXJsLCBpc1RvcEZyYW1lLCBmaXhlcywgaW5kZXgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY3NzRmlsdGVyU3R5bGVTaGVldFRlbXBsYXRlKGZpbHRlclJvb3Q6IHN0cmluZywgZmlsdGVyVmFsdWU6IHN0cmluZywgcmV2ZXJzZUZpbHRlclZhbHVlOiBzdHJpbmcsIGNvbmZpZzogVGhlbWUsIHVybDogc3RyaW5nLCBpc1RvcEZyYW1lOiBib29sZWFuLCBmaXhlczogc3RyaW5nLCBpbmRleDogU2l0ZVByb3BzSW5kZXg8SW52ZXJzaW9uRml4Pik6IHN0cmluZyB7XG4gICAgY29uc3QgZml4ID0gZ2V0SW52ZXJzaW9uRml4ZXNGb3IodXJsLCBmaXhlcywgaW5kZXgpO1xuXG4gICAgY29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG5cbiAgICBsaW5lcy5wdXNoKCdAbWVkaWEgc2NyZWVuIHsnKTtcblxuICAgIC8vIEFkZCBsZWFkaW5nIHJ1bGVcbiAgICBpZiAoZmlsdGVyVmFsdWUgJiYgaXNUb3BGcmFtZSkge1xuICAgICAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICAgICAgbGluZXMucHVzaCgnLyogTGVhZGluZyBydWxlICovJyk7XG4gICAgICAgIGxpbmVzLnB1c2goY3JlYXRlTGVhZGluZ1J1bGUoZmlsdGVyUm9vdCwgZmlsdGVyVmFsdWUpKTtcbiAgICB9XG5cbiAgICBpZiAoY29uZmlnLm1vZGUgPT09IEZpbHRlck1vZGUuZGFyaykge1xuICAgICAgICAvLyBBZGQgcmV2ZXJzZSBydWxlXG4gICAgICAgIGxpbmVzLnB1c2goJycpO1xuICAgICAgICBsaW5lcy5wdXNoKCcvKiBSZXZlcnNlIHJ1bGUgKi8nKTtcbiAgICAgICAgbGluZXMucHVzaChjcmVhdGVSZXZlcnNlUnVsZShyZXZlcnNlRmlsdGVyVmFsdWUsIGZpeCkpO1xuICAgIH1cblxuICAgIGlmIChjb25maWcudXNlRm9udCB8fCBjb25maWcudGV4dFN0cm9rZSA+IDApIHtcbiAgICAgICAgLy8gQWRkIHRleHQgcnVsZVxuICAgICAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICAgICAgbGluZXMucHVzaCgnLyogRm9udCAqLycpO1xuICAgICAgICBsaW5lcy5wdXNoKGNyZWF0ZVRleHRTdHlsZShjb25maWcpKTtcbiAgICB9XG5cbiAgICAvLyBGaXggYmFkIGZvbnQgaGludGluZyBhZnRlciBpbnZlcnNpb25cbiAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICBsaW5lcy5wdXNoKCcvKiBUZXh0IGNvbnRyYXN0ICovJyk7XG4gICAgbGluZXMucHVzaCgnaHRtbCB7Jyk7XG4gICAgbGluZXMucHVzaCgnICB0ZXh0LXNoYWRvdzogMCAwIDAgIWltcG9ydGFudDsnKTtcbiAgICBsaW5lcy5wdXNoKCd9Jyk7XG5cbiAgICAvLyBGdWxsIHNjcmVlbiBmaXhcbiAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICBsaW5lcy5wdXNoKCcvKiBGdWxsIHNjcmVlbiAqLycpO1xuICAgIFsnOi13ZWJraXQtZnVsbC1zY3JlZW4nLCAnOi1tb3otZnVsbC1zY3JlZW4nLCAnOmZ1bGxzY3JlZW4nXS5mb3JFYWNoKChmdWxsU2NyZWVuKSA9PiB7XG4gICAgICAgIGxpbmVzLnB1c2goYCR7ZnVsbFNjcmVlbn0sICR7ZnVsbFNjcmVlbn0gKiB7YCk7XG4gICAgICAgIGxpbmVzLnB1c2goJyAgLXdlYmtpdC1maWx0ZXI6IG5vbmUgIWltcG9ydGFudDsnKTtcbiAgICAgICAgbGluZXMucHVzaCgnICBmaWx0ZXI6IG5vbmUgIWltcG9ydGFudDsnKTtcbiAgICAgICAgbGluZXMucHVzaCgnfScpO1xuICAgIH0pO1xuXG4gICAgaWYgKGlzVG9wRnJhbWUpIHtcbiAgICAgICAgY29uc3QgbGlnaHQ6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSA9IFsyNTUsIDI1NSwgMjU1XTtcbiAgICAgICAgLy8gSWYgYnJvd3NlciBhZmZlY3RlZCBieSBDaHJvbWl1bSBJc3N1ZSA1MDE1ODIsIHNldCBkYXJrIGJhY2tncm91bmQgb24gaHRtbFxuICAgICAgICAvLyBPciBpZiBicm93c2VyIGlzIEZpcmVmb3ggdjEwMitcbiAgICAgICAgY29uc3QgYmdDb2xvciA9ICghaGFzUGF0Y2hGb3JDaHJvbWl1bUlzc3VlNTAxNTgyKCkgJiYgIWhhc0ZpcmVmb3hOZXdSb290QmVoYXZpb3IoKSkgJiYgY29uZmlnLm1vZGUgPT09IEZpbHRlck1vZGUuZGFyayA/XG4gICAgICAgICAgICBhcHBseUNvbG9yTWF0cml4KGxpZ2h0LCBjcmVhdGVGaWx0ZXJNYXRyaXgoY29uZmlnKSkubWFwKE1hdGgucm91bmQpIDpcbiAgICAgICAgICAgIGxpZ2h0O1xuICAgICAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICAgICAgbGluZXMucHVzaCgnLyogUGFnZSBiYWNrZ3JvdW5kICovJyk7XG4gICAgICAgIGxpbmVzLnB1c2goJ2h0bWwgeycpO1xuICAgICAgICBsaW5lcy5wdXNoKGAgIGJhY2tncm91bmQ6IHJnYigke2JnQ29sb3Iuam9pbignLCcpfSkgIWltcG9ydGFudDtgKTtcbiAgICAgICAgbGluZXMucHVzaCgnfScpO1xuICAgIH1cblxuICAgIGlmIChmaXguY3NzICYmIGZpeC5jc3MubGVuZ3RoID4gMCAmJiBjb25maWcubW9kZSA9PT0gRmlsdGVyTW9kZS5kYXJrKSB7XG4gICAgICAgIGxpbmVzLnB1c2goJycpO1xuICAgICAgICBsaW5lcy5wdXNoKCcvKiBDdXN0b20gcnVsZXMgKi8nKTtcbiAgICAgICAgbGluZXMucHVzaChmaXguY3NzKTtcbiAgICB9XG5cbiAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICBsaW5lcy5wdXNoKCd9Jyk7XG5cbiAgICByZXR1cm4gbGluZXMuam9pbignXFxuJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDU1NGaWx0ZXJWYWx1ZShjb25maWc6IFRoZW1lKTogc3RyaW5nIHwgbnVsbCB7XG4gICAgY29uc3QgZmlsdGVyczogc3RyaW5nW10gPSBbXTtcblxuICAgIGlmIChjb25maWcubW9kZSA9PT0gRmlsdGVyTW9kZS5kYXJrKSB7XG4gICAgICAgIGZpbHRlcnMucHVzaCgnaW52ZXJ0KDEwMCUpIGh1ZS1yb3RhdGUoMTgwZGVnKScpO1xuICAgIH1cbiAgICBpZiAoY29uZmlnLmJyaWdodG5lc3MgIT09IDEwMCkge1xuICAgICAgICBmaWx0ZXJzLnB1c2goYGJyaWdodG5lc3MoJHtjb25maWcuYnJpZ2h0bmVzc30lKWApO1xuICAgIH1cbiAgICBpZiAoY29uZmlnLmNvbnRyYXN0ICE9PSAxMDApIHtcbiAgICAgICAgZmlsdGVycy5wdXNoKGBjb250cmFzdCgke2NvbmZpZy5jb250cmFzdH0lKWApO1xuICAgIH1cbiAgICBpZiAoY29uZmlnLmdyYXlzY2FsZSAhPT0gMCkge1xuICAgICAgICBmaWx0ZXJzLnB1c2goYGdyYXlzY2FsZSgke2NvbmZpZy5ncmF5c2NhbGV9JSlgKTtcbiAgICB9XG4gICAgaWYgKGNvbmZpZy5zZXBpYSAhPT0gMCkge1xuICAgICAgICBmaWx0ZXJzLnB1c2goYHNlcGlhKCR7Y29uZmlnLnNlcGlhfSUpYCk7XG4gICAgfVxuXG4gICAgaWYgKGZpbHRlcnMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIHJldHVybiBmaWx0ZXJzLmpvaW4oJyAnKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlTGVhZGluZ1J1bGUoZmlsdGVyUm9vdDogc3RyaW5nLCBmaWx0ZXJWYWx1ZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gW1xuICAgICAgICBgJHtmaWx0ZXJSb290fSB7YCxcbiAgICAgICAgYCAgLXdlYmtpdC1maWx0ZXI6ICR7ZmlsdGVyVmFsdWV9ICFpbXBvcnRhbnQ7YCxcbiAgICAgICAgYCAgZmlsdGVyOiAke2ZpbHRlclZhbHVlfSAhaW1wb3J0YW50O2AsXG4gICAgICAgICd9JyxcbiAgICBdLmpvaW4oJ1xcbicpO1xufVxuXG5mdW5jdGlvbiBqb2luU2VsZWN0b3JzKHNlbGVjdG9yczogc3RyaW5nW10pOiBzdHJpbmcge1xuICAgIHJldHVybiBzZWxlY3RvcnMubWFwKChzKSA9PiBzLnJlcGxhY2UoL1xcLCQvLCAnJykpLmpvaW4oJyxcXG4nKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlUmV2ZXJzZVJ1bGUocmV2ZXJzZUZpbHRlclZhbHVlOiBzdHJpbmcsIGZpeDogSW52ZXJzaW9uRml4KTogc3RyaW5nIHtcbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblxuICAgIGlmIChmaXguaW52ZXJ0Lmxlbmd0aCA+IDApIHtcbiAgICAgICAgbGluZXMucHVzaChgJHtqb2luU2VsZWN0b3JzKGZpeC5pbnZlcnQpfSB7YCk7XG4gICAgICAgIGxpbmVzLnB1c2goYCAgLXdlYmtpdC1maWx0ZXI6ICR7cmV2ZXJzZUZpbHRlclZhbHVlfSAhaW1wb3J0YW50O2ApO1xuICAgICAgICBsaW5lcy5wdXNoKGAgIGZpbHRlcjogJHtyZXZlcnNlRmlsdGVyVmFsdWV9ICFpbXBvcnRhbnQ7YCk7XG4gICAgICAgIGxpbmVzLnB1c2goJ30nKTtcbiAgICB9XG5cbiAgICBpZiAoZml4Lm5vaW52ZXJ0Lmxlbmd0aCA+IDApIHtcbiAgICAgICAgbGluZXMucHVzaChgJHtqb2luU2VsZWN0b3JzKGZpeC5ub2ludmVydCl9IHtgKTtcbiAgICAgICAgbGluZXMucHVzaCgnICAtd2Via2l0LWZpbHRlcjogbm9uZSAhaW1wb3J0YW50OycpO1xuICAgICAgICBsaW5lcy5wdXNoKCcgIGZpbHRlcjogbm9uZSAhaW1wb3J0YW50OycpO1xuICAgICAgICBsaW5lcy5wdXNoKCd9Jyk7XG4gICAgfVxuXG4gICAgaWYgKGZpeC5yZW1vdmViZy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGxpbmVzLnB1c2goYCR7am9pblNlbGVjdG9ycyhmaXgucmVtb3ZlYmcpfSB7YCk7XG4gICAgICAgIGxpbmVzLnB1c2goJyAgYmFja2dyb3VuZDogd2hpdGUgIWltcG9ydGFudDsnKTtcbiAgICAgICAgbGluZXMucHVzaCgnfScpO1xuICAgIH1cblxuICAgIHJldHVybiBsaW5lcy5qb2luKCdcXG4nKTtcbn1cblxuLyoqXG4qIFJldHVybnMgZml4ZXMgZm9yIGEgZ2l2ZW4gVVJMLlxuKiBJZiBubyBtYXRjaGVzIGZvdW5kLCBjb21tb24gZml4ZXMgd2lsbCBiZSByZXR1cm5lZC5cbiogQHBhcmFtIHVybCBTaXRlIFVSTC5cbiogQHBhcmFtIGludmVyc2lvbkZpeGVzIExpc3Qgb2YgaW52ZXJzaW9uIGZpeGVzLlxuKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRJbnZlcnNpb25GaXhlc0Zvcih1cmw6IHN0cmluZywgZml4ZXM6IHN0cmluZywgaW5kZXg6IFNpdGVQcm9wc0luZGV4PEludmVyc2lvbkZpeD4pOiBJbnZlcnNpb25GaXgge1xuICAgIGNvbnN0IGludmVyc2lvbkZpeGVzID0gZ2V0U2l0ZXNGaXhlc0ZvcjxJbnZlcnNpb25GaXg+KHVybCwgZml4ZXMsIGluZGV4LCB7XG4gICAgICAgIGNvbW1hbmRzOiBPYmplY3Qua2V5cyhpbnZlcnNpb25GaXhlc0NvbW1hbmRzKSxcbiAgICAgICAgZ2V0Q29tbWFuZFByb3BOYW1lOiAoY29tbWFuZCkgPT4gaW52ZXJzaW9uRml4ZXNDb21tYW5kc1tjb21tYW5kXSxcbiAgICAgICAgcGFyc2VDb21tYW5kVmFsdWU6IChjb21tYW5kLCB2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgaWYgKGNvbW1hbmQgPT09ICdDU1MnKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHZhbHVlLnRyaW0oKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBwYXJzZUFycmF5KHZhbHVlKTtcbiAgICAgICAgfSxcbiAgICB9KTtcblxuICAgIGNvbnN0IGNvbW1vbiA9IHtcbiAgICAgICAgdXJsOiBpbnZlcnNpb25GaXhlc1swXS51cmwsXG4gICAgICAgIGludmVydDogaW52ZXJzaW9uRml4ZXNbMF0uaW52ZXJ0IHx8IFtdLFxuICAgICAgICBub2ludmVydDogaW52ZXJzaW9uRml4ZXNbMF0ubm9pbnZlcnQgfHwgW10sXG4gICAgICAgIHJlbW92ZWJnOiBpbnZlcnNpb25GaXhlc1swXS5yZW1vdmViZyB8fCBbXSxcbiAgICAgICAgY3NzOiBpbnZlcnNpb25GaXhlc1swXS5jc3MgfHwgJycsXG4gICAgfTtcblxuICAgIGlmICh1cmwpIHtcbiAgICAgICAgLy8gU2VhcmNoIGZvciBtYXRjaCB3aXRoIGdpdmVuIFVSTFxuICAgICAgICBjb25zdCBtYXRjaGVzID0gaW52ZXJzaW9uRml4ZXNcbiAgICAgICAgICAgIC5zbGljZSgxKVxuICAgICAgICAgICAgLmZpbHRlcigocykgPT4gaXNVUkxJbkxpc3QodXJsLCBzLnVybCkpXG4gICAgICAgICAgICAuc29ydCgoYSwgYikgPT4gYi51cmxbMF0ubGVuZ3RoIC0gYS51cmxbMF0ubGVuZ3RoKTtcbiAgICAgICAgaWYgKG1hdGNoZXMubGVuZ3RoID4gMCkge1xuICAgICAgICAgICAgY29uc3QgZm91bmQgPSBtYXRjaGVzWzBdO1xuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICB1cmw6IGZvdW5kLnVybCxcbiAgICAgICAgICAgICAgICBpbnZlcnQ6IGNvbW1vbi5pbnZlcnQuY29uY2F0KGZvdW5kLmludmVydCB8fCBbXSksXG4gICAgICAgICAgICAgICAgbm9pbnZlcnQ6IGNvbW1vbi5ub2ludmVydC5jb25jYXQoZm91bmQubm9pbnZlcnQgfHwgW10pLFxuICAgICAgICAgICAgICAgIHJlbW92ZWJnOiBjb21tb24ucmVtb3ZlYmcuY29uY2F0KGZvdW5kLnJlbW92ZWJnIHx8IFtdKSxcbiAgICAgICAgICAgICAgICBjc3M6IFtjb21tb24uY3NzLCBmb3VuZC5jc3NdLmZpbHRlcigocykgPT4gcykuam9pbignXFxuJyksXG4gICAgICAgICAgICB9O1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBjb21tb247XG59XG5cbmNvbnN0IGludmVyc2lvbkZpeGVzQ29tbWFuZHM6IHsgW2tleTogc3RyaW5nXToga2V5b2YgSW52ZXJzaW9uRml4IH0gPSB7XG4gICAgJ0lOVkVSVCc6ICdpbnZlcnQnLFxuICAgICdOTyBJTlZFUlQnOiAnbm9pbnZlcnQnLFxuICAgICdSRU1PVkUgQkcnOiAncmVtb3ZlYmcnLFxuICAgICdDU1MnOiAnY3NzJyxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUludmVyc2lvbkZpeGVzKHRleHQ6IHN0cmluZyk6IEludmVyc2lvbkZpeFtdIHtcbiAgICByZXR1cm4gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPEludmVyc2lvbkZpeD4odGV4dCwge1xuICAgICAgICBjb21tYW5kczogT2JqZWN0LmtleXMoaW52ZXJzaW9uRml4ZXNDb21tYW5kcyksXG4gICAgICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQpID0+IGludmVyc2lvbkZpeGVzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgICAgIHBhcnNlQ29tbWFuZFZhbHVlOiAoY29tbWFuZCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kID09PSAnQ1NTJykge1xuICAgICAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRJbnZlcnNpb25GaXhlcyhpbnZlcnNpb25GaXhlczogSW52ZXJzaW9uRml4W10pOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVzID0gaW52ZXJzaW9uRml4ZXMuc2xpY2UoKS5zb3J0KChhLCBiKSA9PiBjb21wYXJlVVJMUGF0dGVybnMoYS51cmxbMF0sIGIudXJsWzBdKSk7XG5cbiAgICByZXR1cm4gZm9ybWF0U2l0ZXNGaXhlc0NvbmZpZyhmaXhlcywge1xuICAgICAgICBwcm9wczogT2JqZWN0LnZhbHVlcyhpbnZlcnNpb25GaXhlc0NvbW1hbmRzKSxcbiAgICAgICAgZ2V0UHJvcENvbW1hbmROYW1lOiAocHJvcCkgPT4gT2JqZWN0LmVudHJpZXMoaW52ZXJzaW9uRml4ZXNDb21tYW5kcykuZmluZCgoWywgcF0pID0+IHAgPT09IHByb3ApIVswXSxcbiAgICAgICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnY3NzJykge1xuICAgICAgICAgICAgICAgIHJldHVybiAodmFsdWUgYXMgc3RyaW5nKS50cmltKCkucmVwbGFjZSgvXFxuKy9nLCAnXFxuJyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZm9ybWF0QXJyYXkodmFsdWUgYXMgc3RyaW5nW10pLnRyaW0oKTtcbiAgICAgICAgfSxcbiAgICAgICAgc2hvdWxkSWdub3JlUHJvcDogKHByb3AsIHZhbHVlKSA9PiB7XG4gICAgICAgICAgICBpZiAocHJvcCA9PT0gJ2NzcycpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gIXZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuICEoQXJyYXkuaXNBcnJheSh2YWx1ZSkgJiYgdmFsdWUubGVuZ3RoID4gMCk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG4iLCJpbXBvcnQgdHlwZSB7RGV0ZWN0b3JIaW50fSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge3BhcnNlQXJyYXksIGZvcm1hdEFycmF5fSBmcm9tICcuLi91dGlscy90ZXh0JztcbmltcG9ydCB7Y29tcGFyZVVSTFBhdHRlcm5zfSBmcm9tICcuLi91dGlscy91cmwnO1xuXG5pbXBvcnQge2Zvcm1hdFNpdGVzRml4ZXNDb25maWd9IGZyb20gJy4vdXRpbHMvZm9ybWF0JztcbmltcG9ydCB7cGFyc2VTaXRlc0ZpeGVzQ29uZmlnLCBnZXRTaXRlc0ZpeGVzRm9yfSBmcm9tICcuL3V0aWxzL3BhcnNlJztcbmltcG9ydCB0eXBlIHtTaXRlUHJvcHNJbmRleCwgU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnN9IGZyb20gJy4vdXRpbHMvcGFyc2UnO1xuXG5jb25zdCBkZXRlY3RvckhpbnRzQ29tbWFuZHM6IHsgW2tleTogc3RyaW5nXToga2V5b2YgRGV0ZWN0b3JIaW50IH0gPSB7XG4gICAgJ1RBUkdFVCc6ICd0YXJnZXQnLFxuICAgICdNQVRDSCc6ICdtYXRjaCcsXG4gICAgJ05PIERBUksgVEhFTUUnOiAnbm9EYXJrVGhlbWUnLFxuICAgICdTWVNURU0gVEhFTUUnOiAnc3lzdGVtVGhlbWUnLFxuICAgICdJRlJBTUUnOiAnaWZyYW1lJyxcbn07XG5cbmNvbnN0IGRldGVjdG9yUGFyc2VyT3B0aW9uczogU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnM8RGV0ZWN0b3JIaW50PiA9IHtcbiAgICBjb21tYW5kczogT2JqZWN0LmtleXMoZGV0ZWN0b3JIaW50c0NvbW1hbmRzKSxcbiAgICBnZXRDb21tYW5kUHJvcE5hbWU6IChjb21tYW5kKSA9PiBkZXRlY3RvckhpbnRzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgcGFyc2VDb21tYW5kVmFsdWU6IChjb21tYW5kLCB2YWx1ZSkgPT4ge1xuICAgICAgICBpZiAoY29tbWFuZCA9PT0gJ1RBUkdFVCcpIHtcbiAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGNvbW1hbmQgPT09ICdOTyBEQVJLIFRIRU1FJyB8fCBjb21tYW5kID09PSAnU1lTVEVNIFRIRU1FJykge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHBhcnNlQXJyYXkodmFsdWUpO1xuICAgIH0sXG59O1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VEZXRlY3RvckhpbnRzKHRleHQ6IHN0cmluZyk6IERldGVjdG9ySGludFtdIHtcbiAgICByZXR1cm4gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPERldGVjdG9ySGludD4odGV4dCwgZGV0ZWN0b3JQYXJzZXJPcHRpb25zKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdERldGVjdG9ySGludHMoZGV0ZWN0b3JIaW50czogRGV0ZWN0b3JIaW50W10pOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVzID0gZGV0ZWN0b3JIaW50cy5zbGljZSgpLnNvcnQoKGEsIGIpID0+IGNvbXBhcmVVUkxQYXR0ZXJucyhhLnVybFswXSwgYi51cmxbMF0pKTtcblxuICAgIHJldHVybiBmb3JtYXRTaXRlc0ZpeGVzQ29uZmlnKGZpeGVzLCB7XG4gICAgICAgIHByb3BzOiBPYmplY3QudmFsdWVzKGRldGVjdG9ySGludHNDb21tYW5kcyksXG4gICAgICAgIGdldFByb3BDb21tYW5kTmFtZTogKHByb3ApID0+IE9iamVjdC5lbnRyaWVzKGRldGVjdG9ySGludHNDb21tYW5kcykuZmluZCgoWywgcF0pID0+IHAgPT09IHByb3ApIVswXSxcbiAgICAgICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcDoga2V5b2YgRGV0ZWN0b3JIaW50LCB2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkodmFsdWUpKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZvcm1hdEFycmF5KHZhbHVlKS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAocHJvcCA9PT0gJ25vRGFya1RoZW1lJyB8fCBwcm9wID09PSAnc3lzdGVtVGhlbWUnKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuICcnO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIFN0cmluZyh2YWx1ZSkudHJpbSgpO1xuICAgICAgICB9LFxuICAgICAgICBzaG91bGRJZ25vcmVQcm9wOiAoX3Byb3AsIHZhbHVlKSA9PiB7XG4gICAgICAgICAgICByZXR1cm4gIXZhbHVlO1xuICAgICAgICB9LFxuICAgIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RGV0ZWN0b3JIaW50c0Zvcih1cmw6IHN0cmluZywgdGV4dDogc3RyaW5nLCBpbmRleDogU2l0ZVByb3BzSW5kZXg8RGV0ZWN0b3JIaW50Pik6IERldGVjdG9ySGludFtdIHwgbnVsbCB7XG4gICAgY29uc3QgZml4ZXMgPSBnZXRTaXRlc0ZpeGVzRm9yKHVybCwgdGV4dCwgaW5kZXgsIGRldGVjdG9yUGFyc2VyT3B0aW9ucyk7XG5cbiAgICBpZiAoZml4ZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIHJldHVybiBmaXhlcztcbn1cbiIsImNvbnN0IGNzc0NvbW1lbnRzUmVnZXggPSAvXFwvXFwqW1xcc1xcU10qP1xcKlxcLy9nO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVtb3ZlQ1NTQ29tbWVudHMoY3NzVGV4dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gY3NzVGV4dC5yZXBsYWNlKGNzc0NvbW1lbnRzUmVnZXgsICcnKTtcbn1cbiIsImltcG9ydCB7Z2V0T3BlbkNsb3NlUmFuZ2UsIHNwbGl0RXhjbHVkaW5nfSBmcm9tICcuLi90ZXh0JztcbmltcG9ydCB0eXBlIHtUZXh0UmFuZ2V9IGZyb20gJy4uL3RleHQnO1xuXG5pbXBvcnQge3JlbW92ZUNTU0NvbW1lbnRzfSBmcm9tICcuL2Nzcy10ZXh0JztcblxuZXhwb3J0IGludGVyZmFjZSBQYXJzZWREZWNsYXJhdGlvbiB7XG4gICAgcHJvcGVydHk6IHN0cmluZztcbiAgICB2YWx1ZTogc3RyaW5nO1xuICAgIGltcG9ydGFudDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQYXJzZWRTdHlsZVJ1bGUge1xuICAgIHNlbGVjdG9yczogc3RyaW5nW107XG4gICAgZGVjbGFyYXRpb25zOiBQYXJzZWREZWNsYXJhdGlvbltdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBhcnNlZEF0UnVsZSB7XG4gICAgdHlwZTogc3RyaW5nO1xuICAgIHF1ZXJ5OiBzdHJpbmc7XG4gICAgcnVsZXM6IEFycmF5PFBhcnNlZEF0UnVsZSB8IFBhcnNlZFN0eWxlUnVsZT47XG59XG5cbmV4cG9ydCB0eXBlIFBhcnNlZENTUyA9IEFycmF5PFBhcnNlZEF0UnVsZSB8IFBhcnNlZFN0eWxlUnVsZT47XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNTUyhjc3NUZXh0OiBzdHJpbmcpOiBQYXJzZWRDU1Mge1xuICAgIGNzc1RleHQgPSByZW1vdmVDU1NDb21tZW50cyhjc3NUZXh0KTtcbiAgICBjc3NUZXh0ID0gY3NzVGV4dC50cmltKCk7XG4gICAgaWYgKCFjc3NUZXh0KSB7XG4gICAgICAgIHJldHVybiBbXTtcbiAgICB9XG5cbiAgICBjb25zdCBydWxlczogUGFyc2VkQ1NTID0gW107XG5cbiAgICAvLyBGaW5kIHsuLi59IHJhbmdlcyBleGNsdWRpbmcgaW5zaWRlIG9mIFwiLi4uXCIsIFsuLi5dIGV0Yy5cbiAgICBjb25zdCBleGNsdWRlUmFuZ2VzID0gZ2V0VG9rZW5FeGNsdXNpb25SYW5nZXMoY3NzVGV4dCk7XG4gICAgY29uc3QgYnJhY2tldFJhbmdlcyA9IGdldEFsbE9wZW5DbG9zZVJhbmdlcyhjc3NUZXh0LCAneycsICd9JywgZXhjbHVkZVJhbmdlcyk7XG5cbiAgICBsZXQgcnVsZVN0YXJ0ID0gMDtcbiAgICBicmFja2V0UmFuZ2VzLmZvckVhY2goKGJyYWNrZXRzKSA9PiB7XG4gICAgICAgIGNvbnN0IGtleSA9IGNzc1RleHQuc3Vic3RyaW5nKHJ1bGVTdGFydCwgYnJhY2tldHMuc3RhcnQpLnRyaW0oKTtcbiAgICAgICAgY29uc3QgY29udGVudCA9IGNzc1RleHQuc3Vic3RyaW5nKGJyYWNrZXRzLnN0YXJ0ICsgMSwgYnJhY2tldHMuZW5kIC0gMSk7XG5cbiAgICAgICAgaWYgKGtleS5zdGFydHNXaXRoKCdAJykpIHtcbiAgICAgICAgICAgIGNvbnN0IHR5cGVFbmRJbmRleCA9IGtleS5zZWFyY2goL1tcXHNcXChdLyk7XG4gICAgICAgICAgICBjb25zdCBydWxlOiBQYXJzZWRBdFJ1bGUgPSB7XG4gICAgICAgICAgICAgICAgdHlwZTogdHlwZUVuZEluZGV4IDwgMCA/IGtleSA6IGtleS5zdWJzdHJpbmcoMCwgdHlwZUVuZEluZGV4KSxcbiAgICAgICAgICAgICAgICBxdWVyeTogdHlwZUVuZEluZGV4IDwgMCA/ICcnIDoga2V5LnN1YnN0cmluZyh0eXBlRW5kSW5kZXgpLnRyaW0oKSxcbiAgICAgICAgICAgICAgICBydWxlczogcGFyc2VDU1MoY29udGVudCksXG4gICAgICAgICAgICB9O1xuICAgICAgICAgICAgcnVsZXMucHVzaChydWxlKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IHJ1bGU6IFBhcnNlZFN0eWxlUnVsZSA9IHtcbiAgICAgICAgICAgICAgICBzZWxlY3RvcnM6IHBhcnNlU2VsZWN0b3JzKGtleSksXG4gICAgICAgICAgICAgICAgZGVjbGFyYXRpb25zOiBwYXJzZURlY2xhcmF0aW9ucyhjb250ZW50KSxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBydWxlcy5wdXNoKHJ1bGUpO1xuICAgICAgICB9XG5cbiAgICAgICAgcnVsZVN0YXJ0ID0gYnJhY2tldHMuZW5kO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIHJ1bGVzO1xufVxuXG5mdW5jdGlvbiBnZXRBbGxPcGVuQ2xvc2VSYW5nZXMoXG4gICAgaW5wdXQ6IHN0cmluZyxcbiAgICBvcGVuVG9rZW46IHN0cmluZyxcbiAgICBjbG9zZVRva2VuOiBzdHJpbmcsXG4gICAgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10gPSBbXSxcbikge1xuICAgIGNvbnN0IHJhbmdlczogVGV4dFJhbmdlW10gPSBbXTtcbiAgICBsZXQgaSA9IDA7XG4gICAgbGV0IHJhbmdlOiBUZXh0UmFuZ2UgfCBudWxsO1xuICAgIHdoaWxlICgocmFuZ2UgPSBnZXRPcGVuQ2xvc2VSYW5nZShpbnB1dCwgaSwgb3BlblRva2VuLCBjbG9zZVRva2VuLCBleGNsdWRlUmFuZ2VzKSkpIHtcbiAgICAgICAgcmFuZ2VzLnB1c2gocmFuZ2UpO1xuICAgICAgICBpID0gcmFuZ2UuZW5kO1xuICAgIH1cbiAgICByZXR1cm4gcmFuZ2VzO1xufVxuXG5mdW5jdGlvbiBnZXRUb2tlbkV4Y2x1c2lvblJhbmdlcyhjc3NUZXh0OiBzdHJpbmcpIHtcbiAgICBjb25zdCBzaW5nbGVRdW90ZUdvZXNGaXJzdCA9IGNzc1RleHQuaW5kZXhPZihcIidcIikgPCBjc3NUZXh0LmluZGV4T2YoJ1wiJyk7XG4gICAgY29uc3QgZmlyc3RRdW90ZSA9IHNpbmdsZVF1b3RlR29lc0ZpcnN0ID8gXCInXCIgOiAnXCInO1xuICAgIGNvbnN0IHNlY29uZFF1b3RlID0gc2luZ2xlUXVvdGVHb2VzRmlyc3QgPyAnXCInIDogXCInXCI7XG4gICAgY29uc3QgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10gPSBnZXRBbGxPcGVuQ2xvc2VSYW5nZXMoY3NzVGV4dCwgZmlyc3RRdW90ZSwgZmlyc3RRdW90ZSk7XG4gICAgZXhjbHVkZVJhbmdlcy5wdXNoKC4uLmdldEFsbE9wZW5DbG9zZVJhbmdlcyhjc3NUZXh0LCBzZWNvbmRRdW90ZSwgc2Vjb25kUXVvdGUsIGV4Y2x1ZGVSYW5nZXMpKTtcbiAgICBleGNsdWRlUmFuZ2VzLnB1c2goLi4uZ2V0QWxsT3BlbkNsb3NlUmFuZ2VzKGNzc1RleHQsICdbJywgJ10nLCBleGNsdWRlUmFuZ2VzKSk7XG4gICAgZXhjbHVkZVJhbmdlcy5wdXNoKC4uLmdldEFsbE9wZW5DbG9zZVJhbmdlcyhjc3NUZXh0LCAnKCcsICcpJywgZXhjbHVkZVJhbmdlcykpO1xuICAgIHJldHVybiBleGNsdWRlUmFuZ2VzO1xufVxuXG5mdW5jdGlvbiBwYXJzZVNlbGVjdG9ycyhzZWxlY3RvclRleHQ6IHN0cmluZykge1xuICAgIGNvbnN0IGV4Y2x1ZGVSYW5nZXMgPSBnZXRUb2tlbkV4Y2x1c2lvblJhbmdlcyhzZWxlY3RvclRleHQpO1xuICAgIHJldHVybiBzcGxpdEV4Y2x1ZGluZyhzZWxlY3RvclRleHQsICcsJywgZXhjbHVkZVJhbmdlcyk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlRGVjbGFyYXRpb25zKGNzc0RlY2xhcmF0aW9uc1RleHQ6IHN0cmluZykge1xuICAgIGNvbnN0IGRlY2xhcmF0aW9uczogUGFyc2VkRGVjbGFyYXRpb25bXSA9IFtdO1xuICAgIGNvbnN0IGV4Y2x1ZGVSYW5nZXMgPSBnZXRUb2tlbkV4Y2x1c2lvblJhbmdlcyhjc3NEZWNsYXJhdGlvbnNUZXh0KTtcbiAgICBzcGxpdEV4Y2x1ZGluZyhjc3NEZWNsYXJhdGlvbnNUZXh0LCAnOycsIGV4Y2x1ZGVSYW5nZXMpLmZvckVhY2goKHBhcnQpID0+IHtcbiAgICAgICAgY29uc3QgY29sb25JbmRleCA9IHBhcnQuaW5kZXhPZignOicpO1xuICAgICAgICBpZiAoY29sb25JbmRleCA+IDApIHtcbiAgICAgICAgICAgIGNvbnN0IGltcG9ydGFudEluZGV4ID0gcGFydC5pbmRleE9mKCchaW1wb3J0YW50Jyk7XG4gICAgICAgICAgICBkZWNsYXJhdGlvbnMucHVzaCh7XG4gICAgICAgICAgICAgICAgcHJvcGVydHk6IHBhcnQuc3Vic3RyaW5nKDAsIGNvbG9uSW5kZXgpLnRyaW0oKSxcbiAgICAgICAgICAgICAgICB2YWx1ZTogcGFydC5zdWJzdHJpbmcoY29sb25JbmRleCArIDEsIGltcG9ydGFudEluZGV4ID4gMCA/IGltcG9ydGFudEluZGV4IDogcGFydC5sZW5ndGgpLnRyaW0oKSxcbiAgICAgICAgICAgICAgICBpbXBvcnRhbnQ6IGltcG9ydGFudEluZGV4ID4gMCxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIGRlY2xhcmF0aW9ucztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzUGFyc2VkU3R5bGVSdWxlKHJ1bGU6IFBhcnNlZEF0UnVsZSB8IFBhcnNlZFN0eWxlUnVsZSk6IHJ1bGUgaXMgUGFyc2VkU3R5bGVSdWxlIHtcbiAgICByZXR1cm4gJ3NlbGVjdG9ycycgaW4gcnVsZTtcbn1cbiIsImltcG9ydCB7aXNQYXJzZWRTdHlsZVJ1bGUsIHBhcnNlQ1NTfSBmcm9tICcuLi9jc3MtdGV4dC9wYXJzZS1jc3MnO1xuaW1wb3J0IHR5cGUge1BhcnNlZEF0UnVsZSwgUGFyc2VkQ1NTLCBQYXJzZWREZWNsYXJhdGlvbiwgUGFyc2VkU3R5bGVSdWxlfSBmcm9tICcuLi9jc3MtdGV4dC9wYXJzZS1jc3MnO1xuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0Q1NTKGNzc1RleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgY29uc3QgcGFyc2VkID0gcGFyc2VDU1MoY3NzVGV4dCk7XG4gICAgcmV0dXJuIGZvcm1hdFBhcnNlZENTUyhwYXJzZWQpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0UGFyc2VkQ1NTKHBhcnNlZDogUGFyc2VkQ1NTKTogc3RyaW5nIHtcbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcbiAgICBjb25zdCB0YWIgPSAnICAgICc7XG5cbiAgICBmdW5jdGlvbiBmb3JtYXRSdWxlKHJ1bGU6IFBhcnNlZEF0UnVsZSB8IFBhcnNlZFN0eWxlUnVsZSwgaW5kZW50OiBzdHJpbmcpIHtcbiAgICAgICAgaWYgKGlzUGFyc2VkU3R5bGVSdWxlKHJ1bGUpKSB7XG4gICAgICAgICAgICBmb3JtYXRTdHlsZVJ1bGUocnVsZSBhcyBQYXJzZWRTdHlsZVJ1bGUsIGluZGVudCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBmb3JtYXRBdFJ1bGUocnVsZSwgaW5kZW50KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGZvcm1hdEF0UnVsZSh7dHlwZSwgcXVlcnksIHJ1bGVzfTogUGFyc2VkQXRSdWxlLCBpbmRlbnQ6IHN0cmluZykge1xuICAgICAgICBsaW5lcy5wdXNoKGAke2luZGVudH0ke3R5cGV9ICR7cXVlcnl9IHtgKTtcbiAgICAgICAgcnVsZXMuZm9yRWFjaCgoY2hpbGQpID0+IGZvcm1hdFJ1bGUoY2hpbGQsIGAke2luZGVudH0ke3RhYn1gKSk7XG4gICAgICAgIGxpbmVzLnB1c2goYCR7aW5kZW50fX1gKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb3JtYXRTdHlsZVJ1bGUoe3NlbGVjdG9ycywgZGVjbGFyYXRpb25zfTogUGFyc2VkU3R5bGVSdWxlLCBpbmRlbnQ6IHN0cmluZykge1xuICAgICAgICBjb25zdCBsYXN0U2VsZWN0b3JJbmRleCA9IHNlbGVjdG9ycy5sZW5ndGggLSAxO1xuICAgICAgICBzZWxlY3RvcnMuZm9yRWFjaCgoc2VsZWN0b3IsIGkpID0+IHtcbiAgICAgICAgICAgIGxpbmVzLnB1c2goYCR7aW5kZW50fSR7c2VsZWN0b3J9JHtpIDwgbGFzdFNlbGVjdG9ySW5kZXggPyAnLCcgOiAnIHsnfWApO1xuICAgICAgICB9KTtcbiAgICAgICAgY29uc3Qgc29ydGVkID0gc29ydERlY2xhcmF0aW9ucyhkZWNsYXJhdGlvbnMpO1xuICAgICAgICBzb3J0ZWQuZm9yRWFjaCgoe3Byb3BlcnR5LCB2YWx1ZSwgaW1wb3J0YW50fSkgPT4ge1xuICAgICAgICAgICAgbGluZXMucHVzaChgJHtpbmRlbnR9JHt0YWJ9JHtwcm9wZXJ0eX06ICR7dmFsdWV9JHtpbXBvcnRhbnQgPyAnICFpbXBvcnRhbnQnIDogJyd9O2ApO1xuICAgICAgICB9KTtcbiAgICAgICAgbGluZXMucHVzaChgJHtpbmRlbnR9fWApO1xuICAgIH1cblxuICAgIGNsZWFyRW1wdHlSdWxlcyhwYXJzZWQpO1xuICAgIHBhcnNlZC5mb3JFYWNoKChydWxlKSA9PiBmb3JtYXRSdWxlKHJ1bGUsICcnKSk7XG4gICAgcmV0dXJuIGxpbmVzLmpvaW4oJ1xcbicpO1xufVxuXG5mdW5jdGlvbiBzb3J0RGVjbGFyYXRpb25zKGRlY2xhcmF0aW9uczogUGFyc2VkRGVjbGFyYXRpb25bXSkge1xuICAgIGNvbnN0IHByZWZpeFJlZ2V4ID0gL14tW2Etel0tLztcbiAgICByZXR1cm4gWy4uLmRlY2xhcmF0aW9uc10uc29ydCgoYSwgYikgPT4ge1xuICAgICAgICBjb25zdCBhUHJvcCA9IGEucHJvcGVydHk7XG4gICAgICAgIGNvbnN0IGJQcm9wID0gYi5wcm9wZXJ0eTtcbiAgICAgICAgY29uc3QgYVByZWZpeCA9IGFQcm9wLm1hdGNoKHByZWZpeFJlZ2V4KT8uWzBdID8/ICcnO1xuICAgICAgICBjb25zdCBiUHJlZml4ID0gYlByb3AubWF0Y2gocHJlZml4UmVnZXgpPy5bMF0gPz8gJyc7XG4gICAgICAgIGNvbnN0IGFOb3JtID0gYVByZWZpeCA/IGFQcm9wLnJlcGxhY2UocHJlZml4UmVnZXgsICcnKSA6IGFQcm9wO1xuICAgICAgICBjb25zdCBiTm9ybSA9IGJQcmVmaXggPyBiUHJvcC5yZXBsYWNlKHByZWZpeFJlZ2V4LCAnJykgOiBiUHJvcDtcbiAgICAgICAgaWYgKGFOb3JtID09PSBiTm9ybSkge1xuICAgICAgICAgICAgcmV0dXJuIGFQcmVmaXgubG9jYWxlQ29tcGFyZShiUHJlZml4KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYU5vcm0ubG9jYWxlQ29tcGFyZShiTm9ybSk7XG4gICAgfSk7XG59XG5cbmZ1bmN0aW9uIGNsZWFyRW1wdHlSdWxlcyhydWxlczogQXJyYXk8UGFyc2VkQXRSdWxlIHwgUGFyc2VkU3R5bGVSdWxlPikge1xuICAgIGZvciAobGV0IGkgPSBydWxlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICBjb25zdCBydWxlID0gcnVsZXNbaV07XG4gICAgICAgIGlmIChpc1BhcnNlZFN0eWxlUnVsZShydWxlKSkge1xuICAgICAgICAgICAgaWYgKHJ1bGUuZGVjbGFyYXRpb25zLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICAgICAgICAgIHJ1bGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNsZWFyRW1wdHlSdWxlcyhydWxlLnJ1bGVzKTtcbiAgICAgICAgICAgIGlmIChydWxlLnJ1bGVzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICAgICAgICAgIHJ1bGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbn1cbiIsImltcG9ydCB0eXBlIHtEeW5hbWljVGhlbWVGaXh9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Zm9ybWF0Q1NTfSBmcm9tICcuLi91dGlscy9jc3MtdGV4dC9mb3JtYXQtY3NzJztcbmltcG9ydCB7cGFyc2VBcnJheSwgZm9ybWF0QXJyYXl9IGZyb20gJy4uL3V0aWxzL3RleHQnO1xuaW1wb3J0IHtjb21wYXJlVVJMUGF0dGVybnN9IGZyb20gJy4uL3V0aWxzL3VybCc7XG5cbmltcG9ydCB7Zm9ybWF0U2l0ZXNGaXhlc0NvbmZpZ30gZnJvbSAnLi91dGlscy9mb3JtYXQnO1xuaW1wb3J0IHtwYXJzZVNpdGVzRml4ZXNDb25maWcsIGdldFNpdGVzRml4ZXNGb3IsIGdldERvbWFpbn0gZnJvbSAnLi91dGlscy9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7U2l0ZVByb3BzSW5kZXh9IGZyb20gJy4vdXRpbHMvcGFyc2UnO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbmNvbnN0IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHM6IHsgW2tleTogc3RyaW5nXToga2V5b2YgRHluYW1pY1RoZW1lRml4IH0gPSB7XG4gICAgJ0lOVkVSVCc6ICdpbnZlcnQnLFxuICAgICdDU1MnOiAnY3NzJyxcbiAgICAnSUdOT1JFIElOTElORSBTVFlMRSc6ICdpZ25vcmVJbmxpbmVTdHlsZScsXG4gICAgJ0lHTk9SRSBJTUFHRSBBTkFMWVNJUyc6ICdpZ25vcmVJbWFnZUFuYWx5c2lzJyxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZyk6IER5bmFtaWNUaGVtZUZpeFtdIHtcbiAgICByZXR1cm4gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPER5bmFtaWNUaGVtZUZpeD4odGV4dCwge1xuICAgICAgICBjb21tYW5kczogT2JqZWN0LmtleXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcyksXG4gICAgICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQpID0+IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgICAgIHBhcnNlQ29tbWFuZFZhbHVlOiAoY29tbWFuZCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kID09PSAnQ1NTJykge1xuICAgICAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXREeW5hbWljVGhlbWVGaXhlcyhkeW5hbWljVGhlbWVGaXhlczogRHluYW1pY1RoZW1lRml4W10pOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVzID0gZHluYW1pY1RoZW1lRml4ZXMuc2xpY2UoKS5zb3J0KChhLCBiKSA9PiBjb21wYXJlVVJMUGF0dGVybnMoYS51cmxbMF0sIGIudXJsWzBdKSk7XG5cbiAgICByZXR1cm4gZm9ybWF0U2l0ZXNGaXhlc0NvbmZpZyhmaXhlcywge1xuICAgICAgICBwcm9wczogT2JqZWN0LnZhbHVlcyhkeW5hbWljVGhlbWVGaXhlc0NvbW1hbmRzKSxcbiAgICAgICAgZ2V0UHJvcENvbW1hbmROYW1lOiAocHJvcCkgPT4gT2JqZWN0LmVudHJpZXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcykuZmluZCgoWywgcF0pID0+IHAgPT09IHByb3ApIVswXSxcbiAgICAgICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnY3NzJykge1xuICAgICAgICAgICAgICAgIHJldHVybiBmb3JtYXRDU1ModmFsdWUgYXMgc3RyaW5nKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBmb3JtYXRBcnJheSh2YWx1ZSBhcyBzdHJpbmdbXSkudHJpbSgpO1xuICAgICAgICB9LFxuICAgICAgICBzaG91bGRJZ25vcmVQcm9wOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnY3NzJykge1xuICAgICAgICAgICAgICAgIHJldHVybiAhdmFsdWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gIShBcnJheS5pc0FycmF5KHZhbHVlKSAmJiB2YWx1ZS5sZW5ndGggPiAwKTtcbiAgICAgICAgfSxcbiAgICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldER5bmFtaWNUaGVtZUZpeGVzRm9yKHVybDogc3RyaW5nLCBpc1RvcEZyYW1lOiBib29sZWFuLCB0ZXh0OiBzdHJpbmcsIGluZGV4OiBTaXRlUHJvcHNJbmRleDxEeW5hbWljVGhlbWVGaXg+LCBlbmFibGVkRm9yUERGOiBib29sZWFuKTogRHluYW1pY1RoZW1lRml4W10gfCBudWxsIHtcbiAgICBjb25zdCBmaXhlcyA9IGdldFNpdGVzRml4ZXNGb3IodXJsLCB0ZXh0LCBpbmRleCwge1xuICAgICAgICBjb21tYW5kczogT2JqZWN0LmtleXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcyksXG4gICAgICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQpID0+IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgICAgIHBhcnNlQ29tbWFuZFZhbHVlOiAoY29tbWFuZCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kID09PSAnQ1NTJykge1xuICAgICAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG5cbiAgICBpZiAoZml4ZXMubGVuZ3RoID09PSAwIHx8IGZpeGVzWzBdLnVybFswXSAhPT0gJyonKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGlmIChlbmFibGVkRm9yUERGKSB7XG4gICAgICAgIC8vIENvcHkgcGFydCBvZiBmaXhlcyB3aGljaCB3aWxsIGJlIG11dGF0ZWRcbiAgICAgICAgY29uc3QgY29tbW9uRml4ID0gey4uLmZpeGVzWzBdfTtcbiAgICAgICAgY29uc3QgcGRmRml4ZXM6IER5bmFtaWNUaGVtZUZpeFtdID0gW1xuICAgICAgICAgICAgY29tbW9uRml4LFxuICAgICAgICAgICAgLi4uZml4ZXMuc2xpY2UoMSksXG4gICAgICAgIF07XG5cbiAgICAgICAgY29uc3QgaW52ZXJzaW9uRml4ID0gX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fID9cbiAgICAgICAgICAgICdcXG5lbWJlZFt0eXBlPVwiYXBwbGljYXRpb24vcGRmXCJdW3NyYz1cImFib3V0OmJsYW5rXCJdIHsgZmlsdGVyOiBpbnZlcnQoMTAwJSkgY29udHJhc3QoOTAlKTsgfScgOlxuICAgICAgICAgICAgJ1xcbmVtYmVkW3R5cGU9XCJhcHBsaWNhdGlvbi9wZGZcIl0geyBmaWx0ZXI6IGludmVydCgxMDAlKSBjb250cmFzdCg5MCUpOyB9JztcbiAgICAgICAgaWYgKCFjb21tb25GaXguY3NzLmVuZHNXaXRoKGludmVyc2lvbkZpeCkpIHtcbiAgICAgICAgICAgIGNvbW1vbkZpeC5jc3MgKz0gaW52ZXJzaW9uRml4O1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKFsnZHJpdmUuZ29vZ2xlLmNvbScsICdtYWlsLmdvb2dsZS5jb20nXS5pbmNsdWRlcyhnZXREb21haW4odXJsKSkpIHtcbiAgICAgICAgICAgIGNvbnN0IG5lc3RlZEludmVyc2lvbkZpeCA9ICdkaXZbcm9sZT1cImRpYWxvZ1wiXSBkaXZbcm9sZT1cImRvY3VtZW50XCJdJztcbiAgICAgICAgICAgIGlmIChjb21tb25GaXguaW52ZXJ0LmF0KC0xKSAhPT0gbmVzdGVkSW52ZXJzaW9uRml4KSB7XG4gICAgICAgICAgICAgICAgY29tbW9uRml4LmludmVydC5wdXNoKG5lc3RlZEludmVyc2lvbkZpeCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gcGRmRml4ZXM7XG4gICAgfVxuXG4gICAgcmV0dXJuIGZpeGVzO1xufVxuIiwiaW1wb3J0IHR5cGUge1RoZW1lLCBTdGF0aWNUaGVtZX0gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtwYXJzZUFycmF5LCBmb3JtYXRBcnJheX0gZnJvbSAnLi4vdXRpbHMvdGV4dCc7XG5pbXBvcnQge2NvbXBhcmVVUkxQYXR0ZXJucywgaXNVUkxJbkxpc3R9IGZyb20gJy4uL3V0aWxzL3VybCc7XG5cbmltcG9ydCB7Y3JlYXRlVGV4dFN0eWxlfSBmcm9tICcuL3RleHQtc3R5bGUnO1xuaW1wb3J0IHtmb3JtYXRTaXRlc0ZpeGVzQ29uZmlnfSBmcm9tICcuL3V0aWxzL2Zvcm1hdCc7XG5pbXBvcnQge2FwcGx5Q29sb3JNYXRyaXgsIGNyZWF0ZUZpbHRlck1hdHJpeH0gZnJvbSAnLi91dGlscy9tYXRyaXgnO1xuaW1wb3J0IHtwYXJzZVNpdGVzRml4ZXNDb25maWcsIGdldFNpdGVzRml4ZXNGb3J9IGZyb20gJy4vdXRpbHMvcGFyc2UnO1xuaW1wb3J0IHR5cGUge1NpdGVQcm9wc0luZGV4fSBmcm9tICcuL3V0aWxzL3BhcnNlJztcblxuaW50ZXJmYWNlIFRoZW1lQ29sb3JzIHtcbiAgICBbcHJvcDogc3RyaW5nXTogbnVtYmVyW107XG4gICAgbmV1dHJhbEJnOiBudW1iZXJbXTtcbiAgICBuZXV0cmFsVGV4dDogbnVtYmVyW107XG4gICAgcmVkQmc6IG51bWJlcltdO1xuICAgIHJlZFRleHQ6IG51bWJlcltdO1xuICAgIGdyZWVuQmc6IG51bWJlcltdO1xuICAgIGdyZWVuVGV4dDogbnVtYmVyW107XG4gICAgYmx1ZUJnOiBudW1iZXJbXTtcbiAgICBibHVlVGV4dDogbnVtYmVyW107XG4gICAgZmFkZUJnOiBudW1iZXJbXTtcbiAgICBmYWRlVGV4dDogbnVtYmVyW107XG59XG5cbmNvbnN0IGRhcmtUaGVtZTogVGhlbWVDb2xvcnMgPSB7XG4gICAgbmV1dHJhbEJnOiBbMTYsIDIwLCAyM10sXG4gICAgbmV1dHJhbFRleHQ6IFsxNjcsIDE1OCwgMTM5XSxcbiAgICByZWRCZzogWzY0LCAxMiwgMzJdLFxuICAgIHJlZFRleHQ6IFsyNDcsIDE0MiwgMTAyXSxcbiAgICBncmVlbkJnOiBbMzIsIDY0LCA0OF0sXG4gICAgZ3JlZW5UZXh0OiBbMTI4LCAyMDQsIDE0OF0sXG4gICAgYmx1ZUJnOiBbMzIsIDQ4LCA2NF0sXG4gICAgYmx1ZVRleHQ6IFsxMjgsIDE4MiwgMjA0XSxcbiAgICBmYWRlQmc6IFsxNiwgMjAsIDIzLCAwLjVdLFxuICAgIGZhZGVUZXh0OiBbMTY3LCAxNTgsIDEzOSwgMC41XSxcbn07XG5cbmNvbnN0IGxpZ2h0VGhlbWU6IFRoZW1lQ29sb3JzID0ge1xuICAgIG5ldXRyYWxCZzogWzI1NSwgMjQyLCAyMjhdLFxuICAgIG5ldXRyYWxUZXh0OiBbMCwgMCwgMF0sXG4gICAgcmVkQmc6IFsyNTUsIDg1LCAxNzBdLFxuICAgIHJlZFRleHQ6IFsxNDAsIDE0LCA0OF0sXG4gICAgZ3JlZW5CZzogWzE5MiwgMjU1LCAxNzBdLFxuICAgIGdyZWVuVGV4dDogWzAsIDEyOCwgMF0sXG4gICAgYmx1ZUJnOiBbMTczLCAyMTUsIDIyOV0sXG4gICAgYmx1ZVRleHQ6IFsyOCwgMTYsIDE3MV0sXG4gICAgZmFkZUJnOiBbMCwgMCwgMCwgMC41XSxcbiAgICBmYWRlVGV4dDogWzAsIDAsIDAsIDAuNV0sXG59O1xuXG5mdW5jdGlvbiByZ2IoW3IsIGcsIGIsIGFdOiBudW1iZXJbXSk6IHN0cmluZyB7XG4gICAgaWYgKHR5cGVvZiBhID09PSAnbnVtYmVyJykge1xuICAgICAgICByZXR1cm4gYHJnYmEoJHtyfSwgJHtnfSwgJHtifSwgJHthfSlgO1xuICAgIH1cbiAgICByZXR1cm4gYHJnYigke3J9LCAke2d9LCAke2J9KWA7XG59XG5cbmZ1bmN0aW9uIG1peChjb2xvcjE6IG51bWJlcltdLCBjb2xvcjI6IG51bWJlcltdLCB0OiBudW1iZXIpOiBudW1iZXJbXSB7XG4gICAgcmV0dXJuIGNvbG9yMS5tYXAoKGMsIGkpID0+IE1hdGgucm91bmQoYyAqICgxIC0gdCkgKyBjb2xvcjJbaV0gKiB0KSk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIGNyZWF0ZVN0YXRpY1N0eWxlc2hlZXQoY29uZmlnOiBUaGVtZSwgdXJsOiBzdHJpbmcsIGlzVG9wRnJhbWU6IGJvb2xlYW4sIHN0YXRpY1RoZW1lczogc3RyaW5nLCBzdGF0aWNUaGVtZXNJbmRleDogU2l0ZVByb3BzSW5kZXg8U3RhdGljVGhlbWU+KTogc3RyaW5nIHtcbiAgICBjb25zdCBzcmNUaGVtZSA9IGNvbmZpZy5tb2RlID09PSAxID8gZGFya1RoZW1lIDogbGlnaHRUaGVtZTtcbiAgICBjb25zdCB0aGVtZSA9IE9iamVjdC5lbnRyaWVzKHNyY1RoZW1lKS5yZWR1Y2UoKHQsIFtwcm9wLCBjb2xvcl0pID0+IHtcbiAgICAgICAgY29uc3QgW3IsIGcsIGIsIGFdID0gY29sb3I7XG4gICAgICAgIHRbcHJvcF0gPSBhcHBseUNvbG9yTWF0cml4KFtyLCBnLCBiXSwgY3JlYXRlRmlsdGVyTWF0cml4KHsuLi5jb25maWcsIG1vZGU6IDB9KSk7XG4gICAgICAgIGlmIChhICE9PSB1bmRlZmluZWQpIHtcbiAgICAgICAgICAgIHRbcHJvcF0ucHVzaChhKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdDtcbiAgICB9LCB7fSBhcyBUaGVtZUNvbG9ycyk7XG5cbiAgICBjb25zdCBjb21tb25UaGVtZSA9IGdldENvbW1vblRoZW1lKHN0YXRpY1RoZW1lcywgc3RhdGljVGhlbWVzSW5kZXgpO1xuICAgIGNvbnN0IHNpdGVUaGVtZSA9IGdldFRoZW1lRm9yKHVybCwgc3RhdGljVGhlbWVzLCBzdGF0aWNUaGVtZXNJbmRleCk7XG5cbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblxuICAgIGlmICghc2l0ZVRoZW1lIHx8ICFzaXRlVGhlbWUubm9Db21tb24pIHtcbiAgICAgICAgbGluZXMucHVzaCgnLyogQ29tbW9uIHRoZW1lICovJyk7XG4gICAgICAgIGxpbmVzLnB1c2goLi4ucnVsZUdlbmVyYXRvcnMubWFwKChnZW4pID0+IGdlbihjb21tb25UaGVtZSwgdGhlbWUpISkpO1xuICAgIH1cblxuICAgIGlmIChzaXRlVGhlbWUpIHtcbiAgICAgICAgbGluZXMucHVzaChgLyogVGhlbWUgZm9yICR7c2l0ZVRoZW1lLnVybC5qb2luKCcgJyl9ICovYCk7XG4gICAgICAgIGxpbmVzLnB1c2goLi4ucnVsZUdlbmVyYXRvcnMubWFwKChnZW4pID0+IGdlbihzaXRlVGhlbWUsIHRoZW1lKSEpKTtcbiAgICB9XG5cbiAgICBpZiAoY29uZmlnLnVzZUZvbnQgfHwgY29uZmlnLnRleHRTdHJva2UgPiAwKSB7XG4gICAgICAgIGxpbmVzLnB1c2goJy8qIEZvbnQgKi8nKTtcbiAgICAgICAgbGluZXMucHVzaChjcmVhdGVUZXh0U3R5bGUoY29uZmlnKSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIGxpbmVzXG4gICAgICAgIC5maWx0ZXIoKGxuKSA9PiBsbilcbiAgICAgICAgLmpvaW4oJ1xcbicpO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVSdWxlR2VuKGdldFNlbGVjdG9yczogKHNpdGVUaGVtZTogU3RhdGljVGhlbWUpID0+IHN0cmluZ1tdIHwgdW5kZWZpbmVkLCBnZW5lcmF0ZURlY2xhcmF0aW9uczogKHRoZW1lOiBUaGVtZUNvbG9ycykgPT4gc3RyaW5nW10sIG1vZGlmeVNlbGVjdG9yOiAoKHM6IHN0cmluZykgPT4gc3RyaW5nKSA9IChzKSA9PiBzKSB7XG4gICAgcmV0dXJuIChzaXRlVGhlbWU6IFN0YXRpY1RoZW1lLCB0aGVtZUNvbG9yczogVGhlbWVDb2xvcnMpID0+IHtcbiAgICAgICAgY29uc3Qgc2VsZWN0b3JzID0gZ2V0U2VsZWN0b3JzKHNpdGVUaGVtZSk7XG4gICAgICAgIGlmIChzZWxlY3RvcnMgPT0gbnVsbCB8fCBzZWxlY3RvcnMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcbiAgICAgICAgc2VsZWN0b3JzLmZvckVhY2goKHMsIGkpID0+IHtcbiAgICAgICAgICAgIGxldCBsbiA9IG1vZGlmeVNlbGVjdG9yKHMpO1xuICAgICAgICAgICAgaWYgKGkgPCBzZWxlY3RvcnMubGVuZ3RoIC0gMSkge1xuICAgICAgICAgICAgICAgIGxuICs9ICcsJztcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgbG4gKz0gJyB7JztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGxpbmVzLnB1c2gobG4pO1xuICAgICAgICB9KTtcbiAgICAgICAgY29uc3QgZGVjbGFyYXRpb25zID0gZ2VuZXJhdGVEZWNsYXJhdGlvbnModGhlbWVDb2xvcnMpO1xuICAgICAgICBkZWNsYXJhdGlvbnMuZm9yRWFjaCgoZCkgPT4gbGluZXMucHVzaChgICAgICR7ZH0gIWltcG9ydGFudDtgKSk7XG4gICAgICAgIGxpbmVzLnB1c2goJ30nKTtcbiAgICAgICAgcmV0dXJuIGxpbmVzLmpvaW4oJ1xcbicpO1xuICAgIH07XG59XG5cbmNvbnN0IG14ID0ge1xuICAgIGJnOiB7XG4gICAgICAgIGhvdmVyOiAwLjA3NSxcbiAgICAgICAgYWN0aXZlOiAwLjEsXG4gICAgfSxcbiAgICBmZzoge1xuICAgICAgICBob3ZlcjogMC4yNSxcbiAgICAgICAgYWN0aXZlOiAwLjUsXG4gICAgfSxcbiAgICBib3JkZXI6IDAuNSxcbn07XG5cbmNvbnN0IHJ1bGVHZW5lcmF0b3JzID0gW1xuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQubmV1dHJhbEJnLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYih0Lm5ldXRyYWxCZyl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQubmV1dHJhbEJnQWN0aXZlLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYih0Lm5ldXRyYWxCZyl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQubmV1dHJhbEJnQWN0aXZlLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYihtaXgodC5uZXV0cmFsQmcsIFsyNTUsIDI1NSwgMjU1XSwgbXguYmcuaG92ZXIpKX1gXSwgKHMpID0+IGAke3N9OmhvdmVyYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5uZXV0cmFsQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKG1peCh0Lm5ldXRyYWxCZywgWzI1NSwgMjU1LCAyNTVdLCBteC5iZy5hY3RpdmUpKX1gXSwgKHMpID0+IGAke3N9OmFjdGl2ZSwgJHtzfTpmb2N1c2ApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQubmV1dHJhbFRleHQsICh0KSA9PiBbYGNvbG9yOiAke3JnYih0Lm5ldXRyYWxUZXh0KX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5uZXV0cmFsVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKHQubmV1dHJhbFRleHQpfWBdKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0Lm5ldXRyYWxUZXh0QWN0aXZlLCAodCkgPT4gW2Bjb2xvcjogJHtyZ2IobWl4KHQubmV1dHJhbFRleHQsIFsyNTUsIDI1NSwgMjU1XSwgbXguZmcuaG92ZXIpKX1gXSwgKHMpID0+IGAke3N9OmhvdmVyYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5uZXV0cmFsVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKG1peCh0Lm5ldXRyYWxUZXh0LCBbMjU1LCAyNTUsIDI1NV0sIG14LmZnLmFjdGl2ZSkpfWBdLCAocykgPT4gYCR7c306YWN0aXZlLCAke3N9OmZvY3VzYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5uZXV0cmFsQm9yZGVyLCAodCkgPT4gW2Bib3JkZXItY29sb3I6ICR7cmdiKG1peCh0Lm5ldXRyYWxCZywgdC5uZXV0cmFsVGV4dCwgbXguYm9yZGVyKSl9YF0pLFxuXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5yZWRCZywgKHQpID0+IFtgYmFja2dyb3VuZC1jb2xvcjogJHtyZ2IodC5yZWRCZyl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQucmVkQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKHQucmVkQmcpfWBdKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LnJlZEJnQWN0aXZlLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYihtaXgodC5yZWRCZywgWzI1NSwgMCwgNjRdLCBteC5iZy5ob3ZlcikpfWBdLCAocykgPT4gYCR7c306aG92ZXJgKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LnJlZEJnQWN0aXZlLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYihtaXgodC5yZWRCZywgWzI1NSwgMCwgNjRdLCBteC5iZy5hY3RpdmUpKX1gXSwgKHMpID0+IGAke3N9OmFjdGl2ZSwgJHtzfTpmb2N1c2ApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQucmVkVGV4dCwgKHQpID0+IFtgY29sb3I6ICR7cmdiKHQucmVkVGV4dCl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQucmVkVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKHQucmVkVGV4dCl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQucmVkVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKG1peCh0LnJlZFRleHQsIFsyNTUsIDI1NSwgMF0sIG14LmZnLmhvdmVyKSl9YF0sIChzKSA9PiBgJHtzfTpob3ZlcmApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQucmVkVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKG1peCh0LnJlZFRleHQsIFsyNTUsIDI1NSwgMF0sIG14LmZnLmFjdGl2ZSkpfWBdLCAocykgPT4gYCR7c306YWN0aXZlLCAke3N9OmZvY3VzYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5yZWRCb3JkZXIsICh0KSA9PiBbYGJvcmRlci1jb2xvcjogJHtyZ2IobWl4KHQucmVkQmcsIHQucmVkVGV4dCwgbXguYm9yZGVyKSl9YF0pLFxuXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ncmVlbkJnLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYih0LmdyZWVuQmcpfWBdKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LmdyZWVuQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKHQuZ3JlZW5CZyl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuZ3JlZW5CZ0FjdGl2ZSwgKHQpID0+IFtgYmFja2dyb3VuZC1jb2xvcjogJHtyZ2IobWl4KHQuZ3JlZW5CZywgWzEyOCwgMjU1LCAxODJdLCBteC5iZy5ob3ZlcikpfWBdLCAocykgPT4gYCR7c306aG92ZXJgKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LmdyZWVuQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKG1peCh0LmdyZWVuQmcsIFsxMjgsIDI1NSwgMTgyXSwgbXguYmcuYWN0aXZlKSl9YF0sIChzKSA9PiBgJHtzfTphY3RpdmUsICR7c306Zm9jdXNgKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LmdyZWVuVGV4dCwgKHQpID0+IFtgY29sb3I6ICR7cmdiKHQuZ3JlZW5UZXh0KX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ncmVlblRleHRBY3RpdmUsICh0KSA9PiBbYGNvbG9yOiAke3JnYih0LmdyZWVuVGV4dCl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuZ3JlZW5UZXh0QWN0aXZlLCAodCkgPT4gW2Bjb2xvcjogJHtyZ2IobWl4KHQuZ3JlZW5UZXh0LCBbMTgyLCAyNTUsIDIyNF0sIG14LmZnLmhvdmVyKSl9YF0sIChzKSA9PiBgJHtzfTpob3ZlcmApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuZ3JlZW5UZXh0QWN0aXZlLCAodCkgPT4gW2Bjb2xvcjogJHtyZ2IobWl4KHQuZ3JlZW5UZXh0LCBbMTgyLCAyNTUsIDIyNF0sIG14LmZnLmFjdGl2ZSkpfWBdLCAocykgPT4gYCR7c306YWN0aXZlLCAke3N9OmZvY3VzYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ncmVlbkJvcmRlciwgKHQpID0+IFtgYm9yZGVyLWNvbG9yOiAke3JnYihtaXgodC5ncmVlbkJnLCB0LmdyZWVuVGV4dCwgbXguYm9yZGVyKSl9YF0pLFxuXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ibHVlQmcsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKHQuYmx1ZUJnKX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ibHVlQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKHQuYmx1ZUJnKX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ibHVlQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKG1peCh0LmJsdWVCZywgWzAsIDEyOCwgMjU1XSwgbXguYmcuaG92ZXIpKX1gXSwgKHMpID0+IGAke3N9OmhvdmVyYCksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ibHVlQmdBY3RpdmUsICh0KSA9PiBbYGJhY2tncm91bmQtY29sb3I6ICR7cmdiKG1peCh0LmJsdWVCZywgWzAsIDEyOCwgMjU1XSwgbXguYmcuYWN0aXZlKSl9YF0sIChzKSA9PiBgJHtzfTphY3RpdmUsICR7c306Zm9jdXNgKSxcbiAgICBjcmVhdGVSdWxlR2VuKCh0KSA9PiB0LmJsdWVUZXh0LCAodCkgPT4gW2Bjb2xvcjogJHtyZ2IodC5ibHVlVGV4dCl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuYmx1ZVRleHRBY3RpdmUsICh0KSA9PiBbYGNvbG9yOiAke3JnYih0LmJsdWVUZXh0KX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC5ibHVlVGV4dEFjdGl2ZSwgKHQpID0+IFtgY29sb3I6ICR7cmdiKG1peCh0LmJsdWVUZXh0LCBbMTgyLCAyMjQsIDI1NV0sIG14LmZnLmhvdmVyKSl9YF0sIChzKSA9PiBgJHtzfTpob3ZlcmApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuYmx1ZVRleHRBY3RpdmUsICh0KSA9PiBbYGNvbG9yOiAke3JnYihtaXgodC5ibHVlVGV4dCwgWzE4MiwgMjI0LCAyNTVdLCBteC5mZy5hY3RpdmUpKX1gXSwgKHMpID0+IGAke3N9OmFjdGl2ZSwgJHtzfTpmb2N1c2ApLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuYmx1ZUJvcmRlciwgKHQpID0+IFtgYm9yZGVyLWNvbG9yOiAke3JnYihtaXgodC5ibHVlQmcsIHQuYmx1ZVRleHQsIG14LmJvcmRlcikpfWBdKSxcblxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuZmFkZUJnLCAodCkgPT4gW2BiYWNrZ3JvdW5kLWNvbG9yOiAke3JnYih0LmZhZGVCZyl9YF0pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuZmFkZVRleHQsICh0KSA9PiBbYGNvbG9yOiAke3JnYih0LmZhZGVUZXh0KX1gXSksXG4gICAgY3JlYXRlUnVsZUdlbigodCkgPT4gdC50cmFuc3BhcmVudEJnLCAoKSA9PiBbJ2JhY2tncm91bmQtY29sb3I6IHRyYW5zcGFyZW50J10pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQubm9JbWFnZSwgKCkgPT4gWydiYWNrZ3JvdW5kLWltYWdlOiBub25lJ10pLFxuICAgIGNyZWF0ZVJ1bGVHZW4oKHQpID0+IHQuaW52ZXJ0LCAoKSA9PiBbJ2ZpbHRlcjogaW52ZXJ0KDEwMCUpIGh1ZS1yb3RhdGUoMTgwZGVnKSddKSxcbl07XG5cbmNvbnN0IHN0YXRpY1RoZW1lQ29tbWFuZHM6IHsgW2tleTogc3RyaW5nXToga2V5b2YgU3RhdGljVGhlbWUgfSA9IHtcbiAgICAnTk8gQ09NTU9OJzogJ25vQ29tbW9uJyxcblxuICAgICdORVVUUkFMIEJHJzogJ25ldXRyYWxCZycsXG4gICAgJ05FVVRSQUwgQkcgQUNUSVZFJzogJ25ldXRyYWxCZ0FjdGl2ZScsXG4gICAgJ05FVVRSQUwgVEVYVCc6ICduZXV0cmFsVGV4dCcsXG4gICAgJ05FVVRSQUwgVEVYVCBBQ1RJVkUnOiAnbmV1dHJhbFRleHRBY3RpdmUnLFxuICAgICdORVVUUkFMIEJPUkRFUic6ICduZXV0cmFsQm9yZGVyJyxcblxuICAgICdSRUQgQkcnOiAncmVkQmcnLFxuICAgICdSRUQgQkcgQUNUSVZFJzogJ3JlZEJnQWN0aXZlJyxcbiAgICAnUkVEIFRFWFQnOiAncmVkVGV4dCcsXG4gICAgJ1JFRCBURVhUIEFDVElWRSc6ICdyZWRUZXh0QWN0aXZlJyxcbiAgICAnUkVEIEJPUkRFUic6ICdyZWRCb3JkZXInLFxuXG4gICAgJ0dSRUVOIEJHJzogJ2dyZWVuQmcnLFxuICAgICdHUkVFTiBCRyBBQ1RJVkUnOiAnZ3JlZW5CZ0FjdGl2ZScsXG4gICAgJ0dSRUVOIFRFWFQnOiAnZ3JlZW5UZXh0JyxcbiAgICAnR1JFRU4gVEVYVCBBQ1RJVkUnOiAnZ3JlZW5UZXh0QWN0aXZlJyxcbiAgICAnR1JFRU4gQk9SREVSJzogJ2dyZWVuQm9yZGVyJyxcblxuICAgICdCTFVFIEJHJzogJ2JsdWVCZycsXG4gICAgJ0JMVUUgQkcgQUNUSVZFJzogJ2JsdWVCZ0FjdGl2ZScsXG4gICAgJ0JMVUUgVEVYVCc6ICdibHVlVGV4dCcsXG4gICAgJ0JMVUUgVEVYVCBBQ1RJVkUnOiAnYmx1ZVRleHRBY3RpdmUnLFxuICAgICdCTFVFIEJPUkRFUic6ICdibHVlQm9yZGVyJyxcblxuICAgICdGQURFIEJHJzogJ2ZhZGVCZycsXG4gICAgJ0ZBREUgVEVYVCc6ICdmYWRlVGV4dCcsXG4gICAgJ1RSQU5TUEFSRU5UIEJHJzogJ3RyYW5zcGFyZW50QmcnLFxuXG4gICAgJ05PIElNQUdFJzogJ25vSW1hZ2UnLFxuICAgICdJTlZFUlQnOiAnaW52ZXJ0Jyxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVN0YXRpY1RoZW1lcygkdGhlbWVzOiBzdHJpbmcpOiBTdGF0aWNUaGVtZVtdIHtcbiAgICByZXR1cm4gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPFN0YXRpY1RoZW1lPigkdGhlbWVzLCB7XG4gICAgICAgIGNvbW1hbmRzOiBPYmplY3Qua2V5cyhzdGF0aWNUaGVtZUNvbW1hbmRzKSxcbiAgICAgICAgZ2V0Q29tbWFuZFByb3BOYW1lOiAoY29tbWFuZCkgPT4gc3RhdGljVGhlbWVDb21tYW5kc1tjb21tYW5kXSxcbiAgICAgICAgcGFyc2VDb21tYW5kVmFsdWU6IChjb21tYW5kLCB2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgaWYgKGNvbW1hbmQgPT09ICdOTyBDT01NT04nKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG5cbmZ1bmN0aW9uIGNhbWVsQ2FzZVRvVXBwZXJDYXNlKHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRleHQucmVwbGFjZSgvKFthLXpdKShbQS1aXSkvZywgJyQxICQyJykudG9VcHBlckNhc2UoKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFN0YXRpY1RoZW1lcyhzdGF0aWNUaGVtZXM6IFN0YXRpY1RoZW1lW10pOiBzdHJpbmcge1xuICAgIGNvbnN0IHRoZW1lcyA9IHN0YXRpY1RoZW1lcy5zbGljZSgpLnNvcnQoKGEsIGIpID0+IGNvbXBhcmVVUkxQYXR0ZXJucyhhLnVybFswXSwgYi51cmxbMF0pKTtcblxuICAgIHJldHVybiBmb3JtYXRTaXRlc0ZpeGVzQ29uZmlnKHRoZW1lcywge1xuICAgICAgICBwcm9wczogT2JqZWN0LnZhbHVlcyhzdGF0aWNUaGVtZUNvbW1hbmRzKSxcbiAgICAgICAgZ2V0UHJvcENvbW1hbmROYW1lOiBjYW1lbENhc2VUb1VwcGVyQ2FzZSxcbiAgICAgICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnbm9Db21tb24nKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuICcnO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZvcm1hdEFycmF5KHZhbHVlIGFzIHN0cmluZ1tdKS50cmltKCk7XG4gICAgICAgIH0sXG4gICAgICAgIHNob3VsZElnbm9yZVByb3A6IChwcm9wLCB2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgaWYgKHByb3AgPT09ICdub0NvbW1vbicpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gIXZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuICEoQXJyYXkuaXNBcnJheSh2YWx1ZSkgJiYgdmFsdWUubGVuZ3RoID4gMCk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG5cbmZ1bmN0aW9uIGdldENvbW1vblRoZW1lKHN0YXRpY1RoZW1lczogc3RyaW5nLCBzdGF0aWNUaGVtZXNJbmRleDogU2l0ZVByb3BzSW5kZXg8U3RhdGljVGhlbWU+KTogU3RhdGljVGhlbWUge1xuICAgIGNvbnN0IGxlbmd0aCA9IHBhcnNlSW50KHN0YXRpY1RoZW1lc0luZGV4Lm9mZnNldHMuc3Vic3RyaW5nKDQsIDQgKyAzKSwgMzYpO1xuICAgIGNvbnN0IHN0YXRpY1RoZW1lVGV4dCA9IHN0YXRpY1RoZW1lcy5zdWJzdHJpbmcoMCwgbGVuZ3RoKTtcbiAgICByZXR1cm4gcGFyc2VTdGF0aWNUaGVtZXMoc3RhdGljVGhlbWVUZXh0KVswXTtcbn1cblxuZnVuY3Rpb24gZ2V0VGhlbWVGb3IodXJsOiBzdHJpbmcsIHN0YXRpY1RoZW1lczogc3RyaW5nLCBzdGF0aWNUaGVtZXNJbmRleDogU2l0ZVByb3BzSW5kZXg8U3RhdGljVGhlbWU+KTogUmVhZG9ubHk8U3RhdGljVGhlbWU+IHwgbnVsbCB7XG4gICAgY29uc3QgdGhlbWVzID0gZ2V0U2l0ZXNGaXhlc0ZvcjxTdGF0aWNUaGVtZT4odXJsLCBzdGF0aWNUaGVtZXMsIHN0YXRpY1RoZW1lc0luZGV4LCB7XG4gICAgICAgIGNvbW1hbmRzOiBPYmplY3Qua2V5cyhzdGF0aWNUaGVtZUNvbW1hbmRzKSxcbiAgICAgICAgZ2V0Q29tbWFuZFByb3BOYW1lOiAoY29tbWFuZCkgPT4gc3RhdGljVGhlbWVDb21tYW5kc1tjb21tYW5kXSxcbiAgICAgICAgcGFyc2VDb21tYW5kVmFsdWU6IChjb21tYW5kLCB2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgaWYgKGNvbW1hbmQgPT09ICdOTyBDT01NT04nKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG4gICAgY29uc3Qgc29ydGVkQnlTcGVjaWZpY2l0eSA9IHRoZW1lc1xuICAgICAgICAuc2xpY2UoMSlcbiAgICAgICAgLm1hcCgodGhlbWUpID0+IHtcbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgc3BlY2lmaWNpdHk6IGlzVVJMSW5MaXN0KHVybCwgdGhlbWUudXJsKSA/IHRoZW1lLnVybFswXS5sZW5ndGggOiAwLFxuICAgICAgICAgICAgICAgIHRoZW1lLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfSlcbiAgICAgICAgLmZpbHRlcigoe3NwZWNpZmljaXR5fSkgPT4gc3BlY2lmaWNpdHkgPiAwKVxuICAgICAgICAuc29ydCgoYSwgYikgPT4gYi5zcGVjaWZpY2l0eSAtIGEuc3BlY2lmaWNpdHkpO1xuXG4gICAgaWYgKHNvcnRlZEJ5U3BlY2lmaWNpdHkubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIHJldHVybiBzb3J0ZWRCeVNwZWNpZmljaXR5WzBdLnRoZW1lO1xufVxuIiwiaW1wb3J0IHR5cGUge1RoZW1lLCBJbnZlcnNpb25GaXh9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aXNGaXJlZm94fSBmcm9tICcuLi91dGlscy9wbGF0Zm9ybSc7XG5cbmltcG9ydCB7Y3NzRmlsdGVyU3R5bGVTaGVldFRlbXBsYXRlfSBmcm9tICcuL2Nzcy1maWx0ZXInO1xuaW1wb3J0IHtjcmVhdGVGaWx0ZXJNYXRyaXgsIE1hdHJpeH0gZnJvbSAnLi91dGlscy9tYXRyaXgnO1xuaW1wb3J0IHR5cGUge1NpdGVQcm9wc0luZGV4fSBmcm9tICcuL3V0aWxzL3BhcnNlJztcblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVNWR0ZpbHRlclN0eWxlc2hlZXQoY29uZmlnOiBUaGVtZSwgdXJsOiBzdHJpbmcsIGlzVG9wRnJhbWU6IGJvb2xlYW4sIGZpeGVzOiBzdHJpbmcsIGluZGV4OiBTaXRlUHJvcHNJbmRleDxJbnZlcnNpb25GaXg+KTogc3RyaW5nIHtcbiAgICBsZXQgZmlsdGVyVmFsdWU6IHN0cmluZztcbiAgICBsZXQgcmV2ZXJzZUZpbHRlclZhbHVlOiBzdHJpbmc7XG4gICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICBmaWx0ZXJWYWx1ZSA9IGdldEVtYmVkZGVkU1ZHRmlsdGVyVmFsdWUoZ2V0U1ZHRmlsdGVyTWF0cml4VmFsdWUoY29uZmlnKSk7XG4gICAgICAgIHJldmVyc2VGaWx0ZXJWYWx1ZSA9IGdldEVtYmVkZGVkU1ZHRmlsdGVyVmFsdWUoZ2V0U1ZHUmV2ZXJzZUZpbHRlck1hdHJpeFZhbHVlKCkpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIENocm9tZSBmYWlscyB3aXRoIFwiVW5zYWZlIGF0dGVtcHQgdG8gbG9hZCBVUkwgLi4uIERvbWFpbnMsIHByb3RvY29scyBhbmQgcG9ydHMgbXVzdCBtYXRjaC5cbiAgICAgICAgZmlsdGVyVmFsdWUgPSAndXJsKCNkYXJrLXJlYWRlci1maWx0ZXIpJztcbiAgICAgICAgcmV2ZXJzZUZpbHRlclZhbHVlID0gJ3VybCgjZGFyay1yZWFkZXItcmV2ZXJzZS1maWx0ZXIpJztcbiAgICB9XG4gICAgY29uc3QgZmlsdGVyUm9vdCA9IGlzRmlyZWZveCA/ICdib2R5JyA6ICdodG1sJztcbiAgICByZXR1cm4gY3NzRmlsdGVyU3R5bGVTaGVldFRlbXBsYXRlKGZpbHRlclJvb3QsIGZpbHRlclZhbHVlLCByZXZlcnNlRmlsdGVyVmFsdWUsIGNvbmZpZywgdXJsLCBpc1RvcEZyYW1lLCBmaXhlcywgaW5kZXgpO1xufVxuXG5mdW5jdGlvbiBnZXRFbWJlZGRlZFNWR0ZpbHRlclZhbHVlKG1hdHJpeFZhbHVlOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IGlkID0gJ2RhcmstcmVhZGVyLWZpbHRlcic7XG4gICAgY29uc3Qgc3ZnID0gW1xuICAgICAgICAnPHN2ZyB4bWxucz1cImh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnXCI+JyxcbiAgICAgICAgYDxmaWx0ZXIgaWQ9XCIke2lkfVwiIHN0eWxlPVwiY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzOiBzUkdCO1wiPmAsXG4gICAgICAgIGA8ZmVDb2xvck1hdHJpeCB0eXBlPVwibWF0cml4XCIgdmFsdWVzPVwiJHttYXRyaXhWYWx1ZX1cIiAvPmAsXG4gICAgICAgICc8L2ZpbHRlcj4nLFxuICAgICAgICAnPC9zdmc+JyxcbiAgICBdLmpvaW4oJycpO1xuICAgIHJldHVybiBgdXJsKGRhdGE6aW1hZ2Uvc3ZnK3htbDtiYXNlNjQsJHtidG9hKHN2Zyl9IyR7aWR9KWA7XG59XG5cbmZ1bmN0aW9uIHRvU1ZHTWF0cml4KG1hdHJpeDogbnVtYmVyW11bXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIG1hdHJpeC5zbGljZSgwLCA0KS5tYXAoKG0pID0+IG0ubWFwKChtKSA9PiBtLnRvRml4ZWQoMykpLmpvaW4oJyAnKSkuam9pbignICcpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0U1ZHRmlsdGVyTWF0cml4VmFsdWUoY29uZmlnOiBUaGVtZSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRvU1ZHTWF0cml4KGNyZWF0ZUZpbHRlck1hdHJpeChjb25maWcpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFNWR1JldmVyc2VGaWx0ZXJNYXRyaXhWYWx1ZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0b1NWR01hdHJpeChNYXRyaXguaW52ZXJ0Tkh1ZSgpKTtcbn1cbiIsImV4cG9ydCBlbnVtIFRoZW1lRW5naW5lIHtcbiAgICBjc3NGaWx0ZXIgPSAnY3NzRmlsdGVyJyxcbiAgICBzdmdGaWx0ZXIgPSAnc3ZnRmlsdGVyJyxcbiAgICBzdGF0aWNUaGVtZSA9ICdzdGF0aWNUaGVtZScsXG4gICAgZHluYW1pY1RoZW1lID0gJ2R5bmFtaWNUaGVtZSdcbn1cbiIsImV4cG9ydCBlbnVtIEF1dG9tYXRpb25Nb2RlIHtcbiAgICBOT05FID0gJycsXG4gICAgVElNRSA9ICd0aW1lJyxcbiAgICBTWVNURU0gPSAnc3lzdGVtJyxcbiAgICBMT0NBVElPTiA9ICdsb2NhdGlvbidcbn1cbiIsInR5cGUgQW55Rm4gPSAoLi4uYXJnczogYW55W10pID0+IHZvaWQ7XG5cbmV4cG9ydCBmdW5jdGlvbiBkZWJvdW5jZTxGIGV4dGVuZHMgQW55Rm4+KGRlbGF5OiBudW1iZXIsIGZuOiBGKTogRiB7XG4gICAgbGV0IHRpbWVvdXRJZDogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCBudWxsID0gbnVsbDtcbiAgICByZXR1cm4gKCguLi5hcmdzOiBhbnlbXSkgPT4ge1xuICAgICAgICBpZiAodGltZW91dElkKSB7XG4gICAgICAgICAgICBjbGVhclRpbWVvdXQodGltZW91dElkKTtcbiAgICAgICAgfVxuICAgICAgICB0aW1lb3V0SWQgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgICAgIHRpbWVvdXRJZCA9IG51bGw7XG4gICAgICAgICAgICBmbiguLi5hcmdzKTtcbiAgICAgICAgfSwgZGVsYXkpO1xuICAgIH0pIGFzIEY7XG59XG4iLCJleHBvcnQgY2xhc3MgUHJvbWlzZUJhcnJpZXI8UkVTT0xWVVRJT04sIFJFSkVDVElPTj4ge1xuICAgIHByaXZhdGUgcmVzb2x2ZXM6IEFycmF5PCh2YWx1ZTogUkVTT0xWVVRJT04pID0+IHZvaWQ+ID0gW107XG4gICAgcHJpdmF0ZSByZWplY3RzOiBBcnJheTwocmVhc29uOiBSRUpFQ1RJT04pID0+IHZvaWQ+ID0gW107XG4gICAgcHJpdmF0ZSB3YXNSZXNvbHZlZCA9IGZhbHNlO1xuICAgIHByaXZhdGUgd2FzUmVqZWN0ZWQgPSBmYWxzZTtcbiAgICBwcml2YXRlIHJlc29sdXRpb246IFJFU09MVlVUSU9OO1xuICAgIHByaXZhdGUgcmVhc29uOiBSRUpFQ1RJT047XG5cbiAgICBhc3luYyBlbnRyeSgpOiBQcm9taXNlPFJFU09MVlVUSU9OPntcbiAgICAgICAgaWYgKHRoaXMud2FzUmVzb2x2ZWQpIHtcbiAgICAgICAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUodGhpcy5yZXNvbHV0aW9uKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodGhpcy53YXNSZWplY3RlZCkge1xuICAgICAgICAgICAgcmV0dXJuIFByb21pc2UucmVqZWN0KHRoaXMucmVhc29uKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgdGhpcy5yZXNvbHZlcy5wdXNoKHJlc29sdmUpO1xuICAgICAgICAgICAgdGhpcy5yZWplY3RzLnB1c2gocmVqZWN0KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgcmVzb2x2ZSh2YWx1ZTogUkVTT0xWVVRJT04pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKHRoaXMud2FzUmVqZWN0ZWQgfHwgdGhpcy53YXNSZXNvbHZlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMud2FzUmVzb2x2ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLnJlc29sdXRpb24gPSB2YWx1ZTtcbiAgICAgICAgdGhpcy5yZXNvbHZlcy5mb3JFYWNoKChyZXNvbHZlKSA9PiByZXNvbHZlKHZhbHVlKSk7XG4gICAgICAgIHRoaXMucmVzb2x2ZXMgPSBbXTtcbiAgICAgICAgdGhpcy5yZWplY3RzID0gW107XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4gc2V0VGltZW91dCgoKSA9PiByZXNvbHZlKCkpKTtcbiAgICB9XG5cbiAgICBhc3luYyByZWplY3QocmVhc29uOiBSRUpFQ1RJT04pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKHRoaXMud2FzUmVqZWN0ZWQgfHwgdGhpcy53YXNSZXNvbHZlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMud2FzUmVqZWN0ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLnJlYXNvbiA9IHJlYXNvbjtcbiAgICAgICAgdGhpcy5yZWplY3RzLmZvckVhY2goKHJlamVjdCkgPT4gcmVqZWN0KHJlYXNvbikpO1xuICAgICAgICB0aGlzLnJlc29sdmVzID0gW107XG4gICAgICAgIHRoaXMucmVqZWN0cyA9IFtdO1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUpID0+IHNldFRpbWVvdXQoKCkgPT4gcmVzb2x2ZSgpKSk7XG4gICAgfVxuXG4gICAgaXNQZW5kaW5nKCk6IGJvb2xlYW4ge1xuICAgICAgICByZXR1cm4gIXRoaXMud2FzUmVzb2x2ZWQgJiYgIXRoaXMud2FzUmVqZWN0ZWQ7XG4gICAgfVxuXG4gICAgaXNGdWxmaWxsZWQoKTogYm9vbGVhbiB7XG4gICAgICAgIHJldHVybiB0aGlzLndhc1Jlc29sdmVkO1xuICAgIH1cblxuICAgIGlzUmVqZWN0ZWQoKTogYm9vbGVhbiB7XG4gICAgICAgIHJldHVybiB0aGlzLndhc1JlamVjdGVkO1xuICAgIH1cbn1cbiIsImltcG9ydCB7UHJvbWlzZUJhcnJpZXJ9IGZyb20gJy4vcHJvbWlzZS1iYXJyaWVyJztcblxuLypcbiAqIFRoaXMgY2xhc3Mgc3luY2hyb25pemVzIHNvbWUgSlMgb2JqZWN0J3MgYXR0cmlidXRlcyBhbmQgZGF0YSBzdG9yZWQgaW5cbiAqIGNocm9tZS5zdG9yYWdlLmxvY2FsLCB3aXRoIG1pbmltYWwgZGVsYXkuIEl0IGZvbGxvd3MgdGhlc2UgcHJpbmNpcGxlczpcbiAqICAtIG5vIGRlYm91bmNpbmcsIGRhdGEgaXMgc2F2ZWQgYXMgc29vbiBhcyBzYXZlU3RhdGUoKSBpcyBjYWxsZWRcbiAqICAtIG5vIGNvbmN1cnJlbnQgd3JpdGVzIChjYWxscyB0byBzLmMubC5zZXQoKSk6IGlmIHNhdmVTdGF0ZSgpIGlzIGNhbGxlZFxuICogICAgcmVwZWF0ZWRseSBiZWZvcmUgcHJldmlvdXMgY2FsbCBpcyBjb21wbGV0ZSwgdGhpcyBjbGFzcyB3aWxsIHdhaXQgZm9yXG4gKiAgICBhY3RpdmUgd3JpdGUgdG8gY29tcGxldGUgYW5kIHdpbGwgc2F2ZSBuZXcgZGF0YS5cbiAqICAtIG5vIGNvbmN1cnJlbnQgcmVhZHMgKGNhbGxzIHRvIHMuYy5sLmdldCgpKTogaWYgbG9hZFN0YXRlKCkgaXMgY2FsbGVkXG4gKiAgICByZXBlYXRlZGx5IGJlZm9yZSBwcmV2aW91cyBjYWxsIGlzIGNvbXBsZXRlLCB0aGlzIGNsYXNzIHdpbGwgd2FpdCBmb3JcbiAqICAgIGFjdGl2ZSByZWFkIHRvIGNvbXBsZXRlIGFuZCB3aWxsIHJlc29sdmUgYWxsIGxvYWRTdGF0ZSgpIGNhbGxzIGF0IG9uY2UuXG4gKiAgLSBhbGwgc2ltdWx0YW5lb3VzbHkgYWN0aXZlIGNhbGxzIHRvIHNhdmVTdGF0ZSgpIGFuZCBsb2FkU3RhdGUoKSB3YWl0IGZvclxuICogICAgZGF0YSB0byBzZXR0bGUgYW5kIHJlc29sdmUgb25seSBhZnRlciBkYXRhIGlzIGd1YXJhbnRlZWQgdG8gYmUgY29oZXJlbnQuXG4gKiAgLSBkYXRhIHNhdmVkIHdpdGggdGhlIGJyb3dzZXIgYWx3YXlzIHdpbnMgKGJlY2F1c2UgSlMgdHlwaWNhbGx5IGhhcyBvbmx5XG4gKiAgICBkZWZhdWx0IHZhbHVlcyBhbmQgdG8gZW5zdXJlIHRoYXQgaWYgdGhlIHNhbWUgY2xhc3MgZXhpc3RzIGluIG11bHRpcGxlXG4gKiAgICBjb250ZXh0cyBldmVyeSBpbnN0YW5jZSBvZiB0aGlzIGNsYXNzIGhhcyB0aGUgc2FtZSB2YWx1ZXMpXG4gKiBJbiBwcmFjdGljZSwgdGhlc2UgcHJpbmNpcGxlcyBpbXBseSB0aGF0IGF0IGFueSBnaXZlbiBtb21lbnQgdGhlcmUgaXMgZWl0aGVyXG4gKiBubyBhY3RpdmUgcmVhZCBhbmQgd3JpdGUgb3BlcmF0aW9ucyBvciB0aGlzIGNsYXNzIGlzIHBlcmZvcm1pbmcgZXhhY3RseSBvbmVcbiAqIHJlYWQgb3IgZXhhY3RseSBvbmUgd3JpdGUgb3BlcmF0aW9uLlxuICpcbiAqIFN0YXRlIG1hbmFnZXIgaXMgYSBzdGF0ZSBtYWNoaW5lIHdoaWNoIHdvcmtzIGFzIGZvbGxvd3M6XG4gKiAgICAgICArLS0tLS0tLS0tLS0rXG4gKiAgICAgICB8ICBJbml0aWFsICB8XG4gKiAgICAgICArLS0tLS0tLS0tLS0rXG4gKiAgICAgICAgICAgICAgfFxuICogICAgICAgICAgICAgIHwgU3RhdGVNYW5hZ2VySW1wbC5sb2FkU3RhdGUoKSBpcyBjYWxsZWQsXG4gKiAgICAgICAgICAgICAgfCBTdGF0ZU1hbmFnZXJJbXBsIHdpbGwgY2FsbCBjaHJvbWUuc3RvcmFnZS5sb2NhbC5nZXQoKVxuICogICAgICAgICAgICAgIHxcbiAqICAgICAgICAgICAgICB2XG4gKiAgICAgICArLS0tLS0tLS0tLS0tK1xuICogKy0tLS0tfCAgTG9hZGluZyBSIHxcbiAqIHwgICAgICstLS0tLS0tLS0tLS0rXG4gKiB8ICAgICAgICAgICAgfFxuICogfCAgICAgICAgICAgIHwgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KCkgY2FsbGJhY2sgaXMgY2FsbGVkLFxuICogfCBbMV0gICAgICAgIHwgU3RhdGVNYW5hZ2VySW1wbCBoYXMgbG9hZGVkIHRoZSBkYXRhLlxuICogfCAgICAgICAgICAgIHxcbiAqIHwgICAgICAgICAgICB2XG4gKiB8ICAgICAgKy0tLS0tLS0tLS0rPC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0rXG4gKiB8ICAgICAgfCAgUmVhZHkgICB8ICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICAgICAgKy0tLS0tLS0tLS0rPC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0rICAgICB8XG4gKiB8ICAgICAgICAgICAgfCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICAgICAgICAgICAgfCBTdGF0ZU1hbmFnZXJJbXBsLnNhdmVTdGF0ZSgpIGlzIGNhbGxlZCwgICB8ICAgICB8XG4gKiB8ICAgICAgICAgICAgfCBTdGF0ZU1hbmFnZXJJbXBsIHdpbGwgY2FsbGVjdCBkYXRhIGFuZCAgICB8ICAgICB8XG4gKiB8ICAgICAgICAgICAgfCBjYWxsIGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCgpICAgICAgICAgICB8ICAgICB8XG4gKiB8ICAgICAgICAgICAgdiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICAgICArLS0tLS0tLS0tLS0rLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0rICAgICB8XG4gKiB8ICArLS18ICBTYXZpbmcgVyB8ICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICB8ICArLS0tLS0tLS0tLS0rPC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0rICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCBTdGF0ZU1hbmFnZXJJbXBsLnNhdmVTdGF0ZSgpIGlzIGNhbGxlZCAgICB8ICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCBiZWZvcmUgb25nb2luZyB3cml0ZSBvcGVyYXRpb24gZW5kcy4gICAgICB8ICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICB8ICAgICAgICAgdiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICB8ICArLS0tLS0tLS0tLS0tLS0tLS0tLSsgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8ICAgICB8XG4gKiB8ICB8ICB8IFNhdmluZyBPdmVycmlkZSBXIHwtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0rICAgICB8XG4gKiB8ICB8ICArLS0tLS0tLS0tLS0tLS0tLS0tLSsgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCAgICAgb25DaGFuZ2UgaGFuZGxlciBpcyBjYWxsZWQgZHVyaW5nIGFuIGFjdGl2ZSB8XG4gKiB8ICB8IFsxXSAgICAgfCBbMV0gcmVhZC93cml0ZSBvcGVyYXRpb24gICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICB8ICAgICAgICAgfCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICB8ICAgICAgICAgdiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiB8ICArLT4rLS0tLS0tLS0tLS0tLS0tLS0tLSsgICAgICAgKy0tLS0tLS0tLS0tLSsgICAgICAgICAgICAgICB8XG4gKiB8ICAgICB8IE9uQ2hhbmdlIFJhY2UgUi9XIHwtLS0tLS0+fCBSZWNvdmVyeSBSIHwtLS0tLS0tLS0tLS0tLS0rXG4gKiArLS0tLT4rLS0tLS0tLS0tLS0tLS0tLS0tLSsgICAgICAgKy0tLS0tLS0tLS0tLStcbiAqICAgICAgICAgICAgICAgICBeICAgICAgICAgICAgICAgICAgICAgICB8XG4gKiAgICAgICAgICAgICAgICAgKy0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gK1xuICogICAgICAgICAgICAgICAgICAgICAgICAgICAgIFsxXVxuICpcbiAqIFIgYW5kIFcgaW5kaWNhdGUgYWN0aXZlIHJlYWQgKGdldCkgYW5kIHdyaXRlIChzZXQpIG9wZXJhdGlvbnMuXG4gKlxuICogSW5pdGlhbCAtIE9ubHkgY29uc3RydWN0b3Igd2FzIGNhbGxlZC5cbiAqIExvYWRpbmcgLSBsb2FkU3RhdGUoKSBpcyBjYWxsZWRcbiAqIFJlYWR5IC0gZGF0YSB3YXMgcmV0cmVpdmVkIGZyb20gc3RvcmFnZS5cbiAqIFNhdmluZyAtIHNhdmVTdGF0ZSgpIGlzIGNhbGxlZCBhbmQgdGhlcmUgaXMgbm8gY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KClcbiAqICAgb3BlcmF0aW9uIGluIHByb2dyZXNzLiBXZSBqdXN0IG5lZWQgdG8gY29sbGVjdCBhbmQgc2F2ZSB0aGUgZGF0YS5cbiAqIFNhdmluZyBPdmVycmlkZSAtIHNhdmVTdGF0ZSgpIGlzIGNhbGxlZCBiZWZvcmUgdGhlIGxhc3Qgd3JpdGUgb3BlcmF0aW9uXG4gKiAgIHdhcyBjb21wbGV0ZSAoZGF0YSBiZWNhbWUgb2Jzb2xldGUgZXZlbiBiZWZvcmUgaXQgd2FzIHdyaXR0ZW4gdG8gc3RvcmFnZSkuXG4gKiAgIFdlIHdhaXQgZm9yIG9uZ29pbmcgd3JpdGUgb3BlcmF0aW9uIHRvIGVuZCBhbmQgb25seSB0aGVuIHN0YXJ0IGEgbmV3IG9uZS5cbiAqIE9uQ2hhbmdlIFJhY2UgLSBjaHJvbWUuc3RvcmFnZS5vbkNoYW5nZWQgbGlzdGVuZXIgd2FzIGNhbGxlZCBkdXJpbmcgYW4gYWN0aXZlXG4gKiAgIHJlYWQvd3JpdGUgb3BlcmF0aW9uLiBTdGF0ZU1hbmFnZXIgbmVlZHMgdG8gd2FpdCBmb3IgdGhhdCBvcGVyYXRpb24gdG8gZW5kXG4gKiAgIGFuZCByZS1yZXF1ZXN0IGRhdGEgYWdhaW4uXG4gKiBSZWNvdmVyeSAtIHN0YXRlIG1hbmFnZXIgZGV0ZWN0ZWQgYSByYWNlIGNvbmRpdGlvbiwgcHJvYmFibHkgY2F1c2VkIGJ5IGFuXG4gKiAgIG9uQ2hhbmdlZCBldmVudCBkdXJpbmcgZGF0YSBsb2FkaW5nIG9yIHNhdmluZy4gU3RhdGUgTWFuYWdlciB3aWxsIGxvYWQgZGF0YVxuICogICBmcm9tIGJyb3dzZXIgdG8gZW5zdXJlIGRhdGEgY29oZXJlbmNlLlxuICovXG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmVudW0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlIHtcbiAgICBJTklUSUFMID0gMCxcbiAgICBMT0FESU5HID0gMSxcbiAgICBSRUFEWSA9IDIsXG4gICAgU0FWSU5HID0gMyxcbiAgICBTQVZJTkdfT1ZFUlJJREUgPSA0LFxuICAgIE9OQ0hBTkdFX1JBQ0UgPSA1LFxuICAgIFJFQ09WRVJZID0gNlxufVxuXG5leHBvcnQgY2xhc3MgU3RhdGVNYW5hZ2VySW1wbDxUIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4+IHtcbiAgICBwcml2YXRlIGxvY2FsU3RvcmFnZUtleTogc3RyaW5nO1xuICAgIHByaXZhdGUgcGFyZW50O1xuICAgIHByaXZhdGUgZGVmYXVsdHM6IFQ7XG4gICAgcHJpdmF0ZSBsb2dXYXJuOiAobG9nOiBzdHJpbmcpID0+IHZvaWQ7XG5cbiAgICBwcml2YXRlIG1ldGE6IFN0YXRlTWFuYWdlckltcGxTdGF0ZTtcbiAgICBwcml2YXRlIGJhcnJpZXI6IFByb21pc2VCYXJyaWVyPHZvaWQsIHZvaWQ+IHwgbnVsbCA9IG51bGw7XG5cbiAgICBwcml2YXRlIHN0b3JhZ2U6IHtcbiAgICAgICAgZ2V0OiAoc3RvcmFnZUtleTogc3RyaW5nLCBjYWxsYmFjazogKGl0ZW1zOiB7IFtrZXk6IHN0cmluZ106IGFueSB9KSA9PiB2b2lkKSA9PiB2b2lkO1xuICAgICAgICBzZXQ6IChpdGVtczogeyBba2V5OiBzdHJpbmddOiBhbnkgfSwgY2FsbGJhY2s6ICgpID0+IHZvaWQpID0+IHZvaWQ7XG4gICAgfTtcblxuICAgIHByaXZhdGUgbGlzdGVuZXJzOiBTZXQ8KCkgPT4gdm9pZD47XG5cbiAgICBjb25zdHJ1Y3Rvcihsb2NhbFN0b3JhZ2VLZXk6IHN0cmluZywgcGFyZW50OiBhbnksIGRlZmF1bHRzOiBULCBzdG9yYWdlOiB7Z2V0OiAoc3RvcmFnZUtleTogc3RyaW5nLCBjYWxsYmFjazogKGl0ZW1zOiB7IFtrZXk6IHN0cmluZ106IGFueSB9KSA9PiB2b2lkKSA9PiB2b2lkOyBzZXQ6IChpdGVtczogeyBba2V5OiBzdHJpbmddOiBhbnkgfSwgY2FsbGJhY2s6ICgpID0+IHZvaWQpID0+IHZvaWR9LCBhZGRMaXN0ZW5lcjogKGxpc3RlbmVyOiAoZGF0YTogVCkgPT4gdm9pZCkgPT4gdm9pZCwgbG9nV2FybjogKGxvZzogc3RyaW5nKSA9PiB2b2lkKXtcbiAgICAgICAgdGhpcy5sb2NhbFN0b3JhZ2VLZXkgPSBsb2NhbFN0b3JhZ2VLZXk7XG4gICAgICAgIHRoaXMucGFyZW50ID0gcGFyZW50O1xuICAgICAgICB0aGlzLmRlZmF1bHRzID0gZGVmYXVsdHM7XG4gICAgICAgIHRoaXMuc3RvcmFnZSA9IHN0b3JhZ2U7XG4gICAgICAgIGFkZExpc3RlbmVyKChjaGFuZ2UpID0+IHRoaXMub25DaGFuZ2UoY2hhbmdlKSk7XG4gICAgICAgIHRoaXMubG9nV2FybiA9IGxvZ1dhcm47XG5cbiAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLklOSVRJQUw7XG4gICAgICAgIHRoaXMuYmFycmllciA9IG5ldyBQcm9taXNlQmFycmllcigpO1xuICAgICAgICB0aGlzLmxpc3RlbmVycyA9IG5ldyBTZXQoKTtcblxuICAgICAgICAvLyBUT0RPKEFudG9uKTogY29uc2lkZXIgY2FsbGluZyB0aGlzLmxvYWRTdGF0ZSgpIHRvIHByZWxvYWQgZGF0YSxcbiAgICAgICAgLy8gYW5kIHJlbW92ZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuSU5JVElBTC5cbiAgICB9XG5cbiAgICBwcml2YXRlIGNvbGxlY3RTdGF0ZSgpIHtcbiAgICAgICAgY29uc3Qgc3RhdGUgPSB7fSBhcyBUO1xuICAgICAgICBmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyh0aGlzLmRlZmF1bHRzKSBhcyBBcnJheTxrZXlvZiBUPikge1xuICAgICAgICAgICAgc3RhdGVba2V5XSA9IHRoaXMucGFyZW50W2tleV0gfHwgdGhpcy5kZWZhdWx0c1trZXldO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBzdGF0ZTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFwcGx5U3RhdGUoc3RvcmFnZTogVCkge1xuICAgICAgICBPYmplY3QuYXNzaWduKHRoaXMucGFyZW50LCB0aGlzLmRlZmF1bHRzLCBzdG9yYWdlKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHJlbGVhc2VCYXJyaWVyKCkge1xuICAgICAgICBjb25zdCBiYXJyaWVyID0gdGhpcy5iYXJyaWVyO1xuICAgICAgICB0aGlzLmJhcnJpZXIgPSBuZXcgUHJvbWlzZUJhcnJpZXIoKTtcbiAgICAgICAgYmFycmllciEucmVzb2x2ZSgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgbm90aWZ5TGlzdGVuZXJzKCkge1xuICAgICAgICB0aGlzLmxpc3RlbmVycy5mb3JFYWNoKChsaXN0ZW5lcikgPT4gbGlzdGVuZXIoKSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBvbkNoYW5nZShzdGF0ZTogVCkge1xuICAgICAgICBzd2l0Y2ggKHRoaXMubWV0YSkge1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuSU5JVElBTDpcbiAgICAgICAgICAgICAgICB0aGlzLm1ldGEgPSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuUkVBRFk7XG4gICAgICAgICAgICAgICAgLy8gZmFsbHRocm91Z2hcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQURZOlxuICAgICAgICAgICAgICAgIHRoaXMuYXBwbHlTdGF0ZShzdGF0ZSk7XG4gICAgICAgICAgICAgICAgdGhpcy5ub3RpZnlMaXN0ZW5lcnMoKTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5MT0FESU5HOlxuICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5PTkNIQU5HRV9SQUNFO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlNBVklORzpcbiAgICAgICAgICAgICAgICB0aGlzLm1ldGEgPSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuT05DSEFOR0VfUkFDRTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkdfT1ZFUlJJREU6XG4gICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLk9OQ0hBTkdFX1JBQ0U7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5PTkNIQU5HRV9SQUNFOlxuICAgICAgICAgICAgICAgIC8vIFdlIGFyZSBhbHJlYWR5IHdhaXRpbmcgZm9yIGFuIGFjdGl2ZSByZWFkL3dyaXRlIG9wZXJhdGlvbiB0byBlbmRcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQ09WRVJZOlxuICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5PTkNIQU5HRV9SQUNFO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzYXZlU3RhdGVJbnRlcm5hbCgpIHtcbiAgICAgICAgdGhpcy5zdG9yYWdlLnNldCh7W3RoaXMubG9jYWxTdG9yYWdlS2V5XTogdGhpcy5jb2xsZWN0U3RhdGUoKX0sICgpID0+IHtcbiAgICAgICAgICAgIHN3aXRjaCAodGhpcy5tZXRhKSB7XG4gICAgICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuSU5JVElBTDpcbiAgICAgICAgICAgICAgICAgICAgLy8gZmFsbHRocm91Z2hcbiAgICAgICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5MT0FESU5HOlxuICAgICAgICAgICAgICAgICAgICAvLyBmYWxsdGhyb3VnaFxuICAgICAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQURZOlxuICAgICAgICAgICAgICAgICAgICAvLyBmYWxsdGhyb3VnaFxuICAgICAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQ09WRVJZOlxuICAgICAgICAgICAgICAgICAgICB0aGlzLmxvZ1dhcm4oJ1VuZXhwZWN0ZWQgc3RhdGUuIFBvc3NpYmxlIGRhdGEgcmFjZSEnKTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLk9OQ0hBTkdFX1JBQ0U7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubG9hZFN0YXRlSW50ZXJuYWwoKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlNBVklORzpcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQURZO1xuICAgICAgICAgICAgICAgICAgICB0aGlzLnJlbGVhc2VCYXJyaWVyKCk7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkdfT1ZFUlJJREU6XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkc7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMuc2F2ZVN0YXRlSW50ZXJuYWwoKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLk9OQ0hBTkdFX1JBQ0U6XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUNPVkVSWTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5sb2FkU3RhdGVJbnRlcm5hbCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBUaGlzIGZ1bmN0aW9uIGlzIG5vdCBndWFyYW50ZWVkIHRvIHNhdmUgc3RhdGUgYmVmb3JlIHJldHVybmluZ1xuICAgIGFzeW5jIHNhdmVTdGF0ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgc3dpdGNoICh0aGlzLm1ldGEpIHtcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLklOSVRJQUw6XG4gICAgICAgICAgICAgICAgLy8gTWFrZSBzdXJlIG5vdCB0byBvdmVyd3JpdGUgZGF0YSBiZWZvcmUgaXQgaXMgbG9hZGVkXG4gICAgICAgICAgICAgICAgdGhpcy5sb2dXYXJuKCdTdGF0ZU1hbmFnZXIuc2F2ZVN0YXRlIHdhcyBjYWxsZWQgYmVmb3JlIFN0YXRlTWFuYWdlci5sb2FkU3RhdGUoKS4gUG9zc2libGUgZGF0YSByYWNlISBMb2FkaW5nIGRhdGEgaW5zdGVhZC4nKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5sb2FkU3RhdGUoKTtcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLkxPQURJTkc6XG4gICAgICAgICAgICAgICAgLy8gTmVlZCB0byB3YWl0IGZvciBhY3RpdmUgcmVhZCBvcGVyYXRpb24gdG8gZW5kXG4gICAgICAgICAgICAgICAgdGhpcy5sb2dXYXJuKCdTdGF0ZU1hbmFnZXIuc2F2ZVN0YXRlIHdhcyBjYWxsZWQgYmVmb3JlIFN0YXRlTWFuYWdlci5sb2FkU3RhdGUoKSByZXNvbHZlZC4gUG9zc2libGUgZGF0YSByYWNlISBMb2FkaW5nIGRhdGEgaW5zdGVhZC4nKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5iYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuUkVBRFk6IHtcbiAgICAgICAgICAgICAgICB0aGlzLm1ldGEgPSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuU0FWSU5HO1xuICAgICAgICAgICAgICAgIGNvbnN0IGVudHJ5ID0gdGhpcy5iYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICAgICAgICAgIHRoaXMuc2F2ZVN0YXRlSW50ZXJuYWwoKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gZW50cnk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkc6XG4gICAgICAgICAgICAgICAgLy8gQW5vdGhlciBzYXZlIGlzIGluIHByb2dyZXNzXG4gICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlNBVklOR19PVkVSUklERTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5iYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuU0FWSU5HX09WRVJSSURFOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmJhcnJpZXIhLmVudHJ5KCk7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5PTkNIQU5HRV9SQUNFOlxuICAgICAgICAgICAgICAgIHRoaXMubG9nV2FybignU3RhdGVNYW5hZ2VyLnNhdmVTdGF0ZSB3YXMgY2FsbGVkIGR1cmluZyBhY3RpdmUgcmVhZC93cml0ZSBvcGVyYXRpb24uIFBvc3NpYmxlIGRhdGEgcmFjZSEgTG9hZGluZyBkYXRhIGluc3RlYWQuJyk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuYmFycmllciEuZW50cnkoKTtcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQ09WRVJZOlxuICAgICAgICAgICAgICAgIHRoaXMubG9nV2FybignU3RhdGVNYW5hZ2VyLnNhdmVTdGF0ZSB3YXMgY2FsbGVkIGR1cmluZyBhY3RpdmUgcmVhZCBvcGVyYXRpb24uIFBvc3NpYmxlIGRhdGEgcmFjZSEgV2FpdGluZyBmb3IgZGF0YSBsb2FkIGluc3RlYWQuJyk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuYmFycmllciEuZW50cnkoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgbG9hZFN0YXRlSW50ZXJuYWwoKSB7XG4gICAgICAgIHRoaXMuc3RvcmFnZS5nZXQodGhpcy5sb2NhbFN0b3JhZ2VLZXksIChkYXRhOiBhbnkpID0+IHtcbiAgICAgICAgICAgIHN3aXRjaCAodGhpcy5tZXRhKSB7XG4gICAgICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuSU5JVElBTDpcbiAgICAgICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUFEWTpcbiAgICAgICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkc6XG4gICAgICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuU0FWSU5HX09WRVJSSURFOlxuICAgICAgICAgICAgICAgICAgICB0aGlzLmxvZ1dhcm4oJ1VuZXhwZWN0ZWQgc3RhdGUuIFBvc3NpYmxlIGRhdGEgcmFjZSEnKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLkxPQURJTkc6XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUFEWTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5hcHBseVN0YXRlKGRhdGFbdGhpcy5sb2NhbFN0b3JhZ2VLZXldKTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5yZWxlYXNlQmFycmllcigpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuT05DSEFOR0VfUkFDRTpcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQ09WRVJZO1xuICAgICAgICAgICAgICAgICAgICB0aGlzLmxvYWRTdGF0ZUludGVybmFsKCk7XG4gICAgICAgICAgICAgICAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIG5vLWZhbGx0aHJvdWdoXG4gICAgICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuUkVDT1ZFUlk6XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubWV0YSA9IFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUFEWTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5hcHBseVN0YXRlKGRhdGFbdGhpcy5sb2NhbFN0b3JhZ2VLZXldKTtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5yZWxlYXNlQmFycmllcigpO1xuICAgICAgICAgICAgICAgICAgICB0aGlzLm5vdGlmeUxpc3RlbmVycygpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBhc3luYyBsb2FkU3RhdGUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIHN3aXRjaCAodGhpcy5tZXRhKSB7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5JTklUSUFMOiB7XG4gICAgICAgICAgICAgICAgdGhpcy5tZXRhID0gU3RhdGVNYW5hZ2VySW1wbFN0YXRlLkxPQURJTkc7XG4gICAgICAgICAgICAgICAgY29uc3QgZW50cnkgPSB0aGlzLmJhcnJpZXIhLmVudHJ5KCk7XG4gICAgICAgICAgICAgICAgdGhpcy5sb2FkU3RhdGVJbnRlcm5hbCgpO1xuICAgICAgICAgICAgICAgIHJldHVybiBlbnRyeTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlJFQURZOlxuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlNBVklORzpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5iYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuU0FWSU5HX09WRVJSSURFOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmJhcnJpZXIhLmVudHJ5KCk7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5MT0FESU5HOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmJhcnJpZXIhLmVudHJ5KCk7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5PTkNIQU5HRV9SQUNFOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmJhcnJpZXIhLmVudHJ5KCk7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUNPVkVSWTpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5iYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgYWRkQ2hhbmdlTGlzdGVuZXIoY2FsbGJhY2s6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAgICAgdGhpcy5saXN0ZW5lcnMuYWRkKGNhbGxiYWNrKTtcbiAgICB9XG5cbiAgICBnZXRTdGF0ZUZvclRlc3RpbmcoKTogc3RyaW5nIHtcbiAgICAgICAgaWYgKCFfX1RFU1RfXykge1xuICAgICAgICAgICAgcmV0dXJuICcnO1xuICAgICAgICB9XG4gICAgICAgIHN3aXRjaCAodGhpcy5tZXRhKSB7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5JTklUSUFMOlxuICAgICAgICAgICAgICAgIHJldHVybiAnSW5pdGlhbCc7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5MT0FESU5HOlxuICAgICAgICAgICAgICAgIHJldHVybiAnTG9hZGluZyc7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5SRUFEWTpcbiAgICAgICAgICAgICAgICByZXR1cm4gJ1JlYWR5JztcbiAgICAgICAgICAgIGNhc2UgU3RhdGVNYW5hZ2VySW1wbFN0YXRlLlNBVklORzpcbiAgICAgICAgICAgICAgICByZXR1cm4gJ1NhdmluZyc7XG4gICAgICAgICAgICBjYXNlIFN0YXRlTWFuYWdlckltcGxTdGF0ZS5TQVZJTkdfT1ZFUlJJREU6XG4gICAgICAgICAgICAgICAgcmV0dXJuICdTYXZpbmcgT3ZlcnJpZGUnO1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuT05DSEFOR0VfUkFDRTpcbiAgICAgICAgICAgICAgICByZXR1cm4gJ09uY2hhbmdlIFJhY2UnO1xuICAgICAgICAgICAgY2FzZSBTdGF0ZU1hbmFnZXJJbXBsU3RhdGUuUkVDT1ZFUlk6XG4gICAgICAgICAgICAgICAgcmV0dXJuICdSZWNvdmVyeSc7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCIvKipcbiAqIFRoaXMgY2xhc3MgZXhpc3RzIG9ubHkgdG8gc2ltcGxpZnkgSmVzdCB0ZXN0aW5nIG9mIHRoZSByZWFsIGltcGxlbWVudGF0aW9uXG4gKiB3aGljaCBpcyBpbiBTdGF0ZU1hbmFnZXJJbXBsIGNsYXNzLlxuICovXG5cbmltcG9ydCB7aXNOb25QZXJzaXN0ZW50fSBmcm9tICcuL3BsYXRmb3JtJztcbmltcG9ydCB7U3RhdGVNYW5hZ2VySW1wbH0gZnJvbSAnLi9zdGF0ZS1tYW5hZ2VyLWltcGwnO1xuXG5cbmV4cG9ydCBjbGFzcyBTdGF0ZU1hbmFnZXI8VCBleHRlbmRzIFJlY29yZDxzdHJpbmcsIHVua25vd24+PiB7XG4gICAgcHJpdmF0ZSBzdGF0ZU1hbmFnZXI6IFN0YXRlTWFuYWdlckltcGw8VD4gfCBudWxsO1xuXG4gICAgY29uc3RydWN0b3IobG9jYWxTdG9yYWdlS2V5OiBzdHJpbmcsIHBhcmVudDogYW55LCBkZWZhdWx0czogVCwgbG9nV2FybjogKGxvZzogc3RyaW5nKSA9PiB2b2lkKXtcbiAgICAgICAgaWYgKGlzTm9uUGVyc2lzdGVudCkge1xuICAgICAgICAgICAgZnVuY3Rpb24gYWRkTGlzdGVuZXIobGlzdGVuZXI6IChkYXRhOiBUKSA9PiB2b2lkKSB7XG4gICAgICAgICAgICAgICAgY2hyb21lLnN0b3JhZ2UubG9jYWwub25DaGFuZ2VkLmFkZExpc3RlbmVyKChjaGFuZ2VzKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChsb2NhbFN0b3JhZ2VLZXkgaW4gY2hhbmdlcykge1xuICAgICAgICAgICAgICAgICAgICAgICAgbGlzdGVuZXIoY2hhbmdlc1tsb2NhbFN0b3JhZ2VLZXldLm5ld1ZhbHVlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICB0aGlzLnN0YXRlTWFuYWdlciA9IG5ldyBTdGF0ZU1hbmFnZXJJbXBsKFxuICAgICAgICAgICAgICAgIGxvY2FsU3RvcmFnZUtleSxcbiAgICAgICAgICAgICAgICBwYXJlbnQsXG4gICAgICAgICAgICAgICAgZGVmYXVsdHMsXG4gICAgICAgICAgICAgICAgY2hyb21lLnN0b3JhZ2UubG9jYWwsXG4gICAgICAgICAgICAgICAgYWRkTGlzdGVuZXIsXG4gICAgICAgICAgICAgICAgbG9nV2FybixcbiAgICAgICAgICAgICk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBhc3luYyBzYXZlU3RhdGUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmICh0aGlzLnN0YXRlTWFuYWdlcikge1xuICAgICAgICAgICAgcmV0dXJuIHRoaXMuc3RhdGVNYW5hZ2VyLnNhdmVTdGF0ZSgpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgYXN5bmMgbG9hZFN0YXRlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAodGhpcy5zdGF0ZU1hbmFnZXIpIHtcbiAgICAgICAgICAgIHJldHVybiB0aGlzLnN0YXRlTWFuYWdlci5sb2FkU3RhdGUoKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiIsImRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fREVCVUdfXzogYm9vbGVhbjtcblxuLy8gUHJvbWlzc2lmaWVkIHZlcnNpb24gb2YgY2hyb21lLnRhYnMucXVlcnlcbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBxdWVyeVRhYnMocXVlcnk6IGNocm9tZS50YWJzLlF1ZXJ5SW5mbyA9IHt9KTogUHJvbWlzZTxjaHJvbWUudGFicy5UYWJbXT4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTxjaHJvbWUudGFicy5UYWJbXT4oKHJlc29sdmUpID0+IGNocm9tZS50YWJzLnF1ZXJ5KHF1ZXJ5LCByZXNvbHZlKSk7XG59XG5cbi8qKlxuICogQXR0ZW1wdHMgdG8gZmluZCB0aGUgY3VycmVudCBhY3RpdmUgdGFiXG4gKiBEZXNwaXRlIGFsbCBlZmZvcnRzLCBzb21ldGltZXMgYWN0aXZlIHRhYiBtYXkgbm90IGJlIGRldGVybWluZWQgc28gd2UgZXhwbGljaXRseSByZXR1cm4gbnVsbGFibGUgdmFsdWUsXG4gKiBhbmQgaGFuZGxlIHRoaXMgY2FzZSBpbiBjYWxsZXJzIGV4cGxpY2l0bHlcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEFjdGl2ZVRhYigpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICBsZXQgbG9nOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgdGFiID0gKGF3YWl0IHF1ZXJ5VGFicyh7XG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgbGFzdEZvY3VzZWRXaW5kb3c6IHRydWUsXG4gICAgICAgIC8vIEV4cGxpY2l0bHkgZXhjbHVkZSBEYXJrIFJlYWRlcidzIERldiBUb29scyBhbmQgb3RoZXIgc3BlY2lhbCB3aW5kb3dzIGZyb20gdGhlIHF1ZXJ5XG4gICAgICAgIHdpbmRvd1R5cGU6ICdub3JtYWwnLFxuICAgIH0pKVswXTtcbiAgICBpZiAoIXRhYikge1xuICAgICAgICB0YWIgPSAoYXdhaXQgcXVlcnlUYWJzKHtcbiAgICAgICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgICAgIGxhc3RGb2N1c2VkV2luZG93OiB0cnVlLFxuICAgICAgICAgICAgd2luZG93VHlwZTogJ2FwcCcsXG4gICAgICAgIH0pKVswXTtcbiAgICB9XG4gICAgaWYgKCF0YWIpIHtcbiAgICAgICAgaWYgKF9fREVCVUdfXyB8fCBfX1RFU1RfXykge1xuICAgICAgICAgICAgbG9nID0gJ21ldGhvZCAxJztcbiAgICAgICAgfVxuICAgICAgICAvLyBXaGVuIERhcmsgUmVhZGVyJ3MgRGV2VG9vbHMgYXJlIG9wZW4sIGxhc3QgZm9jdXNlZCB3aW5kb3cgbWlnaHQgYmUgdGhlIERldlRvb2xzIHdpbmRvd1xuICAgICAgICAvLyBzbyB3ZSBsaWZ0IHRoaXMgcmVzdHJpY3Rpb24gYW5kIHRyeSBhZ2FpbiAod2l0aCB0aGUgYmVzdCBndWVzcylcbiAgICAgICAgdGFiID0gKGF3YWl0IHF1ZXJ5VGFicyh7XG4gICAgICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgICAgICB3aW5kb3dUeXBlOiAnbm9ybWFsJyxcbiAgICAgICAgfSkpWzBdO1xuICAgIH1cbiAgICBpZiAoIXRhYikge1xuICAgICAgICBpZiAoX19ERUJVR19fIHx8IF9fVEVTVF9fKSB7XG4gICAgICAgICAgICBsb2cgPSAnbWV0aG9kIDInO1xuICAgICAgICB9XG4gICAgICAgIHRhYiA9IChhd2FpdCBxdWVyeVRhYnMoe1xuICAgICAgICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgICAgICAgd2luZG93VHlwZTogJ2FwcCcsXG4gICAgICAgIH0pKVswXTtcbiAgICB9XG4gICAgaWYgKGxvZykge1xuICAgICAgICBjb25zb2xlLndhcm4oYFRhYk1hbmFnZXIuZ2V0QWN0aXZlVGFiKCkgY291bGQgbm90IHJlbGlhYmx5IGZpbmQgdGhlIGFjdGl2ZSB0YWIsIHBpY2tpbmcgdGhlIGJlc3QgZ3Vlc3MgJHtsb2d9YCwgdGFiKTtcbiAgICB9XG4gICAgLy8gSW4gcmFyZSBjYXNlcyB0YWIgY2FuIGJlIG51bGwsIGRlc3BpdGUgd2hhdCBUeXBlU2NyaXB0IHNheXNcbiAgICByZXR1cm4gdGFiIHx8IG51bGw7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBnZXRBY3RpdmVUYWJVUkwoKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgY29uc3QgdGFiID0gYXdhaXQgZ2V0QWN0aXZlVGFiKCk7XG4gICAgcmV0dXJuIHRhYiAmJiB0YWIudXJsIHx8IG51bGw7XG59XG4iLCJpbXBvcnQge2V4dGVuZFRoZW1lRGVmYXVsdHN9IGZyb20gJ0BwbHVzL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtUaGVtZSwgVXNlclNldHRpbmdzfSBmcm9tICcuL2RlZmluaXRpb25zJztcbmltcG9ydCB7VGhlbWVFbmdpbmV9IGZyb20gJy4vZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzJztcbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4vdXRpbHMvYXV0b21hdGlvbic7XG5pbXBvcnQgdHlwZSB7UGFyc2VkQ29sb3JTY2hlbWVDb25maWd9IGZyb20gJy4vdXRpbHMvY29sb3JzY2hlbWUtcGFyc2VyJztcbmltcG9ydCB7aXNNYWNPUywgaXNXaW5kb3dzLCBpc0NTU0NvbG9yU2NoZW1lUHJvcFN1cHBvcnRlZCwgaXNFZGdlLCBpc01vYmlsZX0gZnJvbSAnLi91dGlscy9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX0NPTE9SUyA9IHtcbiAgICBkYXJrU2NoZW1lOiB7XG4gICAgICAgIGJhY2tncm91bmQ6ICcjMTgxYTFiJyxcbiAgICAgICAgdGV4dDogJyNlOGU2ZTMnLFxuICAgIH0sXG4gICAgbGlnaHRTY2hlbWU6IHtcbiAgICAgICAgYmFja2dyb3VuZDogJyNkY2RhZDcnLFxuICAgICAgICB0ZXh0OiAnIzE4MWExYicsXG4gICAgfSxcbn07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1RIRU1FOiBUaGVtZSA9IHtcbiAgICBtb2RlOiAxLFxuICAgIGJyaWdodG5lc3M6IDEwMCxcbiAgICBjb250cmFzdDogMTAwLFxuICAgIGdyYXlzY2FsZTogMCxcbiAgICBzZXBpYTogMCxcbiAgICB1c2VGb250OiBmYWxzZSxcbiAgICBmb250RmFtaWx5OiBpc01hY09TID8gJ0hlbHZldGljYSBOZXVlJyA6IGlzV2luZG93cyA/ICdTZWdvZSBVSScgOiAnT3BlbiBTYW5zJyxcbiAgICB0ZXh0U3Ryb2tlOiAwLFxuICAgIGVuZ2luZTogVGhlbWVFbmdpbmUuZHluYW1pY1RoZW1lLFxuICAgIHN0eWxlc2hlZXQ6ICcnLFxuICAgIGRhcmtTY2hlbWVCYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUuYmFja2dyb3VuZCxcbiAgICBkYXJrU2NoZW1lVGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLnRleHQsXG4gICAgbGlnaHRTY2hlbWVCYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLmJhY2tncm91bmQsXG4gICAgbGlnaHRTY2hlbWVUZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLnRleHQsXG4gICAgc2Nyb2xsYmFyQ29sb3I6ICcnLFxuICAgIHNlbGVjdGlvbkNvbG9yOiAnYXV0bycsXG4gICAgc3R5bGVTeXN0ZW1Db250cm9sczogX19DSFJPTUlVTV9NVjNfXyA/IGZhbHNlIDogIWlzQ1NTQ29sb3JTY2hlbWVQcm9wU3VwcG9ydGVkLFxuICAgIGxpZ2h0Q29sb3JTY2hlbWU6ICdEZWZhdWx0JyxcbiAgICBkYXJrQ29sb3JTY2hlbWU6ICdEZWZhdWx0JyxcbiAgICBpbW1lZGlhdGVNb2RpZnk6IGZhbHNlLFxufTtcblxuaWYgKF9fUExVU19fKSB7XG4gICAgZXh0ZW5kVGhlbWVEZWZhdWx0cyhERUZBVUxUX1RIRU1FKTtcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ09MT1JTQ0hFTUU6IFBhcnNlZENvbG9yU2NoZW1lQ29uZmlnID0ge1xuICAgIGxpZ2h0OiB7XG4gICAgICAgIERlZmF1bHQ6IHtcbiAgICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUuYmFja2dyb3VuZCxcbiAgICAgICAgICAgIHRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUudGV4dCxcbiAgICAgICAgfSxcbiAgICB9LFxuICAgIGRhcms6IHtcbiAgICAgICAgRGVmYXVsdDoge1xuICAgICAgICAgICAgYmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLmJhY2tncm91bmQsXG4gICAgICAgICAgICB0ZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUudGV4dCxcbiAgICAgICAgfSxcbiAgICB9LFxufTtcblxuY29uc3QgZmlsdGVyTW9kZVNpdGVzID0gW1xuICAgICcqLm9mZmljZWFwcHMubGl2ZS5jb20nLFxuICAgICcqLnNoYXJlcG9pbnQuY29tJyxcbiAgICAnZG9jcy5nb29nbGUuY29tJyxcbiAgICAnb25lZHJpdmUubGl2ZS5jb20nLFxuXTtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfU0VUVElOR1M6IFVzZXJTZXR0aW5ncyA9IHtcbiAgICBzY2hlbWVWZXJzaW9uOiAwLFxuICAgIGVuYWJsZWQ6IHRydWUsXG4gICAgZmV0Y2hOZXdzOiB0cnVlLFxuICAgIHRoZW1lOiBERUZBVUxUX1RIRU1FLFxuICAgIHByZXNldHM6IFtdLFxuICAgIGN1c3RvbVRoZW1lczogZmlsdGVyTW9kZVNpdGVzLm1hcCgodXJsKSA9PiB7XG4gICAgICAgIGNvbnN0IGVuZ2luZTogVGhlbWVFbmdpbmUgPSBUaGVtZUVuZ2luZS5jc3NGaWx0ZXI7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICB1cmw6IFt1cmxdLFxuICAgICAgICAgICAgdGhlbWU6IHsuLi5ERUZBVUxUX1RIRU1FLCBlbmdpbmV9LFxuICAgICAgICAgICAgYnVpbHRJbjogdHJ1ZSxcbiAgICAgICAgfTtcbiAgICB9KSxcbiAgICBlbmFibGVkQnlEZWZhdWx0OiB0cnVlLFxuICAgIGVuYWJsZWRGb3I6IFtdLFxuICAgIGRpc2FibGVkRm9yOiBbXSxcbiAgICBjaGFuZ2VCcm93c2VyVGhlbWU6IGZhbHNlLFxuICAgIHN5bmNTZXR0aW5nczogdHJ1ZSxcbiAgICBzeW5jU2l0ZXNGaXhlczogZmFsc2UsXG4gICAgYXV0b21hdGlvbjoge1xuICAgICAgICBlbmFibGVkOiBpc0VkZ2UgJiYgaXNNb2JpbGUgPyB0cnVlIDogZmFsc2UsXG4gICAgICAgIG1vZGU6IGlzRWRnZSAmJiBpc01vYmlsZSA/IEF1dG9tYXRpb25Nb2RlLlNZU1RFTSA6IEF1dG9tYXRpb25Nb2RlLk5PTkUsXG4gICAgICAgIGJlaGF2aW9yOiAnT25PZmYnLFxuICAgIH0sXG4gICAgdGltZToge1xuICAgICAgICBhY3RpdmF0aW9uOiAnMTg6MDAnLFxuICAgICAgICBkZWFjdGl2YXRpb246ICc5OjAwJyxcbiAgICB9LFxuICAgIGxvY2F0aW9uOiB7XG4gICAgICAgIGxhdGl0dWRlOiBudWxsLFxuICAgICAgICBsb25naXR1ZGU6IG51bGwsXG4gICAgfSxcbiAgICBwcmV2aWV3TmV3RGVzaWduOiBmYWxzZSxcbiAgICBwcmV2aWV3TmV3ZXN0RGVzaWduOiBmYWxzZSxcbiAgICBlbmFibGVGb3JQREY6IHRydWUsXG4gICAgZW5hYmxlRm9yUHJvdGVjdGVkUGFnZXM6IGZhbHNlLFxuICAgIGVuYWJsZUNvbnRleHRNZW51czogZmFsc2UsXG4gICAgZGV0ZWN0RGFya1RoZW1lOiB0cnVlLFxufTtcbiIsIi8vIFNlcGVyYXRvciBpcyB0byBpbmRpY2F0ZSB0aGF0IHRoZSBpdCBzaG91bGQgc3RhcnQgd2l0aCBhIG5ldyBkZWZpbmVkIGNvbG9yc2NoZW1lLlxuY29uc3QgU0VQRVJBVE9SID0gJz0nLnJlcGVhdCgzMik7XG5cbi8vIEp1c3QgYSBmZXcgY29uc3RhbnRzIHRvIG1ha2UgdGhlIGNvZGUgbW9yZSByZWFkYWJsZS5cbmNvbnN0IGJhY2tncm91bmRQcm9wZXJ0eUxlbmd0aCA9ICdiYWNrZ3JvdW5kOiAnLmxlbmd0aDtcbmNvbnN0IHRleHRQcm9wZXJ0eUxlbmd0aCA9ICd0ZXh0OiAnLmxlbmd0aDtcblxuLy8gU2hvdWxkIHJldHVybiBhIGh1bWFuaXplZCB2ZXJzaW9uIG9mIHRoZSBnaXZlbiBudW1iZXIuXG4vLyBGb3IgZXhhbXBsZTpcbi8vIGh1bWFuaXplTnVtYmVyKDApID0+ICcwJ1xuLy8gaHVtYW5pemVOdW1iZXIoMSkgPT4gJzFzdCdcbi8vIGh1bWFuaXplTnVtYmVyKDIpID0+ICcybmQnXG4vLyBodW1hbml6ZU51bWJlcigzKSA9PiAnM3JkJ1xuLy8gaHVtYW5pemVOdW1iZXIoNCkgPT4gJzR0aCdcbi8vIFRPRE8oQW50b24pOiByZXdyaXRlIG1lIHdpdGggY2FzZS1kZWZhdWx0XG4vLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmVcbi8vIEB0cy1pZ25vcmVcbmNvbnN0IGh1bWFuaXplTnVtYmVyID0gKG51bWJlcjogbnVtYmVyKTogc3RyaW5nID0+IHtcbiAgICBpZiAobnVtYmVyID4gMykge1xuICAgICAgICByZXR1cm4gYCR7bnVtYmVyfXRoYDtcbiAgICB9XG4gICAgc3dpdGNoIChudW1iZXIpIHtcbiAgICAgICAgY2FzZSAwOlxuICAgICAgICAgICAgcmV0dXJuICcwJztcbiAgICAgICAgY2FzZSAxOlxuICAgICAgICAgICAgcmV0dXJuICcxc3QnO1xuICAgICAgICBjYXNlIDI6XG4gICAgICAgICAgICByZXR1cm4gJzJuZCc7XG4gICAgICAgIGNhc2UgMzpcbiAgICAgICAgICAgIHJldHVybiAnM3JkJztcbiAgICB9XG59O1xuXG4vLyBTaG91bGQgcmV0dXJuIGlmIHRoZSBnaXZlbiBzdHJpbmcgaXMgYSB2YWxpZCAzIG9yIDYgZGlnaXQgaGV4IGNvbG9yLlxuY29uc3QgaXNWYWxpZEhleENvbG9yID0gKGNvbG9yOiBzdHJpbmcpOiBib29sZWFuID0+IHtcbiAgICByZXR1cm4gL14jKFswLTlhLWZBLUZdezN9KXsxLDJ9JC8udGVzdChjb2xvcik7XG59O1xuXG5pbnRlcmZhY2UgQ29sb3JTY2hlbWVWYXJpYW50IHtcbiAgICAvLyBUaGUgYmFja2dyb3VuZCBjb2xvciBvZiB0aGUgY29sb3Igc2NoZW1lIGluIGhleCBmb3JtYXQuXG4gICAgYmFja2dyb3VuZENvbG9yOiBzdHJpbmc7XG4gICAgLy8gVGhlIHRleHQgY29sb3Igb2YgdGhlIGNvbG9yIHNjaGVtZSBpbiBoZXggZm9ybWF0LlxuICAgIHRleHRDb2xvcjogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBhcnNlZENvbG9yU2NoZW1lQ29uZmlnIHtcbiAgICAvLyBBbGwgZGVmaW5lZCBsaWdodCBjb2xvciBzY2hlbWVzLlxuICAgIGxpZ2h0OiB7IFtuYW1lOiBzdHJpbmddOiBDb2xvclNjaGVtZVZhcmlhbnQgfTtcbiAgICAvLyBBbGwgZGVmaW5lZCBkYXJrIGNvbG9yIHNjaGVtZXMuXG4gICAgZGFyazogeyBbbmFtZTogc3RyaW5nXTogQ29sb3JTY2hlbWVWYXJpYW50IH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbG9yU2NoZW1lQ29uZmlnKGNvbmZpZzogc3RyaW5nKTogeyByZXN1bHQ6IFBhcnNlZENvbG9yU2NoZW1lQ29uZmlnOyBlcnJvcjogc3RyaW5nIHwgbnVsbCB9IHtcbiAgICAvLyBMZXQncyBmaXJzdCBnZXQgYWxsIFwicG9zc2libGVcIiBzZWN0aW9ucyBvZiB0aGUgdGV4dC5cbiAgICAvLyBXZSdyZSBhZGRpbmcgYFxcbmAgc28gdGhlIHNlY3Rpb25zIFwiZmlyc3RcIiB3b3JkIGlzIHRoZVxuICAgIC8vIG5hbWUgb2YgdGhlIGNvbG9yIHNjaGVtZS4gV2UgY291bGQgcmVtb3ZlIHRoaXMgYW5kXG4gICAgLy8gc2tpcCB0aGlzIGluIHRoZSBwcm9jZXNzIG9mIHBhcnNpbmcsIGJ1dCBiZWNhdXNlXG4gICAgLy8gdGhlIGZpcnN0IGVudHJ5IHdpbGwgbm90IGhhdmUgdGhpcyBmaXJzdCAnXFxuJyBpdCB3aWxsXG4gICAgLy8gYmUgbW9yZSBjb21wbGljYXRlZCB0byBvdGhlcndpc2UganVzdCBhZGQgdGhpcyAnXFxuJyBoZXJlLlxuICAgIGNvbnN0IHNlY3Rpb25zID0gY29uZmlnLnNwbGl0KGAke1NFUEVSQVRPUiB9XFxuXFxuYCk7XG5cbiAgICBjb25zdCBkZWZpbmVkQ29sb3JTY2hlbWVOYW1lczogU2V0PHN0cmluZz4gPSBuZXcgU2V0KCk7XG4gICAgbGV0IGxhc3REZWZpbmVkQ29sb3JTY2hlbWVOYW1lOiBzdHJpbmcgfCB1bmRlZmluZWQgPSAnJztcblxuICAgIGNvbnN0IGRlZmluZWRDb2xvclNjaGVtZXM6IFBhcnNlZENvbG9yU2NoZW1lQ29uZmlnID0ge1xuICAgICAgICBsaWdodDoge30sXG4gICAgICAgIGRhcms6IHt9LFxuICAgIH07XG5cbiAgICAvLyBEZWZpbmUgdGhlIGludGVycnVwdCBhbmQgZXJyb3IgdmFyaWFibGVzLlxuICAgIC8vIEludGVycnVwdCBpcyB0byBpbmRpY2F0ZSB0aGF0IHRoZSBwYXJzaW5nIHNob3VsZCBzdG9wLlxuICAgIC8vIEJ1dCBiZWNhdXNlIHdlIGNhbm5vdCBicmVhayBvdXQgb2YgYSBmb3JFYWNoIGxvb3AsXG4gICAgLy8gd2UgbmVlZCB0byB1c2UgYW4gaW50ZXJydXB0IHZhcmlhYmxlLlxuICAgIC8vIFRoZSBlcnJvciBpcyB0byBpbmRpY2F0ZSB0aGF0IHRoZXJlIHdhcyBhbiBlcnJvci5cbiAgICAvLyBBbmQgYWxzbyB0aGUgcmVhc29uIHdoeSB0aGUgcGFyc2luZyBmYWlsZWQuXG4gICAgLy8gSXQgd2lsbCBiZSB0aGUgZmlyc3QgZXJyb3IgdGhhdCBpcyBmb3VuZC5cbiAgICBsZXQgaW50ZXJydXB0ID0gZmFsc2U7XG4gICAgbGV0IGVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblxuICAgIGNvbnN0IHRocm93RXJyb3IgPSAobWVzc2FnZTogc3RyaW5nKSA9PiB7XG4gICAgICAgIGlmICghaW50ZXJydXB0KSB7XG4gICAgICAgICAgICBpbnRlcnJ1cHQgPSB0cnVlO1xuICAgICAgICAgICAgZXJyb3IgPSBtZXNzYWdlO1xuICAgICAgICB9XG4gICAgfTtcblxuICAgIC8vIE5vdyB3ZSB3aWxsIGl0ZXJhdGUgdHJvdWdob3V0IGVhY2ggc2VjdGlvbi5cbiAgICAvLyBXZSB3aWxsIGFsd2F5cyBhc3N1bWUgYmFkLWZhaXRoIGFuZCBtYWtlIHN1cmUgdG8gaGF2ZVxuICAgIC8vIGd1YXJkcyBpbiBwbGFjZS4gQXMgdGhpcyBjb3VsZCBhbHNvIGJlIGJhZCBjb2RlLlxuICAgIC8vIFdlIHNob3VsZG4ndCByZWx5IG9uIHRoYXQgdGhlIGlucHV0IGlzIGNvcnJlY3QuXG4gICAgc2VjdGlvbnMuZm9yRWFjaCgoc2VjdGlvbikgPT4ge1xuICAgICAgICAvLyBDaGVjayBpZiB0aGUgaW50ZXJydXB0IHZhcmlhYmxlIGlzIHNldC5cbiAgICAgICAgLy8gSWYgaXQgaXMsIHdlIHNob3VsZCBzdG9wIHBhcnNpbmcuXG4gICAgICAgIGlmIChpbnRlcnJ1cHQpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEZpcnN0IHdlIHNwbGl0IHRoZSBzZWN0aW9uIGludG8gbGluZXMuXG4gICAgICAgIGNvbnN0IGxpbmVzID0gc2VjdGlvbi5zcGxpdCgnXFxuJyk7XG5cbiAgICAgICAgLy8gV2UgaGF2ZSB0byBtYWtlIHN1cmUgdGhhdCB0aGUgZmlyc3QgbGluZSBpcyBhIHZhbGlkIGNvbG9yIHNjaGVtZSBuYW1lLlxuICAgICAgICAvLyBXZSB3aWxsIGFsc28gbWFrZSBzdXJlIHRoYXQgdGhlIG5hbWUgaXMgbm90IGFscmVhZHkgZGVmaW5lZC5cbiAgICAgICAgY29uc3QgbmFtZSA9IGxpbmVzWzBdO1xuICAgICAgICBpZiAoIW5hbWUpIHtcbiAgICAgICAgICAgIHRocm93RXJyb3IoJ05vIGNvbG9yIHNjaGVtZSBuYW1lIHdhcyBmb3VuZC4nKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBpZiAoZGVmaW5lZENvbG9yU2NoZW1lTmFtZXMuaGFzKG5hbWUpKSB7XG4gICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgY29sb3Igc2NoZW1lIG5hbWUgXCIke25hbWV9XCIgaXMgYWxyZWFkeSBkZWZpbmVkLmApO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIC8vIENoZWNrIGlmIHRoZSBuYW1lIGlzIG9uIGFscGhhYmV0aWNhbCBvcmRlci5cbiAgICAgICAgaWYgKGxhc3REZWZpbmVkQ29sb3JTY2hlbWVOYW1lICYmIGxhc3REZWZpbmVkQ29sb3JTY2hlbWVOYW1lICE9PSAnRGVmYXVsdCcgJiYgbmFtZS5sb2NhbGVDb21wYXJlKGxhc3REZWZpbmVkQ29sb3JTY2hlbWVOYW1lKSA8IDApIHtcbiAgICAgICAgICAgIHRocm93RXJyb3IoYFRoZSBjb2xvciBzY2hlbWUgbmFtZSBcIiR7bmFtZX1cIiBpcyBub3QgaW4gYWxwaGFiZXRpY2FsIG9yZGVyLmApO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGxhc3REZWZpbmVkQ29sb3JTY2hlbWVOYW1lID0gbmFtZTtcblxuICAgICAgICAvLyBBZGQgdGhlIG5hbWUgdG8gdGhlIHNldCBvZiBkZWZpbmVkIGNvbG9yIHNjaGVtZSBuYW1lcy5cbiAgICAgICAgZGVmaW5lZENvbG9yU2NoZW1lTmFtZXMuYWRkKG5hbWUpO1xuXG4gICAgICAgIC8vIENoZWNrIGlmIGxpbmVbMV0gaXMgZW1wdHksIHdoaWNoIGlzIG11c3QgYmUuXG4gICAgICAgIGlmIChsaW5lc1sxXSkge1xuICAgICAgICAgICAgdGhyb3dFcnJvcihgVGhlIHNlY29uZCBsaW5lIG9mIHRoZSBjb2xvciBzY2hlbWUgXCIke25hbWV9XCIgaXMgbm90IGVtcHR5LmApO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgY2hlY2tWYXJpYW50ID0gKGxpbmVJbmRleDogbnVtYmVyLCBpc1NlY29uZFZhcmlhbnQ6IGJvb2xlYW4pOiAoQ29sb3JTY2hlbWVWYXJpYW50ICYgeyB2YXJpYW50Pzogc3RyaW5nIH0pIHwgdW5kZWZpbmVkID0+IHtcbiAgICAgICAgICAgIC8vIEdldCB0aGUgcG9zc2libGUgdmFyaWFudCBuYW1lLlxuICAgICAgICAgICAgY29uc3QgdmFyaWFudCA9IGxpbmVzW2xpbmVJbmRleF07XG4gICAgICAgICAgICBpZiAoIXZhcmlhbnQpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgdGhpcmQgbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCBkZWZpbmVkLmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gQ2hlY2sgaWYgdGhlIHZhcmlhbnQgaXMgdmFsaWQuXG4gICAgICAgICAgICAvLyBpZiBpc1NlY29uZFZhcmlhbnQgaXMgdHJ1ZSwgdGhlbiB3ZSB3aWxsIGNoZWNrIGlmIHRoZSB2YXJpYW50IGlzICdMaWdodCcsICdEYXJrJyBpcyBub3QgY29uc2lkZXJlZCB2YWxpZC5cbiAgICAgICAgICAgIGlmICh2YXJpYW50ICE9PSAnTElHSFQnICYmIHZhcmlhbnQgIT09ICdEQVJLJyAmJiAoaXNTZWNvbmRWYXJpYW50ICYmIHZhcmlhbnQgPT09ICdMaWdodCcpKSB7XG4gICAgICAgICAgICAgICAgdGhyb3dFcnJvcihgVGhlICR7aHVtYW5pemVOdW1iZXIobGluZUluZGV4KX0gbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCBhIHZhbGlkIHZhcmlhbnQuYCk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBHZXQgdGhlIHBvc3NpYmxlIGJhY2tncm91bmQgY29sb3IuXG4gICAgICAgICAgICBjb25zdCBmaXJzdFByb3BlcnR5ID0gbGluZXNbbGluZUluZGV4ICsgMV07XG4gICAgICAgICAgICBpZiAoIWZpcnN0UHJvcGVydHkpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgJHtodW1hbml6ZU51bWJlcihsaW5lSW5kZXggKyAxKX0gbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCBkZWZpbmVkLmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gQ2hlY2sgaWYgdGhlIHByb3BlcnR5IGlzIGJhY2tncm91bmQgY29sb3IuXG4gICAgICAgICAgICBpZiAoIWZpcnN0UHJvcGVydHkuc3RhcnRzV2l0aCgnYmFja2dyb3VuZDogJykpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgJHtodW1hbml6ZU51bWJlcihsaW5lSW5kZXggKyAxKX0gbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCBiYWNrZ3JvdW5kLWNvbG9yIHByb3BlcnR5LmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gR2V0IHRoZSBiYWNrZ3JvdW5kIGNvbG9yIGFuZCBjaGVjayBpZiBpdCBpcyBhIHZhbGlkIGhleCBjb2xvci5cbiAgICAgICAgICAgIGNvbnN0IGJhY2tncm91bmRDb2xvciA9IGZpcnN0UHJvcGVydHkuc2xpY2UoYmFja2dyb3VuZFByb3BlcnR5TGVuZ3RoKTtcbiAgICAgICAgICAgIGlmICghaXNWYWxpZEhleENvbG9yKGJhY2tncm91bmRDb2xvcikpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgJHtodW1hbml6ZU51bWJlcihsaW5lSW5kZXggKyAxKX0gbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCBhIHZhbGlkIGhleCBjb2xvci5gKTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIEdldCB0aGUgcG9zc2libGUgdGV4dCBjb2xvci5cbiAgICAgICAgICAgIGNvbnN0IHNlY29uZFByb3BlcnR5ID0gbGluZXNbbGluZUluZGV4ICsgMl07XG4gICAgICAgICAgICBpZiAoIXNlY29uZFByb3BlcnR5KSB7XG4gICAgICAgICAgICAgICAgdGhyb3dFcnJvcihgVGhlICR7aHVtYW5pemVOdW1iZXIobGluZUluZGV4ICsgMil9IGxpbmUgb2YgdGhlIGNvbG9yIHNjaGVtZSBcIiR7bmFtZX1cIiBpcyBub3QgZGVmaW5lZC5gKTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICAvLyBDaGVjayBpZiB0aGUgcHJvcGVydHkgaXMgdGV4dCBjb2xvci5cbiAgICAgICAgICAgIGlmICghc2Vjb25kUHJvcGVydHkuc3RhcnRzV2l0aCgndGV4dDogJykpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgJHtodW1hbml6ZU51bWJlcihsaW5lSW5kZXggKyAyKX0gbGluZSBvZiB0aGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGlzIG5vdCB0ZXh0LWNvbG9yIHByb3BlcnR5LmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIEdldCB0aGUgdGV4dCBjb2xvciBhbmQgY2hlY2sgaWYgaXQgaXMgYSB2YWxpZCBoZXggY29sb3IuXG4gICAgICAgICAgICBjb25zdCB0ZXh0Q29sb3IgPSBzZWNvbmRQcm9wZXJ0eS5zbGljZSh0ZXh0UHJvcGVydHlMZW5ndGgpO1xuICAgICAgICAgICAgaWYgKCFpc1ZhbGlkSGV4Q29sb3IodGV4dENvbG9yKSkge1xuICAgICAgICAgICAgICAgIHRocm93RXJyb3IoYFRoZSAke2h1bWFuaXplTnVtYmVyKGxpbmVJbmRleCArIDIpfSBsaW5lIG9mIHRoZSBjb2xvciBzY2hlbWUgXCIke25hbWV9XCIgaXMgbm90IGEgdmFsaWQgaGV4IGNvbG9yLmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIElmIHRoZSB2YXJpYW50IGlzIHRoZSBzZWNvbmQgdmFyaWFudCwgdGhlbiB3ZSB3aWxsIHJldHVybiB0aGUgdmFyaWFudCBhbmQgdGhlIHZhcmlhbnQgbmFtZS5cbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgYmFja2dyb3VuZENvbG9yLFxuICAgICAgICAgICAgICAgIHRleHRDb2xvcixcbiAgICAgICAgICAgICAgICB2YXJpYW50LFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfTtcblxuICAgICAgICBjb25zdCBmaXJzdFZhcmlhbnQgPSBjaGVja1ZhcmlhbnQoMiwgZmFsc2UpITtcbiAgICAgICAgY29uc3QgaXNGaXJzdFZhcmlhbnRMaWdodCA9IGZpcnN0VmFyaWFudC52YXJpYW50ID09PSAnTElHSFQnO1xuICAgICAgICBkZWxldGUgZmlyc3RWYXJpYW50LnZhcmlhbnQ7XG4gICAgICAgIC8vIElmIHRoZSBpbnRlcnJ1cHQgdmFyaWFibGUgaXMgc2V0LCB3ZSBzaG91bGQgc3RvcCBwYXJzaW5nLlxuICAgICAgICBpZiAoaW50ZXJydXB0KSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgbGV0IHNlY29uZFZhcmlhbnQ6IHR5cGVvZiBmaXJzdFZhcmlhbnQgfCBudWxsID0gbnVsbDtcbiAgICAgICAgbGV0IGlzU2Vjb25kVmFyaWFudExpZ2h0ID0gZmFsc2U7XG4gICAgICAgIC8vIENoZWNrIGlmIHRoZSA3dGggbGluZSBpcyBkZWZpbmVkIG90aGVyd2lzZSB3ZSBzaG91bGQgc3RvcCBwYXJzaW5nLlxuICAgICAgICBpZiAobGluZXNbNl0pIHtcbiAgICAgICAgICAgIHNlY29uZFZhcmlhbnQgPSBjaGVja1ZhcmlhbnQoNiwgdHJ1ZSkhO1xuICAgICAgICAgICAgaXNTZWNvbmRWYXJpYW50TGlnaHQgPSBzZWNvbmRWYXJpYW50LnZhcmlhbnQgPT09ICdMSUdIVCc7XG4gICAgICAgICAgICBkZWxldGUgc2Vjb25kVmFyaWFudC52YXJpYW50O1xuICAgICAgICAgICAgLy8gSWYgdGhlIGludGVycnVwdCB2YXJpYWJsZSBpcyBzZXQsIHdlIHNob3VsZCBzdG9wIHBhcnNpbmcuXG4gICAgICAgICAgICBpZiAoaW50ZXJydXB0KSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gTXVzdCBlbmQgd2l0aCAxIG5ldyBsaW5lKHR3byBWYXJpYW50cykuXG4gICAgICAgICAgICBpZiAobGluZXMubGVuZ3RoID4gMTEgfHwgbGluZXNbOV0gfHwgbGluZXNbMTBdKSB7XG4gICAgICAgICAgICAgICAgdGhyb3dFcnJvcihgVGhlIGNvbG9yIHNjaGVtZSBcIiR7bmFtZX1cIiBkb2Vzbid0IGVuZCB3aXRoIDEgbmV3IGxpbmUuYCk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICB9IGVsc2UgaWYgKGxpbmVzLmxlbmd0aCA+IDcpIHtcbiAgICAgICAgICAgIHRocm93RXJyb3IoYFRoZSBjb2xvciBzY2hlbWUgXCIke25hbWV9XCIgZG9lc24ndCBlbmQgd2l0aCAxIG5ldyBsaW5lLmApO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGlmIChzZWNvbmRWYXJpYW50KSB7XG4gICAgICAgICAgICBpZiAoaXNGaXJzdFZhcmlhbnRMaWdodCA9PT0gaXNTZWNvbmRWYXJpYW50TGlnaHQpIHtcbiAgICAgICAgICAgICAgICB0aHJvd0Vycm9yKGBUaGUgY29sb3Igc2NoZW1lIFwiJHtuYW1lfVwiIGhhcyB0aGUgc2FtZSB2YXJpYW50IHR3aWNlLmApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChpc0ZpcnN0VmFyaWFudExpZ2h0KSB7XG4gICAgICAgICAgICAgICAgZGVmaW5lZENvbG9yU2NoZW1lcy5saWdodFtuYW1lXSA9IGZpcnN0VmFyaWFudDtcbiAgICAgICAgICAgICAgICBkZWZpbmVkQ29sb3JTY2hlbWVzLmRhcmtbbmFtZV0gPSBzZWNvbmRWYXJpYW50O1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBkZWZpbmVkQ29sb3JTY2hlbWVzLmxpZ2h0W25hbWVdID0gc2Vjb25kVmFyaWFudDtcbiAgICAgICAgICAgICAgICBkZWZpbmVkQ29sb3JTY2hlbWVzLmRhcmtbbmFtZV0gPSBmaXJzdFZhcmlhbnQ7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoaXNGaXJzdFZhcmlhbnRMaWdodCkge1xuICAgICAgICAgICAgZGVmaW5lZENvbG9yU2NoZW1lcy5saWdodFtuYW1lXSA9IGZpcnN0VmFyaWFudDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGRlZmluZWRDb2xvclNjaGVtZXMuZGFya1tuYW1lXSA9IGZpcnN0VmFyaWFudDtcbiAgICAgICAgfVxuICAgIH0pO1xuXG4gICAgcmV0dXJuIHtyZXN1bHQ6IGRlZmluZWRDb2xvclNjaGVtZXMsIGVycm9yOiBlcnJvcn07XG59XG4iLCJpbXBvcnQge0RFRkFVTFRfU0VUVElOR1MsIERFRkFVTFRfVEhFTUV9IGZyb20gJy4uL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtVc2VyU2V0dGluZ3MsIFRoZW1lLCBUaGVtZVByZXNldCwgQ3VzdG9tU2l0ZUNvbmZpZywgVGltZVNldHRpbmdzLCBMb2NhdGlvblNldHRpbmdzLCBBdXRvbWF0aW9ufSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4vYXV0b21hdGlvbic7XG5cbmZ1bmN0aW9uIGlzQm9vbGVhbih4OiBhbnkpOiB4IGlzIGJvb2xlYW4ge1xuICAgIHJldHVybiB0eXBlb2YgeCA9PT0gJ2Jvb2xlYW4nO1xufVxuXG5mdW5jdGlvbiBpc1BsYWluT2JqZWN0KHg6IGFueSk6IHggaXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB0eXBlb2YgeCA9PT0gJ29iamVjdCcgJiYgeCAhPSBudWxsICYmICFBcnJheS5pc0FycmF5KHgpO1xufVxuXG5mdW5jdGlvbiBpc0FycmF5KHg6IGFueSkge1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KHgpO1xufVxuXG5mdW5jdGlvbiBpc1N0cmluZyh4OiBhbnkpOiB4IGlzIHN0cmluZyB7XG4gICAgcmV0dXJuIHR5cGVvZiB4ID09PSAnc3RyaW5nJztcbn1cblxuZnVuY3Rpb24gaXNOb25FbXB0eVN0cmluZyh4OiBhbnkpOiB4IGlzIHN0cmluZyB7XG4gICAgcmV0dXJuIHggJiYgaXNTdHJpbmcoeCk7XG59XG5cbmZ1bmN0aW9uIGlzTm9uRW1wdHlBcnJheU9mTm9uRW1wdHlTdHJpbmdzKHg6IGFueSk6IHggaXMgYW55W10ge1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KHgpICYmIHgubGVuZ3RoID4gMCAmJiB4LmV2ZXJ5KChzKSA9PiBpc05vbkVtcHR5U3RyaW5nKHMpKTtcbn1cblxuZnVuY3Rpb24gaXNSZWdFeHBNYXRjaChyZWdleHA6IFJlZ0V4cCkge1xuICAgIHJldHVybiAoeDogYW55KTogeCBpcyBzdHJpbmcgPT4ge1xuICAgICAgICByZXR1cm4gaXNTdHJpbmcoeCkgJiYgeC5tYXRjaChyZWdleHApICE9IG51bGw7XG4gICAgfTtcbn1cblxuY29uc3QgaXNUaW1lID0gaXNSZWdFeHBNYXRjaCgvXigoMD9bMC05XSl8KDFbMC05XSl8KDJbMC0zXSkpOihbMC01XVswLTldKSQvKTtcbmZ1bmN0aW9uIGlzTnVtYmVyKHg6IGFueSk6IHggaXMgbnVtYmVyIHtcbiAgICByZXR1cm4gdHlwZW9mIHggPT09ICdudW1iZXInICYmICFpc05hTih4KTtcbn1cblxuZnVuY3Rpb24gaXNOdW1iZXJCZXR3ZWVuKG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcikge1xuICAgIHJldHVybiAoeDogYW55KTogeCBpcyBudW1iZXIgPT4ge1xuICAgICAgICByZXR1cm4gaXNOdW1iZXIoeCkgJiYgeCA+PSBtaW4gJiYgeCA8PSBtYXg7XG4gICAgfTtcbn1cblxuZnVuY3Rpb24gaXNPbmVPZiguLi52YWx1ZXM6IGFueVtdKSB7XG4gICAgcmV0dXJuICh4OiBhbnkpID0+IHZhbHVlcy5pbmNsdWRlcyh4KTtcbn1cblxuZnVuY3Rpb24gaGFzUmVxdWlyZWRQcm9wZXJ0aWVzPFQgZXh0ZW5kcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4ob2JqOiBULCBrZXlzOiBBcnJheTxrZXlvZiBUPikge1xuICAgIHJldHVybiBrZXlzLmV2ZXJ5KChrZXkpID0+IG9iai5oYXNPd25Qcm9wZXJ0eShrZXkpKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVmFsaWRhdG9yKCkge1xuICAgIGNvbnN0IGVycm9yczogc3RyaW5nW10gPSBbXTtcblxuICAgIGZ1bmN0aW9uIHZhbGlkYXRlUHJvcGVydHk8VCBleHRlbmRzIFJlY29yZDxzdHJpbmcsIHVua25vd24+PihvYmo6IFQsIGtleToga2V5b2YgVCwgdmFsaWRhdG9yOiAoeDogYW55KSA9PiBib29sZWFuLCBmYWxsYmFjazogVCkge1xuICAgICAgICBpZiAoIW9iai5oYXNPd25Qcm9wZXJ0eShrZXkpIHx8IHZhbGlkYXRvcihvYmpba2V5XSkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBlcnJvcnMucHVzaChgVW5leHBlY3RlZCB2YWx1ZSBmb3IgXCIke2tleSBhcyBzdHJpbmd9XCI6ICR7SlNPTi5zdHJpbmdpZnkob2JqW2tleV0pfWApO1xuICAgICAgICBvYmpba2V5XSA9IGZhbGxiYWNrW2tleV07XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdmFsaWRhdGVBcnJheTxUIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4sIFY+KG9iajogVCwga2V5OiBrZXlvZiBULCB2YWxpZGF0b3I6ICh4OiBWKSA9PiBib29sZWFuKSB7XG4gICAgICAgIGlmICghb2JqLmhhc093blByb3BlcnR5KGtleSkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB3cm9uZ1ZhbHVlcyA9IG5ldyBTZXQoKTtcbiAgICAgICAgY29uc3QgYXJyOiBhbnlbXSA9IG9ialtrZXldIGFzIGFueTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBhcnIubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgIGlmICghdmFsaWRhdG9yKGFycltpXSkpIHtcbiAgICAgICAgICAgICAgICB3cm9uZ1ZhbHVlcy5hZGQoYXJyW2ldKTtcbiAgICAgICAgICAgICAgICBhcnIuc3BsaWNlKGksIDEpO1xuICAgICAgICAgICAgICAgIGktLTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAod3JvbmdWYWx1ZXMuc2l6ZSA+IDApIHtcbiAgICAgICAgICAgIGVycm9ycy5wdXNoKGBBcnJheSBcIiR7a2V5IGFzIHN0cmluZ31cIiBoYXMgd3JvbmcgdmFsdWVzOiAke0FycmF5LmZyb20od3JvbmdWYWx1ZXMpLm1hcCgodikgPT4gSlNPTi5zdHJpbmdpZnkodikpLmpvaW4oJzsgJyl9YCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4ge3ZhbGlkYXRlUHJvcGVydHksIHZhbGlkYXRlQXJyYXksIGVycm9yc307XG59XG5cbmludGVyZmFjZSBTZXR0aW5nVmFsaWRhdGlvblJlc3VsdCB7XG4gICAgc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPjtcbiAgICBlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVTZXR0aW5ncyhzZXR0aW5nczogUGFydGlhbDxVc2VyU2V0dGluZ3M+KTogU2V0dGluZ1ZhbGlkYXRpb25SZXN1bHQge1xuICAgIGlmICghaXNQbGFpbk9iamVjdChzZXR0aW5ncykpIHtcbiAgICAgICAgcmV0dXJuIHtlcnJvcnM6IFsnU2V0dGluZ3MgYXJlIG5vdCBhIHBsYWluIG9iamVjdCddLCBzZXR0aW5nczogREVGQVVMVF9TRVRUSU5HU307XG4gICAgfVxuXG4gICAgY29uc3Qge3ZhbGlkYXRlUHJvcGVydHksIHZhbGlkYXRlQXJyYXksIGVycm9yc30gPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICBjb25zdCBpc1ZhbGlkUHJlc2V0VGhlbWUgPSAodGhlbWU6IFRoZW1lKSA9PiB7XG4gICAgICAgIGlmICghaXNQbGFpbk9iamVjdCh0aGVtZSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB7ZXJyb3JzOiB0aGVtZUVycm9yc30gPSB2YWxpZGF0ZVRoZW1lKHRoZW1lKTtcbiAgICAgICAgcmV0dXJuIHRoZW1lRXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9O1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3NjaGVtZVZlcnNpb24nLCBpc051bWJlciwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlZCcsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2ZldGNoTmV3cycsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAndGhlbWUnLCBpc1BsYWluT2JqZWN0LCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICBjb25zdCB7ZXJyb3JzOiB0aGVtZUVycm9yc30gPSB2YWxpZGF0ZVRoZW1lKHNldHRpbmdzLnRoZW1lKTtcbiAgICBlcnJvcnMucHVzaCguLi50aGVtZUVycm9ycyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAncHJlc2V0cycsIGlzQXJyYXksIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlQXJyYXkoc2V0dGluZ3MsICdwcmVzZXRzJywgKHByZXNldDogVGhlbWVQcmVzZXQpID0+IHtcbiAgICAgICAgY29uc3QgcHJlc2V0VmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIGlmICghKGlzUGxhaW5PYmplY3QocHJlc2V0KSAmJiBoYXNSZXF1aXJlZFByb3BlcnRpZXMocHJlc2V0LCBbJ2lkJywgJ25hbWUnLCAndXJscycsICd0aGVtZSddKSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICdpZCcsIGlzTm9uRW1wdHlTdHJpbmcsIHByZXNldCk7XG4gICAgICAgIHByZXNldFZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KHByZXNldCwgJ25hbWUnLCBpc05vbkVtcHR5U3RyaW5nLCBwcmVzZXQpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICd1cmxzJywgaXNOb25FbXB0eUFycmF5T2ZOb25FbXB0eVN0cmluZ3MsIHByZXNldCk7XG4gICAgICAgIHByZXNldFZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KHByZXNldCwgJ3RoZW1lJywgaXNWYWxpZFByZXNldFRoZW1lLCBwcmVzZXQpO1xuICAgICAgICByZXR1cm4gcHJlc2V0VmFsaWRhdG9yLmVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfSk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnY3VzdG9tVGhlbWVzJywgaXNBcnJheSwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVBcnJheShzZXR0aW5ncywgJ2N1c3RvbVRoZW1lcycsIChjdXN0b206IEN1c3RvbVNpdGVDb25maWcpID0+IHtcbiAgICAgICAgaWYgKCEoaXNQbGFpbk9iamVjdChjdXN0b20pICYmIGhhc1JlcXVpcmVkUHJvcGVydGllcyhjdXN0b20sIFsndXJsJywgJ3RoZW1lJ10pKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByZXNldFZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShjdXN0b20sICd1cmwnLCBpc05vbkVtcHR5QXJyYXlPZk5vbkVtcHR5U3RyaW5ncywgY3VzdG9tKTtcbiAgICAgICAgcHJlc2V0VmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoY3VzdG9tLCAndGhlbWUnLCBpc1ZhbGlkUHJlc2V0VGhlbWUsIGN1c3RvbSk7XG4gICAgICAgIHJldHVybiBwcmVzZXRWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9KTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVkRm9yJywgaXNBcnJheSwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVBcnJheShzZXR0aW5ncywgJ2VuYWJsZWRGb3InLCBpc05vbkVtcHR5U3RyaW5nKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZGlzYWJsZWRGb3InLCBpc0FycmF5LCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZUFycmF5KHNldHRpbmdzLCAnZGlzYWJsZWRGb3InLCBpc05vbkVtcHR5U3RyaW5nKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVkQnlEZWZhdWx0JywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnY2hhbmdlQnJvd3NlclRoZW1lJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnc3luY1NldHRpbmdzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnc3luY1NpdGVzRml4ZXMnLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdhdXRvbWF0aW9uJywgKGF1dG9tYXRpb246IEF1dG9tYXRpb24pID0+IHtcbiAgICAgICAgaWYgKCFpc1BsYWluT2JqZWN0KGF1dG9tYXRpb24pKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBhdXRvbWF0aW9uVmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIGF1dG9tYXRpb25WYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShhdXRvbWF0aW9uLCAnZW5hYmxlZCcsIGlzQm9vbGVhbiwgYXV0b21hdGlvbik7XG4gICAgICAgIGF1dG9tYXRpb25WYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShhdXRvbWF0aW9uLCAnbW9kZScsIGlzT25lT2YoQXV0b21hdGlvbk1vZGUuU1lTVEVNLCBBdXRvbWF0aW9uTW9kZS5USU1FLCBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTiwgQXV0b21hdGlvbk1vZGUuTk9ORSksIGF1dG9tYXRpb24pO1xuICAgICAgICBhdXRvbWF0aW9uVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoYXV0b21hdGlvbiwgJ2JlaGF2aW9yJywgaXNPbmVPZignT25PZmYnLCAnU2NoZW1lJyksIGF1dG9tYXRpb24pO1xuICAgICAgICByZXR1cm4gYXV0b21hdGlvblZhbGlkYXRvci5lcnJvcnMubGVuZ3RoID09PSAwO1xuICAgIH0sIERFRkFVTFRfU0VUVElOR1MpO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgQXV0b21hdGlvbk1vZGUuVElNRSwgKHRpbWU6IFRpbWVTZXR0aW5ncykgPT4ge1xuICAgICAgICBpZiAoIWlzUGxhaW5PYmplY3QodGltZSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB0aW1lVmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIHRpbWVWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eSh0aW1lLCAnYWN0aXZhdGlvbicsIGlzVGltZSwgdGltZSk7XG4gICAgICAgIHRpbWVWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eSh0aW1lLCAnZGVhY3RpdmF0aW9uJywgaXNUaW1lLCB0aW1lKTtcbiAgICAgICAgcmV0dXJuIHRpbWVWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9LCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsIEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OLCAobG9jYXRpb246IExvY2F0aW9uU2V0dGluZ3MpID0+IHtcbiAgICAgICAgaWYgKCFpc1BsYWluT2JqZWN0KGxvY2F0aW9uKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGxvY1ZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBjb25zdCBpc1ZhbGlkTG9jID0gKHg6IGFueSkgPT4geCA9PT0gbnVsbCB8fCBpc051bWJlcih4KTtcbiAgICAgICAgbG9jVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkobG9jYXRpb24sICdsYXRpdHVkZScsIGlzVmFsaWRMb2MsIGxvY2F0aW9uKTtcbiAgICAgICAgbG9jVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkobG9jYXRpb24sICdsb25naXR1ZGUnLCBpc1ZhbGlkTG9jLCBsb2NhdGlvbik7XG4gICAgICAgIHJldHVybiBsb2NWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9LCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdwcmV2aWV3TmV3RGVzaWduJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAncHJldmlld05ld2VzdERlc2lnbicsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZUZvclBERicsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZUZvclByb3RlY3RlZFBhZ2VzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlQ29udGV4dE1lbnVzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZGV0ZWN0RGFya1RoZW1lJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHJldHVybiB7ZXJyb3JzLCBzZXR0aW5nc307XG59XG5cbmludGVyZmFjZSBUaGVtZVZhbGlkYXRpb25SZXN1bHQge1xuICAgIHRoZW1lOiBQYXJ0aWFsPFRoZW1lPjtcbiAgICBlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVUaGVtZSh0aGVtZTogUGFydGlhbDxUaGVtZT4gfCBudWxsIHwgdW5kZWZpbmVkKTogVGhlbWVWYWxpZGF0aW9uUmVzdWx0IHtcbiAgICBpZiAoIWlzUGxhaW5PYmplY3QodGhlbWUpKSB7XG4gICAgICAgIHJldHVybiB7ZXJyb3JzOiBbJ1RoZW1lIGlzIG5vdCBhIHBsYWluIG9iamVjdCddLCB0aGVtZTogREVGQVVMVF9USEVNRX07XG4gICAgfVxuXG4gICAgY29uc3Qge3ZhbGlkYXRlUHJvcGVydHksIGVycm9yc30gPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnbW9kZScsIGlzT25lT2YoMCwgMSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdicmlnaHRuZXNzJywgaXNOdW1iZXJCZXR3ZWVuKDAsIDIwMCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdjb250cmFzdCcsIGlzTnVtYmVyQmV0d2VlbigwLCAyMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZ3JheXNjYWxlJywgaXNOdW1iZXJCZXR3ZWVuKDAsIDEwMCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzZXBpYScsIGlzTnVtYmVyQmV0d2VlbigwLCAxMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAndXNlRm9udCcsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2ZvbnRGYW1pbHknLCBpc05vbkVtcHR5U3RyaW5nLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAndGV4dFN0cm9rZScsIGlzTnVtYmVyQmV0d2VlbigwLCAxKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2VuZ2luZScsIGlzT25lT2YoJ2R5bmFtaWNUaGVtZScsICdzdGF0aWNUaGVtZScsICdjc3NGaWx0ZXInLCAnc3ZnRmlsdGVyJyksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzdHlsZXNoZWV0JywgaXNTdHJpbmcsIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdkYXJrU2NoZW1lQmFja2dyb3VuZENvbG9yJywgaXNSZWdFeHBNYXRjaCgvXiNbMC05YS1mXXs2fSQvaSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdkYXJrU2NoZW1lVGV4dENvbG9yJywgaXNSZWdFeHBNYXRjaCgvXiNbMC05YS1mXXs2fSQvaSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdsaWdodFNjaGVtZUJhY2tncm91bmRDb2xvcicsIGlzUmVnRXhwTWF0Y2goL14jWzAtOWEtZl17Nn0kL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnbGlnaHRTY2hlbWVUZXh0Q29sb3InLCBpc1JlZ0V4cE1hdGNoKC9eI1swLTlhLWZdezZ9JC9pKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ3Njcm9sbGJhckNvbG9yJywgKHg6IGFueSkgPT4geCA9PT0gJycgfHwgaXNSZWdFeHBNYXRjaCgvXihhdXRvKXwoI1swLTlhLWZdezZ9KSQvaSkoeCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzZWxlY3Rpb25Db2xvcicsIGlzUmVnRXhwTWF0Y2goL14oYXV0byl8KCNbMC05YS1mXXs2fSkkL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnc3R5bGVTeXN0ZW1Db250cm9scycsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2xpZ2h0Q29sb3JTY2hlbWUnLCBpc05vbkVtcHR5U3RyaW5nLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZGFya0NvbG9yU2NoZW1lJywgaXNOb25FbXB0eVN0cmluZywgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2ltbWVkaWF0ZU1vZGlmeScsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG5cbiAgICByZXR1cm4ge2Vycm9ycywgdGhlbWV9O1xufVxuIiwiZGVjbGFyZSBjb25zdCBfX0RFQlVHX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fTE9HX186ICdpbmZvJyB8ICd3YXJuJyB8ICdhc3NlcnQnO1xuXG5sZXQgc29ja2V0OiBXZWJTb2NrZXQgfCBudWxsID0gbnVsbDtcbmxldCBtZXNzYWdlUXVldWU6IHN0cmluZ1tdID0gW107XG5mdW5jdGlvbiBjcmVhdGVTb2NrZXQoKTogdm9pZCB7XG4gICAgaWYgKHNvY2tldCkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG5ld1NvY2tldCA9IG5ldyBXZWJTb2NrZXQoYHdzOi8vbG9jYWxob3N0OiR7OTAwMH1gKTtcbiAgICBzb2NrZXQgPSBuZXdTb2NrZXQ7XG4gICAgbmV3U29ja2V0LmFkZEV2ZW50TGlzdGVuZXIoJ29wZW4nLCAoKSA9PiB7XG4gICAgICAgIG1lc3NhZ2VRdWV1ZS5mb3JFYWNoKChtZXNzYWdlKSA9PiBuZXdTb2NrZXQuc2VuZChtZXNzYWdlKSk7XG4gICAgICAgIG1lc3NhZ2VRdWV1ZSA9IFtdO1xuICAgIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2VuZExvZyhsZXZlbDogJ2luZm8nIHwgJ3dhcm4nIHwgJ2Fzc2VydCcsIC4uLmFyZ3M6IGFueVtdKTogdm9pZCB7XG4gICAgaWYgKCFfX0RFQlVHX18gfHwgIV9fTE9HX18pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBtZXNzYWdlID0gSlNPTi5zdHJpbmdpZnkoe2xldmVsLCBsb2c6IGFyZ3N9KTtcbiAgICBpZiAoc29ja2V0ICYmIHNvY2tldC5yZWFkeVN0YXRlID09PSBzb2NrZXQuT1BFTikge1xuICAgICAgICBzb2NrZXQuc2VuZChtZXNzYWdlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBjcmVhdGVTb2NrZXQoKTtcbiAgICAgICAgbWVzc2FnZVF1ZXVlLnB1c2gobWVzc2FnZSk7XG4gICAgfVxufVxuIiwiaW1wb3J0IHtzZW5kTG9nfSBmcm9tICcuL3NlbmRMb2cnO1xuXG5kZWNsYXJlIGNvbnN0IF9fREVCVUdfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmV4cG9ydCBmdW5jdGlvbiBsb2dJbmZvKC4uLmFyZ3M6IGFueVtdKTogdm9pZCB7XG4gICAgaWYgKF9fREVCVUdfXykge1xuICAgICAgICBjb25zb2xlLmluZm8oLi4uYXJncyk7XG4gICAgICAgIHNlbmRMb2coJ2luZm8nLCBhcmdzKTtcbiAgICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBsb2dXYXJuKC4uLmFyZ3M6IGFueVtdKTogdm9pZCB7XG4gICAgaWYgKF9fREVCVUdfXykge1xuICAgICAgICBjb25zb2xlLndhcm4oLi4uYXJncyk7XG4gICAgICAgIHNlbmRMb2coJ3dhcm4nLCBhcmdzKTtcbiAgICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBsb2dJbmZvQ29sbGFwc2VkKHRpdGxlOiBzdHJpbmcsIC4uLmFyZ3M6IGFueVtdKTogdm9pZCB7XG4gICAgaWYgKF9fREVCVUdfXykge1xuICAgICAgICBjb25zb2xlLmdyb3VwQ29sbGFwc2VkKHRpdGxlKTtcbiAgICAgICAgY29uc29sZS5sb2coLi4uYXJncyk7XG4gICAgICAgIGNvbnNvbGUuZ3JvdXBFbmQoKTtcbiAgICAgICAgc2VuZExvZygnaW5mbycsIGFyZ3MpO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gbG9nQXNzZXJ0KC4uLmFyZ3M6IGFueVtdKTogdm9pZCB7XG4gICAgaWYgKChfX1RFU1RfXyB8fCBfX0RFQlVHX18pKSB7XG4gICAgICAgIGNvbnNvbGUuYXNzZXJ0KC4uLmFyZ3MpO1xuICAgICAgICBzZW5kTG9nKCdhc3NlcnQnLCAuLi5hcmdzKTtcbiAgICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBBU1NFUlQoZGVzY3JpcHRpb246IHN0cmluZywgY29uZGl0aW9uOiAoKCkgPT4gYm9vbGVhbikgfCBhbnkpOiB2b2lkIHtcbiAgICBpZiAoKF9fVEVTVF9fIHx8IF9fREVCVUdfXykgJiYgKHR5cGVvZiBjb25kaXRpb24gPT09ICdmdW5jdGlvbicgJiYgIWNvbmRpdGlvbigpKSB8fCAhY29uZGl0aW9uKSB7XG4gICAgICAgIGxvZ0Fzc2VydChkZXNjcmlwdGlvbik7XG4gICAgICAgIGlmIChfX1RFU1RfXykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBBc3NlcnRpb24gZmFpbGVkOiAke2Rlc2NyaXB0aW9ufWApO1xuICAgICAgICB9XG4gICAgfVxufVxuIiwiaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi4vZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzJztcbmltcG9ydCB7REVGQVVMVF9TRVRUSU5HUywgREVGQVVMVF9USEVNRX0gZnJvbSAnLi4vZGVmYXVsdHMnO1xuaW1wb3J0IHR5cGUge1VzZXJTZXR0aW5nc30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtkZWJvdW5jZX0gZnJvbSAnLi4vdXRpbHMvZGVib3VuY2UnO1xuaW1wb3J0IHtQcm9taXNlQmFycmllcn0gZnJvbSAnLi4vdXRpbHMvcHJvbWlzZS1iYXJyaWVyJztcbmltcG9ydCB7aXNVUkxNYXRjaGVkfSBmcm9tICcuLi91dGlscy91cmwnO1xuaW1wb3J0IHt2YWxpZGF0ZVNldHRpbmdzfSBmcm9tICcuLi91dGlscy92YWxpZGF0aW9uJztcblxuaW1wb3J0IHtyZWFkU3luY1N0b3JhZ2UsIHJlYWRMb2NhbFN0b3JhZ2UsIHdyaXRlU3luY1N0b3JhZ2UsIHdyaXRlTG9jYWxTdG9yYWdlLCByZW1vdmVTeW5jU3RvcmFnZSwgcmVtb3ZlTG9jYWxTdG9yYWdlfSBmcm9tICcuL3V0aWxzL2V4dGVuc2lvbi1hcGknO1xuaW1wb3J0IHtsb2dXYXJufSBmcm9tICcuL3V0aWxzL2xvZyc7XG5cblxuY29uc3QgU0FWRV9USU1FT1VUID0gMTAwMDtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgVXNlclN0b3JhZ2Uge1xuICAgIHByaXZhdGUgc3RhdGljIGxvYWRCYXJyaWVyOiBQcm9taXNlQmFycmllcjxVc2VyU2V0dGluZ3MsIHZvaWQ+O1xuICAgIHByaXZhdGUgc3RhdGljIHNhdmVTdG9yYWdlQmFycmllcjogUHJvbWlzZUJhcnJpZXI8dm9pZCwgdm9pZD4gfCBudWxsO1xuICAgIHN0YXRpYyBzZXR0aW5nczogUmVhZG9ubHk8VXNlclNldHRpbmdzPjtcblxuICAgIHN0YXRpYyBhc3luYyBsb2FkU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmICghVXNlclN0b3JhZ2Uuc2V0dGluZ3MpIHtcbiAgICAgICAgICAgIFVzZXJTdG9yYWdlLnNldHRpbmdzID0gYXdhaXQgVXNlclN0b3JhZ2UubG9hZFNldHRpbmdzRnJvbVN0b3JhZ2UoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGZpbGxEZWZhdWx0cyhzZXR0aW5nczogVXNlclNldHRpbmdzKSB7XG4gICAgICAgIHNldHRpbmdzLnRoZW1lID0gey4uLkRFRkFVTFRfVEhFTUUsIC4uLnNldHRpbmdzLnRoZW1lfTtcbiAgICAgICAgc2V0dGluZ3MudGltZSA9IHsuLi5ERUZBVUxUX1NFVFRJTkdTLnRpbWUsIC4uLnNldHRpbmdzLnRpbWV9O1xuICAgICAgICBzZXR0aW5ncy5wcmVzZXRzLmZvckVhY2goKHByZXNldCkgPT4ge1xuICAgICAgICAgICAgcHJlc2V0LnRoZW1lID0gey4uLkRFRkFVTFRfVEhFTUUsIC4uLnByZXNldC50aGVtZX07XG4gICAgICAgIH0pO1xuICAgICAgICBzZXR0aW5ncy5jdXN0b21UaGVtZXMuZm9yRWFjaCgoc2l0ZSkgPT4ge1xuICAgICAgICAgICAgc2l0ZS50aGVtZSA9IHsuLi5ERUZBVUxUX1RIRU1FLCAuLi5zaXRlLnRoZW1lfTtcbiAgICAgICAgfSk7XG4gICAgICAgIGlmIChzZXR0aW5ncy5jdXN0b21UaGVtZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgICBzZXR0aW5ncy5jdXN0b21UaGVtZXMgPSBERUZBVUxUX1NFVFRJTkdTLmN1c3RvbVRoZW1lcztcbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8vIG1pZ3JhdGVBdXRvbWF0aW9uU2V0dGluZ3MgbWlncmF0ZXMgb2xkIGF1dG9tYXRpb24gc2V0dGluZ3MgdG8gdGhlIG5ldyBpbnRlcmZhY2UuXG4gICAgLy8gSXQgd2lsbCBtb3ZlIHNldHRpbmdzLmF1dG9tYXRpb24gJiBzZXR0aW5ncy5hdXRvbWF0aW9uQmVoYXZpb3IgaW50byxcbiAgICAvLyBzZXR0aW5ncy5hdXRvbWF0aW9uID0geyBlbmFibGVkLCBtb2RlLCBiZWhhdmlvciB9LlxuICAgIC8vIFJlbW92ZSB0aGlzIG92ZXIgdHdvIHllYXJzKG1pZC0yMDI0KS5cbiAgICAvLyBUaGlzIHdvbid0IGFsd2F5cyB3b3JrLCBiZWNhdXNlIGJyb3dzZXJzIGNhbiBkZWNpZGUgdG8gaW5zdGVhZCB1c2UgdGhlIGRlZmF1bHQgc2V0dGluZ3NcbiAgICAvLyB3aGVuIHRoZXkgbm90aWNlIGEgZGlmZmVyZW50IHR5cGUgYmVpbmcgcmVxdWVzdGVkIGZvciBhdXRvbWF0aW9uLCBpbiB0aGF0IGNhc2UgaXQncyBhIGRhdGEtbG9zc1xuICAgIC8vIGFuZCBub3Qgc29tZXRoaW5nIHdlIGNhbiBlbmNvdW50ZXIgZm9yLCBleGNlcHQgZm9yIGRvaW5nIGFsd2F5cyB0d28gZXh0cmEgcmVxdWVzdHMgdG8gZXhwbGljaXRseVxuICAgIC8vIGNoZWNrIGZvciB0aGlzIGNhc2Ugd2hpY2ggaXMgaW5lZmZpY2llbnQgdXNhZ2Ugb2YgcmVxdWVzdGluZyBzdG9yYWdlLlxuICAgIHByaXZhdGUgc3RhdGljIG1pZ3JhdGVBdXRvbWF0aW9uU2V0dGluZ3Moc2V0dGluZ3M6IFVzZXJTZXR0aW5ncyk6IHZvaWQge1xuICAgICAgICBpZiAodHlwZW9mIHNldHRpbmdzLmF1dG9tYXRpb24gPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjb25zdCBhdXRvbWF0aW9uTW9kZSA9IHNldHRpbmdzLmF1dG9tYXRpb247XG4gICAgICAgICAgICBjb25zdCBhdXRvbWF0aW9uQmVoYXZpb3I6IFVzZXJTZXR0aW5nc1snYXV0b21hdGlvbiddWydiZWhhdmlvciddID0gKHNldHRpbmdzIGFzIGFueSkuYXV0b21hdGlvbkJlaGF2aW91cjtcbiAgICAgICAgICAgIGlmIChzZXR0aW5ncy5hdXRvbWF0aW9uID09PSAnJykge1xuICAgICAgICAgICAgICAgIHNldHRpbmdzLmF1dG9tYXRpb24gPSB7XG4gICAgICAgICAgICAgICAgICAgIGVuYWJsZWQ6IGZhbHNlLFxuICAgICAgICAgICAgICAgICAgICBtb2RlOiBhdXRvbWF0aW9uTW9kZSxcbiAgICAgICAgICAgICAgICAgICAgYmVoYXZpb3I6IGF1dG9tYXRpb25CZWhhdmlvcixcbiAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBzZXR0aW5ncy5hdXRvbWF0aW9uID0ge1xuICAgICAgICAgICAgICAgICAgICBlbmFibGVkOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICBtb2RlOiBhdXRvbWF0aW9uTW9kZSxcbiAgICAgICAgICAgICAgICAgICAgYmVoYXZpb3I6IGF1dG9tYXRpb25CZWhhdmlvcixcbiAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZGVsZXRlIChzZXR0aW5ncyBhcyBhbnkpLmF1dG9tYXRpb25CZWhhdmlvdXI7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBtaWdyYXRlU2l0ZUxpc3RzVjIoZGVwcmVjYXRlZDogYW55KTogUGFydGlhbDxVc2VyU2V0dGluZ3M+IHtcbiAgICAgICAgY29uc3Qgc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPiA9IHt9O1xuICAgICAgICBzZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0ID0gIWRlcHJlY2F0ZWQuYXBwbHlUb0xpc3RlZE9ubHk7XG4gICAgICAgIGlmIChzZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0KSB7XG4gICAgICAgICAgICBzZXR0aW5ncy5kaXNhYmxlZEZvciA9IGRlcHJlY2F0ZWQuc2l0ZUxpc3QgPz8gW107XG4gICAgICAgICAgICBzZXR0aW5ncy5lbmFibGVkRm9yID0gZGVwcmVjYXRlZC5zaXRlTGlzdEVuYWJsZWQgPz8gW107XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBzZXR0aW5ncy5kaXNhYmxlZEZvciA9IFtdO1xuICAgICAgICAgICAgc2V0dGluZ3MuZW5hYmxlZEZvciA9IGRlcHJlY2F0ZWQuc2l0ZUxpc3QgPz8gW107XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHNldHRpbmdzO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIG1pZ3JhdGVCdWlsdEluU1ZHRmlsdGVyVG9DU1NGaWx0ZXIoc2V0dGluZ3M6IFVzZXJTZXR0aW5ncyk6IHZvaWQge1xuICAgICAgICBzZXR0aW5ncz8uY3VzdG9tVGhlbWVzPy5mb3JFYWNoKChjKSA9PiB7XG4gICAgICAgICAgICBpZiAoXG4gICAgICAgICAgICAgICAgYz8udGhlbWU/LmVuZ2luZSA9PT0gVGhlbWVFbmdpbmUuc3ZnRmlsdGVyICYmXG4gICAgICAgICAgICAgICAgKGMuYnVpbHRJbiB8fCBjLnVybD8uaW5jbHVkZXMoJ2RvY3MuZ29vZ2xlLmNvbScpKVxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgYy50aGVtZS5lbmdpbmUgPSBUaGVtZUVuZ2luZS5jc3NGaWx0ZXI7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGxvYWRTZXR0aW5nc0Zyb21TdG9yYWdlKCk6IFByb21pc2U8VXNlclNldHRpbmdzPiB7XG4gICAgICAgIGlmIChVc2VyU3RvcmFnZS5sb2FkQmFycmllcikge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IFVzZXJTdG9yYWdlLmxvYWRCYXJyaWVyLmVudHJ5KCk7XG4gICAgICAgIH1cbiAgICAgICAgVXNlclN0b3JhZ2UubG9hZEJhcnJpZXIgPSBuZXcgUHJvbWlzZUJhcnJpZXIoKTtcblxuICAgICAgICBsZXQgbG9jYWwgPSBhd2FpdCByZWFkTG9jYWxTdG9yYWdlKERFRkFVTFRfU0VUVElOR1MpO1xuXG4gICAgICAgIGlmIChsb2NhbC5zY2hlbWVWZXJzaW9uIDwgMikge1xuICAgICAgICAgICAgY29uc3Qgc3luYyA9IGF3YWl0IHJlYWRTeW5jU3RvcmFnZSh7c2NoZW1lVmVyc2lvbjogMH0pO1xuICAgICAgICAgICAgaWYgKCFzeW5jIHx8IHN5bmMuc2NoZW1lVmVyc2lvbiA8IDIpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBkZXByZWNhdGVkRGVmYXVsdHMgPSB7XG4gICAgICAgICAgICAgICAgICAgIHNpdGVMaXN0OiBbXSxcbiAgICAgICAgICAgICAgICAgICAgc2l0ZUxpc3RFbmFibGVkOiBbXSxcbiAgICAgICAgICAgICAgICAgICAgYXBwbHlUb0xpc3RlZE9ubHk6IGZhbHNlLFxuICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgY29uc3QgbG9jYWxEZXByZWNhdGVkID0gYXdhaXQgcmVhZExvY2FsU3RvcmFnZShkZXByZWNhdGVkRGVmYXVsdHMpO1xuICAgICAgICAgICAgICAgIGNvbnN0IGxvY2FsVHJhbnNmb3JtZWQgPSBVc2VyU3RvcmFnZS5taWdyYXRlU2l0ZUxpc3RzVjIobG9jYWxEZXByZWNhdGVkKTtcbiAgICAgICAgICAgICAgICBhd2FpdCB3cml0ZUxvY2FsU3RvcmFnZSh7c2NoZW1lVmVyc2lvbjogMiwgLi4ubG9jYWxUcmFuc2Zvcm1lZH0pO1xuICAgICAgICAgICAgICAgIGF3YWl0IHJlbW92ZUxvY2FsU3RvcmFnZShPYmplY3Qua2V5cyhkZXByZWNhdGVkRGVmYXVsdHMpKTtcblxuICAgICAgICAgICAgICAgIGNvbnN0IHN5bmNEZXByZWNhdGVkID0gYXdhaXQgcmVhZFN5bmNTdG9yYWdlKGRlcHJlY2F0ZWREZWZhdWx0cyk7XG4gICAgICAgICAgICAgICAgY29uc3Qgc3luY1RyYW5zZm9ybWVkID0gVXNlclN0b3JhZ2UubWlncmF0ZVNpdGVMaXN0c1YyKHN5bmNEZXByZWNhdGVkKTtcbiAgICAgICAgICAgICAgICBhd2FpdCB3cml0ZVN5bmNTdG9yYWdlKHtzY2hlbWVWZXJzaW9uOiAyLCAuLi5zeW5jVHJhbnNmb3JtZWR9KTtcbiAgICAgICAgICAgICAgICBhd2FpdCByZW1vdmVTeW5jU3RvcmFnZShPYmplY3Qua2V5cyhkZXByZWNhdGVkRGVmYXVsdHMpKTtcblxuICAgICAgICAgICAgICAgIGxvY2FsID0gYXdhaXQgcmVhZExvY2FsU3RvcmFnZShERUZBVUxUX1NFVFRJTkdTKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHtlcnJvcnM6IGxvY2FsQ2ZnRXJyb3JzfSA9IHZhbGlkYXRlU2V0dGluZ3MobG9jYWwpO1xuICAgICAgICBsb2NhbENmZ0Vycm9ycy5mb3JFYWNoKChlcnIpID0+IGxvZ1dhcm4oZXJyKSk7XG4gICAgICAgIGlmIChsb2NhbC5zeW5jU2V0dGluZ3MgPT0gbnVsbCkge1xuICAgICAgICAgICAgbG9jYWwuc3luY1NldHRpbmdzID0gREVGQVVMVF9TRVRUSU5HUy5zeW5jU2V0dGluZ3M7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKCFsb2NhbC5zeW5jU2V0dGluZ3MpIHtcbiAgICAgICAgICAgIFVzZXJTdG9yYWdlLm1pZ3JhdGVBdXRvbWF0aW9uU2V0dGluZ3MobG9jYWwpO1xuICAgICAgICAgICAgVXNlclN0b3JhZ2UubWlncmF0ZUJ1aWx0SW5TVkdGaWx0ZXJUb0NTU0ZpbHRlcihsb2NhbCk7XG4gICAgICAgICAgICBVc2VyU3RvcmFnZS5maWxsRGVmYXVsdHMobG9jYWwpO1xuICAgICAgICAgICAgVXNlclN0b3JhZ2UubG9hZEJhcnJpZXIucmVzb2x2ZShsb2NhbCk7XG4gICAgICAgICAgICByZXR1cm4gbG9jYWw7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCAkc3luYyA9IGF3YWl0IHJlYWRTeW5jU3RvcmFnZShERUZBVUxUX1NFVFRJTkdTKTtcbiAgICAgICAgaWYgKCEkc3luYykge1xuICAgICAgICAgICAgbG9nV2FybignU3luYyBzZXR0aW5ncyBhcmUgbWlzc2luZycpO1xuICAgICAgICAgICAgbG9jYWwuc3luY1NldHRpbmdzID0gZmFsc2U7XG4gICAgICAgICAgICBVc2VyU3RvcmFnZS5zZXQoe3N5bmNTZXR0aW5nczogZmFsc2V9KTtcbiAgICAgICAgICAgIFVzZXJTdG9yYWdlLnNhdmVTeW5jU2V0dGluZyhmYWxzZSk7XG4gICAgICAgICAgICBVc2VyU3RvcmFnZS5sb2FkQmFycmllci5yZXNvbHZlKGxvY2FsKTtcbiAgICAgICAgICAgIHJldHVybiBsb2NhbDtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHtlcnJvcnM6IHN5bmNDZmdFcnJvcnN9ID0gdmFsaWRhdGVTZXR0aW5ncygkc3luYyk7XG4gICAgICAgIHN5bmNDZmdFcnJvcnMuZm9yRWFjaCgoZXJyKSA9PiBsb2dXYXJuKGVycikpO1xuXG4gICAgICAgIFVzZXJTdG9yYWdlLm1pZ3JhdGVBdXRvbWF0aW9uU2V0dGluZ3MoJHN5bmMpO1xuICAgICAgICBVc2VyU3RvcmFnZS5taWdyYXRlQnVpbHRJblNWR0ZpbHRlclRvQ1NTRmlsdGVyKCRzeW5jKTtcbiAgICAgICAgVXNlclN0b3JhZ2UuZmlsbERlZmF1bHRzKCRzeW5jKTtcblxuICAgICAgICBVc2VyU3RvcmFnZS5sb2FkQmFycmllci5yZXNvbHZlKCRzeW5jKTtcbiAgICAgICAgcmV0dXJuICRzeW5jO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBzYXZlU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmICghVXNlclN0b3JhZ2Uuc2V0dGluZ3MpIHtcbiAgICAgICAgICAgIC8vIFRoaXMgcGF0aCBpcyBuZXZlciB0YWtlbiBiZWNhdXNlIEV4dGVuc2lvbiBhbHdheXMgY2FsbHMgVXNlclN0b3JhZ2UubG9hZFNldHRpbmdzKClcbiAgICAgICAgICAgIC8vIGJlZm9yZSBjYWxsaW5nIFVzZXJTdG9yYWdlLnNhdmVTZXR0aW5ncygpLlxuICAgICAgICAgICAgbG9nV2FybignQ291bGQgbm90IHNhdmUgc2V0dGluZ3MgaW50byBzdG9yYWdlIGJlY2F1c2UgdGhlIHNldHRpbmdzIGFyZSBtaXNzaW5nLicpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGF3YWl0IFVzZXJTdG9yYWdlLnNhdmVTZXR0aW5nc0ludG9TdG9yYWdlKCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGFzeW5jIHNhdmVTeW5jU2V0dGluZyhzeW5jOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGNvbnN0IG9iaiA9IHtzeW5jU2V0dGluZ3M6IHN5bmN9O1xuICAgICAgICBhd2FpdCB3cml0ZUxvY2FsU3RvcmFnZShvYmopO1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgYXdhaXQgd3JpdGVTeW5jU3RvcmFnZShvYmopO1xuICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICAgIGxvZ1dhcm4oJ1NldHRpbmdzIHN5bmNocm9uaXphdGlvbiB3YXMgZGlzYWJsZWQgZHVlIHRvIGVycm9yOicsIGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcik7XG4gICAgICAgICAgICBVc2VyU3RvcmFnZS5zZXQoe3N5bmNTZXR0aW5nczogZmFsc2V9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIHNhdmVTZXR0aW5nc0ludG9TdG9yYWdlID0gZGVib3VuY2UoU0FWRV9USU1FT1VULCBhc3luYyAoKSA9PiB7XG4gICAgICAgIGlmIChVc2VyU3RvcmFnZS5zYXZlU3RvcmFnZUJhcnJpZXIpIHtcbiAgICAgICAgICAgIGF3YWl0IFVzZXJTdG9yYWdlLnNhdmVTdG9yYWdlQmFycmllci5lbnRyeSgpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIFVzZXJTdG9yYWdlLnNhdmVTdG9yYWdlQmFycmllciA9IG5ldyBQcm9taXNlQmFycmllcigpO1xuXG4gICAgICAgIGNvbnN0IHNldHRpbmdzID0gVXNlclN0b3JhZ2Uuc2V0dGluZ3M7XG4gICAgICAgIGlmIChzZXR0aW5ncy5zeW5jU2V0dGluZ3MpIHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgYXdhaXQgd3JpdGVTeW5jU3RvcmFnZShzZXR0aW5ncyk7XG4gICAgICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICAgICAgICBsb2dXYXJuKCdTZXR0aW5ncyBzeW5jaHJvbml6YXRpb24gd2FzIGRpc2FibGVkIGR1ZSB0byBlcnJvcjonLCBjaHJvbWUucnVudGltZS5sYXN0RXJyb3IpO1xuICAgICAgICAgICAgICAgIFVzZXJTdG9yYWdlLnNldCh7c3luY1NldHRpbmdzOiBmYWxzZX0pO1xuICAgICAgICAgICAgICAgIGF3YWl0IFVzZXJTdG9yYWdlLnNhdmVTeW5jU2V0dGluZyhmYWxzZSk7XG4gICAgICAgICAgICAgICAgYXdhaXQgd3JpdGVMb2NhbFN0b3JhZ2Uoc2V0dGluZ3MpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgYXdhaXQgd3JpdGVMb2NhbFN0b3JhZ2Uoc2V0dGluZ3MpO1xuICAgICAgICB9XG5cbiAgICAgICAgVXNlclN0b3JhZ2Uuc2F2ZVN0b3JhZ2VCYXJyaWVyLnJlc29sdmUoKTtcbiAgICAgICAgVXNlclN0b3JhZ2Uuc2F2ZVN0b3JhZ2VCYXJyaWVyID0gbnVsbDtcbiAgICB9KTtcblxuICAgIHN0YXRpYyBzZXQoJHNldHRpbmdzOiBQYXJ0aWFsPFVzZXJTZXR0aW5ncz4pOiB2b2lkIHtcbiAgICAgICAgaWYgKCFVc2VyU3RvcmFnZS5zZXR0aW5ncykge1xuICAgICAgICAgICAgLy8gVGhpcyBwYXRoIGlzIG5ldmVyIHRha2VuIGJlY2F1c2UgRXh0ZW5zaW9uIGFsd2F5cyBjYWxscyBVc2VyU3RvcmFnZS5sb2FkU2V0dGluZ3MoKVxuICAgICAgICAgICAgLy8gYmVmb3JlIGNhbGxpbmcgVXNlclN0b3JhZ2Uuc2V0KCkuXG4gICAgICAgICAgICBsb2dXYXJuKCdDb3VsZCBub3QgbW9kaWZ5IHNldHRpbmdzIGJlY2F1c2UgdGhlIHNldHRpbmdzIGFyZSBtaXNzaW5nLicpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgZmlsdGVyU2l0ZUxpc3QgPSAoc2l0ZUxpc3Q6IHN0cmluZ1tdKSA9PiB7XG4gICAgICAgICAgICBpZiAoIUFycmF5LmlzQXJyYXkoc2l0ZUxpc3QpKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgbGlzdDogc3RyaW5nW10gPSBbXTtcbiAgICAgICAgICAgICAgICBmb3IgKGNvbnN0IGtleSBpbiAoc2l0ZUxpc3QgYXMgc3RyaW5nW10pKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGluZGV4ID0gTnVtYmVyKGtleSk7XG4gICAgICAgICAgICAgICAgICAgIGlmICghaXNOYU4oaW5kZXgpKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBsaXN0W2luZGV4XSA9IHNpdGVMaXN0W2tleV07XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgc2l0ZUxpc3QgPSBsaXN0O1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIHNpdGVMaXN0LmZpbHRlcigocGF0dGVybikgPT4ge1xuICAgICAgICAgICAgICAgIGxldCBpc09LID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgaXNVUkxNYXRjaGVkKCdodHRwczovL2dvb2dsZS5jb20vJywgcGF0dGVybik7XG4gICAgICAgICAgICAgICAgICAgIGlzVVJMTWF0Y2hlZCgnWzo6MV06MTMzNycsIHBhdHRlcm4pO1xuICAgICAgICAgICAgICAgICAgICBpc09LID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICAgICAgICAgICAgbG9nV2FybihgUGF0dGVybiBcIiR7cGF0dGVybn1cIiBleGNsdWRlZGApO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gaXNPSyAmJiBwYXR0ZXJuICE9PSAnLyc7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfTtcblxuICAgICAgICBjb25zdCB7ZW5hYmxlZEZvciwgZGlzYWJsZWRGb3J9ID0gJHNldHRpbmdzO1xuICAgICAgICBjb25zdCB1cGRhdGVkU2V0dGluZ3MgPSB7Li4uVXNlclN0b3JhZ2Uuc2V0dGluZ3MsIC4uLiRzZXR0aW5nc307XG4gICAgICAgIGlmIChlbmFibGVkRm9yKSB7XG4gICAgICAgICAgICB1cGRhdGVkU2V0dGluZ3MuZW5hYmxlZEZvciA9IGZpbHRlclNpdGVMaXN0KGVuYWJsZWRGb3IpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChkaXNhYmxlZEZvcikge1xuICAgICAgICAgICAgdXBkYXRlZFNldHRpbmdzLmRpc2FibGVkRm9yID0gZmlsdGVyU2l0ZUxpc3QoZGlzYWJsZWRGb3IpO1xuICAgICAgICB9XG5cbiAgICAgICAgVXNlclN0b3JhZ2Uuc2V0dGluZ3MgPSB1cGRhdGVkU2V0dGluZ3M7XG4gICAgfVxufVxuIiwiaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4vcGxhdGZvcm0nO1xuXG5hc3luYyBmdW5jdGlvbiBnZXRPS1Jlc3BvbnNlKHVybDogc3RyaW5nLCBtaW1lVHlwZT86IHN0cmluZywgb3JpZ2luPzogc3RyaW5nKTogUHJvbWlzZTxSZXNwb25zZT4ge1xuICAgIGNvbnN0IGNyZWRlbnRpYWxzID0gb3JpZ2luICYmIHVybC5zdGFydHNXaXRoKGAke29yaWdpbn0vYCkgPyB1bmRlZmluZWQgOiAnb21pdCc7XG4gICAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBmZXRjaChcbiAgICAgICAgdXJsLFxuICAgICAgICB7XG4gICAgICAgICAgICBjYWNoZTogJ2ZvcmNlLWNhY2hlJyxcbiAgICAgICAgICAgIGNyZWRlbnRpYWxzLFxuICAgICAgICAgICAgcmVmZXJyZXI6IG9yaWdpbixcbiAgICAgICAgfSxcbiAgICApO1xuXG4gICAgLy8gRmlyZWZveCBidWcsIGNvbnRlbnQgdHlwZSBpcyBcImFwcGxpY2F0aW9uL3gtdW5rbm93bi1jb250ZW50LXR5cGVcIlxuICAgIGlmIChpc0ZpcmVmb3ggJiYgbWltZVR5cGUgPT09ICd0ZXh0L2NzcycgJiYgdXJsLnN0YXJ0c1dpdGgoJ21vei1leHRlbnNpb246Ly8nKSAmJiB1cmwuZW5kc1dpdGgoJy5jc3MnKSkge1xuICAgICAgICByZXR1cm4gcmVzcG9uc2U7XG4gICAgfVxuXG4gICAgaWYgKG1pbWVUeXBlICYmICFyZXNwb25zZS5oZWFkZXJzLmdldCgnQ29udGVudC1UeXBlJykhLnN0YXJ0c1dpdGgobWltZVR5cGUpKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgTWltZSB0eXBlIG1pc21hdGNoIHdoZW4gbG9hZGluZyAke3VybH1gKTtcbiAgICB9XG5cbiAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgVW5hYmxlIHRvIGxvYWQgJHt1cmx9ICR7cmVzcG9uc2Uuc3RhdHVzfSAke3Jlc3BvbnNlLnN0YXR1c1RleHR9YCk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHJlc3BvbnNlO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZEFzRGF0YVVSTCh1cmw6IHN0cmluZywgbWltZVR5cGU/OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZ2V0T0tSZXNwb25zZSh1cmwsIG1pbWVUeXBlKTtcbiAgICByZXR1cm4gYXdhaXQgcmVhZFJlc3BvbnNlQXNEYXRhVVJMKHJlc3BvbnNlKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRBc0Jsb2IodXJsOiBzdHJpbmcsIG1pbWVUeXBlPzogc3RyaW5nKTogUHJvbWlzZTxCbG9iPiB7XG4gICAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBnZXRPS1Jlc3BvbnNlKHVybCwgbWltZVR5cGUpO1xuICAgIHJldHVybiBhd2FpdCByZXNwb25zZS5ibG9iKCk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkUmVzcG9uc2VBc0RhdGFVUkwocmVzcG9uc2U6IFJlc3BvbnNlKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICBjb25zdCBibG9iID0gYXdhaXQgcmVzcG9uc2UuYmxvYigpO1xuICAgIGNvbnN0IGRhdGFVUkwgPSBhd2FpdCAobmV3IFByb21pc2U8c3RyaW5nPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjb25zdCByZWFkZXIgPSBuZXcgRmlsZVJlYWRlcigpO1xuICAgICAgICByZWFkZXIub25sb2FkZW5kID0gKCkgPT4gcmVzb2x2ZShyZWFkZXIucmVzdWx0IGFzIHN0cmluZyk7XG4gICAgICAgIHJlYWRlci5yZWFkQXNEYXRhVVJMKGJsb2IpO1xuICAgIH0pKTtcbiAgICByZXR1cm4gZGF0YVVSTDtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRBc1RleHQodXJsOiBzdHJpbmcsIG1pbWVUeXBlPzogc3RyaW5nLCBvcmlnaW4/OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZ2V0T0tSZXNwb25zZSh1cmwsIG1pbWVUeXBlLCBvcmlnaW4pO1xuICAgIHJldHVybiBhd2FpdCByZXNwb25zZS50ZXh0KCk7XG59XG4iLCJpbXBvcnQge2xvYWRBc0RhdGFVUkwsIGxvYWRBc1RleHR9IGZyb20gJy4uLy4uL3V0aWxzL25ldHdvcmsnO1xuaW1wb3J0IHtpc1hNTEh0dHBSZXF1ZXN0U3VwcG9ydGVkLCBpc0ZldGNoU3VwcG9ydGVkfSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge2dldFN0cmluZ1NpemV9IGZyb20gJy4uLy4uL3V0aWxzL3RleHQnO1xuaW1wb3J0IHtnZXREdXJhdGlvbn0gZnJvbSAnLi4vLi4vdXRpbHMvdGltZSc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBSZXF1ZXN0UGFyYW1zIHtcbiAgICB1cmw6IHN0cmluZztcbiAgICB0aW1lb3V0PzogbnVtYmVyO1xufVxuXG50eXBlIEZpbGVMb2FkZXJSZXNwb25zZSA9IHtkYXRhOiBzdHJpbmc7IGVycm9yPzogRXJyb3J9IHwge2RhdGE/OiBzdHJpbmc7IGVycm9yOiBFcnJvcn07XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmlsZUxvYWRlciB7XG4gICAgZ2V0OiAoZmV0Y2hSZXF1ZXN0UGFyYW1ldGVyczogRmV0Y2hSZXF1ZXN0UGFyYW1ldGVycykgPT4gUHJvbWlzZTxGaWxlTG9hZGVyUmVzcG9uc2U+O1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZFRleHQocGFyYW1zOiBSZXF1ZXN0UGFyYW1zKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICBpZiAoaXNYTUxIdHRwUmVxdWVzdFN1cHBvcnRlZCkge1xuICAgICAgICAgICAgLy8gVXNlIFhNTEh0dHBSZXF1ZXN0IGlmIGl0IGlzIGF2YWlsYWJsZVxuICAgICAgICAgICAgY29uc3QgcmVxdWVzdCA9IG5ldyBYTUxIdHRwUmVxdWVzdCgpO1xuICAgICAgICAgICAgcmVxdWVzdC5vdmVycmlkZU1pbWVUeXBlKCd0ZXh0L3BsYWluJyk7XG4gICAgICAgICAgICByZXF1ZXN0Lm9wZW4oJ0dFVCcsIHBhcmFtcy51cmwsIHRydWUpO1xuICAgICAgICAgICAgcmVxdWVzdC5vbmxvYWQgPSAoKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKHJlcXVlc3Quc3RhdHVzID49IDIwMCAmJiByZXF1ZXN0LnN0YXR1cyA8IDMwMCkge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKHJlcXVlc3QucmVzcG9uc2VUZXh0KTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZWplY3QobmV3IEVycm9yKGAke3JlcXVlc3Quc3RhdHVzfTogJHtyZXF1ZXN0LnN0YXR1c1RleHR9YCkpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICByZXF1ZXN0Lm9uZXJyb3IgPSAoKSA9PiByZWplY3QobmV3IEVycm9yKGAke3JlcXVlc3Quc3RhdHVzfTogJHtyZXF1ZXN0LnN0YXR1c1RleHR9YCkpO1xuICAgICAgICAgICAgaWYgKHBhcmFtcy50aW1lb3V0KSB7XG4gICAgICAgICAgICAgICAgcmVxdWVzdC50aW1lb3V0ID0gcGFyYW1zLnRpbWVvdXQ7XG4gICAgICAgICAgICAgICAgcmVxdWVzdC5vbnRpbWVvdXQgPSAoKSA9PiByZWplY3QobmV3IEVycm9yKCdGaWxlIGxvYWRpbmcgc3RvcHBlZCBkdWUgdG8gdGltZW91dCcpKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlcXVlc3Quc2VuZCgpO1xuICAgICAgICB9IGVsc2UgaWYgKGlzRmV0Y2hTdXBwb3J0ZWQpIHtcbiAgICAgICAgICAgIC8vIFhNTEh0dHBSZXF1ZXN0IGlzIG5vdCBhdmFpbGFibGUgaW4gU2VydmljZSBXb3JrZXIgY29udGV4dHMgbGlrZVxuICAgICAgICAgICAgLy8gTWFuaWZlc3QgVjMgYmFja2dyb3VuZCBjb250ZXh0XG4gICAgICAgICAgICBsZXQgYWJvcnRDb250cm9sbGVyOiBBYm9ydENvbnRyb2xsZXI7XG4gICAgICAgICAgICBsZXQgc2lnbmFsOiBBYm9ydFNpZ25hbCB8IHVuZGVmaW5lZDtcbiAgICAgICAgICAgIGxldCB0aW1lZE91dCA9IGZhbHNlO1xuICAgICAgICAgICAgaWYgKHBhcmFtcy50aW1lb3V0KSB7XG4gICAgICAgICAgICAgICAgYWJvcnRDb250cm9sbGVyID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICAgICAgICAgICAgICAgIHNpZ25hbCA9IGFib3J0Q29udHJvbGxlci5zaWduYWw7XG4gICAgICAgICAgICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGFib3J0Q29udHJvbGxlci5hYm9ydCgpO1xuICAgICAgICAgICAgICAgICAgICB0aW1lZE91dCA9IHRydWU7XG4gICAgICAgICAgICAgICAgfSwgcGFyYW1zLnRpbWVvdXQpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBmZXRjaChwYXJhbXMudXJsLCB7c2lnbmFsfSlcbiAgICAgICAgICAgICAgICAudGhlbigocmVzcG9uc2UpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHJlc3BvbnNlLnN0YXR1cyA+PSAyMDAgJiYgKHJlc3BvbnNlLnN0YXR1cyA8IDMwMCkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlc29sdmUocmVzcG9uc2UudGV4dCgpKTtcbiAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlamVjdChuZXcgRXJyb3IoYCR7cmVzcG9uc2Uuc3RhdHVzfTogJHtyZXNwb25zZS5zdGF0dXNUZXh0fWApKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0pLmNhdGNoKChlcnJvcikgPT4ge1xuICAgICAgICAgICAgICAgICAgICBpZiAodGltZWRPdXQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0ZpbGUgbG9hZGluZyBzdG9wcGVkIGR1ZSB0byB0aW1lb3V0JykpO1xuICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcmVqZWN0KG5ldyBFcnJvcihgTmVpdGhlciBYTUxIdHRwUmVxdWVzdCBub3IgRmV0Y2ggQVBJIGFyZSBhY2Nlc3NpYmxlIWApKTtcbiAgICAgICAgfVxuICAgIH0pO1xufVxuXG5pbnRlcmZhY2UgQ2FjaGVSZWNvcmQge1xuICAgIGV4cGlyZXM6IG51bWJlcjtcbiAgICBzaXplOiBudW1iZXI7XG4gICAgdXJsOiBzdHJpbmc7XG4gICAgdmFsdWU6IHN0cmluZztcbn1cblxuY2xhc3MgTGltaXRlZENhY2hlU3RvcmFnZSB7XG4gICAgLy8gVE9ETzogcmVtb3ZlIHR5cGUgY2FzdCBhZnRlciBkZXBlbmRlbmN5IHVwZGF0ZVxuICAgIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IFFVT1RBX0JZVEVTID0gKCghX19URVNUX18gJiYgKG5hdmlnYXRvciBhcyBhbnkpLmRldmljZU1lbW9yeSkgfHwgNCkgKiAxNiAqIDEwMjQgKiAxMDI0O1xuICAgIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IFRUTCA9IGdldER1cmF0aW9uKHttaW51dGVzOiAxMH0pO1xuICAgIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IEFMQVJNX05BTUUgPSAnbmV0d29yayc7XG5cbiAgICBwcml2YXRlIGJ5dGVzSW5Vc2UgPSAwO1xuICAgIHByaXZhdGUgcmVjb3JkcyA9IG5ldyBNYXA8c3RyaW5nLCBDYWNoZVJlY29yZD4oKTtcbiAgICBwcml2YXRlIHN0YXRpYyBhbGFybUlzQWN0aXZlID0gZmFsc2U7XG5cbiAgICBjb25zdHJ1Y3RvcigpIHtcbiAgICAgICAgY2hyb21lLmFsYXJtcy5vbkFsYXJtLmFkZExpc3RlbmVyKGFzeW5jIChhbGFybSkgPT4ge1xuICAgICAgICAgICAgaWYgKGFsYXJtLm5hbWUgPT09IExpbWl0ZWRDYWNoZVN0b3JhZ2UuQUxBUk1fTkFNRSkge1xuICAgICAgICAgICAgICAgIC8vIFdlIHNjaGVkdWxlIG9ubHkgb25lLXRpbWUgYWxhcm1zLCBzbyBvbmNlIGl0IGdvZXMgb2ZmLFxuICAgICAgICAgICAgICAgIC8vIHRoZXJlIGFyZSBubyBtb3JlIGFsYXJtcyBzY2hlZHVsZWQuXG4gICAgICAgICAgICAgICAgTGltaXRlZENhY2hlU3RvcmFnZS5hbGFybUlzQWN0aXZlID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgdGhpcy5yZW1vdmVFeHBpcmVkUmVjb3JkcygpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBlbnN1cmVBbGFybUlzU2NoZWR1bGVkKCl7XG4gICAgICAgIGlmICghdGhpcy5hbGFybUlzQWN0aXZlKSB7XG4gICAgICAgICAgICBjaHJvbWUuYWxhcm1zLmNyZWF0ZShMaW1pdGVkQ2FjaGVTdG9yYWdlLkFMQVJNX05BTUUsIHtkZWxheUluTWludXRlczogMX0pO1xuICAgICAgICAgICAgdGhpcy5hbGFybUlzQWN0aXZlID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGhhcyh1cmw6IHN0cmluZykge1xuICAgICAgICByZXR1cm4gdGhpcy5yZWNvcmRzLmhhcyh1cmwpO1xuICAgIH1cblxuICAgIGdldCh1cmw6IHN0cmluZykge1xuICAgICAgICBpZiAodGhpcy5yZWNvcmRzLmhhcyh1cmwpKSB7XG4gICAgICAgICAgICBjb25zdCByZWNvcmQgPSB0aGlzLnJlY29yZHMuZ2V0KHVybCkhO1xuICAgICAgICAgICAgcmVjb3JkLmV4cGlyZXMgPSBEYXRlLm5vdygpICsgTGltaXRlZENhY2hlU3RvcmFnZS5UVEw7XG4gICAgICAgICAgICB0aGlzLnJlY29yZHMuZGVsZXRlKHVybCk7XG4gICAgICAgICAgICB0aGlzLnJlY29yZHMuc2V0KHVybCwgcmVjb3JkKTtcbiAgICAgICAgICAgIHJldHVybiByZWNvcmQudmFsdWU7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgc2V0KHVybDogc3RyaW5nLCB2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIExpbWl0ZWRDYWNoZVN0b3JhZ2UuZW5zdXJlQWxhcm1Jc1NjaGVkdWxlZCgpO1xuXG4gICAgICAgIGNvbnN0IHNpemUgPSBnZXRTdHJpbmdTaXplKHZhbHVlKTtcbiAgICAgICAgaWYgKHNpemUgPiBMaW1pdGVkQ2FjaGVTdG9yYWdlLlFVT1RBX0JZVEVTKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBmb3IgKGNvbnN0IFt1cmwsIHJlY29yZF0gb2YgdGhpcy5yZWNvcmRzKSB7XG4gICAgICAgICAgICBpZiAodGhpcy5ieXRlc0luVXNlICsgc2l6ZSA+IExpbWl0ZWRDYWNoZVN0b3JhZ2UuUVVPVEFfQllURVMpIHtcbiAgICAgICAgICAgICAgICB0aGlzLnJlY29yZHMuZGVsZXRlKHVybCk7XG4gICAgICAgICAgICAgICAgdGhpcy5ieXRlc0luVXNlIC09IHJlY29yZC5zaXplO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmICh0aGlzLnJlY29yZHMuc2l6ZSA9PT0gMCkge1xuICAgICAgICAgICAgdGhpcy5ieXRlc0luVXNlID0gMDtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IGV4cGlyZXMgPSBEYXRlLm5vdygpICsgTGltaXRlZENhY2hlU3RvcmFnZS5UVEw7XG4gICAgICAgIHRoaXMucmVjb3Jkcy5zZXQodXJsLCB7dXJsLCB2YWx1ZSwgc2l6ZSwgZXhwaXJlc30pO1xuICAgICAgICB0aGlzLmJ5dGVzSW5Vc2UgKz0gc2l6ZTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHJlbW92ZUV4cGlyZWRSZWNvcmRzKCkge1xuICAgICAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xuICAgICAgICBmb3IgKGNvbnN0IFt1cmwsIHJlY29yZF0gb2YgdGhpcy5yZWNvcmRzKSB7XG4gICAgICAgICAgICBpZiAocmVjb3JkLmV4cGlyZXMgPCBub3cpIHtcbiAgICAgICAgICAgICAgICB0aGlzLnJlY29yZHMuZGVsZXRlKHVybCk7XG4gICAgICAgICAgICAgICAgdGhpcy5ieXRlc0luVXNlIC09IHJlY29yZC5zaXplO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmICh0aGlzLnJlY29yZHMuc2l6ZSA9PT0gMCkge1xuICAgICAgICAgICAgdGhpcy5ieXRlc0luVXNlID0gMDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIExpbWl0ZWRDYWNoZVN0b3JhZ2UuZW5zdXJlQWxhcm1Jc1NjaGVkdWxlZCgpO1xuICAgICAgICB9XG4gICAgfVxufVxuXG5mdW5jdGlvbiBjcmVhdGVMaW1pdGVyKCkge1xuICAgIGNvbnN0IGxvYWRpbmdVcmxzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gICAgY29uc3QgYXdhaXRpbmdVcmxzID0gbmV3IE1hcDxzdHJpbmcsIFNldDwocmVzcG9uc2U6IEZpbGVMb2FkZXJSZXNwb25zZSkgPT4gdm9pZD4+KCk7XG5cbiAgICBmdW5jdGlvbiBsb2FkaW5nKHVybDogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IHJlc3VsdCA9IGxvYWRpbmdVcmxzLmhhcyh1cmwpO1xuICAgICAgICBsb2FkaW5nVXJscy5hZGQodXJsKTtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG5cbiAgICBhc3luYyBmdW5jdGlvbiB3YWl0KHVybDogc3RyaW5nKSB7XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxGaWxlTG9hZGVyUmVzcG9uc2U+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgICAgICBpZiAoIWF3YWl0aW5nVXJscy5oYXModXJsKSkge1xuICAgICAgICAgICAgICAgIGF3YWl0aW5nVXJscy5zZXQodXJsLCBuZXcgU2V0KCkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgYXdhaXRpbmdVcmxzLmdldCh1cmwpPy5hZGQocmVzb2x2ZSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGFzeW5jIGZ1bmN0aW9uIGxvYWRlZCh1cmw6IHN0cmluZywgZGF0YTogc3RyaW5nKSB7XG4gICAgICAgIGxvYWRpbmdVcmxzLmRlbGV0ZSh1cmwpO1xuICAgICAgICBpZiAoYXdhaXRpbmdVcmxzLmhhcyh1cmwpKSB7XG4gICAgICAgICAgICBjb25zdCByZXNwb25zZSA9IHtkYXRhfTtcbiAgICAgICAgICAgIGF3YWl0aW5nVXJscy5nZXQodXJsKSEuZm9yRWFjaCgoY2FsbGJhY2spID0+IGNhbGxiYWNrKHJlc3BvbnNlKSk7XG4gICAgICAgICAgICBhd2FpdGluZ1VybHMuZGVsZXRlKHVybCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBhc3luYyBmdW5jdGlvbiBmYWlsZWQodXJsOiBzdHJpbmcsIGVycm9yOiBFcnJvcikge1xuICAgICAgICBsb2FkaW5nVXJscy5kZWxldGUodXJsKTtcbiAgICAgICAgaWYgKGF3YWl0aW5nVXJscy5oYXModXJsKSkge1xuICAgICAgICAgICAgY29uc3QgcmVzcG9uc2UgPSB7ZXJyb3J9O1xuICAgICAgICAgICAgYXdhaXRpbmdVcmxzLmdldCh1cmwpIS5mb3JFYWNoKChjYWxsYmFjaykgPT4gY2FsbGJhY2socmVzcG9uc2UpKTtcbiAgICAgICAgICAgIGF3YWl0aW5nVXJscy5kZWxldGUodXJsKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiB7bG9hZGluZywgd2FpdCwgbG9hZGVkLCBmYWlsZWR9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEZldGNoUmVxdWVzdFBhcmFtZXRlcnMge1xuICAgIHVybDogc3RyaW5nO1xuICAgIHJlc3BvbnNlVHlwZTogJ2RhdGEtdXJsJyB8ICd0ZXh0JztcbiAgICBtaW1lVHlwZT86IHN0cmluZztcbiAgICBvcmlnaW4/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVGaWxlTG9hZGVyKCk6IEZpbGVMb2FkZXIge1xuICAgIGNvbnN0IGNhY2hlcyA9IHtcbiAgICAgICAgJ2RhdGEtdXJsJzogbmV3IExpbWl0ZWRDYWNoZVN0b3JhZ2UoKSxcbiAgICAgICAgJ3RleHQnOiBuZXcgTGltaXRlZENhY2hlU3RvcmFnZSgpLFxuICAgIH07XG5cbiAgICBjb25zdCBsb2FkZXJzID0ge1xuICAgICAgICAnZGF0YS11cmwnOiBsb2FkQXNEYXRhVVJMLFxuICAgICAgICAndGV4dCc6IGxvYWRBc1RleHQsXG4gICAgfTtcblxuICAgIGNvbnN0IGxpbWl0ZXJzID0ge1xuICAgICAgICAnZGF0YS11cmwnOiBjcmVhdGVMaW1pdGVyKCksXG4gICAgICAgICd0ZXh0JzogY3JlYXRlTGltaXRlcigpLFxuICAgIH07XG5cbiAgICBhc3luYyBmdW5jdGlvbiBnZXQoe3VybCwgcmVzcG9uc2VUeXBlLCBtaW1lVHlwZSwgb3JpZ2lufTogRmV0Y2hSZXF1ZXN0UGFyYW1ldGVycyk6IFByb21pc2U8RmlsZUxvYWRlclJlc3BvbnNlPiB7XG4gICAgICAgIGNvbnN0IGNhY2hlID0gY2FjaGVzW3Jlc3BvbnNlVHlwZV07XG4gICAgICAgIGNvbnN0IGxvYWQgPSBsb2FkZXJzW3Jlc3BvbnNlVHlwZV07XG4gICAgICAgIGNvbnN0IGxpbWl0ZXIgPSBsaW1pdGVyc1tyZXNwb25zZVR5cGVdO1xuICAgICAgICBpZiAoY2FjaGUuaGFzKHVybCkpIHtcbiAgICAgICAgICAgIGNvbnN0IGRhdGEgPSBjYWNoZS5nZXQodXJsKSE7XG4gICAgICAgICAgICByZXR1cm4ge2RhdGF9O1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKGxpbWl0ZXIubG9hZGluZyh1cmwpKSB7XG4gICAgICAgICAgICByZXR1cm4gbGltaXRlci53YWl0KHVybCk7XG4gICAgICAgIH1cblxuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGxvYWQodXJsLCBtaW1lVHlwZSwgb3JpZ2luKTtcbiAgICAgICAgICAgIGNhY2hlLnNldCh1cmwsIGRhdGEpO1xuICAgICAgICAgICAgbGltaXRlci5sb2FkZWQodXJsLCBkYXRhKTtcbiAgICAgICAgICAgIHJldHVybiB7ZGF0YX07XG4gICAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgICAgICBsaW1pdGVyLmZhaWxlZCh1cmwsIGVycm9yKTtcbiAgICAgICAgICAgIHJldHVybiB7ZXJyb3J9O1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHtnZXR9O1xufVxuIiwiaW1wb3J0IHtERUZBVUxUX0NPTE9SU0NIRU1FfSBmcm9tICcuLi9kZWZhdWx0cyc7XG5pbXBvcnQgdHlwZSB7SW52ZXJzaW9uRml4LCBTdGF0aWNUaGVtZSwgRHluYW1pY1RoZW1lRml4LCBEZXRlY3RvckhpbnR9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aW5kZXhTaXRlTGlzdENvbmZpZywgaW5kZXhTaXRlc0ZpeGVzQ29uZmlnLCBpc1VSTEluU2l0ZUxpc3R9IGZyb20gJy4uL2dlbmVyYXRvcnMvdXRpbHMvcGFyc2UnO1xuaW1wb3J0IHR5cGUge1NpdGVMaXN0SW5kZXgsIFNpdGVQcm9wc0luZGV4fSBmcm9tICcuLi9nZW5lcmF0b3JzL3V0aWxzL3BhcnNlJztcbmltcG9ydCB0eXBlIHtQYXJzZWRDb2xvclNjaGVtZUNvbmZpZ30gZnJvbSAnLi4vdXRpbHMvY29sb3JzY2hlbWUtcGFyc2VyJztcbmltcG9ydCB7cGFyc2VDb2xvclNjaGVtZUNvbmZpZ30gZnJvbSAnLi4vdXRpbHMvY29sb3JzY2hlbWUtcGFyc2VyJztcbmltcG9ydCB7Q09ORklHX1VSTF9CQVNFfSBmcm9tICcuLi91dGlscy9saW5rcyc7XG5pbXBvcnQge2dldER1cmF0aW9ufSBmcm9tICcuLi91dGlscy90aW1lJztcblxuaW1wb3J0IFVzZXJTdG9yYWdlIGZyb20gJy4vdXNlci1zdG9yYWdlJztcbmltcG9ydCB7bG9nV2Fybn0gZnJvbSAnLi91dGlscy9sb2cnO1xuaW1wb3J0IHtyZWFkVGV4dH0gZnJvbSAnLi91dGlscy9uZXR3b3JrJztcblxuY29uc3QgQ09ORklHX1VSTHMgPSB7XG4gICAgZGFya1NpdGVzOiB7XG4gICAgICAgIHJlbW90ZTogYCR7Q09ORklHX1VSTF9CQVNFfS9kYXJrLXNpdGVzLmNvbmZpZ2AsXG4gICAgICAgIGxvY2FsOiAnLi4vY29uZmlnL2Rhcmstc2l0ZXMuY29uZmlnJyxcbiAgICB9LFxuICAgIGR5bmFtaWNUaGVtZUZpeGVzOiB7XG4gICAgICAgIHJlbW90ZTogYCR7Q09ORklHX1VSTF9CQVNFfS9keW5hbWljLXRoZW1lLWZpeGVzLmNvbmZpZ2AsXG4gICAgICAgIGxvY2FsOiAnLi4vY29uZmlnL2R5bmFtaWMtdGhlbWUtZml4ZXMuY29uZmlnJyxcbiAgICB9LFxuICAgIGludmVyc2lvbkZpeGVzOiB7XG4gICAgICAgIHJlbW90ZTogYCR7Q09ORklHX1VSTF9CQVNFfS9pbnZlcnNpb24tZml4ZXMuY29uZmlnYCxcbiAgICAgICAgbG9jYWw6ICcuLi9jb25maWcvaW52ZXJzaW9uLWZpeGVzLmNvbmZpZycsXG4gICAgfSxcbiAgICBzdGF0aWNUaGVtZXM6IHtcbiAgICAgICAgcmVtb3RlOiBgJHtDT05GSUdfVVJMX0JBU0V9L3N0YXRpYy10aGVtZXMuY29uZmlnYCxcbiAgICAgICAgbG9jYWw6ICcuLi9jb25maWcvc3RhdGljLXRoZW1lcy5jb25maWcnLFxuICAgIH0sXG4gICAgY29sb3JTY2hlbWVzOiB7XG4gICAgICAgIHJlbW90ZTogYCR7Q09ORklHX1VSTF9CQVNFfS9jb2xvci1zY2hlbWVzLmRyY29uZmAsXG4gICAgICAgIGxvY2FsOiAnLi4vY29uZmlnL2NvbG9yLXNjaGVtZXMuZHJjb25mJyxcbiAgICB9LFxuICAgIGRldGVjdG9ySGludHM6IHtcbiAgICAgICAgcmVtb3RlOiBgJHtDT05GSUdfVVJMX0JBU0V9L2RldGVjdG9yLWhpbnRzLmNvbmZpZ2AsXG4gICAgICAgIGxvY2FsOiAnLi4vY29uZmlnL2RldGVjdG9yLWhpbnRzLmNvbmZpZycsXG4gICAgfSxcbn07XG5cbmNvbnN0IFJFTU9URV9USU1FT1VUX01TID0gZ2V0RHVyYXRpb24oe3NlY29uZHM6IDEwfSk7XG5cbmludGVyZmFjZSBMb2NhbENvbmZpZyB7XG4gICAgbG9jYWw6IGJvb2xlYW47XG59XG5cbmludGVyZmFjZSBDb25maWcgZXh0ZW5kcyBMb2NhbENvbmZpZyB7XG4gICAgbmFtZT86IHN0cmluZztcbiAgICBsb2NhbDogYm9vbGVhbjtcbiAgICBsb2NhbFVSTDogc3RyaW5nO1xuICAgIHJlbW90ZVVSTD86IHN0cmluZztcbn1cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ29uZmlnTWFuYWdlciB7XG4gICAgcHJpdmF0ZSBzdGF0aWMgREFSS19TSVRFU19JTkRFWDogU2l0ZUxpc3RJbmRleCB8IG51bGw7XG4gICAgc3RhdGljIERFVEVDVE9SX0hJTlRTX0lOREVYOiBTaXRlUHJvcHNJbmRleDxEZXRlY3RvckhpbnQ+IHwgbnVsbDtcbiAgICBzdGF0aWMgREVURUNUT1JfSElOVFNfUkFXOiBzdHJpbmcgfCBudWxsO1xuICAgIHN0YXRpYyBEWU5BTUlDX1RIRU1FX0ZJWEVTX0lOREVYOiBTaXRlUHJvcHNJbmRleDxEeW5hbWljVGhlbWVGaXg+IHwgbnVsbDtcbiAgICBzdGF0aWMgRFlOQU1JQ19USEVNRV9GSVhFU19SQVc6IHN0cmluZyB8IG51bGw7XG4gICAgc3RhdGljIElOVkVSU0lPTl9GSVhFU19JTkRFWDogU2l0ZVByb3BzSW5kZXg8SW52ZXJzaW9uRml4PiB8IG51bGw7XG4gICAgc3RhdGljIElOVkVSU0lPTl9GSVhFU19SQVc6IHN0cmluZyB8IG51bGw7XG4gICAgc3RhdGljIFNUQVRJQ19USEVNRVNfSU5ERVg6IFNpdGVQcm9wc0luZGV4PFN0YXRpY1RoZW1lPiB8IG51bGw7XG4gICAgc3RhdGljIFNUQVRJQ19USEVNRVNfUkFXOiBzdHJpbmcgfCBudWxsO1xuICAgIHN0YXRpYyBDT0xPUl9TQ0hFTUVTX1JBVzogUGFyc2VkQ29sb3JTY2hlbWVDb25maWcgfCBudWxsO1xuXG4gICAgc3RhdGljIHJhdyA9IHtcbiAgICAgICAgZGFya1NpdGVzOiBudWxsIGFzIHN0cmluZyB8IG51bGwsXG4gICAgICAgIGRldGVjdG9ySGludHM6IG51bGwgYXMgc3RyaW5nIHwgbnVsbCxcbiAgICAgICAgZHluYW1pY1RoZW1lRml4ZXM6IG51bGwgYXMgc3RyaW5nIHwgbnVsbCxcbiAgICAgICAgaW52ZXJzaW9uRml4ZXM6IG51bGwgYXMgc3RyaW5nIHwgbnVsbCxcbiAgICAgICAgc3RhdGljVGhlbWVzOiBudWxsIGFzIHN0cmluZyB8IG51bGwsXG4gICAgICAgIGNvbG9yU2NoZW1lczogbnVsbCBhcyBzdHJpbmcgfCBudWxsLFxuICAgIH07XG5cbiAgICBzdGF0aWMgb3ZlcnJpZGVzID0ge1xuICAgICAgICBkYXJrU2l0ZXM6IG51bGwgYXMgc3RyaW5nIHwgbnVsbCxcbiAgICAgICAgZGV0ZWN0b3JIaW50czogbnVsbCBhcyBzdHJpbmcgfCBudWxsLFxuICAgICAgICBkeW5hbWljVGhlbWVGaXhlczogbnVsbCBhcyBzdHJpbmcgfCBudWxsLFxuICAgICAgICBpbnZlcnNpb25GaXhlczogbnVsbCBhcyBzdHJpbmcgfCBudWxsLFxuICAgICAgICBzdGF0aWNUaGVtZXM6IG51bGwgYXMgc3RyaW5nIHwgbnVsbCxcbiAgICB9O1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZENvbmZpZyh7XG4gICAgICAgIG5hbWUsXG4gICAgICAgIGxvY2FsLFxuICAgICAgICBsb2NhbFVSTCxcbiAgICAgICAgcmVtb3RlVVJMLFxuICAgIH06IENvbmZpZykge1xuICAgICAgICBsZXQgJGNvbmZpZzogc3RyaW5nO1xuICAgICAgICBjb25zdCBsb2FkTG9jYWwgPSBhc3luYyAoKSA9PiBhd2FpdCByZWFkVGV4dCh7dXJsOiBsb2NhbFVSTH0pO1xuICAgICAgICBpZiAobG9jYWwpIHtcbiAgICAgICAgICAgICRjb25maWcgPSBhd2FpdCBsb2FkTG9jYWwoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgJGNvbmZpZyA9IGF3YWl0IHJlYWRUZXh0KHtcbiAgICAgICAgICAgICAgICAgICAgdXJsOiBgJHtyZW1vdGVVUkx9P25vY2FjaGU9JHtEYXRlLm5vdygpfWAsXG4gICAgICAgICAgICAgICAgICAgIHRpbWVvdXQ6IFJFTU9URV9USU1FT1VUX01TLFxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcihgJHtuYW1lfSByZW1vdGUgbG9hZCBlcnJvcmAsIGVycik7XG4gICAgICAgICAgICAgICAgJGNvbmZpZyA9IGF3YWl0IGxvYWRMb2NhbCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiAkY29uZmlnO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGxvYWRDb2xvclNjaGVtZXMoe2xvY2FsfTogTG9jYWxDb25maWcpIHtcbiAgICAgICAgY29uc3QgJGNvbmZpZyA9IGF3YWl0IENvbmZpZ01hbmFnZXIubG9hZENvbmZpZyh7XG4gICAgICAgICAgICBuYW1lOiAnQ29sb3IgU2NoZW1lcycsXG4gICAgICAgICAgICBsb2NhbCxcbiAgICAgICAgICAgIGxvY2FsVVJMOiBDT05GSUdfVVJMcy5jb2xvclNjaGVtZXMubG9jYWwsXG4gICAgICAgICAgICByZW1vdGVVUkw6IENPTkZJR19VUkxzLmNvbG9yU2NoZW1lcy5yZW1vdGUsXG4gICAgICAgIH0pO1xuICAgICAgICBDb25maWdNYW5hZ2VyLnJhdy5jb2xvclNjaGVtZXMgPSAkY29uZmlnO1xuICAgICAgICBDb25maWdNYW5hZ2VyLmhhbmRsZUNvbG9yU2NoZW1lcygpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGxvYWREYXJrU2l0ZXMoe2xvY2FsfTogTG9jYWxDb25maWcpIHtcbiAgICAgICAgY29uc3Qgc2l0ZXMgPSBhd2FpdCBDb25maWdNYW5hZ2VyLmxvYWRDb25maWcoe1xuICAgICAgICAgICAgbmFtZTogJ0RhcmsgU2l0ZXMnLFxuICAgICAgICAgICAgbG9jYWwsXG4gICAgICAgICAgICBsb2NhbFVSTDogQ09ORklHX1VSTHMuZGFya1NpdGVzLmxvY2FsLFxuICAgICAgICAgICAgcmVtb3RlVVJMOiBDT05GSUdfVVJMcy5kYXJrU2l0ZXMucmVtb3RlLFxuICAgICAgICB9KTtcbiAgICAgICAgQ29uZmlnTWFuYWdlci5yYXcuZGFya1NpdGVzID0gc2l0ZXM7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuaGFuZGxlRGFya1NpdGVzKCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZERldGVjdG9ySGludHMoe2xvY2FsfTogTG9jYWxDb25maWcpIHtcbiAgICAgICAgY29uc3QgJGNvbmZpZyA9IGF3YWl0IENvbmZpZ01hbmFnZXIubG9hZENvbmZpZyh7XG4gICAgICAgICAgICBuYW1lOiAnRGV0ZWN0b3IgSGludHMnLFxuICAgICAgICAgICAgbG9jYWwsXG4gICAgICAgICAgICBsb2NhbFVSTDogQ09ORklHX1VSTHMuZGV0ZWN0b3JIaW50cy5sb2NhbCxcbiAgICAgICAgICAgIHJlbW90ZVVSTDogQ09ORklHX1VSTHMuZGV0ZWN0b3JIaW50cy5yZW1vdGUsXG4gICAgICAgIH0pO1xuICAgICAgICBDb25maWdNYW5hZ2VyLnJhdy5kZXRlY3RvckhpbnRzID0gJGNvbmZpZztcbiAgICAgICAgQ29uZmlnTWFuYWdlci5oYW5kbGVEZXRlY3RvckhpbnRzKCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZER5bmFtaWNUaGVtZUZpeGVzKHtsb2NhbH06IExvY2FsQ29uZmlnKSB7XG4gICAgICAgIGNvbnN0IGZpeGVzID0gYXdhaXQgQ29uZmlnTWFuYWdlci5sb2FkQ29uZmlnKHtcbiAgICAgICAgICAgIG5hbWU6ICdEeW5hbWljIFRoZW1lIEZpeGVzJyxcbiAgICAgICAgICAgIGxvY2FsLFxuICAgICAgICAgICAgbG9jYWxVUkw6IENPTkZJR19VUkxzLmR5bmFtaWNUaGVtZUZpeGVzLmxvY2FsLFxuICAgICAgICAgICAgcmVtb3RlVVJMOiBDT05GSUdfVVJMcy5keW5hbWljVGhlbWVGaXhlcy5yZW1vdGUsXG4gICAgICAgIH0pO1xuICAgICAgICBDb25maWdNYW5hZ2VyLnJhdy5keW5hbWljVGhlbWVGaXhlcyA9IGZpeGVzO1xuICAgICAgICBDb25maWdNYW5hZ2VyLmhhbmRsZUR5bmFtaWNUaGVtZUZpeGVzKCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZEludmVyc2lvbkZpeGVzKHtsb2NhbH06IExvY2FsQ29uZmlnKSB7XG4gICAgICAgIGNvbnN0IGZpeGVzID0gYXdhaXQgQ29uZmlnTWFuYWdlci5sb2FkQ29uZmlnKHtcbiAgICAgICAgICAgIG5hbWU6ICdJbnZlcnNpb24gRml4ZXMnLFxuICAgICAgICAgICAgbG9jYWwsXG4gICAgICAgICAgICBsb2NhbFVSTDogQ09ORklHX1VSTHMuaW52ZXJzaW9uRml4ZXMubG9jYWwsXG4gICAgICAgICAgICByZW1vdGVVUkw6IENPTkZJR19VUkxzLmludmVyc2lvbkZpeGVzLnJlbW90ZSxcbiAgICAgICAgfSk7XG4gICAgICAgIENvbmZpZ01hbmFnZXIucmF3LmludmVyc2lvbkZpeGVzID0gZml4ZXM7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuaGFuZGxlSW52ZXJzaW9uRml4ZXMoKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBsb2FkU3RhdGljVGhlbWVzKHtsb2NhbH06IExvY2FsQ29uZmlnKSB7XG4gICAgICAgIGNvbnN0IHRoZW1lcyA9IGF3YWl0IENvbmZpZ01hbmFnZXIubG9hZENvbmZpZyh7XG4gICAgICAgICAgICBuYW1lOiAnU3RhdGljIFRoZW1lcycsXG4gICAgICAgICAgICBsb2NhbCxcbiAgICAgICAgICAgIGxvY2FsVVJMOiBDT05GSUdfVVJMcy5zdGF0aWNUaGVtZXMubG9jYWwsXG4gICAgICAgICAgICByZW1vdGVVUkw6IENPTkZJR19VUkxzLnN0YXRpY1RoZW1lcy5yZW1vdGUsXG4gICAgICAgIH0pO1xuICAgICAgICBDb25maWdNYW5hZ2VyLnJhdy5zdGF0aWNUaGVtZXMgPSB0aGVtZXM7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuaGFuZGxlU3RhdGljVGhlbWVzKCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGFzeW5jIGxvYWQoY29uZmlnPzogTG9jYWxDb25maWcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKCFjb25maWcpIHtcbiAgICAgICAgICAgIGF3YWl0IFVzZXJTdG9yYWdlLmxvYWRTZXR0aW5ncygpO1xuICAgICAgICAgICAgY29uZmlnID0ge1xuICAgICAgICAgICAgICAgIGxvY2FsOiAhVXNlclN0b3JhZ2Uuc2V0dGluZ3Muc3luY1NpdGVzRml4ZXMsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9XG5cbiAgICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5sb2FkQ29sb3JTY2hlbWVzKGNvbmZpZyksXG4gICAgICAgICAgICBDb25maWdNYW5hZ2VyLmxvYWREYXJrU2l0ZXMoY29uZmlnKSxcbiAgICAgICAgICAgIENvbmZpZ01hbmFnZXIubG9hZERldGVjdG9ySGludHMoY29uZmlnKSxcbiAgICAgICAgICAgIENvbmZpZ01hbmFnZXIubG9hZER5bmFtaWNUaGVtZUZpeGVzKGNvbmZpZyksXG4gICAgICAgICAgICBDb25maWdNYW5hZ2VyLmxvYWRJbnZlcnNpb25GaXhlcyhjb25maWcpLFxuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5sb2FkU3RhdGljVGhlbWVzKGNvbmZpZyksXG4gICAgICAgIF0pLmNhdGNoKChlcnIpID0+IGNvbnNvbGUuZXJyb3IoJ0ZhdGFsaXR5JywgZXJyKSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgaGFuZGxlQ29sb3JTY2hlbWVzKCk6IHZvaWQge1xuICAgICAgICBjb25zdCAkY29uZmlnID0gQ29uZmlnTWFuYWdlci5yYXcuY29sb3JTY2hlbWVzO1xuICAgICAgICBjb25zdCB7cmVzdWx0LCBlcnJvcn0gPSBwYXJzZUNvbG9yU2NoZW1lQ29uZmlnKCRjb25maWcgfHwgJycpO1xuICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgIGxvZ1dhcm4oYENvbG9yIFNjaGVtZXMgcGFyc2UgZXJyb3IsIGRlZmF1bHRpbmcgdG8gZmFsbGJhY2suICR7ZXJyb3J9LmApO1xuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5DT0xPUl9TQ0hFTUVTX1JBVyA9IERFRkFVTFRfQ09MT1JTQ0hFTUU7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgQ29uZmlnTWFuYWdlci5DT0xPUl9TQ0hFTUVTX1JBVyA9IHJlc3VsdDtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBoYW5kbGVEYXJrU2l0ZXMoKTogdm9pZCB7XG4gICAgICAgIGNvbnN0ICRzaXRlcyA9IENvbmZpZ01hbmFnZXIub3ZlcnJpZGVzLmRhcmtTaXRlcyB8fCBDb25maWdNYW5hZ2VyLnJhdy5kYXJrU2l0ZXM7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuREFSS19TSVRFU19JTkRFWCA9IGluZGV4U2l0ZUxpc3RDb25maWcoJHNpdGVzIHx8ICcnKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBoYW5kbGVEZXRlY3RvckhpbnRzKCk6IHZvaWQge1xuICAgICAgICBjb25zdCAkaGludHMgPSBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5kZXRlY3RvckhpbnRzIHx8IENvbmZpZ01hbmFnZXIucmF3LmRldGVjdG9ySGludHMgfHwgJyc7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuREVURUNUT1JfSElOVFNfSU5ERVggPSBpbmRleFNpdGVzRml4ZXNDb25maWc8RGV0ZWN0b3JIaW50PigkaGludHMpO1xuICAgICAgICBDb25maWdNYW5hZ2VyLkRFVEVDVE9SX0hJTlRTX1JBVyA9ICRoaW50cztcbiAgICB9XG5cbiAgICBzdGF0aWMgaGFuZGxlRHluYW1pY1RoZW1lRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIGNvbnN0ICRmaXhlcyA9IENvbmZpZ01hbmFnZXIub3ZlcnJpZGVzLmR5bmFtaWNUaGVtZUZpeGVzIHx8IENvbmZpZ01hbmFnZXIucmF3LmR5bmFtaWNUaGVtZUZpeGVzIHx8ICcnO1xuICAgICAgICBDb25maWdNYW5hZ2VyLkRZTkFNSUNfVEhFTUVfRklYRVNfSU5ERVggPSBpbmRleFNpdGVzRml4ZXNDb25maWc8RHluYW1pY1RoZW1lRml4PigkZml4ZXMpO1xuICAgICAgICBDb25maWdNYW5hZ2VyLkRZTkFNSUNfVEhFTUVfRklYRVNfUkFXID0gJGZpeGVzO1xuICAgIH1cblxuICAgIHN0YXRpYyBoYW5kbGVJbnZlcnNpb25GaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY29uc3QgJGZpeGVzID0gQ29uZmlnTWFuYWdlci5vdmVycmlkZXMuaW52ZXJzaW9uRml4ZXMgfHwgQ29uZmlnTWFuYWdlci5yYXcuaW52ZXJzaW9uRml4ZXMgfHwgJyc7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuSU5WRVJTSU9OX0ZJWEVTX0lOREVYID0gaW5kZXhTaXRlc0ZpeGVzQ29uZmlnPEludmVyc2lvbkZpeD4oJGZpeGVzKTtcbiAgICAgICAgQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfUkFXID0gJGZpeGVzO1xuICAgIH1cblxuICAgIHN0YXRpYyBoYW5kbGVTdGF0aWNUaGVtZXMoKTogdm9pZCB7XG4gICAgICAgIGNvbnN0ICR0aGVtZXMgPSBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5zdGF0aWNUaGVtZXMgfHwgQ29uZmlnTWFuYWdlci5yYXcuc3RhdGljVGhlbWVzIHx8ICcnO1xuICAgICAgICBDb25maWdNYW5hZ2VyLlNUQVRJQ19USEVNRVNfSU5ERVggPSBpbmRleFNpdGVzRml4ZXNDb25maWc8U3RhdGljVGhlbWU+KCR0aGVtZXMpO1xuICAgICAgICBDb25maWdNYW5hZ2VyLlNUQVRJQ19USEVNRVNfUkFXID0gJHRoZW1lcztcbiAgICB9XG5cbiAgICBzdGF0aWMgaXNVUkxJbkRhcmtMaXN0KHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgICAgIHJldHVybiBpc1VSTEluU2l0ZUxpc3QodXJsLCBDb25maWdNYW5hZ2VyLkRBUktfU0lURVNfSU5ERVgpO1xuICAgIH1cbn1cbiIsImltcG9ydCB7cGFyc2VJbnZlcnNpb25GaXhlcywgZm9ybWF0SW52ZXJzaW9uRml4ZXN9IGZyb20gJy4uL2dlbmVyYXRvcnMvY3NzLWZpbHRlcic7XG5pbXBvcnQge3BhcnNlRHluYW1pY1RoZW1lRml4ZXMsIGZvcm1hdER5bmFtaWNUaGVtZUZpeGVzfSBmcm9tICcuLi9nZW5lcmF0b3JzL2R5bmFtaWMtdGhlbWUnO1xuaW1wb3J0IHtwYXJzZVN0YXRpY1RoZW1lcywgZm9ybWF0U3RhdGljVGhlbWVzfSBmcm9tICcuLi9nZW5lcmF0b3JzL3N0YXRpYy10aGVtZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5pbXBvcnQgQ29uZmlnTWFuYWdlciBmcm9tICcuL2NvbmZpZy1tYW5hZ2VyJztcbmltcG9ydCB7bG9nSW5mb30gZnJvbSAnLi91dGlscy9sb2cnO1xuXG4vLyBUT0RPKGJlcnNoYW5za2l5KTogQWRkIHN1cHBvcnQgZm9yIHJlYWRzL3dyaXRlcyBvZiBtdWx0aXBsZSBrZXlzIGF0IG9uY2UgZm9yIHBlcmZvcm1hbmNlLlxuLy8gVE9ETyhiZXJzaGFuc2tpeSk6IFBvcHVwIFVJIGhlZWRzIG9ubHkgaGFzQ3VzdG9tKkZpeGVzKCkgYW5kIG5vdGhpbmcgZWxzZS4gQ29uc2lkZXIgc3RvcmluZyB0aGF0IGRhdGEgc2VwYXJhdGVseS5cbmludGVyZmFjZSBEZXZUb29sc1N0b3JhZ2Uge1xuICAgIGdldChrZXk6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG4gICAgc2V0KGtleTogc3RyaW5nLCB2YWx1ZTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gICAgcmVtb3ZlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gICAgaGFzKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB8IGJvb2xlYW47XG59XG5cbmNsYXNzIFBlcnNpc3RlbnRTdG9yYWdlV3JhcHBlciBpbXBsZW1lbnRzIERldlRvb2xzU3RvcmFnZSB7XG4gICAgLy8gQ2FjaGUgaW5mb3JtYXRpb24gd2l0aGluIGJhY2tncm91bmQgY29udGV4dCBmb3IgZnV0dXJlIHVzZSB3aXRob3V0IHdhaXRpbmcuXG4gICAgcHJpdmF0ZSBjYWNoZToge1trZXk6IHN0cmluZ106IHN0cmluZyB8IG51bGx9ID0ge307XG5cbiAgICBhc3luYyBnZXQoa2V5OiBzdHJpbmcpIHtcbiAgICAgICAgaWYgKGtleSBpbiB0aGlzLmNhY2hlKSB7XG4gICAgICAgICAgICByZXR1cm4gdGhpcy5jYWNoZVtrZXldO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxzdHJpbmcgfCBudWxsPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICAgICAgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KGtleSwgKHJlc3VsdCkgPT4ge1xuICAgICAgICAgICAgICAgIC8vIElmIGNhY2hlIHJlY2VpdmVkIGEgbmV3IHZhbHVlIChmcm9tIGNhbGwgdG8gc2V0KCkpXG4gICAgICAgICAgICAgICAgLy8gYmVmb3JlIHdlIHJldHJpZXZlZCB0aGUgb2xkIHZhbHVlIGZyb20gc3RvcmFnZSxcbiAgICAgICAgICAgICAgICAvLyByZXR1cm4gdGhlIG5ldyB2YWx1ZS5cbiAgICAgICAgICAgICAgICBpZiAoa2V5IGluIHRoaXMuY2FjaGUpIHtcbiAgICAgICAgICAgICAgICAgICAgbG9nSW5mbyhgS2V5ICR7a2V5fSB3YXMgd3JpdHRlbiB0byBkdXJpbmcgcmVhZCBvcGVyYXRpb24uYCk7XG4gICAgICAgICAgICAgICAgICAgIHJlc29sdmUodGhpcy5jYWNoZVtrZXldKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIGlmIChjaHJvbWUucnVudGltZS5sYXN0RXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcignRmFpbGVkIHRvIHF1ZXJ5IERldlRvb2xzIGRhdGEnLCBjaHJvbWUucnVudGltZS5sYXN0RXJyb3IpO1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKG51bGwpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgdGhpcy5jYWNoZVtrZXldID0gcmVzdWx0W2tleV07XG4gICAgICAgICAgICAgICAgcmVzb2x2ZShyZXN1bHRba2V5XSk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgc2V0KGtleTogc3RyaW5nLCB2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIHRoaXMuY2FjaGVba2V5XSA9IHZhbHVlO1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUpID0+IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7W2tleV06IHZhbHVlfSwgKCkgPT4ge1xuICAgICAgICAgICAgaWYgKGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcikge1xuICAgICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0ZhaWxlZCB0byB3cml0ZSBEZXZUb29scyBkYXRhJywgY2hyb21lLnJ1bnRpbWUubGFzdEVycm9yKTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmVzb2x2ZSgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KSk7XG4gICAgfVxuXG4gICAgYXN5bmMgcmVtb3ZlKGtleTogc3RyaW5nKSB7XG4gICAgICAgIHRoaXMuY2FjaGVba2V5XSA9IG51bGw7XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4gY2hyb21lLnN0b3JhZ2UubG9jYWwucmVtb3ZlKGtleSwgKCkgPT4ge1xuICAgICAgICAgICAgaWYgKGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcikge1xuICAgICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0ZhaWxlZCB0byBkZWxldGUgRGV2VG9vbHMgZGF0YScsIGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcik7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIHJlc29sdmUoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSkpO1xuICAgIH1cblxuICAgIGFzeW5jIGhhcyhrZXk6IHN0cmluZykge1xuICAgICAgICByZXR1cm4gQm9vbGVhbihhd2FpdCB0aGlzLmdldChrZXkpKTtcbiAgICB9XG59XG5cbmNsYXNzIFRlbXBTdG9yYWdlIGltcGxlbWVudHMgRGV2VG9vbHNTdG9yYWdlIHtcbiAgICBwcml2YXRlIG1hcCA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cbiAgICBhc3luYyBnZXQoa2V5OiBzdHJpbmcpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMubWFwLmdldChrZXkpIHx8IG51bGw7XG4gICAgfVxuXG4gICAgc2V0KGtleTogc3RyaW5nLCB2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIHRoaXMubWFwLnNldChrZXksIHZhbHVlKTtcbiAgICB9XG5cbiAgICByZW1vdmUoa2V5OiBzdHJpbmcpIHtcbiAgICAgICAgdGhpcy5tYXAuZGVsZXRlKGtleSk7XG4gICAgfVxuXG4gICAgYXN5bmMgaGFzKGtleTogc3RyaW5nKSB7XG4gICAgICAgIHJldHVybiB0aGlzLm1hcC5oYXMoa2V5KTtcbiAgICB9XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIERldlRvb2xzIHtcbiAgICBwcml2YXRlIHN0YXRpYyBvbkNoYW5nZTogKCkgPT4gdm9pZDtcbiAgICBwcml2YXRlIHN0YXRpYyBzdG9yZTogRGV2VG9vbHNTdG9yYWdlO1xuXG4gICAgc3RhdGljIGluaXQob25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAgICAgLy8gRmlyZWZveCBkb24ndCBzZWVtIHRvIGxpa2UgdXNpbmcgc3RvcmFnZS5sb2NhbCB0byBzdG9yZSBiaWcgZGF0YSBvbiB0aGUgYmFja2dyb3VuZC1leHRlbnNpb24uXG4gICAgICAgIC8vIERpc2FibGluZyBpdCBmb3Igbm93IGFuZCBkZWZhdWx0aW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlLlxuICAgICAgICBpZiAoIWlzRmlyZWZveCAmJiB0eXBlb2YgY2hyb21lLnN0b3JhZ2UubG9jYWwgIT09ICd1bmRlZmluZWQnICYmIGNocm9tZS5zdG9yYWdlLmxvY2FsICE9PSBudWxsKSB7XG4gICAgICAgICAgICBEZXZUb29scy5zdG9yZSA9IG5ldyBQZXJzaXN0ZW50U3RvcmFnZVdyYXBwZXIoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIERldlRvb2xzLnN0b3JlID0gbmV3IFRlbXBTdG9yYWdlKCk7XG4gICAgICAgIH1cbiAgICAgICAgRGV2VG9vbHMubG9hZENvbmZpZ092ZXJyaWRlcygpO1xuICAgICAgICBEZXZUb29scy5vbkNoYW5nZSA9IG9uQ2hhbmdlO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIEtFWV9EWU5BTUlDID0gJ2Rldl9keW5hbWljX3RoZW1lX2ZpeGVzJztcbiAgICBwcml2YXRlIHN0YXRpYyBLRVlfRklMVEVSID0gJ2Rldl9pbnZlcnNpb25fZml4ZXMnO1xuICAgIHByaXZhdGUgc3RhdGljIEtFWV9TVEFUSUMgPSAnZGV2X3N0YXRpY190aGVtZXMnO1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZENvbmZpZ092ZXJyaWRlcygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgY29uc3QgW1xuICAgICAgICAgICAgZHluYW1pY1RoZW1lRml4ZXMsXG4gICAgICAgICAgICBpbnZlcnNpb25GaXhlcyxcbiAgICAgICAgICAgIHN0YXRpY1RoZW1lcyxcbiAgICAgICAgXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgICAgIERldlRvb2xzLmdldFNhdmVkRHluYW1pY1RoZW1lRml4ZXMoKSxcbiAgICAgICAgICAgIERldlRvb2xzLmdldFNhdmVkSW52ZXJzaW9uRml4ZXMoKSxcbiAgICAgICAgICAgIERldlRvb2xzLmdldFNhdmVkU3RhdGljVGhlbWVzKCksXG4gICAgICAgIF0pO1xuICAgICAgICBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5keW5hbWljVGhlbWVGaXhlcyA9IGR5bmFtaWNUaGVtZUZpeGVzIHx8IG51bGw7XG4gICAgICAgIENvbmZpZ01hbmFnZXIub3ZlcnJpZGVzLmludmVyc2lvbkZpeGVzID0gaW52ZXJzaW9uRml4ZXMgfHwgbnVsbDtcbiAgICAgICAgQ29uZmlnTWFuYWdlci5vdmVycmlkZXMuc3RhdGljVGhlbWVzID0gc3RhdGljVGhlbWVzIHx8IG51bGw7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgZ2V0U2F2ZWREeW5hbWljVGhlbWVGaXhlcygpIHtcbiAgICAgICAgcmV0dXJuIERldlRvb2xzLnN0b3JlLmdldChEZXZUb29scy5LRVlfRFlOQU1JQyk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgc2F2ZUR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZykge1xuICAgICAgICBEZXZUb29scy5zdG9yZS5zZXQoRGV2VG9vbHMuS0VZX0RZTkFNSUMsIHRleHQpO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBnZXREeW5hbWljVGhlbWVGaXhlc1RleHQoKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICAgICAgbGV0IHJhd0ZpeGVzID0gYXdhaXQgRGV2VG9vbHMuZ2V0U2F2ZWREeW5hbWljVGhlbWVGaXhlcygpO1xuICAgICAgICBpZiAoIXJhd0ZpeGVzKSB7XG4gICAgICAgICAgICBhd2FpdCBDb25maWdNYW5hZ2VyLmxvYWQoKTtcbiAgICAgICAgICAgIHJhd0ZpeGVzID0gQ29uZmlnTWFuYWdlci5EWU5BTUlDX1RIRU1FX0ZJWEVTX1JBVyB8fCAnJztcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBmaXhlcyA9IHBhcnNlRHluYW1pY1RoZW1lRml4ZXMocmF3Rml4ZXMpO1xuICAgICAgICByZXR1cm4gZm9ybWF0RHluYW1pY1RoZW1lRml4ZXMoZml4ZXMpO1xuICAgIH1cblxuICAgIHN0YXRpYyByZXNldER5bmFtaWNUaGVtZUZpeGVzKCk6IHZvaWQge1xuICAgICAgICBEZXZUb29scy5zdG9yZS5yZW1vdmUoRGV2VG9vbHMuS0VZX0RZTkFNSUMpO1xuICAgICAgICBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5keW5hbWljVGhlbWVGaXhlcyA9IG51bGw7XG4gICAgICAgIENvbmZpZ01hbmFnZXIuaGFuZGxlRHluYW1pY1RoZW1lRml4ZXMoKTtcbiAgICAgICAgRGV2VG9vbHMub25DaGFuZ2UoKTtcbiAgICB9XG5cbiAgICAvLyBUT0RPKEFudG9uKTogcmVtb3ZlIGFueVxuICAgIHN0YXRpYyBhcHBseUR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZyk6IGFueSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBmb3JtYXR0ZWQgPSBmb3JtYXREeW5hbWljVGhlbWVGaXhlcyhwYXJzZUR5bmFtaWNUaGVtZUZpeGVzKHRleHQpKTtcbiAgICAgICAgICAgIENvbmZpZ01hbmFnZXIub3ZlcnJpZGVzLmR5bmFtaWNUaGVtZUZpeGVzID0gZm9ybWF0dGVkO1xuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5oYW5kbGVEeW5hbWljVGhlbWVGaXhlcygpO1xuICAgICAgICAgICAgRGV2VG9vbHMuc2F2ZUR5bmFtaWNUaGVtZUZpeGVzKGZvcm1hdHRlZCk7XG4gICAgICAgICAgICBEZXZUb29scy5vbkNoYW5nZSgpO1xuICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICAgICAgcmV0dXJuIGVycjtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGdldFNhdmVkSW52ZXJzaW9uRml4ZXMoKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgICAgIHJldHVybiB0aGlzLnN0b3JlLmdldChEZXZUb29scy5LRVlfRklMVEVSKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBzYXZlSW52ZXJzaW9uRml4ZXModGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgICAgIHRoaXMuc3RvcmUuc2V0KERldlRvb2xzLktFWV9GSUxURVIsIHRleHQpO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBnZXRJbnZlcnNpb25GaXhlc1RleHQoKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICAgICAgbGV0IHJhd0ZpeGVzID0gYXdhaXQgRGV2VG9vbHMuZ2V0U2F2ZWRJbnZlcnNpb25GaXhlcygpO1xuICAgICAgICBpZiAoIXJhd0ZpeGVzKSB7XG4gICAgICAgICAgICBhd2FpdCBDb25maWdNYW5hZ2VyLmxvYWQoKTtcbiAgICAgICAgICAgIHJhd0ZpeGVzID0gQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfUkFXIHx8ICcnO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGZpeGVzID0gcGFyc2VJbnZlcnNpb25GaXhlcyhyYXdGaXhlcyk7XG4gICAgICAgIHJldHVybiBmb3JtYXRJbnZlcnNpb25GaXhlcyhmaXhlcyk7XG4gICAgfVxuXG4gICAgc3RhdGljIHJlc2V0SW52ZXJzaW9uRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIERldlRvb2xzLnN0b3JlLnJlbW92ZShEZXZUb29scy5LRVlfRklMVEVSKTtcbiAgICAgICAgQ29uZmlnTWFuYWdlci5vdmVycmlkZXMuaW52ZXJzaW9uRml4ZXMgPSBudWxsO1xuICAgICAgICBDb25maWdNYW5hZ2VyLmhhbmRsZUludmVyc2lvbkZpeGVzKCk7XG4gICAgICAgIERldlRvb2xzLm9uQ2hhbmdlKCk7XG4gICAgfVxuXG4gICAgLy8gVE9ETyhBbnRvbik6IHJlbW92ZSBhbnlcbiAgICBzdGF0aWMgYXBwbHlJbnZlcnNpb25GaXhlcyh0ZXh0OiBzdHJpbmcpOiBhbnkge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgZm9ybWF0dGVkID0gZm9ybWF0SW52ZXJzaW9uRml4ZXMocGFyc2VJbnZlcnNpb25GaXhlcyh0ZXh0KSk7XG4gICAgICAgICAgICBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5pbnZlcnNpb25GaXhlcyA9IGZvcm1hdHRlZDtcbiAgICAgICAgICAgIENvbmZpZ01hbmFnZXIuaGFuZGxlSW52ZXJzaW9uRml4ZXMoKTtcbiAgICAgICAgICAgIERldlRvb2xzLnNhdmVJbnZlcnNpb25GaXhlcyhmb3JtYXR0ZWQpO1xuICAgICAgICAgICAgRGV2VG9vbHMub25DaGFuZ2UoKTtcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnI7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBnZXRTYXZlZFN0YXRpY1RoZW1lcygpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICAgICAgcmV0dXJuIERldlRvb2xzLnN0b3JlLmdldChEZXZUb29scy5LRVlfU1RBVElDKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBzYXZlU3RhdGljVGhlbWVzKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICAgICAgICBEZXZUb29scy5zdG9yZS5zZXQoRGV2VG9vbHMuS0VZX1NUQVRJQywgdGV4dCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGFzeW5jIGdldFN0YXRpY1RoZW1lc1RleHQoKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICAgICAgbGV0IHJhd1RoZW1lcyA9IGF3YWl0IERldlRvb2xzLmdldFNhdmVkU3RhdGljVGhlbWVzKCk7XG4gICAgICAgIGlmICghcmF3VGhlbWVzKSB7XG4gICAgICAgICAgICBhd2FpdCBDb25maWdNYW5hZ2VyLmxvYWQoKTtcbiAgICAgICAgICAgIHJhd1RoZW1lcyA9IENvbmZpZ01hbmFnZXIuU1RBVElDX1RIRU1FU19SQVcgfHwgJyc7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgdGhlbWVzID0gcGFyc2VTdGF0aWNUaGVtZXMocmF3VGhlbWVzKTtcbiAgICAgICAgcmV0dXJuIGZvcm1hdFN0YXRpY1RoZW1lcyh0aGVtZXMpO1xuICAgIH1cblxuICAgIHN0YXRpYyByZXNldFN0YXRpY1RoZW1lcygpOiB2b2lkIHtcbiAgICAgICAgRGV2VG9vbHMuc3RvcmUucmVtb3ZlKERldlRvb2xzLktFWV9TVEFUSUMpO1xuICAgICAgICBDb25maWdNYW5hZ2VyLm92ZXJyaWRlcy5zdGF0aWNUaGVtZXMgPSBudWxsO1xuICAgICAgICBDb25maWdNYW5hZ2VyLmhhbmRsZVN0YXRpY1RoZW1lcygpO1xuICAgICAgICBEZXZUb29scy5vbkNoYW5nZSgpO1xuICAgIH1cblxuICAgIC8vIFRPRE8oQW50b24pOiByZW1vdmUgYW55XG4gICAgc3RhdGljIGFwcGx5U3RhdGljVGhlbWVzKHRleHQ6IHN0cmluZyk6IGFueSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBmb3JtYXR0ZWQgPSBmb3JtYXRTdGF0aWNUaGVtZXMocGFyc2VTdGF0aWNUaGVtZXModGV4dCkpO1xuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5vdmVycmlkZXMuc3RhdGljVGhlbWVzID0gZm9ybWF0dGVkO1xuICAgICAgICAgICAgQ29uZmlnTWFuYWdlci5oYW5kbGVTdGF0aWNUaGVtZXMoKTtcbiAgICAgICAgICAgIERldlRvb2xzLnNhdmVTdGF0aWNUaGVtZXMoZm9ybWF0dGVkKTtcbiAgICAgICAgICAgIERldlRvb2xzLm9uQ2hhbmdlKCk7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgICAgICByZXR1cm4gZXJyO1xuICAgICAgICB9XG4gICAgfVxufVxuIiwiaW1wb3J0IHtpc05vblBlcnNpc3RlbnR9IGZyb20gJy4uL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBJY29uU3RhdGUge1xuICAgIGJhZGdlVGV4dDogc3RyaW5nO1xuICAgIGFjdGl2ZTogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIEljb25PcHRpb25zIHtcbiAgICBjb2xvclNjaGVtZT86ICdkYXJrJyB8ICdsaWdodCc7XG4gICAgaXNBY3RpdmU/OiBib29sZWFuO1xuICAgIHRhYklkPzogbnVtYmVyO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBJY29uTWFuYWdlciB7XG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgSUNPTl9QQVRIUyA9IHtcbiAgICAgICAgYWN0aXZlRGFyazoge1xuICAgICAgICAgICAgMTk6ICcuLi9pY29ucy9kcl9hY3RpdmVfMTkucG5nJyxcbiAgICAgICAgICAgIDM4OiAnLi4vaWNvbnMvZHJfYWN0aXZlXzM4LnBuZycsXG4gICAgICAgIH0sXG4gICAgICAgIGFjdGl2ZUxpZ2h0OiB7XG4gICAgICAgICAgICAxOTogJy4uL2ljb25zL2RyX2FjdGl2ZV9saWdodF8xOS5wbmcnLFxuICAgICAgICAgICAgMzg6ICcuLi9pY29ucy9kcl9hY3RpdmVfbGlnaHRfMzgucG5nJyxcbiAgICAgICAgfSxcbiAgICAgICAgLy8gVGVtcG9yYXJ5IGRpc2FibGUgdGhlIGdyYXkgaWNvblxuICAgICAgICAvKlxuICAgICAgICBpbmFjdGl2ZURhcms6IHtcbiAgICAgICAgICAgIDE5OiAnLi4vaWNvbnMvZHJfaW5hY3RpdmVfZGFya18xOS5wbmcnLFxuICAgICAgICAgICAgMzg6ICcuLi9pY29ucy9kcl9pbmFjdGl2ZV9kYXJrXzM4LnBuZycsXG4gICAgICAgIH0sXG4gICAgICAgIGluYWN0aXZlTGlnaHQ6IHtcbiAgICAgICAgICAgIDE5OiAnLi4vaWNvbnMvZHJfaW5hY3RpdmVfbGlnaHRfMTkucG5nJyxcbiAgICAgICAgICAgIDM4OiAnLi4vaWNvbnMvZHJfaW5hY3RpdmVfbGlnaHRfMzgucG5nJyxcbiAgICAgICAgfSxcbiAgICAgICAgKi9cbiAgICB9O1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgaWNvblN0YXRlOiBJY29uU3RhdGUgPSB7XG4gICAgICAgIGJhZGdlVGV4dDogJycsXG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICB9O1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgb25TdGFydHVwKCkge1xuICAgICAgICAvKipcbiAgICAgICAgICogVGhpcyBlbXB0eSBsaXN0ZW5lciBpbnZva2VzIGV4dGVuc2lvbiBiYWNrZ3JvdW5kIGlmIGV4dGVuc2lvbiBoYXMgbm9uLWRlZmF1bHRcbiAgICAgICAgICogaWNvbiBvciBiYWRnZS4gSXQgaXMgZW1wdHkgYmVjYXVzZSBhbGwgaWNvbiBjdXN0b21pemF0aW9ucyB3aWxsIGJlIGluaXRpYXRlZCBieVxuICAgICAgICAgKiBFeHRlbnNpb24gY2xhc3MuXG4gICAgICAgICAqIFRPRE86IGV2ZW50dWFsbHksIGF2b2lkIHJ1bm5pbmcgdGhlIHdob2xlIEV4dGVuc2lvbiBjbGFzcyBvbiBzdGFydHVwLlxuICAgICAgICAgKi9cbiAgICB9XG5cbiAgICAvKipcbiAgICAgKiBUaGlzIG1ldGhvZCByZWdpc3RlcnMgb25TdGFydHVwIGxpc3RlbmVyIG9ubHkgaWYgd2UgYXJlIGluIG5vbi1wZXJzaXN0ZW50IHdvcmxkIGFuZFxuICAgICAqIGljb24gaXMgaW4gbm9uLWRlZmF1bHQgY29uZmlndXJhdGlvbi5cbiAgICAgKi9cbiAgICBwcml2YXRlIHN0YXRpYyBoYW5kbGVVcGRhdGUoKSB7XG4gICAgICAgIGlmICghaXNOb25QZXJzaXN0ZW50KSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgaWYgKEljb25NYW5hZ2VyLmljb25TdGF0ZS5iYWRnZVRleHQgIT09ICcnIHx8ICFJY29uTWFuYWdlci5pY29uU3RhdGUuYWN0aXZlKSB7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vblN0YXJ0dXAuYWRkTGlzdGVuZXIoSWNvbk1hbmFnZXIub25TdGFydHVwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLm9uU3RhcnR1cC5yZW1vdmVMaXN0ZW5lcihJY29uTWFuYWdlci5vblN0YXJ0dXApO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgc3RhdGljIHNldEljb24oe2lzQWN0aXZlID0gdGhpcy5pY29uU3RhdGUuYWN0aXZlLCBjb2xvclNjaGVtZSA9ICdkYXJrJywgdGFiSWR9OiBJY29uT3B0aW9ucyk6IHZvaWQge1xuICAgICAgICBpZiAoX19USFVOREVSQklSRF9fIHx8ICFjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRJY29uKSB7XG4gICAgICAgICAgICAvLyBGaXggZm9yIEZpcmVmb3ggQW5kcm9pZCBhbmQgVGh1bmRlcmJpcmQuXG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgLy8gVGVtcG9yYXJ5IGRpc2FibGUgcGVyLXNpdGUgaWNvbnNcbiAgICAgICAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIG5vLWVtcHR5XG4gICAgICAgIGlmIChjb2xvclNjaGVtZSA9PT0gJ2RhcmsnKSB7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHRhYklkKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICB0aGlzLmljb25TdGF0ZS5hY3RpdmUgPSBpc0FjdGl2ZTtcblxuICAgICAgICBsZXQgcGF0aCA9IHRoaXMuSUNPTl9QQVRIUy5hY3RpdmVEYXJrO1xuICAgICAgICBpZiAoaXNBY3RpdmUpIHtcbiAgICAgICAgICAgIC8vIFRlbXBvcmFyeSBkaXNhYmxlIHRoZSBncmF5IGljb25cbiAgICAgICAgICAgIC8vIHBhdGggPSBjb2xvclNjaGVtZSA9PT0gJ2RhcmsnID8gSWNvbk1hbmFnZXIuSUNPTl9QQVRIUy5hY3RpdmVEYXJrIDogSWNvbk1hbmFnZXIuSUNPTl9QQVRIUy5hY3RpdmVMaWdodDtcbiAgICAgICAgICAgIHBhdGggPSBJY29uTWFuYWdlci5JQ09OX1BBVEhTLmFjdGl2ZURhcms7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBUZW1wb3JhcnkgZGlzYWJsZSB0aGUgZ3JheSBpY29uXG4gICAgICAgICAgICAvLyBwYXRoID0gY29sb3JTY2hlbWUgPT09ICdkYXJrJyA/IEljb25NYW5hZ2VyLklDT05fUEFUSFMuaW5hY3RpdmVEYXJrIDogSWNvbk1hbmFnZXIuSUNPTl9QQVRIUy5pbmFjdGl2ZUxpZ2h0O1xuICAgICAgICAgICAgcGF0aCA9IEljb25NYW5hZ2VyLklDT05fUEFUSFMuYWN0aXZlTGlnaHQ7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBUZW1wb3JhcnkgZGlzYWJsZSBwZXItc2l0ZSBpY29uc1xuICAgICAgICAvKlxuICAgICAgICBpZiAodGFiSWQpIHtcbiAgICAgICAgICAgIGNocm9tZS5icm93c2VyQWN0aW9uLnNldEljb24oe3RhYklkLCBwYXRofSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRJY29uKHtwYXRofSk7XG4gICAgICAgICAgICBJY29uTWFuYWdlci5oYW5kbGVVcGRhdGUoKTtcbiAgICAgICAgfVxuICAgICAgICAqL1xuICAgICAgICBjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRJY29uKHtwYXRofSk7XG4gICAgICAgIEljb25NYW5hZ2VyLmhhbmRsZVVwZGF0ZSgpO1xuICAgIH1cblxuICAgIHN0YXRpYyBzaG93QmFkZ2UodGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgICAgIEljb25NYW5hZ2VyLmljb25TdGF0ZS5iYWRnZVRleHQgPSB0ZXh0O1xuICAgICAgICBjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRCYWRnZUJhY2tncm91bmRDb2xvcih7Y29sb3I6ICcjZTk2YzRjJ30pO1xuICAgICAgICBjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRCYWRnZVRleHQoe3RleHR9KTtcbiAgICAgICAgSWNvbk1hbmFnZXIuaGFuZGxlVXBkYXRlKCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGhpZGVCYWRnZSgpOiB2b2lkIHtcbiAgICAgICAgSWNvbk1hbmFnZXIuaWNvblN0YXRlLmJhZGdlVGV4dCA9ICcnO1xuICAgICAgICBjaHJvbWUuYnJvd3NlckFjdGlvbi5zZXRCYWRnZVRleHQoe3RleHQ6ICcnfSk7XG4gICAgICAgIEljb25NYW5hZ2VyLmhhbmRsZVVwZGF0ZSgpO1xuICAgIH1cbn1cbiIsImltcG9ydCB0eXBlIHtFeHRlbnNpb25EYXRhLCBUaGVtZSwgVGFiSW5mbywgTWVzc2FnZVVJdG9CRywgVXNlclNldHRpbmdzLCBEZXZUb29sc0RhdGEsIE1lc3NhZ2VDU3RvQkcsIE1lc3NhZ2VCR3RvVUl9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TWVzc2FnZVR5cGVCR3RvVUksIE1lc3NhZ2VUeXBlVUl0b0JHfSBmcm9tICcuLi91dGlscy9tZXNzYWdlJztcbmltcG9ydCB7SE9NRVBBR0VfVVJMfSBmcm9tICcuLi91dGlscy9saW5rcyc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5pbXBvcnQge21ha2VGaXJlZm94SGFwcHl9IGZyb20gJy4vbWFrZS1maXJlZm94LWhhcHB5JztcbmltcG9ydCB7QVNTRVJUfSBmcm9tICcuL3V0aWxzL2xvZyc7XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmV4cG9ydCBpbnRlcmZhY2UgRXh0ZW5zaW9uQWRhcHRlciB7XG4gICAgY29sbGVjdDogKCkgPT4gUHJvbWlzZTxFeHRlbnNpb25EYXRhPjtcbiAgICBjb2xsZWN0RGV2VG9vbHNEYXRhOiAoKSA9PiBQcm9taXNlPERldlRvb2xzRGF0YT47XG4gICAgY2hhbmdlU2V0dGluZ3M6IChzZXR0aW5nczogUGFydGlhbDxVc2VyU2V0dGluZ3M+KSA9PiB2b2lkO1xuICAgIHNldFRoZW1lOiAodGhlbWU6IFBhcnRpYWw8VGhlbWU+KSA9PiB2b2lkO1xuICAgIG1hcmtOZXdzQXNSZWFkOiAoaWRzOiBzdHJpbmdbXSkgPT4gUHJvbWlzZTx2b2lkPjtcbiAgICBtYXJrTmV3c0FzRGlzcGxheWVkOiAoaWRzOiBzdHJpbmdbXSkgPT4gUHJvbWlzZTx2b2lkPjtcbiAgICB0b2dnbGVBY3RpdmVUYWI6ICgpID0+IHZvaWQ7XG4gICAgbG9hZENvbmZpZzogKG9wdGlvbnM6IHtsb2NhbDogYm9vbGVhbn0pID0+IFByb21pc2U8dm9pZD47XG4gICAgYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlczogKGpzb246IHN0cmluZykgPT4gRXJyb3I7XG4gICAgcmVzZXREZXZEeW5hbWljVGhlbWVGaXhlczogKCkgPT4gdm9pZDtcbiAgICBhcHBseURldkludmVyc2lvbkZpeGVzOiAoanNvbjogc3RyaW5nKSA9PiBFcnJvcjtcbiAgICByZXNldERldkludmVyc2lvbkZpeGVzOiAoKSA9PiB2b2lkO1xuICAgIGFwcGx5RGV2U3RhdGljVGhlbWVzOiAodGV4dDogc3RyaW5nKSA9PiBFcnJvcjtcbiAgICByZXNldERldlN0YXRpY1RoZW1lczogKCkgPT4gdm9pZDtcbiAgICBzdGFydEFjdGl2YXRpb246IChlbWFpbDogc3RyaW5nLCBrZXk6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgICByZXNldEFjdGl2YXRpb246ICgpID0+IFByb21pc2U8dm9pZD47XG4gICAgaGlkZUhpZ2hsaWdodHM6IChpZHM6IHN0cmluZ1tdKSA9PiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBNZXNzZW5nZXIge1xuICAgIHByaXZhdGUgc3RhdGljIGFkYXB0ZXI6IEV4dGVuc2lvbkFkYXB0ZXI7XG4gICAgcHJpdmF0ZSBzdGF0aWMgY2hhbmdlTGlzdGVuZXJDb3VudDogbnVtYmVyO1xuXG4gICAgc3RhdGljIGluaXQoYWRhcHRlcjogRXh0ZW5zaW9uQWRhcHRlcik6IHZvaWQge1xuICAgICAgICBNZXNzZW5nZXIuYWRhcHRlciA9IGFkYXB0ZXI7XG4gICAgICAgIE1lc3Nlbmdlci5jaGFuZ2VMaXN0ZW5lckNvdW50ID0gMDtcblxuICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoTWVzc2VuZ2VyLm1lc3NhZ2VMaXN0ZW5lcik7XG5cbiAgICAgICAgLy8gVGhpcyBpcyBhIHdvcmstYXJvdW5kIGZvciBGaXJlZm94IGJ1ZyB3aGljaCBkb2VzIG5vdCBwZXJtaXQgcmVzcG9uZGluZyB0byBvbk1lc3NhZ2UgaGFuZGxlciBhYm92ZS5cbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25Db25uZWN0LmFkZExpc3RlbmVyKE1lc3Nlbmdlci5maXJlZm94UG9ydExpc3RlbmVyKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIG1lc3NhZ2VMaXN0ZW5lcihtZXNzYWdlOiBNZXNzYWdlVUl0b0JHIHwgTWVzc2FnZUNTdG9CRywgc2VuZGVyOiBjaHJvbWUucnVudGltZS5NZXNzYWdlU2VuZGVyLCBzZW5kUmVzcG9uc2U6IChyZXNwb25zZToge2RhdGE/OiBFeHRlbnNpb25EYXRhIHwgRGV2VG9vbHNEYXRhIHwgVGFiSW5mbzsgZXJyb3I/OiBzdHJpbmd9IHwgJ3Vuc3VwcG9ydGVkU2VuZGVyJykgPT4gdm9pZCkge1xuICAgICAgICBpZiAoaXNGaXJlZm94ICYmIG1ha2VGaXJlZm94SGFwcHkobWVzc2FnZSwgc2VuZGVyLCBzZW5kUmVzcG9uc2UpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYWxsb3dlZFNlbmRlclVSTCA9IFtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLmdldFVSTCgnL3VpL3BvcHVwL2luZGV4Lmh0bWwnKSxcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLmdldFVSTCgnL3VpL2RldnRvb2xzL2luZGV4Lmh0bWwnKSxcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLmdldFVSTCgnL3VpL29wdGlvbnMvaW5kZXguaHRtbCcpLFxuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuZ2V0VVJMKCcvdWkvc3R5bGVzaGVldC1lZGl0b3IvaW5kZXguaHRtbCcpLFxuICAgICAgICBdO1xuICAgICAgICBpZiAoXG4gICAgICAgICAgICBhbGxvd2VkU2VuZGVyVVJMLmluY2x1ZGVzKHNlbmRlci51cmwhKSB8fCAoXG4gICAgICAgICAgICAgICAgX19QTFVTX18gJiZcbiAgICAgICAgICAgICAgICBtZXNzYWdlLnR5cGUgPT09IE1lc3NhZ2VUeXBlVUl0b0JHLkNIQU5HRV9TRVRUSU5HUyAmJlxuICAgICAgICAgICAgICAgIHNlbmRlci51cmw/LnN0YXJ0c1dpdGgoYCR7SE9NRVBBR0VfVVJMfS9wbHVzL2FjdGl2YXRlL2ApXG4gICAgICAgICAgICApXG4gICAgICAgICkge1xuICAgICAgICAgICAgTWVzc2VuZ2VyLm9uVUlNZXNzYWdlKG1lc3NhZ2UgYXMgTWVzc2FnZVVJdG9CRywgc2VuZFJlc3BvbnNlKTtcbiAgICAgICAgICAgIHJldHVybiAoW1xuICAgICAgICAgICAgICAgIE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9EQVRBLFxuICAgICAgICAgICAgICAgIE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9ERVZUT09MU19EQVRBLFxuICAgICAgICAgICAgXS5pbmNsdWRlcyhtZXNzYWdlLnR5cGUgYXMgTWVzc2FnZVR5cGVVSXRvQkcpKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGZpcmVmb3hQb3J0TGlzdGVuZXIocG9ydDogY2hyb21lLnJ1bnRpbWUuUG9ydCkge1xuICAgICAgICBBU1NFUlQoJ01lc3Nlbmdlci5maXJlZm94UG9ydExpc3RlbmVyKCkgaXMgdXNlZCBvbmx5IG9uIEZpcmVmb3gnLCBpc0ZpcmVmb3gpO1xuXG4gICAgICAgIGlmICghaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBsZXQgcHJvbWlzZTogUHJvbWlzZTxFeHRlbnNpb25EYXRhIHwgRGV2VG9vbHNEYXRhIHwgVGFiSW5mbyB8IG51bGw+O1xuICAgICAgICBzd2l0Y2ggKHBvcnQubmFtZSkge1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQTpcbiAgICAgICAgICAgICAgICBwcm9taXNlID0gTWVzc2VuZ2VyLmFkYXB0ZXIuY29sbGVjdCgpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQTpcbiAgICAgICAgICAgICAgICBwcm9taXNlID0gTWVzc2VuZ2VyLmFkYXB0ZXIuY29sbGVjdERldlRvb2xzRGF0YSgpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgLy8gVGhlc2UgdHlwZXMgcmVxdWlyZSBkYXRhLCBzbyB3ZSBuZWVkIHRvIGFkZCBhIGxpc3RlbmVyIHRvIHRoZSBwb3J0LlxuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUzpcbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUzpcbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX1NUQVRJQ19USEVNRVM6XG4gICAgICAgICAgICAgICAgcHJvbWlzZSA9IG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgcG9ydC5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKG1lc3NhZ2U6IE1lc3NhZ2VVSXRvQkcgfCBNZXNzYWdlQ1N0b0JHKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCB7ZGF0YX0gPSBtZXNzYWdlO1xuICAgICAgICAgICAgICAgICAgICAgICAgbGV0IGVycm9yOiBFcnJvcjtcbiAgICAgICAgICAgICAgICAgICAgICAgIHN3aXRjaCAocG9ydC5uYW1lKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUzpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZXJyb3IgPSBNZXNzZW5nZXIuYWRhcHRlci5hcHBseURldkR5bmFtaWNUaGVtZUZpeGVzKGRhdGEpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjYXNlIE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVM6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGVycm9yID0gTWVzc2VuZ2VyLmFkYXB0ZXIuYXBwbHlEZXZJbnZlcnNpb25GaXhlcyhkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUzpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZXJyb3IgPSBNZXNzZW5nZXIuYWRhcHRlci5hcHBseURldlN0YXRpY1RoZW1lcyhkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbmtub3duIHBvcnQgbmFtZTogJHtwb3J0Lm5hbWV9YCk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZWplY3QoZXJyb3IpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXNvbHZlKG51bGwpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHByb21pc2UudGhlbigoZGF0YSkgPT4gcG9ydC5wb3N0TWVzc2FnZSh7ZGF0YX0pKVxuICAgICAgICAgICAgLmNhdGNoKChlcnJvcikgPT4gcG9ydC5wb3N0TWVzc2FnZSh7ZXJyb3J9KSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgb25VSU1lc3NhZ2Uoe3R5cGUsIGRhdGF9OiBNZXNzYWdlVUl0b0JHLCBzZW5kUmVzcG9uc2U6IChyZXNwb25zZToge2RhdGE/OiBFeHRlbnNpb25EYXRhIHwgRGV2VG9vbHNEYXRhIHwgVGFiSW5mbzsgZXJyb3I/OiBzdHJpbmd9KSA9PiB2b2lkKSB7XG4gICAgICAgIHN3aXRjaCAodHlwZSkge1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQTpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5jb2xsZWN0KCkudGhlbigoZGF0YSkgPT4gc2VuZFJlc3BvbnNlKHtkYXRhfSkpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQTpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5jb2xsZWN0RGV2VG9vbHNEYXRhKCkudGhlbigoZGF0YSkgPT4gc2VuZFJlc3BvbnNlKHtkYXRhfSkpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5TVUJTQ1JJQkVfVE9fQ0hBTkdFUzpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuY2hhbmdlTGlzdGVuZXJDb3VudCsrO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5VTlNVQlNDUklCRV9GUk9NX0NIQU5HRVM6XG4gICAgICAgICAgICAgICAgTWVzc2VuZ2VyLmNoYW5nZUxpc3RlbmVyQ291bnQtLTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuQ0hBTkdFX1NFVFRJTkdTOlxuICAgICAgICAgICAgICAgIE1lc3Nlbmdlci5hZGFwdGVyLmNoYW5nZVNldHRpbmdzKGRhdGEpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5TRVRfVEhFTUU6XG4gICAgICAgICAgICAgICAgTWVzc2VuZ2VyLmFkYXB0ZXIuc2V0VGhlbWUoZGF0YSk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICBjYXNlIE1lc3NhZ2VUeXBlVUl0b0JHLlRPR0dMRV9BQ1RJVkVfVEFCOlxuICAgICAgICAgICAgICAgIE1lc3Nlbmdlci5hZGFwdGVyLnRvZ2dsZUFjdGl2ZVRhYigpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfUkVBRDpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5tYXJrTmV3c0FzUmVhZChkYXRhKTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuTUFSS19ORVdTX0FTX0RJU1BMQVlFRDpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5tYXJrTmV3c0FzRGlzcGxheWVkKGRhdGEpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5MT0FEX0NPTkZJRzpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5sb2FkQ29uZmlnKGRhdGEpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUzoge1xuICAgICAgICAgICAgICAgIGNvbnN0IGVycm9yID0gTWVzc2VuZ2VyLmFkYXB0ZXIuYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyhkYXRhKTtcbiAgICAgICAgICAgICAgICBzZW5kUmVzcG9uc2Uoe2Vycm9yOiAoZXJyb3IgPyBlcnJvci5tZXNzYWdlIDogdW5kZWZpbmVkKX0pO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUzpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5yZXNldERldkR5bmFtaWNUaGVtZUZpeGVzKCk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICBjYXNlIE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVM6IHtcbiAgICAgICAgICAgICAgICBjb25zdCBlcnJvciA9IE1lc3Nlbmdlci5hZGFwdGVyLmFwcGx5RGV2SW52ZXJzaW9uRml4ZXMoZGF0YSk7XG4gICAgICAgICAgICAgICAgc2VuZFJlc3BvbnNlKHtlcnJvcjogKGVycm9yID8gZXJyb3IubWVzc2FnZSA6IHVuZGVmaW5lZCl9KTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFUzpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5yZXNldERldkludmVyc2lvbkZpeGVzKCk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICBjYXNlIE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9TVEFUSUNfVEhFTUVTOiB7XG4gICAgICAgICAgICAgICAgY29uc3QgZXJyb3IgPSBNZXNzZW5nZXIuYWRhcHRlci5hcHBseURldlN0YXRpY1RoZW1lcyhkYXRhKTtcbiAgICAgICAgICAgICAgICBzZW5kUmVzcG9uc2Uoe2Vycm9yOiBlcnJvciA/IGVycm9yLm1lc3NhZ2UgOiB1bmRlZmluZWR9KTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX1NUQVRJQ19USEVNRVM6XG4gICAgICAgICAgICAgICAgTWVzc2VuZ2VyLmFkYXB0ZXIucmVzZXREZXZTdGF0aWNUaGVtZXMoKTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVVSXRvQkcuU1RBUlRfQUNUSVZBVElPTjpcbiAgICAgICAgICAgICAgICBNZXNzZW5nZXIuYWRhcHRlci5zdGFydEFjdGl2YXRpb24oZGF0YS5lbWFpbCwgZGF0YS5rZXkpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9BQ1RJVkFUSU9OOlxuICAgICAgICAgICAgICAgIE1lc3Nlbmdlci5hZGFwdGVyLnJlc2V0QWN0aXZhdGlvbigpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5ISURFX0hJR0hMSUdIVFM6XG4gICAgICAgICAgICAgICAgTWVzc2VuZ2VyLmFkYXB0ZXIuaGlkZUhpZ2hsaWdodHMoZGF0YSk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgc3RhdGljIHJlcG9ydENoYW5nZXMoZGF0YTogRXh0ZW5zaW9uRGF0YSk6IHZvaWQge1xuICAgICAgICBpZiAoTWVzc2VuZ2VyLmNoYW5nZUxpc3RlbmVyQ291bnQgPiAwKSB7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlQkd0b1VJPih7XG4gICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvVUkuQ0hBTkdFUyxcbiAgICAgICAgICAgICAgICBkYXRhLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJpbXBvcnQgdHlwZSB7TmV3c30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRCbG9nUG9zdFVSTCwgTkVXU19VUkx9IGZyb20gJy4uL3V0aWxzL2xpbmtzJztcbmltcG9ydCB7U3RhdGVNYW5hZ2VyfSBmcm9tICcuLi91dGlscy9zdGF0ZS1tYW5hZ2VyJztcbmltcG9ydCB7Z2V0RHVyYXRpb25Jbk1pbnV0ZXN9IGZyb20gJy4uL3V0aWxzL3RpbWUnO1xuXG5pbXBvcnQgSWNvbk1hbmFnZXIgZnJvbSAnLi9pY29uLW1hbmFnZXInO1xuaW1wb3J0IHtyZWFkU3luY1N0b3JhZ2UsIHJlYWRMb2NhbFN0b3JhZ2UsIHdyaXRlU3luY1N0b3JhZ2UsIHdyaXRlTG9jYWxTdG9yYWdlfSBmcm9tICcuL3V0aWxzL2V4dGVuc2lvbi1hcGknO1xuaW1wb3J0IHtsb2dXYXJufSBmcm9tICcuL3V0aWxzL2xvZyc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBOZXdzbWFrZXJTdGF0ZSBleHRlbmRzIFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICBsYXRlc3Q6IE5ld3NbXTtcbiAgICBsYXRlc3RUaW1lc3RhbXA6IG51bWJlciB8IG51bGw7XG59XG5cbmxldCBuZXdzRm9yVGVzdGluZzogTmV3c1tdIHwgbnVsbCA9IFt7XG4gICAgaWQ6ICdzb21lJyxcbiAgICBkYXRlOiAnMTAnLFxuICAgIHVybDogJy8nLFxuICAgIGhlYWRsaW5lOiAnTmV3cycsXG59XTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTmV3c21ha2VyIHtcbiAgICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBVUERBVEVfSU5URVJWQUwgPSBnZXREdXJhdGlvbkluTWludXRlcyh7aG91cnM6IDR9KTtcbiAgICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBBTEFSTV9OQU1FID0gJ25ld3NtYWtlcic7XG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgTE9DQUxfU1RPUkFHRV9LRVkgPSAnTmV3c21ha2VyLXN0YXRlJztcblxuICAgIHByaXZhdGUgc3RhdGljIGluaXRpYWxpemVkOiBib29sZWFuO1xuICAgIHByaXZhdGUgc3RhdGljIHN0YXRlTWFuYWdlcjogU3RhdGVNYW5hZ2VyPE5ld3NtYWtlclN0YXRlPjtcbiAgICBwcml2YXRlIHN0YXRpYyBsYXRlc3Q6IE5ld3NbXTtcbiAgICBwcml2YXRlIHN0YXRpYyBsYXRlc3RUaW1lc3RhbXA6IG51bWJlciB8IG51bGw7XG5cbiAgICBwcml2YXRlIHN0YXRpYyBpbml0KCkge1xuICAgICAgICBpZiAoTmV3c21ha2VyLmluaXRpYWxpemVkKSB7XG4gICAgICAgICAgICAvLyBUaGlzIHBhdGggaXMgbmV2ZXIgdGFrZW4gc2luY2UgRXh0ZW5zaW9uLmNvbnN0cnVjdG9yKCkgZXZlciBjcmVhdGVzIG9uZSBpbnN0YW5jZS5cbiAgICAgICAgICAgIGxvZ1dhcm4oJ0F0dGVtcHRpbmcgdG8gcmUtaW5pdGlhbGl6ZSBOZXdzbWFrZXIuIERvaW5nIG5vdGhpbmcuJyk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgTmV3c21ha2VyLmluaXRpYWxpemVkID0gdHJ1ZTtcblxuICAgICAgICBOZXdzbWFrZXIuc3RhdGVNYW5hZ2VyID0gbmV3IFN0YXRlTWFuYWdlcjxOZXdzbWFrZXJTdGF0ZT4oTmV3c21ha2VyLkxPQ0FMX1NUT1JBR0VfS0VZLCB0aGlzLCB7bGF0ZXN0OiBbXSwgbGF0ZXN0VGltZXN0YW1wOiBudWxsfSwgbG9nV2Fybik7XG4gICAgICAgIE5ld3NtYWtlci5sYXRlc3QgPSBbXTtcbiAgICAgICAgTmV3c21ha2VyLmxhdGVzdFRpbWVzdGFtcCA9IG51bGw7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgb25VcGRhdGUoKSB7XG4gICAgICAgIE5ld3NtYWtlci5pbml0KCk7XG4gICAgICAgIGNvbnN0IGxhdGVzdE5ld3MgPSBOZXdzbWFrZXIubGF0ZXN0Lmxlbmd0aCA+IDAgJiYgTmV3c21ha2VyLmxhdGVzdFswXTtcbiAgICAgICAgaWYgKGxhdGVzdE5ld3MgJiYgbGF0ZXN0TmV3cy5iYWRnZSAmJiAhbGF0ZXN0TmV3cy5yZWFkICYmICFsYXRlc3ROZXdzLmRpc3BsYXllZCkge1xuICAgICAgICAgICAgSWNvbk1hbmFnZXIuc2hvd0JhZGdlKGxhdGVzdE5ld3MuYmFkZ2UpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgSWNvbk1hbmFnZXIuaGlkZUJhZGdlKCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGFzeW5jIGdldExhdGVzdCgpOiBQcm9taXNlPE5ld3NbXT4ge1xuICAgICAgICBOZXdzbWFrZXIuaW5pdCgpO1xuICAgICAgICBhd2FpdCBOZXdzbWFrZXIuc3RhdGVNYW5hZ2VyLmxvYWRTdGF0ZSgpO1xuICAgICAgICByZXR1cm4gTmV3c21ha2VyLmxhdGVzdDtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhbGFybUxpc3RlbmVyID0gKGFsYXJtOiBjaHJvbWUuYWxhcm1zLkFsYXJtKTogdm9pZCA9PiB7XG4gICAgICAgIE5ld3NtYWtlci5pbml0KCk7XG4gICAgICAgIGlmIChhbGFybS5uYW1lID09PSBOZXdzbWFrZXIuQUxBUk1fTkFNRSkge1xuICAgICAgICAgICAgTmV3c21ha2VyLnVwZGF0ZU5ld3MoKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBzdGF0aWMgc3Vic2NyaWJlKCk6IHZvaWQge1xuICAgICAgICBOZXdzbWFrZXIuaW5pdCgpO1xuICAgICAgICBpZiAoKE5ld3NtYWtlci5sYXRlc3RUaW1lc3RhbXAgPT09IG51bGwpIHx8IChOZXdzbWFrZXIubGF0ZXN0VGltZXN0YW1wICsgTmV3c21ha2VyLlVQREFURV9JTlRFUlZBTCA8IERhdGUubm93KCkpKSB7XG4gICAgICAgICAgICBOZXdzbWFrZXIudXBkYXRlTmV3cygpO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS5hbGFybXMub25BbGFybS5hZGRMaXN0ZW5lcihOZXdzbWFrZXIuYWxhcm1MaXN0ZW5lcik7XG4gICAgICAgIGNocm9tZS5hbGFybXMuY3JlYXRlKE5ld3NtYWtlci5BTEFSTV9OQU1FLCB7cGVyaW9kSW5NaW51dGVzOiBOZXdzbWFrZXIuVVBEQVRFX0lOVEVSVkFMfSk7XG4gICAgfVxuXG4gICAgc3RhdGljIHVuU3Vic2NyaWJlKCk6IHZvaWQge1xuICAgICAgICAvLyBObyBuZWVkIHRvIGNhbGwgTmV3c21ha2VyLmluaXQoKVxuICAgICAgICBjaHJvbWUuYWxhcm1zLm9uQWxhcm0ucmVtb3ZlTGlzdGVuZXIoTmV3c21ha2VyLmFsYXJtTGlzdGVuZXIpO1xuICAgICAgICBjaHJvbWUuYWxhcm1zLmNsZWFyKE5ld3NtYWtlci5BTEFSTV9OQU1FKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyB1cGRhdGVOZXdzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBOZXdzbWFrZXIuaW5pdCgpO1xuICAgICAgICBjb25zdCBuZXdzID0gYXdhaXQgTmV3c21ha2VyLmdldE5ld3MoKTtcbiAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkobmV3cykpIHtcbiAgICAgICAgICAgIE5ld3NtYWtlci5sYXRlc3QgPSBuZXdzO1xuICAgICAgICAgICAgTmV3c21ha2VyLmxhdGVzdFRpbWVzdGFtcCA9IERhdGUubm93KCk7XG4gICAgICAgICAgICBOZXdzbWFrZXIub25VcGRhdGUoKTtcbiAgICAgICAgICAgIGF3YWl0IE5ld3NtYWtlci5zdGF0ZU1hbmFnZXIuc2F2ZVN0YXRlKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBnZXRSZWFkTmV3cygpOiBQcm9taXNlPHN0cmluZ1tdPiB7XG4gICAgICAgIE5ld3NtYWtlci5pbml0KCk7XG4gICAgICAgIGNvbnN0IFtcbiAgICAgICAgICAgIHN5bmMsXG4gICAgICAgICAgICBsb2NhbCxcbiAgICAgICAgXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgICAgIHJlYWRTeW5jU3RvcmFnZSh7cmVhZE5ld3M6IFtdfSksXG4gICAgICAgICAgICByZWFkTG9jYWxTdG9yYWdlKHtyZWFkTmV3czogW119KSxcbiAgICAgICAgXSk7XG4gICAgICAgIHJldHVybiBBcnJheS5mcm9tKG5ldyBTZXQoW1xuICAgICAgICAgICAgLi4uc3luYyA/IHN5bmMucmVhZE5ld3MgOiBbXSxcbiAgICAgICAgICAgIC4uLmxvY2FsID8gbG9jYWwucmVhZE5ld3MgOiBbXSxcbiAgICAgICAgXSkpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGdldERpc3BsYXllZE5ld3MoKTogUHJvbWlzZTxzdHJpbmdbXT4ge1xuICAgICAgICBOZXdzbWFrZXIuaW5pdCgpO1xuICAgICAgICBjb25zdCBbXG4gICAgICAgICAgICBzeW5jLFxuICAgICAgICAgICAgbG9jYWwsXG4gICAgICAgIF0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICAgICAgICByZWFkU3luY1N0b3JhZ2Uoe2Rpc3BsYXllZE5ld3M6IFtdfSksXG4gICAgICAgICAgICByZWFkTG9jYWxTdG9yYWdlKHtkaXNwbGF5ZWROZXdzOiBbXX0pLFxuICAgICAgICBdKTtcbiAgICAgICAgcmV0dXJuIEFycmF5LmZyb20obmV3IFNldChbXG4gICAgICAgICAgICAuLi5zeW5jID8gc3luYy5kaXNwbGF5ZWROZXdzIDogW10sXG4gICAgICAgICAgICAuLi5sb2NhbCA/IGxvY2FsLmRpc3BsYXllZE5ld3MgOiBbXSxcbiAgICAgICAgXSkpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIGdldE5ld3MoKTogUHJvbWlzZTxOZXdzW10gfCBudWxsPiB7XG4gICAgICAgIE5ld3NtYWtlci5pbml0KCk7XG4gICAgICAgIGlmIChfX1RFU1RfXykge1xuICAgICAgICAgICAgcmV0dXJuIG5ld3NGb3JUZXN0aW5nO1xuICAgICAgICB9XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoKE5FV1NfVVJMLCB7Y2FjaGU6ICduby1jYWNoZSd9KTtcbiAgICAgICAgICAgIGNvbnN0ICRuZXdzOiBBcnJheTxPbWl0PE5ld3MsICdyZWFkJyB8ICd1cmwnPiAmIHtkYXRlOiBzdHJpbmd9PiA9IGF3YWl0IHJlc3BvbnNlLmpzb24oKTtcbiAgICAgICAgICAgIGNvbnN0IHJlYWROZXdzID0gYXdhaXQgTmV3c21ha2VyLmdldFJlYWROZXdzKCk7XG4gICAgICAgICAgICBjb25zdCBkaXNwbGF5ZWROZXdzID0gYXdhaXQgTmV3c21ha2VyLmdldERpc3BsYXllZE5ld3MoKTtcbiAgICAgICAgICAgIGNvbnN0IG5ld3M6IE5ld3NbXSA9ICRuZXdzLm1hcCgobikgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IHVybCA9IGdldEJsb2dQb3N0VVJMKG4uaWQpO1xuICAgICAgICAgICAgICAgIGNvbnN0IHJlYWQgPSBOZXdzbWFrZXIud2FzUmVhZChuLmlkLCByZWFkTmV3cyk7XG4gICAgICAgICAgICAgICAgY29uc3QgZGlzcGxheWVkID0gTmV3c21ha2VyLndhc0Rpc3BsYXllZChuLmlkLCBkaXNwbGF5ZWROZXdzKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gey4uLm4sIHVybCwgcmVhZCwgZGlzcGxheWVkfTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBuZXdzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgZGF0ZSA9IG5ldyBEYXRlKG5ld3NbaV0uZGF0ZSk7XG4gICAgICAgICAgICAgICAgaWYgKGlzTmFOKGRhdGUuZ2V0VGltZSgpKSkge1xuICAgICAgICAgICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoYFVuYWJsZSB0byBwYXJzZSBkYXRlICR7ZGF0ZX1gKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbmV3cztcbiAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgICAgICBjb25zb2xlLmVycm9yKGVycik7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBtYXJrQXNSZWFkKGlkczogc3RyaW5nW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgTmV3c21ha2VyLmluaXQoKTtcbiAgICAgICAgY29uc3QgcmVhZE5ld3MgPSBhd2FpdCBOZXdzbWFrZXIuZ2V0UmVhZE5ld3MoKTtcbiAgICAgICAgY29uc3QgcmVzdWx0cyA9IHJlYWROZXdzLnNsaWNlKCk7XG4gICAgICAgIGxldCBjaGFuZ2VkID0gZmFsc2U7XG4gICAgICAgIGlkcy5mb3JFYWNoKChpZCkgPT4ge1xuICAgICAgICAgICAgaWYgKHJlYWROZXdzLmluZGV4T2YoaWQpIDwgMCkge1xuICAgICAgICAgICAgICAgIHJlc3VsdHMucHVzaChpZCk7XG4gICAgICAgICAgICAgICAgY2hhbmdlZCA9IHRydWU7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgICBpZiAoY2hhbmdlZCkge1xuICAgICAgICAgICAgTmV3c21ha2VyLmxhdGVzdCA9IE5ld3NtYWtlci5sYXRlc3QubWFwKChuKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgcmVhZCA9IE5ld3NtYWtlci53YXNSZWFkKG4uaWQsIHJlc3VsdHMpO1xuICAgICAgICAgICAgICAgIHJldHVybiB7Li4ubiwgcmVhZH07XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIE5ld3NtYWtlci5vblVwZGF0ZSgpO1xuICAgICAgICAgICAgY29uc3Qgb2JqID0ge3JlYWROZXdzOiByZXN1bHRzfTtcbiAgICAgICAgICAgIGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgICAgICAgICB3cml0ZUxvY2FsU3RvcmFnZShvYmopLFxuICAgICAgICAgICAgICAgIHdyaXRlU3luY1N0b3JhZ2Uob2JqKSxcbiAgICAgICAgICAgICAgICBOZXdzbWFrZXIuc3RhdGVNYW5hZ2VyLnNhdmVTdGF0ZSgpLFxuICAgICAgICAgICAgXSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBzdGF0aWMgYXN5bmMgbWFya0FzRGlzcGxheWVkKGlkczogc3RyaW5nW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgTmV3c21ha2VyLmluaXQoKTtcbiAgICAgICAgY29uc3QgZGlzcGxheWVkTmV3cyA9IGF3YWl0IE5ld3NtYWtlci5nZXREaXNwbGF5ZWROZXdzKCk7XG4gICAgICAgIGNvbnN0IHJlc3VsdHMgPSBkaXNwbGF5ZWROZXdzLnNsaWNlKCk7XG4gICAgICAgIGxldCBjaGFuZ2VkID0gZmFsc2U7XG4gICAgICAgIGlkcy5mb3JFYWNoKChpZCkgPT4ge1xuICAgICAgICAgICAgaWYgKGRpc3BsYXllZE5ld3MuaW5kZXhPZihpZCkgPCAwKSB7XG4gICAgICAgICAgICAgICAgcmVzdWx0cy5wdXNoKGlkKTtcbiAgICAgICAgICAgICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICAgIGlmIChjaGFuZ2VkKSB7XG4gICAgICAgICAgICBOZXdzbWFrZXIubGF0ZXN0ID0gTmV3c21ha2VyLmxhdGVzdC5tYXAoKG4pID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBkaXNwbGF5ZWQgPSBOZXdzbWFrZXIud2FzRGlzcGxheWVkKG4uaWQsIHJlc3VsdHMpO1xuICAgICAgICAgICAgICAgIHJldHVybiB7Li4ubiwgZGlzcGxheWVkfTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgTmV3c21ha2VyLm9uVXBkYXRlKCk7XG4gICAgICAgICAgICBjb25zdCBvYmogPSB7ZGlzcGxheWVkTmV3czogcmVzdWx0c307XG4gICAgICAgICAgICBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICAgICAgICAgICAgd3JpdGVMb2NhbFN0b3JhZ2Uob2JqKSxcbiAgICAgICAgICAgICAgICB3cml0ZVN5bmNTdG9yYWdlKG9iaiksXG4gICAgICAgICAgICAgICAgTmV3c21ha2VyLnN0YXRlTWFuYWdlci5zYXZlU3RhdGUoKSxcbiAgICAgICAgICAgIF0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgd2FzUmVhZChpZDogc3RyaW5nLCByZWFkTmV3czogc3RyaW5nW10pOiBib29sZWFuIHtcbiAgICAgICAgcmV0dXJuIHJlYWROZXdzLmluY2x1ZGVzKGlkKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyB3YXNEaXNwbGF5ZWQoaWQ6IHN0cmluZywgZGlzcGxheWVkTmV3czogc3RyaW5nW10pOiBib29sZWFuIHtcbiAgICAgICAgcmV0dXJuIGRpc3BsYXllZE5ld3MuaW5jbHVkZXMoaWQpO1xuICAgIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNldE5ld3NGb3JUZXN0aW5nKG5ld3M6IE5ld3NbXSk6IHZvaWQge1xuICAgIGlmIChfX1RFU1RfXykge1xuICAgICAgICBuZXdzRm9yVGVzdGluZyA9IG5ld3M7XG4gICAgfVxufVxuIiwiaW1wb3J0IHtpc09wZXJhfSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5cbi8vIE9uIFRodW5kZXJiaXJkLCBzb21ldGltZXMgc2VuZGVyLnRhYiBpcyB1bmRlZmluZWQgYnV0IGFjY2Vzc2luZyBpdCB3aWxsIHRocm93IGEgdmVyeSBuaWNlIGVycm9yLlxuLy8gT24gVml2YWxkaSwgc29tZXRpbWVzIHNlbmRlci50YWIgaXMgdW5kZWZpbmVkIGFzIHdlbGwsIGJ1dCBlcnJvciBpcyBub3QgdmVyeSBoZWxwZnVsLlxuLy8gT24gT3BlcmEsIHNlbmRlci50YWIuaW5kZXggPT09IC0xLlxuZXhwb3J0IGZ1bmN0aW9uIGlzUGFuZWwoc2VuZGVyOiBjaHJvbWUucnVudGltZS5NZXNzYWdlU2VuZGVyKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHR5cGVvZiBzZW5kZXIgPT09ICd1bmRlZmluZWQnIHx8IHR5cGVvZiBzZW5kZXIudGFiID09PSAndW5kZWZpbmVkJyB8fCAoaXNPcGVyYSAmJiBzZW5kZXIudGFiLmluZGV4ID09PSAtMSk7XG59XG4iLCJpbXBvcnQge2NhbkluamVjdFNjcmlwdH0gZnJvbSAnLi4vYmFja2dyb3VuZC91dGlscy9leHRlbnNpb24tYXBpJztcbmltcG9ydCB0eXBlIHtNZXNzYWdlQkd0b0NTLCBNZXNzYWdlQ1N0b0JHLCBNZXNzYWdlVUl0b0JHfSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge01lc3NhZ2VUeXBlQ1N0b0JHLCBNZXNzYWdlVHlwZUJHdG9DUywgTWVzc2FnZVR5cGVVSXRvQkd9IGZyb20gJy4uL3V0aWxzL21lc3NhZ2UnO1xuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7U3RhdGVNYW5hZ2VyfSBmcm9tICcuLi91dGlscy9zdGF0ZS1tYW5hZ2VyJztcbmltcG9ydCB7Z2V0QWN0aXZlVGFiLCBxdWVyeVRhYnN9IGZyb20gJy4uL3V0aWxzL3RhYnMnO1xuaW1wb3J0IHtnZXRVUkxIb3N0T3JQcm90b2NvbH0gZnJvbSAnLi4vdXRpbHMvdXJsJztcbmltcG9ydCBJY29uTWFuYWdlciBmcm9tICcuL2ljb24tbWFuYWdlcic7XG5cbmltcG9ydCB7bWFrZUZpcmVmb3hIYXBweX0gZnJvbSAnLi9tYWtlLWZpcmVmb3gtaGFwcHknO1xuaW1wb3J0IHtBU1NFUlQsIGxvZ0luZm8sIGxvZ1dhcm59IGZyb20gJy4vdXRpbHMvbG9nJztcbmltcG9ydCB0eXBlIHtGaWxlTG9hZGVyfSBmcm9tICcuL3V0aWxzL25ldHdvcmsnO1xuaW1wb3J0IHtjcmVhdGVGaWxlTG9hZGVyfSBmcm9tICcuL3V0aWxzL25ldHdvcmsnO1xuaW1wb3J0IHtpc1BhbmVsfSBmcm9tICcuL3V0aWxzL3RhYic7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5pbnRlcmZhY2UgVGFiTWFuYWdlck9wdGlvbnMge1xuICAgIGdldENvbm5lY3Rpb25NZXNzYWdlOiAodGFiVVJsOiBzdHJpbmcsIHVybDogc3RyaW5nLCBpc1RvcEZyYW1lOiBib29sZWFuLCB0b3BGcmFtZUhhc0RhcmtUaGVtZT86IGJvb2xlYW4pID0+IFByb21pc2U8TWVzc2FnZUJHdG9DUz47XG4gICAgZ2V0VGFiTWVzc2FnZTogKHRhYlVSTDogc3RyaW5nLCB1cmw6IHN0cmluZywgaXNUb3BGcmFtZTogYm9vbGVhbikgPT4gTWVzc2FnZUJHdG9DUztcbiAgICBvbkNvbG9yU2NoZW1lQ2hhbmdlOiAoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgRG9jdW1lbnRJbmZvIHtcbiAgICBzY3JpcHRJZDogc3RyaW5nO1xuICAgIGRvY3VtZW50SWQ6IHN0cmluZyB8IG51bGw7XG4gICAgaXNUb3A6IHRydWUgfCB1bmRlZmluZWQ7XG4gICAgdXJsOiBzdHJpbmcgfCBudWxsO1xuICAgIHN0YXRlOiBEb2N1bWVudFN0YXRlO1xuICAgIHRpbWVzdGFtcDogbnVtYmVyO1xuICAgIGRhcmtUaGVtZURldGVjdGVkOiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgVGFiTWFuYWdlclN0YXRlIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHRhYnM6IHtbdGFiSWQ6IG51bWJlcl06IHtbZnJhbWVJZDogbnVtYmVyXTogRG9jdW1lbnRJbmZvfX07XG4gICAgdGltZXN0YW1wOiBudW1iZXI7XG59XG5cbi8qKlxuICogVGhlc2Ugc3RhdGVzIGNvcnJlc3BvbmQgdG8gcG9zc2libGUgZG9jdW1lbnQgc3RhdGVzIGluIFBhZ2UgTGlmZWN5Y2xlIEFQSTpcbiAqIGh0dHBzOi8vZGV2ZWxvcGVycy5nb29nbGUuY29tL3dlYi91cGRhdGVzLzIwMTgvMDcvcGFnZS1saWZlY3ljbGUtYXBpI2RldmVsb3Blci1yZWNvbW1lbmRhdGlvbnMtZm9yLWVhY2gtc3RhdGVcbiAqIFNvbWUgc3RhdGVzIGFyZSBub3QgY3VycmVudGx5IHVzZWQgKHRoZXkgYXJlIGRlY2xhcmVkIGZvciBmdXR1cmUtcHJvb2ZpbmcpLlxuICovXG5lbnVtIERvY3VtZW50U3RhdGUge1xuICAgIEFDVElWRSA9IDAsXG4gICAgUEFTU0lWRSA9IDEsXG4gICAgSElEREVOID0gMixcbiAgICBGUk9aRU4gPSAzLFxuICAgIFRFUk1JTkFURUQgPSA0LFxuICAgIERJU0NBUkRFRCA9IDVcbn1cblxuLyoqXG4gKiBOb3RlOiBPbiBDaHJvbWl1bSBidWlsZHMsIHdlIHVzZSBkb2N1bWVudElkIGlmIGl0IGlzIGF2YWlsYWJsZS5cbiAqIFdlIGF2b2lkIG1lc3NhZ2luZyB1c2luZyBmcmFtZUlkIGVudGlyZWx5IHNpbmNlIHdoZW4gZG9jdW1lbnQgaXMgcHJlLXJlbmRlcmVkLCBpdCBnZXRzIGEgdGVtcG9yYXJ5IGZyYW1lSWRcbiAqIGFuZCBpZiB3ZSBhdHRlbXB0IHRvIHNlbmQgdG8ge2ZyYW1lSWQsIGRvY3VtZW50SWR9IHdpdGggb2xkIGZyYW1lSWQsIHRoZW4gdGhlIG1lc3NhZ2Ugd2lsbCBiZSBkcm9wcGVkLlxuICovXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBUYWJNYW5hZ2VyIHtcbiAgICBwcml2YXRlIHN0YXRpYyB0YWJzOiBUYWJNYW5hZ2VyU3RhdGVbJ3RhYnMnXTtcbiAgICBwcml2YXRlIHN0YXRpYyBzdGF0ZU1hbmFnZXI6IFN0YXRlTWFuYWdlcjxUYWJNYW5hZ2VyU3RhdGU+O1xuICAgIHByaXZhdGUgc3RhdGljIGZpbGVMb2FkZXI6IEZpbGVMb2FkZXIgfCBudWxsID0gbnVsbDtcbiAgICBwcml2YXRlIHN0YXRpYyBvbkNvbG9yU2NoZW1lQ2hhbmdlOiBUYWJNYW5hZ2VyT3B0aW9uc1snb25Db2xvclNjaGVtZUNoYW5nZSddO1xuICAgIHByaXZhdGUgc3RhdGljIGdldFRhYk1lc3NhZ2U6IFRhYk1hbmFnZXJPcHRpb25zWydnZXRUYWJNZXNzYWdlJ107XG4gICAgcHJpdmF0ZSBzdGF0aWMgdGltZXN0YW1wOiBUYWJNYW5hZ2VyU3RhdGVbJ3RpbWVzdGFtcCddO1xuICAgIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IExPQ0FMX1NUT1JBR0VfS0VZID0gJ1RhYk1hbmFnZXItc3RhdGUnO1xuXG4gICAgc3RhdGljIGluaXQoe2dldENvbm5lY3Rpb25NZXNzYWdlLCBvbkNvbG9yU2NoZW1lQ2hhbmdlLCBnZXRUYWJNZXNzYWdlfTogVGFiTWFuYWdlck9wdGlvbnMpOiB2b2lkIHtcbiAgICAgICAgVGFiTWFuYWdlci5zdGF0ZU1hbmFnZXIgPSBuZXcgU3RhdGVNYW5hZ2VyPFRhYk1hbmFnZXJTdGF0ZT4oVGFiTWFuYWdlci5MT0NBTF9TVE9SQUdFX0tFWSwgdGhpcywge3RhYnM6IHt9LCB0aW1lc3RhbXA6IDB9LCBsb2dXYXJuKTtcbiAgICAgICAgVGFiTWFuYWdlci50YWJzID0ge307XG4gICAgICAgIFRhYk1hbmFnZXIub25Db2xvclNjaGVtZUNoYW5nZSA9IG9uQ29sb3JTY2hlbWVDaGFuZ2U7XG4gICAgICAgIFRhYk1hbmFnZXIuZ2V0VGFiTWVzc2FnZSA9IGdldFRhYk1lc3NhZ2U7XG5cbiAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlOiBNZXNzYWdlQ1N0b0JHIHwgTWVzc2FnZVVJdG9CRywgc2VuZGVyLCBzZW5kUmVzcG9uc2UpOiBib29sZWFuID0+IHtcbiAgICAgICAgICAgIGlmIChpc0ZpcmVmb3ggJiYgbWFrZUZpcmVmb3hIYXBweShtZXNzYWdlLCBzZW5kZXIsIHNlbmRSZXNwb25zZSkpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBzd2l0Y2ggKG1lc3NhZ2UudHlwZSkge1xuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuRE9DVU1FTlRfQ09OTkVDVDoge1xuICAgICAgICAgICAgICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjNfXyAmJiBpc1BhbmVsKHNlbmRlcikpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuVU5TVVBQT1JURURfU0VOREVSLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgVGFiTWFuYWdlci5vbkNvbG9yU2NoZW1lTWVzc2FnZShtZXNzYWdlLCBzZW5kZXIpO1xuXG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHJlcGx5ID0gKHRhYlVSTDogc3RyaW5nLCB1cmw6IHN0cmluZywgaXNUb3BGcmFtZTogYm9vbGVhbiwgdG9wRnJhbWVIYXNEYXJrVGhlbWU/OiBib29sZWFuKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBnZXRDb25uZWN0aW9uTWVzc2FnZSh0YWJVUkwsIHVybCwgaXNUb3BGcmFtZSwgdG9wRnJhbWVIYXNEYXJrVGhlbWUpLnRoZW4oKHJlc3BvbnNlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKCFyZXNwb25zZSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlc3BvbnNlLnNjcmlwdElkID0gbWVzc2FnZS5zY3JpcHRJZCE7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgVGFiTWFuYWdlci5zZW5kRG9jdW1lbnRNZXNzYWdlKHNlbmRlci50YWIhLmlkISwgc2VuZGVyLmRvY3VtZW50SWQhLCByZXNwb25zZSwgc2VuZGVyLmZyYW1lSWQhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICAgICAgICAgIGlmIChpc1BhbmVsKHNlbmRlcikpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIC8vIE5PVEU6IFZpdmFsZGkgYW5kIE9wZXJhIGNhbiBzaG93IGEgcGFnZSBpbiBhIHNpZGUgcGFuZWwsXG4gICAgICAgICAgICAgICAgICAgICAgICAvLyBidXQgaXQgaXMgbm90IHBvc3NpYmxlIHRvIGhhbmRsZSBtZXNzYWdpbmcgY29ycmVjdGx5IChubyB0YWIgSUQsIGZyYW1lIElEKS5cbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoc2VuZGVyICYmIHNlbmRlci50YWIgJiYgdHlwZW9mIHNlbmRlci50YWIuaWQgPT09ICdudW1iZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPE1lc3NhZ2VCR3RvQ1M+KHNlbmRlci50YWIuaWQsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuVU5TVVBQT1JURURfU0VOREVSLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHNjcmlwdElkOiBtZXNzYWdlLnNjcmlwdElkISxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZnJhbWVJZDogc2VuZGVyICYmIHR5cGVvZiBzZW5kZXIuZnJhbWVJZCA9PT0gJ251bWJlcicgPyBzZW5kZXIuZnJhbWVJZCA6IHVuZGVmaW5lZCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc2VuZFJlc3BvbnNlKCd1bnN1cHBvcnRlZFNlbmRlcicpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICAgICAgY29uc3Qge2ZyYW1lSWR9ID0gc2VuZGVyO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBpc1RvcEZyYW1lOiBib29sZWFuID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgPyAoZnJhbWVJZCA9PT0gMCB8fCBtZXNzYWdlLmRhdGEuaXNUb3BGcmFtZSkgOiBmcmFtZUlkID09PSAwO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB1cmwgPSBzZW5kZXIudXJsITtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgdGFiSWQgPSBzZW5kZXIudGFiIS5pZCE7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHNjcmlwdElkID0gbWVzc2FnZS5zY3JpcHRJZCE7XG4gICAgICAgICAgICAgICAgICAgIC8vIENocm9taXVtIDEwNisgbWF5IHByZXJlbmRlciBmcmFtZXMgcmVzdWx0aW5nIGluIHRvcC1sZXZlbCBmcmFtZXMgd2l0aCBjaHJvbWUucnVudGltZS5NZXNzYWdlU2VuZGVyLnRhYi51cmxcbiAgICAgICAgICAgICAgICAgICAgLy8gc2V0IHRvIGNocm9tZTovL25ld3RhYi8gYW5kIHBvc2l0aXZlIGNocm9tZS5ydW50aW1lLk1lc3NhZ2VTZW5kZXIuZnJhbWVJZFxuICAgICAgICAgICAgICAgICAgICBjb25zdCB0YWJVUkwgPSAoKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgaXNUb3BGcmFtZSkgPyB1cmwgOiBzZW5kZXIudGFiIS51cmwhO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBkb2N1bWVudElkOiBzdHJpbmcgfCBudWxsID0gX19DSFJPTUlVTV9NVjNfXyA/IHNlbmRlci5kb2N1bWVudElkISA6IChzZW5kZXIuZG9jdW1lbnRJZCB8fCBudWxsKTtcblxuICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnN0YXRlTWFuYWdlci5sb2FkU3RhdGUoKS50aGVuKCgpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIuYWRkRnJhbWUodGFiSWQsIGZyYW1lSWQhLCBkb2N1bWVudElkLCBzY3JpcHRJZCwgdXJsLCBpc1RvcEZyYW1lKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHRvcEZyYW1lSGFzRGFya1RoZW1lID0gaXNUb3BGcmFtZSA/IGZhbHNlIDogVGFiTWFuYWdlci50YWJzW3RhYklkXT8uWzBdPy5kYXJrVGhlbWVEZXRlY3RlZDtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlcGx5KHRhYlVSTCwgdXJsLCBpc1RvcEZyYW1lLCB0b3BGcmFtZUhhc0RhcmtUaGVtZSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnN0YXRlTWFuYWdlci5zYXZlU3RhdGUoKTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuRE9DVU1FTlRfRk9SR0VUOlxuICAgICAgICAgICAgICAgICAgICBpZiAoIXNlbmRlci50YWIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGxvZ1dhcm4oJ1VuZXhwZWN0ZWQgbWVzc2FnZScsIG1lc3NhZ2UsIHNlbmRlcik7XG4gICAgICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBBU1NFUlQoJ0hhcyBhIHNjcmlwdElkJywgKCkgPT4gQm9vbGVhbihtZXNzYWdlLnNjcmlwdElkKSk7XG4gICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIucmVtb3ZlRnJhbWUoc2VuZGVyLnRhYiEuaWQhLCBzZW5kZXIuZnJhbWVJZCEpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcblxuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuRE9DVU1FTlRfRlJFRVpFOiB7XG4gICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIuc3RhdGVNYW5hZ2VyLmxvYWRTdGF0ZSgpLnRoZW4oKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaW5mbyA9IFRhYk1hbmFnZXIudGFic1tzZW5kZXIudGFiIS5pZCFdW3NlbmRlci5mcmFtZUlkIV07XG4gICAgICAgICAgICAgICAgICAgICAgICBpbmZvLnN0YXRlID0gRG9jdW1lbnRTdGF0ZS5GUk9aRU47XG4gICAgICAgICAgICAgICAgICAgICAgICBpbmZvLnVybCA9IG51bGw7XG4gICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnN0YXRlTWFuYWdlci5zYXZlU3RhdGUoKTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuRE9DVU1FTlRfUkVTVU1FOiB7XG4gICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIub25Db2xvclNjaGVtZU1lc3NhZ2UobWVzc2FnZSwgc2VuZGVyKTtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgdGFiSWQgPSBzZW5kZXIudGFiIS5pZCE7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHRhYlVSTCA9IHNlbmRlci50YWIhLnVybCE7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGZyYW1lSWQgPSBzZW5kZXIuZnJhbWVJZCE7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHVybCA9IHNlbmRlci51cmwhO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBkb2N1bWVudElkOiBzdHJpbmcgfCBudWxsID0gX19DSFJPTUlVTV9NVjNfXyA/IHNlbmRlci5kb2N1bWVudElkISA6IChzZW5kZXIuZG9jdW1lbnRJZCEgfHwgbnVsbCk7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGlzVG9wRnJhbWU6IGJvb2xlYW4gPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSA/IChmcmFtZUlkID09PSAwIHx8IG1lc3NhZ2UuZGF0YS5pc1RvcEZyYW1lKSA6IGZyYW1lSWQgPT09IDA7XG4gICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIuc3RhdGVNYW5hZ2VyLmxvYWRTdGF0ZSgpLnRoZW4oKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKFRhYk1hbmFnZXIudGFic1t0YWJJZF1bZnJhbWVJZF0udGltZXN0YW1wIDwgVGFiTWFuYWdlci50aW1lc3RhbXApIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCByZXNwb25zZSA9IFRhYk1hbmFnZXIuZ2V0VGFiTWVzc2FnZSh0YWJVUkwsIHVybCwgaXNUb3BGcmFtZSk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmVzcG9uc2Uuc2NyaXB0SWQgPSBtZXNzYWdlLnNjcmlwdElkITtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnNlbmREb2N1bWVudE1lc3NhZ2UodGFiSWQsIGRvY3VtZW50SWQhLCByZXNwb25zZSwgZnJhbWVJZCEpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgVGFiTWFuYWdlci50YWJzW3NlbmRlci50YWIhLmlkIV1bc2VuZGVyLmZyYW1lSWQhXSA9IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkb2N1bWVudElkLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHNjcmlwdElkOiBtZXNzYWdlLnNjcmlwdElkISxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB1cmwsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaXNUb3A6IGlzVG9wRnJhbWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHN0YXRlOiBEb2N1bWVudFN0YXRlLkFDVElWRSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkYXJrVGhlbWVEZXRlY3RlZDogZmFsc2UsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGltZXN0YW1wOiBUYWJNYW5hZ2VyLnRpbWVzdGFtcCxcbiAgICAgICAgICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnN0YXRlTWFuYWdlci5zYXZlU3RhdGUoKTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuREFSS19USEVNRV9ERVRFQ1RFRDoge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB0YWJJZCA9IHNlbmRlci50YWIhLmlkITtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZnJhbWVzID0gVGFiTWFuYWdlci50YWJzW3RhYklkXTtcbiAgICAgICAgICAgICAgICAgICAgaWYgKCFmcmFtZXMpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgT2JqZWN0LmVudHJpZXMoZnJhbWVzKSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZnJhbWVJZCA9IE51bWJlcihlbnRyeVswXSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBmcmFtZSA9IGVudHJ5WzFdO1xuICAgICAgICAgICAgICAgICAgICAgICAgZnJhbWUuZGFya1RoZW1lRGV0ZWN0ZWQgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3Qge2RvY3VtZW50SWQsIHNjcmlwdElkfSA9IGZyYW1lO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGRvY3VtZW50SWQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBtZXNzYWdlID0ge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiBNZXNzYWdlVHlwZUJHdG9DUy5DTEVBTl9VUCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgc2NyaXB0SWQsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnNlbmREb2N1bWVudE1lc3NhZ2UodGFiSWQsIGRvY3VtZW50SWQsIG1lc3NhZ2UsIGZyYW1lSWQpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGZyYW1lSWQgPT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHt0YWJJZCwgaXNBY3RpdmU6IGZhbHNlfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZUNTdG9CRy5GRVRDSDoge1xuICAgICAgICAgICAgICAgICAgICAvLyBVc2luZyBjdXN0b20gcmVzcG9uc2UgZHVlIHRvIENocm9tZSBhbmQgRmlyZWZveCBpbmNvbXBhdGliaWxpdHlcbiAgICAgICAgICAgICAgICAgICAgLy8gU29tZXRpbWVzIGZldGNoIGVycm9yIGJlaGF2ZXMgbGlrZSBzeW5jaHJvbm91cyBhbmQgc2VuZHMgYHVuZGVmaW5lZGBcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgaWQgPSBtZXNzYWdlLmlkO1xuICAgICAgICAgICAgICAgICAgICAvLyBXZSBkbyBub3QgbmVlZCB0byB1c2Ugc2NyaXB0SWQgaGVyZSBzaW5jZSBldmVyeSByZXF1ZXN0IGhhcyBhIHVuaXF1ZSBpZCBhbHJlYWR5XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHNlbmRSZXNwb25zZSA9IChyZXNwb25zZTogUGFydGlhbDxNZXNzYWdlQkd0b0NTPikgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgVGFiTWFuYWdlci5zZW5kRG9jdW1lbnRNZXNzYWdlKHNlbmRlci50YWIhLmlkISwgc2VuZGVyLmRvY3VtZW50SWQhLCB7dHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuRkVUQ0hfUkVTUE9OU0UsIGlkLCAuLi5yZXNwb25zZX0sIHNlbmRlci5mcmFtZUlkISk7XG4gICAgICAgICAgICAgICAgICAgIH07XG5cbiAgICAgICAgICAgICAgICAgICAgaWYgKF9fVEhVTkRFUkJJUkRfXykge1xuICAgICAgICAgICAgICAgICAgICAgICAgLy8gSW4gdGh1bmRlcmJpcmQgc29tZSBDU1MgaXMgbG9hZGVkIG9uIGEgY2hyb21lOi8vIFVSTC5cbiAgICAgICAgICAgICAgICAgICAgICAgIC8vIFRodW5kZXJiaXJkIHJlc3RyaWN0ZWQgQWRkLW9ucyB0byBsb2FkIHRob3NlIFVSTCdzLlxuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKChtZXNzYWdlLmRhdGEudXJsIGFzIHN0cmluZykuc3RhcnRzV2l0aCgnY2hyb21lOi8vJykpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBzZW5kUmVzcG9uc2Uoe2RhdGE6IG51bGx9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgY29uc3Qge3VybCwgcmVzcG9uc2VUeXBlLCBtaW1lVHlwZSwgb3JpZ2lufSA9IG1lc3NhZ2UuZGF0YTtcbiAgICAgICAgICAgICAgICAgICAgaWYgKCFUYWJNYW5hZ2VyLmZpbGVMb2FkZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIuZmlsZUxvYWRlciA9IGNyZWF0ZUZpbGVMb2FkZXIoKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLmZpbGVMb2FkZXIuZ2V0KHt1cmwsIHJlc3BvbnNlVHlwZSwgbWltZVR5cGUsIG9yaWdpbn0pLnRoZW4oKHJlc3BvbnNlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAocmVzcG9uc2UuZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBlcnIgPSByZXNwb25zZS5lcnJvcjtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBzZW5kUmVzcG9uc2Uoe2Vycm9yOiBlcnI/Lm1lc3NhZ2UgPz8gZXJyfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7ZGF0YTogcmVzcG9uc2UuZGF0YX0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgY2FzZSBNZXNzYWdlVHlwZVVJdG9CRy5DT0xPUl9TQ0hFTUVfQ0hBTkdFOlxuICAgICAgICAgICAgICAgICAgICAvLyBmYWxsdGhyb3VnaFxuICAgICAgICAgICAgICAgIGNhc2UgTWVzc2FnZVR5cGVDU3RvQkcuQ09MT1JfU0NIRU1FX0NIQU5HRTpcbiAgICAgICAgICAgICAgICAgICAgVGFiTWFuYWdlci5vbkNvbG9yU2NoZW1lTWVzc2FnZShtZXNzYWdlIGFzIE1lc3NhZ2VDU3RvQkcsIHNlbmRlcik7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgY2hyb21lLnRhYnMub25SZW1vdmVkLmFkZExpc3RlbmVyKGFzeW5jICh0YWJJZCkgPT4gVGFiTWFuYWdlci5yZW1vdmVGcmFtZSh0YWJJZCwgMCkpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIHNlbmREb2N1bWVudE1lc3NhZ2UodGFiSWQ6IG51bWJlciwgZG9jdW1lbnRJZDogc3RyaW5nLCBtZXNzYWdlOiBNZXNzYWdlQkd0b0NTLCBmcmFtZUlkOiBudW1iZXIpIHtcbiAgICAgICAgaWYgKGZyYW1lSWQgPT09IDApIHtcbiAgICAgICAgICAgIGNvbnN0IHRoZW1lTWVzc2FnZVR5cGVzOiBNZXNzYWdlVHlwZUJHdG9DU1tdID0gW1xuICAgICAgICAgICAgICAgIE1lc3NhZ2VUeXBlQkd0b0NTLkFERF9DU1NfRklMVEVSLFxuICAgICAgICAgICAgICAgIE1lc3NhZ2VUeXBlQkd0b0NTLkFERF9EWU5BTUlDX1RIRU1FLFxuICAgICAgICAgICAgICAgIE1lc3NhZ2VUeXBlQkd0b0NTLkFERF9TVEFUSUNfVEhFTUUsXG4gICAgICAgICAgICAgICAgTWVzc2FnZVR5cGVCR3RvQ1MuQUREX1NWR19GSUxURVIsXG4gICAgICAgICAgICBdO1xuICAgICAgICAgICAgaWYgKHRoZW1lTWVzc2FnZVR5cGVzLmluY2x1ZGVzKG1lc3NhZ2UudHlwZSkpIHtcbiAgICAgICAgICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHt0YWJJZCwgaXNBY3RpdmU6IHRydWUsIGNvbG9yU2NoZW1lOiBtZXNzYWdlLmRhdGE/LnRoZW1lPy5tb2RlID8gJ2RhcmsnIDogJ2xpZ2h0J30pO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChtZXNzYWdlLnR5cGUgPT09IE1lc3NhZ2VUeXBlQkd0b0NTLkNMRUFOX1VQKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgaXNBY3RpdmUgPSBUYWJNYW5hZ2VyLnRhYnNbdGFiSWRdPy5bMF0/LnVybD8uc3RhcnRzV2l0aCgnaHR0cHM6Ly9kYXJrcmVhZGVyLm9yZy8nKTtcbiAgICAgICAgICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHt0YWJJZCwgaXNBY3RpdmV9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChfX0NIUk9NSVVNX01WM19fKSB7XG4gICAgICAgICAgICAvLyBPbiBNVjMsIENocm9taXVtIGhhcyBhIGJ1ZyB3aGljaCBwcmV2ZW50cyBzZW5kaW5nIG1lc3NhZ2VzIHRvIHByZS1yZW5kZXJlZCBmcmFtZXMgd2l0aG91dCBzcGVjaWZ5aW5nIGZyYW1lSWRcbiAgICAgICAgICAgIC8vIEZ1cnRoZXJtb3JlLCBpZiB3ZSBzZW5kIGEgbWVzc2FnZSBhZGRyZXNzZWQgdG8gYSB0ZW1wb3JhcnkgZnJhbWVJZCBhZnRlciB0aGUgZG9jdW1lbnQgZXhpdHMgcHJlcmVuZGVyIHN0YXRlLFxuICAgICAgICAgICAgLy8gdGhlIG1lc3NhZ2Ugd2lsbCBhbHNvIGZhaWwgdG8gYmUgZGVsaXZlcmVkLlxuICAgICAgICAgICAgLy9cbiAgICAgICAgICAgIC8vIFRvIHdvcmsgYXJvdW5kIHRoaXM6XG4gICAgICAgICAgICAvLyAgMS4gQXR0ZW1wdCB0byBzZW5kIHRoZSBtZXNzYWdlIGJ5IGRvY3VtZW50SWQuIElmIHRoaXMgZmFpbHMsIHRoaXMgbWVhbnMgdGhlIGRvY3VtZW50IGlzIGluIHByZXJlbmRlciBzdGF0ZS5cbiAgICAgICAgICAgIC8vICAyLiBBdHRlbXB0IHRvIHNlbmQgdGhlIG1lc3NhZ2UgYnkgZG9jdW1lbnRJZCBhbmQgdGVtcG9yYXJ5IGZyYW1lSWQuIElmIHRoaXMgZmFpbHMsIHRoaXMgbWVhbnMgdGhlIGRvY3VtZW50XG4gICAgICAgICAgICAvLyAgICAgZWl0aGVyIGFscmVhZHkgZXhpdGVkIHByZS1yZW5kZXJlZCBzdGF0ZSBvciB3YXMgZGlzY2FyZGVkLlxuICAgICAgICAgICAgLy8gIDMuIEF0dGVtcHQgdG8gc2VuZCB0aGUgbWVzc2FnZSBieSBkb2N1bWVudElkIChvbWl0dGluZyB0aGUgcGVybWFuZW50IGZyYW1lSWQgd2hpY2ggaXMgMCkuSWYgdGhpcyBmYWlscywgdGhpc1xuICAgICAgICAgICAgLy8gICAgIG1lYW5zIHRoZSBkb2N1bWVudCB3YXMgYWxyZWFkeSBkaXNjYXJkZWQuXG4gICAgICAgICAgICAvL1xuICAgICAgICAgICAgLy8gTW9yZSBpbmZvOiBodHRwczovL2NyYnVnLmNvbS8xNDU1ODE3XG5cbiAgICAgICAgICAgIGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPE1lc3NhZ2VCR3RvQ1M+KHRhYklkLCBtZXNzYWdlLCB7ZG9jdW1lbnRJZH0pLmNhdGNoKCgpID0+XG4gICAgICAgICAgICAgICAgY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8TWVzc2FnZUJHdG9DUz4odGFiSWQsIG1lc3NhZ2UsIHtmcmFtZUlkLCBkb2N1bWVudElkfSkuY2F0Y2goKCkgPT5cbiAgICAgICAgICAgICAgICAgICAgY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8TWVzc2FnZUJHdG9DUz4odGFiSWQsIG1lc3NhZ2UsIHtkb2N1bWVudElkfSkuY2F0Y2goKCkgPT4geyAvKiBub29wICovIH0pXG4gICAgICAgICAgICAgICAgKVxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjJfXykge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8TWVzc2FnZUJHdG9DUz4odGFiSWQsIG1lc3NhZ2UsIGRvY3VtZW50SWQgPyB7ZG9jdW1lbnRJZH0gOiB7ZnJhbWVJZH0pO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPE1lc3NhZ2VCR3RvQ1M+KHRhYklkLCBtZXNzYWdlLCB7ZnJhbWVJZH0pO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIG9uQ29sb3JTY2hlbWVNZXNzYWdlKG1lc3NhZ2U6IE1lc3NhZ2VDU3RvQkcsIHNlbmRlcjogY2hyb21lLnJ1bnRpbWUuTWVzc2FnZVNlbmRlcikge1xuICAgICAgICBBU1NFUlQoJ1RhYk1hbmFnZXIub25Db2xvclNjaGVtZU1lc3NhZ2UgaXMgc2V0JywgKCkgPT4gQm9vbGVhbihUYWJNYW5hZ2VyLm9uQ29sb3JTY2hlbWVDaGFuZ2UpKTtcblxuICAgICAgICAvLyBXZSBob25vciBvbmx5IG1lc3NhZ2VzIHdoaWNoIGNvbWUgZnJvbSB0YWIncyB0b3AgZnJhbWVcbiAgICAgICAgLy8gYmVjYXVzZSBzdWItZnJhbWVzIGNvbG9yIHNjaGVtZSBjYW4gYmUgb3ZlcnJpZGRlbiBieSBzdHlsZSB3aXRoIHByZWZlcnMtY29sb3Itc2NoZW1lXG4gICAgICAgIC8vIFRPRE8oTVYzKTogaW5zdGVhZCBvZiBkcm9wcGluZyB0aGVzZSBtZXNzYWdlcywgY29uc2lkZXIgbWFraW5nIGEgcXVlcnkgdG8gYW4gYXV0aG9yaXRhdGl2ZSBzb3VyY2VcbiAgICAgICAgLy8gbGlrZSBvZmZzY3JlZW4gZG9jdW1lbnRcbiAgICAgICAgaWYgKHNlbmRlciAmJiBzZW5kZXIuZnJhbWVJZCA9PT0gMCkge1xuICAgICAgICAgICAgVGFiTWFuYWdlci5vbkNvbG9yU2NoZW1lQ2hhbmdlKG1lc3NhZ2UuZGF0YS5pc0RhcmspO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYWRkRnJhbWUodGFiSWQ6IG51bWJlciwgZnJhbWVJZDogbnVtYmVyLCBkb2N1bWVudElkOiBzdHJpbmcgfCBudWxsLCBzY3JpcHRJZDogc3RyaW5nLCB1cmw6IHN0cmluZywgaXNUb3A6IGJvb2xlYW4pIHtcbiAgICAgICAgbGV0IGZyYW1lczoge1tmcmFtZUlkOiBudW1iZXJdOiBEb2N1bWVudEluZm99O1xuICAgICAgICBpZiAoVGFiTWFuYWdlci50YWJzW3RhYklkXSkge1xuICAgICAgICAgICAgZnJhbWVzID0gVGFiTWFuYWdlci50YWJzW3RhYklkXTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGZyYW1lcyA9IHt9O1xuICAgICAgICAgICAgVGFiTWFuYWdlci50YWJzW3RhYklkXSA9IGZyYW1lcztcbiAgICAgICAgfVxuICAgICAgICBmcmFtZXNbZnJhbWVJZF0gPSB7XG4gICAgICAgICAgICBkb2N1bWVudElkLFxuICAgICAgICAgICAgc2NyaXB0SWQsXG4gICAgICAgICAgICB1cmwsXG4gICAgICAgICAgICBpc1RvcDogaXNUb3AgfHwgdW5kZWZpbmVkLFxuICAgICAgICAgICAgc3RhdGU6IERvY3VtZW50U3RhdGUuQUNUSVZFLFxuICAgICAgICAgICAgZGFya1RoZW1lRGV0ZWN0ZWQ6IGZhbHNlLFxuICAgICAgICAgICAgdGltZXN0YW1wOiBUYWJNYW5hZ2VyLnRpbWVzdGFtcCxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyByZW1vdmVGcmFtZSh0YWJJZDogbnVtYmVyLCBmcmFtZUlkOiBudW1iZXIpIHtcbiAgICAgICAgYXdhaXQgVGFiTWFuYWdlci5zdGF0ZU1hbmFnZXIubG9hZFN0YXRlKCk7XG5cbiAgICAgICAgaWYgKGZyYW1lSWQgPT09IDApIHtcbiAgICAgICAgICAgIGRlbGV0ZSBUYWJNYW5hZ2VyLnRhYnNbdGFiSWRdO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKFRhYk1hbmFnZXIudGFic1t0YWJJZF0gJiYgVGFiTWFuYWdlci50YWJzW3RhYklkXVtmcmFtZUlkXSkge1xuICAgICAgICAgICAgLy8gV2UgbmVlZCB0byB1c2UgZGVsZXRlIGhlcmUgYmVjYXVzZSBPYmplY3QuZW50cmllcygpXG4gICAgICAgICAgICAvLyBpbiBzZW5kTWVzc2FnZSgpIHdvdWxkIGVudW1lcmF0ZSB1bmRlZmluZWQgYXMgd2VsbC5cbiAgICAgICAgICAgIGRlbGV0ZSBUYWJNYW5hZ2VyLnRhYnNbdGFiSWRdW2ZyYW1lSWRdO1xuICAgICAgICB9XG5cbiAgICAgICAgVGFiTWFuYWdlci5zdGF0ZU1hbmFnZXIuc2F2ZVN0YXRlKCk7XG4gICAgfVxuXG4gICAgc3RhdGljIGFzeW5jIGNsZWFuU3RhdGUoKSB7XG4gICAgICAgIGF3YWl0IFRhYk1hbmFnZXIuc3RhdGVNYW5hZ2VyLmxvYWRTdGF0ZSgpO1xuXG4gICAgICAgIGNvbnN0IGFjdHVhbFRhYnMgPSBhd2FpdCBxdWVyeVRhYnMoe30pO1xuICAgICAgICBjb25zdCB0YWJJZHMgPSBPYmplY3Qua2V5cyhUYWJNYW5hZ2VyLnRhYnMpLm1hcCgoaWQpID0+IE51bWJlcihpZCkpO1xuICAgICAgICBjb25zdCBzdGFsZVRhYnMgPSBuZXcgU2V0KHRhYklkcyk7XG4gICAgICAgIGFjdHVhbFRhYnMuZm9yRWFjaCgoYWN0dWFsVGFiKSA9PiB7XG4gICAgICAgICAgICBjb25zdCB0YWJJZCA9IGFjdHVhbFRhYi5pZDtcbiAgICAgICAgICAgIGlmICh0YWJJZCkge1xuICAgICAgICAgICAgICAgIHN0YWxlVGFicy5kZWxldGUodGFiSWQpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgc3RhbGVUYWJzLmZvckVhY2goKHN0YWxlVGFiSWQpID0+IHtcbiAgICAgICAgICAgIGlmIChUYWJNYW5hZ2VyLnRhYnNbc3RhbGVUYWJJZF0pIHtcbiAgICAgICAgICAgICAgICBkZWxldGUgVGFiTWFuYWdlci50YWJzW3N0YWxlVGFiSWRdO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcblxuICAgICAgICBUYWJNYW5hZ2VyLnN0YXRlTWFuYWdlci5zYXZlU3RhdGUoKTtcbiAgICB9XG5cbiAgICBzdGF0aWMgYXN5bmMgZ2V0VGFiVVJMKHRhYjogY2hyb21lLnRhYnMuVGFiIHwgbnVsbCk6IFByb21pc2U8c3RyaW5nPiB7XG4gICAgICAgIGlmIChfX0NIUk9NSVVNX01WM19fKSB7XG4gICAgICAgICAgICBpZiAoIXRhYikge1xuICAgICAgICAgICAgICAgIHJldHVybiAnYWJvdXQ6YmxhbmsnO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICByZXR1cm4gKGF3YWl0IGNocm9tZS50YWJzLmdldCh0YWIuaWQhKSkudXJsIHx8ICdhYm91dDpibGFuayc7XG4gICAgICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIChhd2FpdCBjaHJvbWUuc2NyaXB0aW5nLmV4ZWN1dGVTY3JpcHQoe1xuICAgICAgICAgICAgICAgICAgICAgICAgdGFyZ2V0OiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGFiSWQ6IHRhYi5pZCEsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZnJhbWVJZHM6IFswXSxcbiAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICB3b3JsZDogJ01BSU4nLFxuICAgICAgICAgICAgICAgICAgICAgICAgaW5qZWN0SW1tZWRpYXRlbHk6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICBmdW5jOiAoKSA9PiB3aW5kb3cubG9jYXRpb24uaHJlZixcbiAgICAgICAgICAgICAgICAgICAgfSkpWzBdLnJlc3VsdCB8fCAnYWJvdXQ6YmxhbmsnO1xuICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZXJyTWVzc2FnZSA9IFN0cmluZyhlKTtcbiAgICAgICAgICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgICAgICAgICAgZXJyTWVzc2FnZS5pbmNsdWRlcygnY2hyb21lOi8vJykgfHxcbiAgICAgICAgICAgICAgICAgICAgICAgIGVyck1lc3NhZ2UuaW5jbHVkZXMoJ2Nocm9tZS1leHRlbnNpb246Ly8nKSB8fFxuICAgICAgICAgICAgICAgICAgICAgICAgZXJyTWVzc2FnZS5pbmNsdWRlcygnZ2FsbGVyeScpXG4gICAgICAgICAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuICdjaHJvbWU6Ly9wcm90ZWN0ZWQnO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiAnYWJvdXQ6YmxhbmsnO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICAvLyBJdCBjYW4gaGFwcGVuIGluIGNhc2VzIHdoZXJlYnkgdGhlIHRhYi51cmwgaXMgZW1wdHkuXG4gICAgICAgIC8vIEx1Y2tpbHkgdGhpcyBvbmx5IGFuZCB3aWxsIG9ubHkgaGFwcGVuIG9uIGBhYm91dDpibGFua2AtbGlrZSBwYWdlcy5cbiAgICAgICAgLy8gRHVlIHRvIHRoaXMgd2UgY2FuIHNhZmVseSB1c2UgYGFib3V0OmJsYW5rYCBhcyBmYWxsYmFjayB2YWx1ZS5cbiAgICAgICAgLy8gSW4gc29tZSBleHRyYW9yZGluYXJ5IGNpcmN1bXN0YW5jZXMgdGFiIG1heSBiZSB1bmRlZmluZWQuXG4gICAgICAgIHJldHVybiB0YWIgJiYgdGFiLnVybCB8fCAnYWJvdXQ6YmxhbmsnO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyB1cGRhdGVDb250ZW50U2NyaXB0KG9wdGlvbnM6IHtydW5PblByb3RlY3RlZFBhZ2VzOiBib29sZWFufSk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICAoYXdhaXQgcXVlcnlUYWJzKHtkaXNjYXJkZWQ6IGZhbHNlfSkpXG4gICAgICAgICAgICAuZmlsdGVyKCh0YWIpID0+IF9fQ0hST01JVU1fTVYzX18gfHwgb3B0aW9ucy5ydW5PblByb3RlY3RlZFBhZ2VzIHx8IGNhbkluamVjdFNjcmlwdCh0YWIudXJsKSlcbiAgICAgICAgICAgIC5maWx0ZXIoKHRhYikgPT4gIVRhYk1hbmFnZXIudGFic1t0YWIuaWQhXSlcbiAgICAgICAgICAgIC5mb3JFYWNoKCh0YWIpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICAgICAgICAgICAgICBjaHJvbWUuc2NyaXB0aW5nLmV4ZWN1dGVTY3JpcHQoe1xuICAgICAgICAgICAgICAgICAgICAgICAgdGFyZ2V0OiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGFiSWQ6IHRhYi5pZCEsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgYWxsRnJhbWVzOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIGZpbGVzOiBbJy9pbmplY3QvaW5kZXguanMnXSxcbiAgICAgICAgICAgICAgICAgICAgfSwgKCkgPT4gbG9nSW5mbygnQ291bGQgbm90IHVwZGF0ZSBjb250ZW50IHNjcmlwdCBpbiB0YWInLCB0YWIsIGNocm9tZS5ydW50aW1lLmxhc3RFcnJvcikpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGNocm9tZS50YWJzLmV4ZWN1dGVTY3JpcHQodGFiLmlkISwge1xuICAgICAgICAgICAgICAgICAgICAgICAgcnVuQXQ6ICdkb2N1bWVudF9zdGFydCcsXG4gICAgICAgICAgICAgICAgICAgICAgICBmaWxlOiAnL2luamVjdC9pbmRleC5qcycsXG4gICAgICAgICAgICAgICAgICAgICAgICBhbGxGcmFtZXM6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICBtYXRjaEFib3V0Qmxhbms6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0pO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyByZWdpc3Rlck1haWxEaXNwbGF5U2NyaXB0KCk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBhd2FpdCAoY2hyb21lIGFzIGFueSkubWVzc2FnZURpc3BsYXlTY3JpcHRzLnJlZ2lzdGVyKHtcbiAgICAgICAgICAgIGpzOiBbXG4gICAgICAgICAgICAgICAge2ZpbGU6ICcvaW5qZWN0L2ZhbGxiYWNrLmpzJ30sXG4gICAgICAgICAgICAgICAge2ZpbGU6ICcvaW5qZWN0L2luZGV4LmpzJ30sXG4gICAgICAgICAgICBdLFxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBzZW5kTWVzc2FnZSB3aWxsIHNlbmQgYSB0YWIgbWVzc2FnZXMgdG8gYWxsIGFjdGl2ZSB0YWJzIGFuZCB0aGVpciBmcmFtZXMuXG4gICAgLy8gSWYgb25seVVwZGF0ZUFjdGl2ZVRhYiBpcyBzcGVjaWZpZWQsIGl0IHdpbGwgb25seSBzZW5kIGEgbmV3IG1lc3NhZ2UgdG8gYW55XG4gICAgLy8gdGFiIHRoYXQgbWF0Y2hlcyB0aGUgYWN0aXZlIHRhYidzIGhvc3RuYW1lLiBUaGlzIGlzIHRvIGVuc3VyZSB0aGF0IHdoZW4gYSB1c2VyXG4gICAgLy8gaGFzIG11bHRpcGxlIHRhYnMgb2YgdGhlIHNhbWUgd2Vic2l0ZSwgZXZlcnkgdGFiIHdpbGwgcmVjZWl2ZSB0aGUgbmV3IG1lc3NhZ2VcbiAgICAvLyBhbmQgbm90IGp1c3QgdGhhdCB0YWIgYXMgRGFyayBSZWFkZXIgY3VycmVudGx5IGRvZXNuJ3QgaGF2ZSBwZXItdGFiIG9wZXJhdGlvbnMsXG4gICAgLy8gdGhpcyBzaG91bGQgYmUgdGhlIGV4cGVjdGVkIGJlaGF2aW9yLlxuICAgIHN0YXRpYyBhc3luYyBzZW5kTWVzc2FnZShvbmx5VXBkYXRlQWN0aXZlVGFiID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgVGFiTWFuYWdlci50aW1lc3RhbXArKztcblxuICAgICAgICBjb25zdCBhY3RpdmVUYWJIb3N0bmFtZSA9IG9ubHlVcGRhdGVBY3RpdmVUYWIgPyBnZXRVUkxIb3N0T3JQcm90b2NvbChhd2FpdCBUYWJNYW5hZ2VyLmdldEFjdGl2ZVRhYlVSTCgpKSA6IG51bGw7XG5cbiAgICAgICAgKGF3YWl0IHF1ZXJ5VGFicyh7ZGlzY2FyZGVkOiBmYWxzZX0pKVxuICAgICAgICAgICAgLmZpbHRlcigodGFiKSA9PiBCb29sZWFuKFRhYk1hbmFnZXIudGFic1t0YWIuaWQhXSkpXG4gICAgICAgICAgICAuZm9yRWFjaCgodGFiKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgZnJhbWVzID0gVGFiTWFuYWdlci50YWJzW3RhYi5pZCFdO1xuICAgICAgICAgICAgICAgIE9iamVjdC5lbnRyaWVzKGZyYW1lcylcbiAgICAgICAgICAgICAgICAgICAgLmZpbHRlcigoWywge3N0YXRlfV0pID0+IHN0YXRlID09PSBEb2N1bWVudFN0YXRlLkFDVElWRSB8fCBzdGF0ZSA9PT0gRG9jdW1lbnRTdGF0ZS5QQVNTSVZFKVxuICAgICAgICAgICAgICAgICAgICAuZm9yRWFjaChhc3luYyAoW2lkLCB7dXJsLCBkb2N1bWVudElkLCBzY3JpcHRJZCwgaXNUb3B9XSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZnJhbWVJZCA9IE51bWJlcihpZCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCB0YWJVUkwgPSBhd2FpdCBUYWJNYW5hZ2VyLmdldFRhYlVSTCh0YWIpO1xuXG4gICAgICAgICAgICAgICAgICAgICAgICAvLyBDaGVjayBpZiBob3N0bmFtZSBhcmUgZXF1YWwgd2hlbiB3ZSBvbmx5IHdhbnQgdG8gdXBkYXRlIGFjdGl2ZSB0YWIuXG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAob25seVVwZGF0ZUFjdGl2ZVRhYiAmJiBnZXRVUkxIb3N0T3JQcm90b2NvbCh0YWJVUkwpICE9PSBhY3RpdmVUYWJIb3N0bmFtZSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgbWVzc2FnZSA9IFRhYk1hbmFnZXIuZ2V0VGFiTWVzc2FnZSh0YWJVUkwsIHVybCEsIGlzVG9wIHx8IGZhbHNlKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIG1lc3NhZ2Uuc2NyaXB0SWQgPSBzY3JpcHRJZDtcblxuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHRhYi5hY3RpdmUgJiYgaXNUb3ApIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBUYWJNYW5hZ2VyLnNlbmREb2N1bWVudE1lc3NhZ2UodGFiIS5pZCEsIGRvY3VtZW50SWQhLCBtZXNzYWdlLCBmcmFtZUlkKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIuc2VuZERvY3VtZW50TWVzc2FnZSh0YWIhLmlkISwgZG9jdW1lbnRJZCEsIG1lc3NhZ2UsIGZyYW1lSWQpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKFRhYk1hbmFnZXIudGFic1t0YWIuaWQhXVtmcmFtZUlkXSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIFRhYk1hbmFnZXIudGFic1t0YWIuaWQhXVtmcmFtZUlkXS50aW1lc3RhbXAgPSBUYWJNYW5hZ2VyLnRpbWVzdGFtcDtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBzdGF0aWMgY2FuQWNjZXNzVGFiKHRhYjogY2hyb21lLnRhYnMuVGFiIHwgbnVsbCk6IGJvb2xlYW4ge1xuICAgICAgICByZXR1cm4gdGFiICYmIEJvb2xlYW4oVGFiTWFuYWdlci50YWJzW3RhYi5pZCFdKSB8fCBmYWxzZTtcbiAgICB9XG5cbiAgICBzdGF0aWMgZ2V0VGFiRG9jdW1lbnRJZCh0YWI6IGNocm9tZS50YWJzLlRhYiB8IG51bGwpOiBzdHJpbmcgfCBudWxsIHtcbiAgICAgICAgcmV0dXJuIHRhYiAmJiBUYWJNYW5hZ2VyLnRhYnNbdGFiLmlkIV0gJiYgVGFiTWFuYWdlci50YWJzW3RhYi5pZCFdWzBdICYmIFRhYk1hbmFnZXIudGFic1t0YWIuaWQhXVswXS5kb2N1bWVudElkO1xuICAgIH1cblxuICAgIHN0YXRpYyBpc1RhYkRhcmtUaGVtZURldGVjdGVkKHRhYjogY2hyb21lLnRhYnMuVGFiIHwgbnVsbCk6IGJvb2xlYW4gfCBudWxsIHtcbiAgICAgICAgcmV0dXJuIHRhYiAmJiBUYWJNYW5hZ2VyLnRhYnNbdGFiLmlkIV0gJiYgVGFiTWFuYWdlci50YWJzW3RhYi5pZCFdWzBdICYmIFRhYk1hbmFnZXIudGFic1t0YWIuaWQhXVswXS5kYXJrVGhlbWVEZXRlY3RlZCB8fCBudWxsO1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBnZXRBY3RpdmVUYWJVUkwoKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICAgICAgcmV0dXJuIFRhYk1hbmFnZXIuZ2V0VGFiVVJMKGF3YWl0IGdldEFjdGl2ZVRhYigpKTtcbiAgICB9XG59XG4iLCJpbXBvcnQge3JlYWRMb2NhbFN0b3JhZ2UsIHdyaXRlTG9jYWxTdG9yYWdlfSBmcm9tICcuL3V0aWxzL2V4dGVuc2lvbi1hcGknO1xuXG5jb25zdCBwcm9wb3NlZEhpZ2hsaWdodHM6IHN0cmluZ1tdID0gW1xuXTtcblxuY29uc3QgS0VZX1VJX0hJRERFTl9ISUdITElHSFRTID0gJ3VpLWhpZGRlbi1oaWdobGlnaHRzJztcblxuYXN5bmMgZnVuY3Rpb24gZ2V0SGlkZGVuSGlnaGxpZ2h0cygpIHtcbiAgICBjb25zdCBvcHRpb25zID0gYXdhaXQgcmVhZExvY2FsU3RvcmFnZSh7W0tFWV9VSV9ISURERU5fSElHSExJR0hUU106IFtdIGFzIHN0cmluZ1tdfSk7XG4gICAgcmV0dXJuIG9wdGlvbnNbS0VZX1VJX0hJRERFTl9ISUdITElHSFRTXTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZ2V0SGlnaGxpZ2h0c1RvU2hvdygpOiBQcm9taXNlPHN0cmluZ1tdPiB7XG4gICAgY29uc3QgaGlkZGVuSGlnaGxpZ2h0cyA9IGF3YWl0IGdldEhpZGRlbkhpZ2hsaWdodHMoKTtcbiAgICByZXR1cm4gcHJvcG9zZWRIaWdobGlnaHRzLmZpbHRlcigoaCkgPT4gIWhpZGRlbkhpZ2hsaWdodHMuaW5jbHVkZXMoaCkpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBoaWRlSGlnaGxpZ2h0cyhrZXlzOiBzdHJpbmdbXSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGhpZGRlbkhpZ2hsaWdodHMgPSBhd2FpdCBnZXRIaWRkZW5IaWdobGlnaHRzKCk7XG4gICAgY29uc3QgdXBkYXRlID0gQXJyYXkuZnJvbShuZXcgU2V0KFsuLi5oaWRkZW5IaWdobGlnaHRzLCAuLi5rZXlzXSkpO1xuICAgIGF3YWl0IHdyaXRlTG9jYWxTdG9yYWdlKHtbS0VZX1VJX0hJRERFTl9ISUdITElHSFRTXTogdXBkYXRlfSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlc3RvcmVIaWdobGlnaHRzKGtleXM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgaGlkZGVuSGlnaGxpZ2h0cyA9IGF3YWl0IGdldEhpZGRlbkhpZ2hsaWdodHMoKTtcbiAgICBjb25zdCB1cGRhdGUgPSBBcnJheS5mcm9tKG5ldyBTZXQoWy4uLmhpZGRlbkhpZ2hsaWdodHMuZmlsdGVyKChoKSA9PiAha2V5cy5pbmNsdWRlcyhoKSldKSk7XG4gICAgYXdhaXQgd3JpdGVMb2NhbFN0b3JhZ2Uoe1tLRVlfVUlfSElEREVOX0hJR0hMSUdIVFNdOiB1cGRhdGV9KTtcbn1cblxuZXhwb3J0IGRlZmF1bHQge1xuICAgIGdldEhpZ2hsaWdodHNUb1Nob3csXG4gICAgaGlkZUhpZ2hsaWdodHMsXG4gICAgcmVzdG9yZUhpZ2hsaWdodHMsXG59O1xuIiwiLy8gZXZhbE1hdGggaXMgYSBmdW5jdGlvbiB0aGF0J3MgYWJsZSB0byBldmFsdWF0ZXMgYSBtYXRoZW1hdGljYWwgZXhwcmVzc2lvbiBhbmQgcmV0dXJuIGl0J3Mgb3V0cHV0LlxuLy9cbi8vIEludGVybmFsbHkgaXQgdXNlcyB0aGUgU2h1bnRpbmcgWWFyZCBhbGdvcml0aG0uIEZpcnN0IGl0IHByb2R1Y2VzIGEgcmV2ZXJzZSBwb2xpc2ggbm90YXRpb24oUlBOKSBzdGFjay5cbi8vIEV4YW1wbGU6IDEgKyAyICogMyAtPiBbMSwgMiwgMywgKiwgK10gd2hpY2ggd2l0aCBwYXJlbnRoZXNlcyBtZWFucyAxICgyIDMgKikgK1xuLy9cbi8vIFRoZW4gaXQgZXZhbHVhdGVzIHRoZSBSUE4gc3RhY2sgYW5kIHJldHVybnMgdGhlIG91dHB1dC5cbmV4cG9ydCBmdW5jdGlvbiBldmFsTWF0aChleHByZXNzaW9uOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIC8vIFN0YWNrIHdoZXJlIG9wZXJhdG9ycyAmIG51bWJlcnMgYXJlIHN0b3JlZCBpbiBSUE4uXG4gICAgY29uc3QgcnBuU3RhY2s6IHN0cmluZ1tdID0gW107XG4gICAgLy8gVGhlIHdvcmtpbmcgc3RhY2sgd2hlcmUgbmV3IHRva2VucyBhcmUgcHVzaGVkLlxuICAgIGNvbnN0IHdvcmtpbmdTdGFjazogc3RyaW5nW10gPSBbXTtcblxuICAgIGxldCBsYXN0VG9rZW46IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICAvLyBJdGVyYXRlIG92ZXIgdGhlIGV4cHJlc3Npb24uXG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IGV4cHJlc3Npb24ubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3QgdG9rZW4gPSBleHByZXNzaW9uW2ldO1xuXG4gICAgICAgIC8vIFNraXAgaWYgdGhlIHRva2VuIGlzIGVtcHR5IG9yIGEgd2hpdGVzcGFjZS5cbiAgICAgICAgaWYgKCF0b2tlbiB8fCB0b2tlbiA9PT0gJyAnKSB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIElzIHRoZSB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICBpZiAob3BlcmF0b3JzLmhhcyh0b2tlbikpIHtcbiAgICAgICAgICAgIGNvbnN0IG9wID0gb3BlcmF0b3JzLmdldCh0b2tlbik7XG5cbiAgICAgICAgICAgIC8vIEdvIHRyb3VnaCB0aGUgd29ya2luZ3N0YWNrIGFuZCBkZXRlcm1pbmUgaXQncyBwbGFjZSBpbiB0aGUgd29ya2luZ1N0YWNrXG4gICAgICAgICAgICB3aGlsZSAod29ya2luZ1N0YWNrLmxlbmd0aCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGN1cnJlbnRPcCA9IG9wZXJhdG9ycy5nZXQod29ya2luZ1N0YWNrWzBdKTtcbiAgICAgICAgICAgICAgICBpZiAoIWN1cnJlbnRPcCkge1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICAvLyBJcyB0aGUgY3VycmVudCBvcGVyYXRpb24gZXF1YWwgb3IgbGVzcyB0aGFuIHRoZSBjdXJyZW50IG9wZXJhdGlvbj9cbiAgICAgICAgICAgICAgICAvLyBUaGVuIG1vdmUgdGhhdCBvcGVyYXRpb24gdG8gdGhlIHJwblN0YWNrLlxuICAgICAgICAgICAgICAgIGlmIChvcCEubGVzc09yRXF1YWxUaGFuKGN1cnJlbnRPcCkpIHtcbiAgICAgICAgICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh3b3JraW5nU3RhY2suc2hpZnQoKSEpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIEFkZCB0aGUgb3BlcmF0aW9uIHRvIHRoZSB3b3JraW5nU3RhY2suXG4gICAgICAgICAgICB3b3JraW5nU3RhY2sudW5zaGlmdCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSB3YXMgdGhlIGxhc3QgdG9rZW4gYSBvcGVyYXRvcj9cbiAgICAgICAgfSBlbHNlIGlmICghbGFzdFRva2VuIHx8IG9wZXJhdG9ycy5oYXMobGFzdFRva2VuKSkge1xuICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSBqdXN0IGFwcGVuZCB0aGUgcmVzdWx0IHRvIHRoZSBsYXN0IHRva2VuKGUuZy4gbXVsdGlwbGUgZGlnaXRzIG51bWJlcnMpLlxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcnBuU3RhY2tbcnBuU3RhY2subGVuZ3RoIC0gMV0gKz0gdG9rZW47XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2V0IHRoZSBsYXN0IHRva2VuLlxuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbjtcbiAgICB9XG5cbiAgICAvLyBQdXNoIHRoZSB3b3JraW5nIHN0YWNrIG9uIHRvcCBvZiB0aGUgcnBuU3RhY2suXG4gICAgcnBuU3RhY2sucHVzaCguLi53b3JraW5nU3RhY2spO1xuXG4gICAgLy8gTm93IGV2YWx1YXRlIHRoZSBycG5TdGFjay5cbiAgICBjb25zdCBzdGFjazogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gcnBuU3RhY2subGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHJwblN0YWNrW2ldKTtcbiAgICAgICAgaWYgKG9wKSB7XG4gICAgICAgICAgICAvLyBHZXQgdGhlIGFyZ3VtZW50cyBvZiBmb3IgdGhlIG9wZXJhdGlvbihmaXJzdCB0d28gaW4gdGhlIHN0YWNrKS5cbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSBzdGFjay5zcGxpY2UoMCwgMik7XG4gICAgICAgICAgICAvLyBFeGN1dGUgaXQsIGJlY2F1c2Ugb2YgcmV2ZXJzZSBub3RhdGlvbiB3ZSBmaXJzdCBwYXNzIHNlY29uZCBpdGVtIHRoZW4gdGhlIGZpcnN0IGl0ZW0uXG4gICAgICAgICAgICBzdGFjay5wdXNoKG9wLmV4ZWMoYXJnc1sxXSwgYXJnc1swXSkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgLy8gQWRkIHRoZSBudW1iZXIgdG8gdGhlIHN0YWNrLlxuICAgICAgICAgICAgc3RhY2sudW5zaGlmdChwYXJzZUZsb2F0KHJwblN0YWNrW2ldKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gc3RhY2tbMF07XG59XG5cbi8vIE9wZXJhdG9yIGNsYXNzICBkZWZpbmVzIGEgb3BlcmF0b3IgdGhhdCBjYW4gYmUgcGFyc2VkICYgZXZhbHVhdGVkIGJ5IGV2YWxNYXRoLlxuY2xhc3MgT3BlcmF0b3Ige1xuICAgIHByaXZhdGUgcHJlY2VuZGNlOiBudW1iZXI7XG4gICAgcHJpdmF0ZSBleGVjTWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXI7XG5cbiAgICBjb25zdHJ1Y3RvcihwcmVjZWRlbmNlOiBudW1iZXIsIG1ldGhvZDogKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcikgPT4gbnVtYmVyKSB7XG4gICAgICAgIHRoaXMucHJlY2VuZGNlID0gcHJlY2VkZW5jZTtcbiAgICAgICAgdGhpcy5leGVjTWV0aG9kID0gbWV0aG9kO1xuICAgIH1cblxuICAgIGV4ZWMobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuZXhlY01ldGhvZChsZWZ0LCByaWdodCk7XG4gICAgfVxuXG4gICAgbGVzc09yRXF1YWxUaGFuKG9wOiBPcGVyYXRvcikge1xuICAgICAgICByZXR1cm4gdGhpcy5wcmVjZW5kY2UgPD0gb3AucHJlY2VuZGNlO1xuICAgIH1cbn1cblxuY29uc3Qgb3BlcmF0b3JzOiBSZWFkb25seTxNYXA8c3RyaW5nLCBPcGVyYXRvcj4+ID0gbmV3IE1hcChbXG4gICAgWycrJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCArIHJpZ2h0KV0sXG4gICAgWyctJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAtIHJpZ2h0KV0sXG4gICAgWycqJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAqIHJpZ2h0KV0sXG4gICAgWycvJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAvIHJpZ2h0KV0sXG5dKTtcbiIsImltcG9ydCB7ZXZhbE1hdGh9IGZyb20gJy4vbWF0aC1ldmFsJztcbmltcG9ydCB7aXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWR9IGZyb20gJy4vbWVkaWEtcXVlcnknO1xuaW1wb3J0IHtnZXRQYXJlbnRoZXNlc1JhbmdlfSBmcm9tICcuL3RleHQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJHQkEge1xuICAgIHI6IG51bWJlcjtcbiAgICBnOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSFNMQSB7XG4gICAgaDogbnVtYmVyO1xuICAgIHM6IG51bWJlcjtcbiAgICBsOiBudW1iZXI7XG4gICAgYT86IG51bWJlcjtcbn1cblxuY29uc3QgaHNsYVBhcnNlQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgSFNMQT4oKTtcbmNvbnN0IHJnYmFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFJHQkE+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbG9yV2l0aENhY2hlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgICRjb2xvciA9ICRjb2xvci50cmltKCk7XG4gICAgaWYgKHJnYmFQYXJzZUNhY2hlLmhhcygkY29sb3IpKSB7XG4gICAgICAgIHJldHVybiByZ2JhUGFyc2VDYWNoZS5nZXQoJGNvbG9yKSE7XG4gICAgfVxuICAgIC8vIFdlIGNhbm5vdCBfcmVhbGx5XyBwYXJzZSBhbnkgY29sb3Igd2hpY2ggaGFzIHRoZSBjYWxjKCkgZXhwcmVzc2lvbixcbiAgICAvLyBzbyB3ZSB0cnkgb3VyIGJlc3QgdG8gcmVtb3ZlIHRob3NlIGFuZCB0aGVuIHBhcnNlIHRoZSB2YWx1ZS5cbiAgICBpZiAoJGNvbG9yLmluY2x1ZGVzKCdjYWxjKCcpKSB7XG4gICAgICAgICRjb2xvciA9IGxvd2VyQ2FsY0V4cHJlc3Npb24oJGNvbG9yKTtcbiAgICB9XG4gICAgY29uc3QgY29sb3IgPSBwYXJzZSgkY29sb3IpO1xuICAgIGlmIChjb2xvcikge1xuICAgICAgICByZ2JhUGFyc2VDYWNoZS5zZXQoJGNvbG9yLCBjb2xvcik7XG4gICAgICAgIHJldHVybiBjb2xvcjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVRvSFNMV2l0aENhY2hlKGNvbG9yOiBzdHJpbmcpOiBIU0xBIHwgbnVsbCB7XG4gICAgaWYgKGhzbGFQYXJzZUNhY2hlLmhhcyhjb2xvcikpIHtcbiAgICAgICAgcmV0dXJuIGhzbGFQYXJzZUNhY2hlLmdldChjb2xvcikhO1xuICAgIH1cbiAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKGNvbG9yKTtcbiAgICBpZiAoIXJnYikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgaHNsID0gcmdiVG9IU0wocmdiKTtcbiAgICBoc2xhUGFyc2VDYWNoZS5zZXQoY29sb3IsIGhzbCk7XG4gICAgcmV0dXJuIGhzbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JDYWNoZSgpOiB2b2lkIHtcbiAgICBoc2xhUGFyc2VDYWNoZS5jbGVhcigpO1xuICAgIHJnYmFQYXJzZUNhY2hlLmNsZWFyKCk7XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9SR0Ioe2gsIHMsIGwsIGEgPSAxfTogSFNMQSk6IFJHQkEge1xuICAgIGlmIChzID09PSAwKSB7XG4gICAgICAgIGNvbnN0IFtyLCBiLCBnXSA9IFtsLCBsLCBsXS5tYXAoKHgpID0+IE1hdGgucm91bmQoeCAqIDI1NSkpO1xuICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgIH1cblxuICAgIGNvbnN0IGMgPSAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpICogcztcbiAgICBjb25zdCB4ID0gYyAqICgxIC0gTWF0aC5hYnMoKGggLyA2MCkgJSAyIC0gMSkpO1xuICAgIGNvbnN0IG0gPSBsIC0gYyAvIDI7XG4gICAgY29uc3QgW3IsIGcsIGJdID0gKFxuICAgICAgICBoIDwgNjAgPyBbYywgeCwgMF0gOlxuICAgICAgICAgICAgaCA8IDEyMCA/IFt4LCBjLCAwXSA6XG4gICAgICAgICAgICAgICAgaCA8IDE4MCA/IFswLCBjLCB4XSA6XG4gICAgICAgICAgICAgICAgICAgIGggPCAyNDAgPyBbMCwgeCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgaCA8IDMwMCA/IFt4LCAwLCBjXSA6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgW2MsIDAsIHhdXG4gICAgKS5tYXAoKG4pID0+IE1hdGgucm91bmQoKG4gKyBtKSAqIDI1NSkpO1xuXG4gICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbn1cblxuLy8gaHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvSFNMX2FuZF9IU1ZcbmV4cG9ydCBmdW5jdGlvbiByZ2JUb0hTTCh7cjogcjI1NSwgZzogZzI1NSwgYjogYjI1NSwgYSA9IDF9OiBSR0JBKTogSFNMQSB7XG4gICAgY29uc3QgciA9IHIyNTUgLyAyNTU7XG4gICAgY29uc3QgZyA9IGcyNTUgLyAyNTU7XG4gICAgY29uc3QgYiA9IGIyNTUgLyAyNTU7XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heChyLCBnLCBiKTtcbiAgICBjb25zdCBtaW4gPSBNYXRoLm1pbihyLCBnLCBiKTtcbiAgICBjb25zdCBjID0gbWF4IC0gbWluO1xuXG4gICAgY29uc3QgbCA9IChtYXggKyBtaW4pIC8gMjtcblxuICAgIGlmIChjID09PSAwKSB7XG4gICAgICAgIHJldHVybiB7aDogMCwgczogMCwgbCwgYX07XG4gICAgfVxuXG4gICAgbGV0IGggPSAoXG4gICAgICAgIG1heCA9PT0gciA/ICgoKGcgLSBiKSAvIGMpICUgNikgOlxuICAgICAgICAgICAgbWF4ID09PSBnID8gKChiIC0gcikgLyBjICsgMikgOlxuICAgICAgICAgICAgICAgICgociAtIGcpIC8gYyArIDQpXG4gICAgKSAqIDYwO1xuICAgIGlmIChoIDwgMCkge1xuICAgICAgICBoICs9IDM2MDtcbiAgICB9XG5cbiAgICBjb25zdCBzID0gYyAvICgxIC0gTWF0aC5hYnMoMiAqIGwgLSAxKSk7XG5cbiAgICByZXR1cm4ge2gsIHMsIGwsIGF9O1xufVxuXG5mdW5jdGlvbiB0b0ZpeGVkKG46IG51bWJlciwgZGlnaXRzID0gMCk6IHN0cmluZyB7XG4gICAgY29uc3QgZml4ZWQgPSBuLnRvRml4ZWQoZGlnaXRzKTtcbiAgICBpZiAoZGlnaXRzID09PSAwKSB7XG4gICAgICAgIHJldHVybiBmaXhlZDtcbiAgICB9XG4gICAgY29uc3QgZG90ID0gZml4ZWQuaW5kZXhPZignLicpO1xuICAgIGlmIChkb3QgPj0gMCkge1xuICAgICAgICBjb25zdCB6ZXJvc01hdGNoID0gZml4ZWQubWF0Y2goLzArJC8pO1xuICAgICAgICBpZiAoemVyb3NNYXRjaCkge1xuICAgICAgICAgICAgaWYgKHplcm9zTWF0Y2guaW5kZXggPT09IGRvdCArIDEpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIGRvdCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIHplcm9zTWF0Y2guaW5kZXgpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBmaXhlZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvU3RyaW5nKHJnYjogUkdCQSk6IHN0cmluZyB7XG4gICAgY29uc3Qge3IsIGcsIGIsIGF9ID0gcmdiO1xuICAgIGlmIChhICE9IG51bGwgJiYgYSA8IDEpIHtcbiAgICAgICAgcmV0dXJuIGByZ2JhKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0sICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGByZ2IoJHt0b0ZpeGVkKHIpfSwgJHt0b0ZpeGVkKGcpfSwgJHt0b0ZpeGVkKGIpfSlgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IZXhTdHJpbmcoe3IsIGcsIGIsIGF9OiBSR0JBKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCMkeyhhICE9IG51bGwgJiYgYSA8IDEgPyBbciwgZywgYiwgTWF0aC5yb3VuZChhICogMjU1KV0gOiBbciwgZywgYl0pLm1hcCgoeCkgPT4ge1xuICAgICAgICByZXR1cm4gYCR7eCA8IDE2ID8gJzAnIDogJyd9JHt4LnRvU3RyaW5nKDE2KX1gO1xuICAgIH0pLmpvaW4oJycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBoc2xUb1N0cmluZyhoc2w6IEhTTEEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtoLCBzLCBsLCBhfSA9IGhzbDtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgaHNsYSgke3RvRml4ZWQoaCl9LCAke3RvRml4ZWQocyAqIDEwMCl9JSwgJHt0b0ZpeGVkKGwgKiAxMDApfSUsICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGBoc2woJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lKWA7XG59XG5cbmNvbnN0IHJnYk1hdGNoID0gL15yZ2JhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhzbE1hdGNoID0gL15oc2xhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhleE1hdGNoID0gL14jWzAtOWEtZl0rJC9pO1xuXG5jb25zdCBzdXBwb3J0ZWRDb2xvckZ1bmNzID0gW1xuICAgICdjb2xvcicsXG4gICAgJ2NvbG9yLW1peCcsXG4gICAgJ2h3YicsXG4gICAgJ2xhYicsXG4gICAgJ2xjaCcsXG4gICAgJ29rbGFiJyxcbiAgICAnb2tsY2gnLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IGMgPSAkY29sb3IudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgaWYgKGMuaW5jbHVkZXMoJyhmcm9tICcpKSB7XG4gICAgICAgIGlmIChjLmluZGV4T2YoJyhmcm9tJykgIT09IGMubGFzdEluZGV4T2YoJyhmcm9tJykpIHtcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKHJnYk1hdGNoKSkge1xuICAgICAgICBpZiAoYy5zdGFydHNXaXRoKCdyZ2IoIycpIHx8IGMuc3RhcnRzV2l0aCgncmdiYSgjJykpIHtcbiAgICAgICAgICAgIGlmIChjLmxhc3RJbmRleE9mKCdyZ2InKSA+IDApIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBwYXJzZVJHQihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoc2xNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSFNMKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKGhleE1hdGNoKSkge1xuICAgICAgICByZXR1cm4gcGFyc2VIZXgoYyk7XG4gICAgfVxuXG4gICAgaWYgKGtub3duQ29sb3JzLmhhcyhjKSkge1xuICAgICAgICByZXR1cm4gZ2V0Q29sb3JCeU5hbWUoYyk7XG4gICAgfVxuXG4gICAgaWYgKHN5c3RlbUNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldFN5c3RlbUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjID09PSAndHJhbnNwYXJlbnQnKSB7XG4gICAgICAgIHJldHVybiB7cjogMCwgZzogMCwgYjogMCwgYTogMH07XG4gICAgfVxuXG4gICAgaWYgKFxuICAgICAgICBjLmVuZHNXaXRoKCcpJykgJiZcbiAgICAgICAgc3VwcG9ydGVkQ29sb3JGdW5jcy5zb21lKFxuICAgICAgICAgICAgKGZuKSA9PiBjLnN0YXJ0c1dpdGgoZm4pICYmIGNbZm4ubGVuZ3RoXSA9PT0gJygnICYmIGMubGFzdEluZGV4T2YoZm4pID09PSAwXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGRvbVBhcnNlQ29sb3IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMuc3RhcnRzV2l0aCgnbGlnaHQtZGFyaygnKSAmJiBjLmVuZHNXaXRoKCcpJykpIHtcbiAgICAgICAgLy8gbGlnaHQtZGFyayhbY29sb3IoKV0sIFtjb2xvcigpXSlcbiAgICAgICAgY29uc3QgbWF0Y2ggPSBjLm1hdGNoKC9ebGlnaHQtZGFya1xcKFxccyooW2Etel0rKFxcKC4qXFwpKT8pLFxccyooW2Etel0rKFxcKC4qXFwpKT8pXFxzKlxcKSQvKTtcbiAgICAgICAgaWYgKG1hdGNoKSB7XG4gICAgICAgICAgICBjb25zdCBzY2hlbWVDb2xvciA9IGlzU3lzdGVtRGFya01vZGVFbmFibGVkKCkgPyBtYXRjaFszXSA6IG1hdGNoWzFdO1xuICAgICAgICAgICAgcmV0dXJuIHBhcnNlKHNjaGVtZUNvbG9yKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgY29uc3QgbnVtYmVyczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgcHJldlBvcyA9IDA7XG4gICAgbGV0IGlzTWluaW5nID0gZmFsc2U7XG4gICAgLy8gR2V0IHRoZSBmaXJzdCBgKGAuXG4gICAgY29uc3Qgc3RhcnRJbmRleCA9ICRjb2xvci5pbmRleE9mKCcoJyk7XG4gICAgJGNvbG9yID0gJGNvbG9yLnN1YnN0cmluZyhzdGFydEluZGV4ICsgMSwgJGNvbG9yLmxlbmd0aCAtIDEpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgJGNvbG9yLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSAkY29sb3JbaV07XG4gICAgICAgIC8vIENoZWNrIGlmIGBjYCBpcyBhIGRpZ2l0LlxuICAgICAgICBpZiAoYyA+PSAnMCcgJiYgYyA8PSAnOScgfHwgYyA9PT0gJy4nIHx8IGMgPT09ICcrJyB8fCBjID09PSAnLScpIHtcbiAgICAgICAgICAgIC8vIEVuYWJsZSB0aGUgbWluaW5nIGZsYWcuXG4gICAgICAgICAgICBpc01pbmluZyA9IHRydWU7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNNaW5pbmcgJiYgKGMgPT09ICcgJyB8fCBjID09PSAnLCcgfHwgYyA9PT0gJy8nKSkge1xuICAgICAgICAgICAgLy8gaXNNaW5pbmcgaXMgdHJ1ZSBhbmQgd2UgZ290IGEgdGVybWluYXRpbmdcbiAgICAgICAgICAgIC8vIGNoYXJhY3Rlci4gU28gd2UgY2FuIHB1c2ggdGhlIGN1cnJlbnQgbnVtYmVyXG4gICAgICAgICAgICAvLyBpbnRvIHRoZSBhcnJheS5cbiAgICAgICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsIGkpKTtcbiAgICAgICAgICAgIC8vIERpc2FibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSBmYWxzZTtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9IGVsc2UgaWYgKCFpc01pbmluZykge1xuICAgICAgICAgICAgLy8gRW5zdXJlIHRoZSBwcmV2UG9zIGlzIGNvcnJlY3QuXG4gICAgICAgICAgICBwcmV2UG9zID0gaSArIDE7XG4gICAgICAgIH1cbiAgICB9XG4gICAgLy8gUHVzaCB0aGUgbGFzdCBudW1iZXIuXG4gICAgaWYgKGlzTWluaW5nKSB7XG4gICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsICRjb2xvci5sZW5ndGgpKTtcbiAgICB9XG4gICAgcmV0dXJuIG51bWJlcnM7XG59XG5cbmZ1bmN0aW9uIGdldE51bWJlcnNGcm9tU3RyaW5nKHN0cjogc3RyaW5nLCByYW5nZTogbnVtYmVyW10sIHVuaXRzOiB7W3VuaXQ6IHN0cmluZ106IG51bWJlcn0pIHtcbiAgICBjb25zdCByYXcgPSBnZXROdW1iZXJzKHN0cik7XG4gICAgY29uc3QgdW5pdHNMaXN0ID0gT2JqZWN0LmVudHJpZXModW5pdHMpO1xuICAgIGNvbnN0IG51bWJlcnMgPSByYXcubWFwKChyKSA9PiByLnRyaW0oKSkubWFwKChyLCBpKSA9PiB7XG4gICAgICAgIGxldCBuOiBudW1iZXI7XG4gICAgICAgIGNvbnN0IHVuaXQgPSB1bml0c0xpc3QuZmluZCgoW3VdKSA9PiByLmVuZHNXaXRoKHUpKTtcbiAgICAgICAgaWYgKHVuaXQpIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIuc3Vic3RyaW5nKDAsIHIubGVuZ3RoIC0gdW5pdFswXS5sZW5ndGgpKSAvIHVuaXRbMV0gKiByYW5nZVtpXTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyYW5nZVtpXSA+IDEpIHtcbiAgICAgICAgICAgIHJldHVybiBNYXRoLnJvdW5kKG4pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuO1xuICAgIH0pO1xuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5jb25zdCByZ2JSYW5nZSA9IFsyNTUsIDI1NSwgMjU1LCAxXTtcbmNvbnN0IHJnYlVuaXRzID0geyclJzogMTAwfTtcblxuZnVuY3Rpb24gcGFyc2VSR0IoJHJnYjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtyLCBnLCBiLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkcmdiLCByZ2JSYW5nZSwgcmdiVW5pdHMpO1xuICAgIGlmIChyID09IG51bGwgfHwgZyA9PSBudWxsIHx8IGIgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbmNvbnN0IGhzbFJhbmdlID0gWzM2MCwgMSwgMSwgMV07XG5jb25zdCBoc2xVbml0cyA9IHsnJSc6IDEwMCwgJ2RlZyc6IDM2MCwgJ3JhZCc6IDIgKiBNYXRoLlBJLCAndHVybic6IDF9O1xuXG5mdW5jdGlvbiBwYXJzZUhTTCgkaHNsOiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgW2gsIHMsIGwsIGEgPSAxXSA9IGdldE51bWJlcnNGcm9tU3RyaW5nKCRoc2wsIGhzbFJhbmdlLCBoc2xVbml0cyk7XG4gICAgaWYgKGggPT0gbnVsbCB8fCBzID09IG51bGwgfHwgbCA9PSBudWxsIHx8IGEgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcmV0dXJuIGhzbFRvUkdCKHtoLCBzLCBsLCBhfSk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlSGV4KCRoZXg6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBoID0gJGhleC5zdWJzdHJpbmcoMSk7XG4gICAgc3dpdGNoIChoLmxlbmd0aCkge1xuICAgICAgICBjYXNlIDM6XG4gICAgICAgIGNhc2UgNDoge1xuICAgICAgICAgICAgY29uc3QgW3IsIGcsIGJdID0gWzAsIDEsIDJdLm1hcCgoaSkgPT4gcGFyc2VJbnQoYCR7aFtpXX0ke2hbaV19YCwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gMyA/IDEgOiAocGFyc2VJbnQoYCR7aFszXX0ke2hbM119YCwgMTYpIC8gMjU1KTtcbiAgICAgICAgICAgIHJldHVybiB7ciwgZywgYiwgYX07XG4gICAgICAgIH1cbiAgICAgICAgY2FzZSA2OlxuICAgICAgICBjYXNlIDg6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAyLCA0XS5tYXAoKGkpID0+IHBhcnNlSW50KGguc3Vic3RyaW5nKGksIGkgKyAyKSwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gNiA/IDEgOiAocGFyc2VJbnQoaC5zdWJzdHJpbmcoNiwgOCksIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXRDb2xvckJ5TmFtZSgkY29sb3I6IHN0cmluZyk6IFJHQkEge1xuICAgIGNvbnN0IG4gPSBrbm93bkNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gZ2V0U3lzdGVtQ29sb3IoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0gc3lzdGVtQ29sb3JzLmdldCgkY29sb3IpITtcbiAgICByZXR1cm4ge1xuICAgICAgICByOiAobiA+PiAxNikgJiAyNTUsXG4gICAgICAgIGc6IChuID4+IDgpICYgMjU1LFxuICAgICAgICBiOiAobiA+PiAwKSAmIDI1NSxcbiAgICAgICAgYTogMSxcbiAgICB9O1xufVxuXG4vLyBsb3dlckNhbGNFeHByZXNzaW9uIGlzIGEgaGVscGVyIGZ1bmN0aW9uIHRoYXQgdHJpZXMgdG8gcmVtb3ZlIGBjYWxjKC4uLilgXG4vLyBleHByZXNzaW9ucyBmcm9tIHRoZSBnaXZlbiBzdHJpbmcuIEl0IGNhbiBvbmx5IGxvd2VyIGV4cHJlc3Npb25zIHRvIGEgY2VydGFpblxuLy8gZGVncmVlIHNvIHdlIGNhbiBrZWVwIHRoaXMgZnVuY3Rpb24gZWFzeSBhbmQgc2ltcGxlIHRvIHVuZGVyc3RhbmQuXG5leHBvcnQgZnVuY3Rpb24gbG93ZXJDYWxjRXhwcmVzc2lvbihjb2xvcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICAvLyBzZWFyY2hJbmRleCB3aWxsIGJlIHVzZWQgYXMgc2VhcmNoSW5kZXggYW5kIGFzIGEgXCJjdXJzb3JcIiB3aXRoaW5cbiAgICAvLyB0aGUgY2FsYyguLi4pIGV4cHJlc3Npb24uXG4gICAgbGV0IHNlYXJjaEluZGV4ID0gMDtcblxuICAgIC8vIFJlcGxhY2UgdGhlIGNvbnRlbnQgYmV0d2VlbiB0d28gaW5kaWNlcy5cbiAgICBjb25zdCByZXBsYWNlQmV0d2VlbkluZGljZXMgPSAoc3RhcnQ6IG51bWJlciwgZW5kOiBudW1iZXIsIHJlcGxhY2VtZW50OiBzdHJpbmcpID0+IHtcbiAgICAgICAgY29sb3IgPSBjb2xvci5zdWJzdHJpbmcoMCwgc3RhcnQpICsgcmVwbGFjZW1lbnQgKyBjb2xvci5zdWJzdHJpbmcoZW5kKTtcbiAgICB9O1xuXG4gICAgLy8gUnVuIHRoaXMgY29kZSB1bnRpbCBpdCBkb2Vzbid0IGZpbmQgYW55IGBjYWxjKC4uLilgLlxuICAgIHdoaWxlICgoc2VhcmNoSW5kZXggPSBjb2xvci5pbmRleE9mKCdjYWxjKCcpKSAhPT0gLTEpIHtcbiAgICAgICAgLy8gR2V0IHRoZSBwYXJlbnRoZXNlcyByYW5nZXMgb2YgYGNhbGMoLi4uKWAuXG4gICAgICAgIGNvbnN0IHJhbmdlID0gZ2V0UGFyZW50aGVzZXNSYW5nZShjb2xvciwgc2VhcmNoSW5kZXgpO1xuICAgICAgICBpZiAoIXJhbmdlKSB7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEdldCB0aGUgY29udGVudCBiZXR3ZWVuIHRoZSBwYXJlbnRoZXNlcy5cbiAgICAgICAgbGV0IHNsaWNlID0gY29sb3Iuc2xpY2UocmFuZ2Uuc3RhcnQgKyAxLCByYW5nZS5lbmQgLSAxKTtcbiAgICAgICAgLy8gRG9lcyB0aGUgY29udGVudCBpbmNsdWRlIGEgcGVyY2VudGFnZT9cbiAgICAgICAgY29uc3QgaW5jbHVkZXNQZXJjZW50YWdlID0gc2xpY2UuaW5jbHVkZXMoJyUnKTtcbiAgICAgICAgLy8gUmVtb3ZlIGFsbCBwZXJjZW50YWdlcy5cbiAgICAgICAgc2xpY2UgPSBzbGljZS5zcGxpdCgnJScpLmpvaW4oJycpO1xuXG4gICAgICAgIC8vIFBhc3MgdGhlIGNvbnRlbnQgdG8gdGhlIGV2YWxNYXRoIGxpYnJhcnkgYW5kIHJvdW5kIGl0cyBvdXRwdXQuXG4gICAgICAgIGNvbnN0IG91dHB1dCA9IE1hdGgucm91bmQoZXZhbE1hdGgoc2xpY2UpKTtcblxuICAgICAgICAvLyBSZXBsYWNlIGBjYWxjKC4uLilgIHdpdGggdGhlIHJlc3VsdC5cbiAgICAgICAgcmVwbGFjZUJldHdlZW5JbmRpY2VzKHJhbmdlLnN0YXJ0IC0gNCwgcmFuZ2UuZW5kLCBvdXRwdXQgKyAoaW5jbHVkZXNQZXJjZW50YWdlID8gJyUnIDogJycpKTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbG9yO1xufVxuXG5jb25zdCBrbm93bkNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIGFsaWNlYmx1ZTogMHhmMGY4ZmYsXG4gICAgYW50aXF1ZXdoaXRlOiAweGZhZWJkNyxcbiAgICBhcXVhOiAweDAwZmZmZixcbiAgICBhcXVhbWFyaW5lOiAweDdmZmZkNCxcbiAgICBhenVyZTogMHhmMGZmZmYsXG4gICAgYmVpZ2U6IDB4ZjVmNWRjLFxuICAgIGJpc3F1ZTogMHhmZmU0YzQsXG4gICAgYmxhY2s6IDB4MDAwMDAwLFxuICAgIGJsYW5jaGVkYWxtb25kOiAweGZmZWJjZCxcbiAgICBibHVlOiAweDAwMDBmZixcbiAgICBibHVldmlvbGV0OiAweDhhMmJlMixcbiAgICBicm93bjogMHhhNTJhMmEsXG4gICAgYnVybHl3b29kOiAweGRlYjg4NyxcbiAgICBjYWRldGJsdWU6IDB4NWY5ZWEwLFxuICAgIGNoYXJ0cmV1c2U6IDB4N2ZmZjAwLFxuICAgIGNob2NvbGF0ZTogMHhkMjY5MWUsXG4gICAgY29yYWw6IDB4ZmY3ZjUwLFxuICAgIGNvcm5mbG93ZXJibHVlOiAweDY0OTVlZCxcbiAgICBjb3Juc2lsazogMHhmZmY4ZGMsXG4gICAgY3JpbXNvbjogMHhkYzE0M2MsXG4gICAgY3lhbjogMHgwMGZmZmYsXG4gICAgZGFya2JsdWU6IDB4MDAwMDhiLFxuICAgIGRhcmtjeWFuOiAweDAwOGI4YixcbiAgICBkYXJrZ29sZGVucm9kOiAweGI4ODYwYixcbiAgICBkYXJrZ3JheTogMHhhOWE5YTksXG4gICAgZGFya2dyZXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmVlbjogMHgwMDY0MDAsXG4gICAgZGFya2toYWtpOiAweGJkYjc2YixcbiAgICBkYXJrbWFnZW50YTogMHg4YjAwOGIsXG4gICAgZGFya29saXZlZ3JlZW46IDB4NTU2YjJmLFxuICAgIGRhcmtvcmFuZ2U6IDB4ZmY4YzAwLFxuICAgIGRhcmtvcmNoaWQ6IDB4OTkzMmNjLFxuICAgIGRhcmtyZWQ6IDB4OGIwMDAwLFxuICAgIGRhcmtzYWxtb246IDB4ZTk5NjdhLFxuICAgIGRhcmtzZWFncmVlbjogMHg4ZmJjOGYsXG4gICAgZGFya3NsYXRlYmx1ZTogMHg0ODNkOGIsXG4gICAgZGFya3NsYXRlZ3JheTogMHgyZjRmNGYsXG4gICAgZGFya3NsYXRlZ3JleTogMHgyZjRmNGYsXG4gICAgZGFya3R1cnF1b2lzZTogMHgwMGNlZDEsXG4gICAgZGFya3Zpb2xldDogMHg5NDAwZDMsXG4gICAgZGVlcHBpbms6IDB4ZmYxNDkzLFxuICAgIGRlZXBza3libHVlOiAweDAwYmZmZixcbiAgICBkaW1ncmF5OiAweDY5Njk2OSxcbiAgICBkaW1ncmV5OiAweDY5Njk2OSxcbiAgICBkb2RnZXJibHVlOiAweDFlOTBmZixcbiAgICBmaXJlYnJpY2s6IDB4YjIyMjIyLFxuICAgIGZsb3JhbHdoaXRlOiAweGZmZmFmMCxcbiAgICBmb3Jlc3RncmVlbjogMHgyMjhiMjIsXG4gICAgZnVjaHNpYTogMHhmZjAwZmYsXG4gICAgZ2FpbnNib3JvOiAweGRjZGNkYyxcbiAgICBnaG9zdHdoaXRlOiAweGY4ZjhmZixcbiAgICBnb2xkOiAweGZmZDcwMCxcbiAgICBnb2xkZW5yb2Q6IDB4ZGFhNTIwLFxuICAgIGdyYXk6IDB4ODA4MDgwLFxuICAgIGdyZXk6IDB4ODA4MDgwLFxuICAgIGdyZWVuOiAweDAwODAwMCxcbiAgICBncmVlbnllbGxvdzogMHhhZGZmMmYsXG4gICAgaG9uZXlkZXc6IDB4ZjBmZmYwLFxuICAgIGhvdHBpbms6IDB4ZmY2OWI0LFxuICAgIGluZGlhbnJlZDogMHhjZDVjNWMsXG4gICAgaW5kaWdvOiAweDRiMDA4MixcbiAgICBpdm9yeTogMHhmZmZmZjAsXG4gICAga2hha2k6IDB4ZjBlNjhjLFxuICAgIGxhdmVuZGVyOiAweGU2ZTZmYSxcbiAgICBsYXZlbmRlcmJsdXNoOiAweGZmZjBmNSxcbiAgICBsYXduZ3JlZW46IDB4N2NmYzAwLFxuICAgIGxlbW9uY2hpZmZvbjogMHhmZmZhY2QsXG4gICAgbGlnaHRibHVlOiAweGFkZDhlNixcbiAgICBsaWdodGNvcmFsOiAweGYwODA4MCxcbiAgICBsaWdodGN5YW46IDB4ZTBmZmZmLFxuICAgIGxpZ2h0Z29sZGVucm9keWVsbG93OiAweGZhZmFkMixcbiAgICBsaWdodGdyYXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JleTogMHhkM2QzZDMsXG4gICAgbGlnaHRncmVlbjogMHg5MGVlOTAsXG4gICAgbGlnaHRwaW5rOiAweGZmYjZjMSxcbiAgICBsaWdodHNhbG1vbjogMHhmZmEwN2EsXG4gICAgbGlnaHRzZWFncmVlbjogMHgyMGIyYWEsXG4gICAgbGlnaHRza3libHVlOiAweDg3Y2VmYSxcbiAgICBsaWdodHNsYXRlZ3JheTogMHg3Nzg4OTksXG4gICAgbGlnaHRzbGF0ZWdyZXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c3RlZWxibHVlOiAweGIwYzRkZSxcbiAgICBsaWdodHllbGxvdzogMHhmZmZmZTAsXG4gICAgbGltZTogMHgwMGZmMDAsXG4gICAgbGltZWdyZWVuOiAweDMyY2QzMixcbiAgICBsaW5lbjogMHhmYWYwZTYsXG4gICAgbWFnZW50YTogMHhmZjAwZmYsXG4gICAgbWFyb29uOiAweDgwMDAwMCxcbiAgICBtZWRpdW1hcXVhbWFyaW5lOiAweDY2Y2RhYSxcbiAgICBtZWRpdW1ibHVlOiAweDAwMDBjZCxcbiAgICBtZWRpdW1vcmNoaWQ6IDB4YmE1NWQzLFxuICAgIG1lZGl1bXB1cnBsZTogMHg5MzcwZGIsXG4gICAgbWVkaXVtc2VhZ3JlZW46IDB4M2NiMzcxLFxuICAgIG1lZGl1bXNsYXRlYmx1ZTogMHg3YjY4ZWUsXG4gICAgbWVkaXVtc3ByaW5nZ3JlZW46IDB4MDBmYTlhLFxuICAgIG1lZGl1bXR1cnF1b2lzZTogMHg0OGQxY2MsXG4gICAgbWVkaXVtdmlvbGV0cmVkOiAweGM3MTU4NSxcbiAgICBtaWRuaWdodGJsdWU6IDB4MTkxOTcwLFxuICAgIG1pbnRjcmVhbTogMHhmNWZmZmEsXG4gICAgbWlzdHlyb3NlOiAweGZmZTRlMSxcbiAgICBtb2NjYXNpbjogMHhmZmU0YjUsXG4gICAgbmF2YWpvd2hpdGU6IDB4ZmZkZWFkLFxuICAgIG5hdnk6IDB4MDAwMDgwLFxuICAgIG9sZGxhY2U6IDB4ZmRmNWU2LFxuICAgIG9saXZlOiAweDgwODAwMCxcbiAgICBvbGl2ZWRyYWI6IDB4NmI4ZTIzLFxuICAgIG9yYW5nZTogMHhmZmE1MDAsXG4gICAgb3JhbmdlcmVkOiAweGZmNDUwMCxcbiAgICBvcmNoaWQ6IDB4ZGE3MGQ2LFxuICAgIHBhbGVnb2xkZW5yb2Q6IDB4ZWVlOGFhLFxuICAgIHBhbGVncmVlbjogMHg5OGZiOTgsXG4gICAgcGFsZXR1cnF1b2lzZTogMHhhZmVlZWUsXG4gICAgcGFsZXZpb2xldHJlZDogMHhkYjcwOTMsXG4gICAgcGFwYXlhd2hpcDogMHhmZmVmZDUsXG4gICAgcGVhY2hwdWZmOiAweGZmZGFiOSxcbiAgICBwZXJ1OiAweGNkODUzZixcbiAgICBwaW5rOiAweGZmYzBjYixcbiAgICBwbHVtOiAweGRkYTBkZCxcbiAgICBwb3dkZXJibHVlOiAweGIwZTBlNixcbiAgICBwdXJwbGU6IDB4ODAwMDgwLFxuICAgIHJlYmVjY2FwdXJwbGU6IDB4NjYzMzk5LFxuICAgIHJlZDogMHhmZjAwMDAsXG4gICAgcm9zeWJyb3duOiAweGJjOGY4ZixcbiAgICByb3lhbGJsdWU6IDB4NDE2OWUxLFxuICAgIHNhZGRsZWJyb3duOiAweDhiNDUxMyxcbiAgICBzYWxtb246IDB4ZmE4MDcyLFxuICAgIHNhbmR5YnJvd246IDB4ZjRhNDYwLFxuICAgIHNlYWdyZWVuOiAweDJlOGI1NyxcbiAgICBzZWFzaGVsbDogMHhmZmY1ZWUsXG4gICAgc2llbm5hOiAweGEwNTIyZCxcbiAgICBzaWx2ZXI6IDB4YzBjMGMwLFxuICAgIHNreWJsdWU6IDB4ODdjZWViLFxuICAgIHNsYXRlYmx1ZTogMHg2YTVhY2QsXG4gICAgc2xhdGVncmF5OiAweDcwODA5MCxcbiAgICBzbGF0ZWdyZXk6IDB4NzA4MDkwLFxuICAgIHNub3c6IDB4ZmZmYWZhLFxuICAgIHNwcmluZ2dyZWVuOiAweDAwZmY3ZixcbiAgICBzdGVlbGJsdWU6IDB4NDY4MmI0LFxuICAgIHRhbjogMHhkMmI0OGMsXG4gICAgdGVhbDogMHgwMDgwODAsXG4gICAgdGhpc3RsZTogMHhkOGJmZDgsXG4gICAgdG9tYXRvOiAweGZmNjM0NyxcbiAgICB0dXJxdW9pc2U6IDB4NDBlMGQwLFxuICAgIHZpb2xldDogMHhlZTgyZWUsXG4gICAgd2hlYXQ6IDB4ZjVkZWIzLFxuICAgIHdoaXRlOiAweGZmZmZmZixcbiAgICB3aGl0ZXNtb2tlOiAweGY1ZjVmNSxcbiAgICB5ZWxsb3c6IDB4ZmZmZjAwLFxuICAgIHllbGxvd2dyZWVuOiAweDlhY2QzMixcbn0pKTtcblxuY29uc3Qgc3lzdGVtQ29sb3JzOiBNYXA8c3RyaW5nLCBudW1iZXI+ID0gbmV3IE1hcChPYmplY3QuZW50cmllcyh7XG4gICAgQWN0aXZlQm9yZGVyOiAweDNiOTlmYyxcbiAgICBBY3RpdmVDYXB0aW9uOiAweDAwMDAwMCxcbiAgICBBcHBXb3Jrc3BhY2U6IDB4YWFhYWFhLFxuICAgIEJhY2tncm91bmQ6IDB4NjM2M2NlLFxuICAgIEJ1dHRvbkZhY2U6IDB4ZmZmZmZmLFxuICAgIEJ1dHRvbkhpZ2hsaWdodDogMHhlOWU5ZTksXG4gICAgQnV0dG9uU2hhZG93OiAweDlmYTA5ZixcbiAgICBCdXR0b25UZXh0OiAweDAwMDAwMCxcbiAgICBDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgR3JheVRleHQ6IDB4N2Y3ZjdmLFxuICAgIEhpZ2hsaWdodDogMHhiMmQ3ZmYsXG4gICAgSGlnaGxpZ2h0VGV4dDogMHgwMDAwMDAsXG4gICAgSW5hY3RpdmVCb3JkZXI6IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvbjogMHhmZmZmZmYsXG4gICAgSW5hY3RpdmVDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgSW5mb0JhY2tncm91bmQ6IDB4ZmJmY2M1LFxuICAgIEluZm9UZXh0OiAweDAwMDAwMCxcbiAgICBNZW51OiAweGY2ZjZmNixcbiAgICBNZW51VGV4dDogMHhmZmZmZmYsXG4gICAgU2Nyb2xsYmFyOiAweGFhYWFhYSxcbiAgICBUaHJlZUREYXJrU2hhZG93OiAweDAwMDAwMCxcbiAgICBUaHJlZURGYWNlOiAweGMwYzBjMCxcbiAgICBUaHJlZURIaWdobGlnaHQ6IDB4ZmZmZmZmLFxuICAgIFRocmVlRExpZ2h0U2hhZG93OiAweGZmZmZmZixcbiAgICBUaHJlZURTaGFkb3c6IDB4MDAwMDAwLFxuICAgIFdpbmRvdzogMHhlY2VjZWMsXG4gICAgV2luZG93RnJhbWU6IDB4YWFhYWFhLFxuICAgIFdpbmRvd1RleHQ6IDB4MDAwMDAwLFxuICAgICctd2Via2l0LWZvY3VzLXJpbmctY29sb3InOiAweGU1OTcwMCxcbn0pLm1hcCgoW2tleSwgdmFsdWVdKSA9PiBba2V5LnRvTG93ZXJDYXNlKCksIHZhbHVlXSBhcyBbc3RyaW5nLCBudW1iZXJdKSk7XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL1JlbGF0aXZlX2x1bWluYW5jZVxuZXhwb3J0IGZ1bmN0aW9uIGdldFNSR0JMaWdodG5lc3MocjogbnVtYmVyLCBnOiBudW1iZXIsIGI6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICgwLjIxMjYgKiByICsgMC43MTUyICogZyArIDAuMDcyMiAqIGIpIC8gMjU1O1xufVxuXG5sZXQgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbmxldCBjb250ZXh0OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG5cbmZ1bmN0aW9uIGRvbVBhcnNlQ29sb3IoJGNvbG9yOiBzdHJpbmcpIHtcbiAgICBpZiAoIWNvbnRleHQpIHtcbiAgICAgICAgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgICAgIGNhbnZhcy53aWR0aCA9IDE7XG4gICAgICAgIGNhbnZhcy5oZWlnaHQgPSAxO1xuICAgICAgICBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJywge3dpbGxSZWFkRnJlcXVlbnRseTogdHJ1ZX0pITtcbiAgICB9XG4gICAgY29udGV4dC5maWxsU3R5bGUgPSAkY29sb3I7XG4gICAgY29udGV4dC5maWxsUmVjdCgwLCAwLCAxLCAxKTtcbiAgICBjb25zdCBkID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgMSwgMSkuZGF0YTtcbiAgICBjb25zdCBjb2xvciA9IGByZ2JhKCR7ZFswXX0sICR7ZFsxXX0sICR7ZFsyXX0sICR7KGRbM10gLyAyNTUpLnRvRml4ZWQoMil9KWA7XG4gICAgcmV0dXJuIHBhcnNlUkdCKGNvbG9yKTtcbn1cbiIsImltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZSwgcmdiVG9IZXhTdHJpbmcsIHR5cGUgUkdCQX0gZnJvbSAnLi4vLi4vdXRpbHMvY29sb3InO1xuXG5pbnRlcmZhY2UgUmVnaXN0ZXJlZENvbG9yIHtcbiAgICBwYXJzZWQ6IFJHQkE7XG4gICAgYmFja2dyb3VuZD86IHtcbiAgICAgICAgdmFsdWU6IHN0cmluZztcbiAgICAgICAgdmFyaWFibGU6IHN0cmluZztcbiAgICB9O1xuICAgIHRleHQ/OiB7XG4gICAgICAgIHZhbHVlOiBzdHJpbmc7XG4gICAgICAgIHZhcmlhYmxlOiBzdHJpbmc7XG4gICAgfTtcbiAgICBib3JkZXI/OiB7XG4gICAgICAgIHZhbHVlOiBzdHJpbmc7XG4gICAgICAgIHZhcmlhYmxlOiBzdHJpbmc7XG4gICAgfTtcbn1cblxudHlwZSBDb2xvclR5cGUgPSAnYmFja2dyb3VuZCcgfCAnYm9yZGVyJyB8ICd0ZXh0JztcblxuaW50ZXJmYWNlIENvbG9yUGFsZXR0ZSB7XG4gICAgYmFja2dyb3VuZDogUkdCQVtdO1xuICAgIGJvcmRlcjogUkdCQVtdO1xuICAgIHRleHQ6IFJHQkFbXTtcbn1cblxubGV0IHZhcmlhYmxlc1NoZWV0OiBDU1NTdHlsZVNoZWV0IHwgbnVsbDtcblxuY29uc3QgcmVnaXN0ZXJlZENvbG9ycyA9IG5ldyBNYXA8c3RyaW5nLCBSZWdpc3RlcmVkQ29sb3I+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlclZhcmlhYmxlc1NoZWV0KHNoZWV0OiBDU1NTdHlsZVNoZWV0KTogdm9pZCB7XG4gICAgdmFyaWFibGVzU2hlZXQgPSBzaGVldDtcbiAgICBjb25zdCB0eXBlczogQ29sb3JUeXBlW10gPSBbJ2JhY2tncm91bmQnLCAndGV4dCcsICdib3JkZXInXTtcbiAgICByZWdpc3RlcmVkQ29sb3JzLmZvckVhY2goKHJlZ2lzdGVyZWQpID0+IHtcbiAgICAgICAgdHlwZXMuZm9yRWFjaCgodHlwZSkgPT4ge1xuICAgICAgICAgICAgaWYgKHJlZ2lzdGVyZWRbdHlwZV0pIHtcbiAgICAgICAgICAgICAgICBjb25zdCB7dmFyaWFibGUsIHZhbHVlfSA9IHJlZ2lzdGVyZWRbdHlwZV07XG4gICAgICAgICAgICAgICAgKHZhcmlhYmxlc1NoZWV0Py5jc3NSdWxlc1swXSBhcyBDU1NTdHlsZVJ1bGUpLnN0eWxlLnNldFByb3BlcnR5KHZhcmlhYmxlLCB2YWx1ZSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVsZWFzZVZhcmlhYmxlc1NoZWV0KCk6IHZvaWQge1xuICAgIHZhcmlhYmxlc1NoZWV0ID0gbnVsbDtcbiAgICBjbGVhckNvbG9yUGFsZXR0ZSgpO1xufVxuXG5mdW5jdGlvbiBnZXRSZWdpc3RlcmVkVmFyaWFibGVWYWx1ZSh0eXBlOiBDb2xvclR5cGUsIHJlZ2lzdGVyZWQ6IFJlZ2lzdGVyZWRDb2xvcikge1xuICAgIHJldHVybiBgdmFyKCR7cmVnaXN0ZXJlZFt0eXBlXSEudmFyaWFibGV9LCAke3JlZ2lzdGVyZWRbdHlwZV0hLnZhbHVlfSlgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0UmVnaXN0ZXJlZENvbG9yKHR5cGU6IENvbG9yVHlwZSwgcGFyc2VkOiBSR0JBKTogc3RyaW5nIHwgbnVsbCB7XG4gICAgY29uc3QgaGV4ID0gcmdiVG9IZXhTdHJpbmcocGFyc2VkKTtcbiAgICBjb25zdCByZWdpc3RlcmVkID0gcmVnaXN0ZXJlZENvbG9ycy5nZXQoaGV4KTtcbiAgICBpZiAocmVnaXN0ZXJlZD8uW3R5cGVdKSB7XG4gICAgICAgIHJldHVybiBnZXRSZWdpc3RlcmVkVmFyaWFibGVWYWx1ZSh0eXBlLCByZWdpc3RlcmVkKTtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckNvbG9yKHR5cGU6IENvbG9yVHlwZSwgcGFyc2VkOiBSR0JBLCB2YWx1ZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBjb25zdCBoZXggPSByZ2JUb0hleFN0cmluZyhwYXJzZWQpO1xuXG4gICAgbGV0IHJlZ2lzdGVyZWQ6IFJlZ2lzdGVyZWRDb2xvcjtcbiAgICBpZiAocmVnaXN0ZXJlZENvbG9ycy5oYXMoaGV4KSkge1xuICAgICAgICByZWdpc3RlcmVkID0gcmVnaXN0ZXJlZENvbG9ycy5nZXQoaGV4KSE7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgcGFyc2VkID0gcGFyc2VDb2xvcldpdGhDYWNoZShoZXgpITtcbiAgICAgICAgcmVnaXN0ZXJlZCA9IHtwYXJzZWR9O1xuICAgICAgICByZWdpc3RlcmVkQ29sb3JzLnNldChoZXgsIHJlZ2lzdGVyZWQpO1xuICAgIH1cblxuICAgIGNvbnN0IHZhcmlhYmxlID0gYC0tZGFya3JlYWRlci0ke3R5cGV9LSR7aGV4LnJlcGxhY2UoJyMnLCAnJyl9YDtcbiAgICByZWdpc3RlcmVkW3R5cGVdID0ge3ZhcmlhYmxlLCB2YWx1ZX07XG4gICAgaWYgKCh2YXJpYWJsZXNTaGVldD8uY3NzUnVsZXNbMF0gYXMgQ1NTU3R5bGVSdWxlKT8uc3R5bGUpIHtcbiAgICAgICAgKHZhcmlhYmxlc1NoZWV0Py5jc3NSdWxlc1swXSBhcyBDU1NTdHlsZVJ1bGUpLnN0eWxlLnNldFByb3BlcnR5KHZhcmlhYmxlLCB2YWx1ZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIGdldFJlZ2lzdGVyZWRWYXJpYWJsZVZhbHVlKHR5cGUsIHJlZ2lzdGVyZWQpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0Q29sb3JQYWxldHRlKCk6IENvbG9yUGFsZXR0ZSB7XG4gICAgY29uc3QgYmFja2dyb3VuZDogUkdCQVtdID0gW107XG4gICAgY29uc3QgYm9yZGVyOiBSR0JBW10gPSBbXTtcbiAgICBjb25zdCB0ZXh0OiBSR0JBW10gPSBbXTtcblxuICAgIHJlZ2lzdGVyZWRDb2xvcnMuZm9yRWFjaCgocmVnaXN0ZXJlZCkgPT4ge1xuICAgICAgICBpZiAocmVnaXN0ZXJlZC5iYWNrZ3JvdW5kKSB7XG4gICAgICAgICAgICBiYWNrZ3JvdW5kLnB1c2gocmVnaXN0ZXJlZC5wYXJzZWQpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyZWdpc3RlcmVkLmJvcmRlcikge1xuICAgICAgICAgICAgYm9yZGVyLnB1c2gocmVnaXN0ZXJlZC5wYXJzZWQpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyZWdpc3RlcmVkLnRleHQpIHtcbiAgICAgICAgICAgIHRleHQucHVzaChyZWdpc3RlcmVkLnBhcnNlZCk7XG4gICAgICAgIH1cbiAgICB9KTtcblxuICAgIHJldHVybiB7YmFja2dyb3VuZCwgYm9yZGVyLCB0ZXh0fTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JQYWxldHRlKCk6IHZvaWQge1xuICAgIHJlZ2lzdGVyZWRDb2xvcnMuY2xlYXIoKTtcbn1cbiIsImltcG9ydCB7ZXh0ZW5kVGhlbWVDYWNoZUtleXMsIGdldEJhY2tncm91bmRQb2xlcywgZ2V0VGV4dFBvbGVzLCBtb2RpZnlCZ0NvbG9yRXh0ZW5kZWQsIG1vZGlmeUZnQ29sb3JFeHRlbmRlZCwgbW9kaWZ5TGlnaHRTY2hlbWVDb2xvckV4dGVuZGVkfSBmcm9tICdAcGx1cy91dGlscy90aGVtZSc7XG5pbXBvcnQgdHlwZSB7VGhlbWV9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7YXBwbHlDb2xvck1hdHJpeCwgY3JlYXRlRmlsdGVyTWF0cml4fSBmcm9tICcuLi8uLi9nZW5lcmF0b3JzL3V0aWxzL21hdHJpeCc7XG5pbXBvcnQge2dldFJlZ2lzdGVyZWRDb2xvciwgcmVnaXN0ZXJDb2xvcn0gZnJvbSAnLi4vLi4vaW5qZWN0L2R5bmFtaWMtdGhlbWUvcGFsZXR0ZSc7XG5pbXBvcnQgdHlwZSB7UkdCQSwgSFNMQX0gZnJvbSAnLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtwYXJzZVRvSFNMV2l0aENhY2hlLCByZ2JUb0hTTCwgaHNsVG9SR0IsIHJnYlRvU3RyaW5nLCByZ2JUb0hleFN0cmluZ30gZnJvbSAnLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtzY2FsZX0gZnJvbSAnLi4vLi4vdXRpbHMvbWF0aCc7XG5cbmludGVyZmFjZSBDb2xvckZ1bmN0aW9uIHtcbiAgICAoaHNsOiBIU0xBKTogSFNMQTtcbn1cblxuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuZnVuY3Rpb24gZ2V0QmdQb2xlKHRoZW1lOiBUaGVtZSkge1xuICAgIGNvbnN0IGlzRGFya1NjaGVtZSA9IHRoZW1lLm1vZGUgPT09IDE7XG4gICAgY29uc3QgcHJvcDoga2V5b2YgVGhlbWUgPSBpc0RhcmtTY2hlbWUgPyAnZGFya1NjaGVtZUJhY2tncm91bmRDb2xvcicgOiAnbGlnaHRTY2hlbWVCYWNrZ3JvdW5kQ29sb3InO1xuICAgIHJldHVybiB0aGVtZVtwcm9wXTtcbn1cblxuZnVuY3Rpb24gZ2V0RmdQb2xlKHRoZW1lOiBUaGVtZSkge1xuICAgIGNvbnN0IGlzRGFya1NjaGVtZSA9IHRoZW1lLm1vZGUgPT09IDE7XG4gICAgY29uc3QgcHJvcDoga2V5b2YgVGhlbWUgPSBpc0RhcmtTY2hlbWUgPyAnZGFya1NjaGVtZVRleHRDb2xvcicgOiAnbGlnaHRTY2hlbWVUZXh0Q29sb3InO1xuICAgIHJldHVybiB0aGVtZVtwcm9wXTtcbn1cblxuY29uc3QgY29sb3JNb2RpZmljYXRpb25DYWNoZSA9IG5ldyBNYXA8Q29sb3JGdW5jdGlvbiwgTWFwPHN0cmluZywgc3RyaW5nPj4oKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JNb2RpZmljYXRpb25DYWNoZSgpOiB2b2lkIHtcbiAgICBjb2xvck1vZGlmaWNhdGlvbkNhY2hlLmNsZWFyKCk7XG59XG5cbmNvbnN0IHJnYkNhY2hlS2V5czogQXJyYXk8a2V5b2YgUkdCQT4gPSBbJ3InLCAnZycsICdiJywgJ2EnXTtcblxuZXhwb3J0IGNvbnN0IHRoZW1lQ2FjaGVLZXlzOiBBcnJheTxrZXlvZiBUaGVtZT4gPSBbXG4gICAgJ21vZGUnLFxuICAgICdicmlnaHRuZXNzJyxcbiAgICAnY29udHJhc3QnLFxuICAgICdncmF5c2NhbGUnLFxuICAgICdzZXBpYScsXG4gICAgJ2RhcmtTY2hlbWVCYWNrZ3JvdW5kQ29sb3InLFxuICAgICdkYXJrU2NoZW1lVGV4dENvbG9yJyxcbiAgICAnbGlnaHRTY2hlbWVCYWNrZ3JvdW5kQ29sb3InLFxuICAgICdsaWdodFNjaGVtZVRleHRDb2xvcicsXG5dO1xuZXh0ZW5kVGhlbWVDYWNoZUtleXModGhlbWVDYWNoZUtleXMpO1xuXG5mdW5jdGlvbiBnZXRDYWNoZUlkKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lKTogc3RyaW5nIHtcbiAgICBsZXQgcmVzdWx0SWQgPSAnJztcbiAgICByZ2JDYWNoZUtleXMuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICAgIHJlc3VsdElkICs9IGAke3JnYltrZXldfTtgO1xuICAgIH0pO1xuICAgIHRoZW1lQ2FjaGVLZXlzLmZvckVhY2goKGtleSkgPT4ge1xuICAgICAgICByZXN1bHRJZCArPSBgJHt0aGVtZVtrZXldfTtgO1xuICAgIH0pO1xuICAgIHJldHVybiByZXN1bHRJZDtcbn1cblxuZnVuY3Rpb24gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiOiBSR0JBLCB0aGVtZTogVGhlbWUsIG1vZGlmeUhTTDogKGhzbDogSFNMQSwgcG9sZT86IEhTTEEgfCBudWxsLCBhbm90aGVyUG9sZT86IEhTTEEgfCBudWxsKSA9PiBIU0xBLCBwb2xlQ29sb3I/OiBzdHJpbmcsIGFub3RoZXJQb2xlQ29sb3I/OiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGxldCBmbkNhY2hlOiBNYXA8c3RyaW5nLCBzdHJpbmc+O1xuICAgIGlmIChjb2xvck1vZGlmaWNhdGlvbkNhY2hlLmhhcyhtb2RpZnlIU0wpKSB7XG4gICAgICAgIGZuQ2FjaGUgPSBjb2xvck1vZGlmaWNhdGlvbkNhY2hlLmdldChtb2RpZnlIU0wpITtcbiAgICB9IGVsc2Uge1xuICAgICAgICBmbkNhY2hlID0gbmV3IE1hcCgpO1xuICAgICAgICBjb2xvck1vZGlmaWNhdGlvbkNhY2hlLnNldChtb2RpZnlIU0wsIGZuQ2FjaGUpO1xuICAgIH1cbiAgICBjb25zdCBpZCA9IGdldENhY2hlSWQocmdiLCB0aGVtZSk7XG4gICAgaWYgKGZuQ2FjaGUuaGFzKGlkKSkge1xuICAgICAgICByZXR1cm4gZm5DYWNoZS5nZXQoaWQpITtcbiAgICB9XG5cbiAgICBjb25zdCBoc2wgPSByZ2JUb0hTTChyZ2IpO1xuICAgIGNvbnN0IHBvbGUgPSBwb2xlQ29sb3IgPT0gbnVsbCA/IG51bGwgOiBwYXJzZVRvSFNMV2l0aENhY2hlKHBvbGVDb2xvcik7XG4gICAgY29uc3QgYW5vdGhlclBvbGUgPSBhbm90aGVyUG9sZUNvbG9yID09IG51bGwgPyBudWxsIDogcGFyc2VUb0hTTFdpdGhDYWNoZShhbm90aGVyUG9sZUNvbG9yKTtcbiAgICBjb25zdCBtb2RpZmllZCA9IG1vZGlmeUhTTChoc2wsIHBvbGUsIGFub3RoZXJQb2xlKTtcbiAgICBjb25zdCB7ciwgZywgYiwgYX0gPSBoc2xUb1JHQihtb2RpZmllZCk7XG4gICAgY29uc3QgbWF0cml4ID0gY3JlYXRlRmlsdGVyTWF0cml4KHsuLi50aGVtZSwgbW9kZTogMH0pO1xuICAgIGNvbnN0IFtyZiwgZ2YsIGJmXSA9IGFwcGx5Q29sb3JNYXRyaXgoW3IsIGcsIGJdLCBtYXRyaXgpO1xuXG4gICAgY29uc3QgY29sb3IgPSAoYSA9PT0gMSA/XG4gICAgICAgIHJnYlRvSGV4U3RyaW5nKHtyOiByZiwgZzogZ2YsIGI6IGJmfSkgOlxuICAgICAgICByZ2JUb1N0cmluZyh7cjogcmYsIGc6IGdmLCBiOiBiZiwgYX0pKTtcblxuICAgIGZuQ2FjaGUuc2V0KGlkLCBjb2xvcik7XG4gICAgcmV0dXJuIGNvbG9yO1xufVxuXG5mdW5jdGlvbiBub29wSFNMKGhzbDogSFNMQSk6IEhTTEEge1xuICAgIHJldHVybiBoc2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtb2RpZnlDb2xvcihyZ2I6IFJHQkEsIHRoZW1lOiBUaGVtZSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIG1vZGlmeUNvbG9yV2l0aENhY2hlKHJnYiwgdGhlbWUsIG5vb3BIU0wpO1xufVxuXG5mdW5jdGlvbiBtb2RpZnlBbmRSZWdpc3RlckNvbG9yKFxuICAgIHR5cGU6ICdiYWNrZ3JvdW5kJyB8ICd0ZXh0JyB8ICdib3JkZXInLFxuICAgIHJnYjogUkdCQSxcbiAgICB0aGVtZTogVGhlbWUsXG4gICAgbW9kaWZpZXI6IChyZ2I6IFJHQkEsIHRoZW1lOiBUaGVtZSkgPT4gc3RyaW5nLFxuKSB7XG4gICAgY29uc3QgcmVnaXN0ZXJlZCA9IGdldFJlZ2lzdGVyZWRDb2xvcih0eXBlLCByZ2IpO1xuICAgIGlmIChyZWdpc3RlcmVkKSB7XG4gICAgICAgIHJldHVybiByZWdpc3RlcmVkO1xuICAgIH1cbiAgICBjb25zdCB2YWx1ZSA9IG1vZGlmaWVyKHJnYiwgdGhlbWUpO1xuICAgIHJldHVybiByZWdpc3RlckNvbG9yKHR5cGUsIHJnYiwgdmFsdWUpO1xufVxuXG5mdW5jdGlvbiBtb2RpZnlMaWdodFNjaGVtZUNvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lKTogc3RyaW5nIHtcbiAgICBjb25zdCBwb2xlQmcgPSBnZXRCZ1BvbGUodGhlbWUpO1xuICAgIGNvbnN0IHBvbGVGZyA9IGdldEZnUG9sZSh0aGVtZSk7XG4gICAgcmV0dXJuIG1vZGlmeUNvbG9yV2l0aENhY2hlKHJnYiwgdGhlbWUsIG1vZGlmeUxpZ2h0TW9kZUhTTCwgcG9sZUZnLCBwb2xlQmcpO1xufVxuXG5mdW5jdGlvbiBtb2RpZnlMaWdodE1vZGVIU0woe2gsIHMsIGwsIGF9OiBIU0xBLCBwb2xlRmc6IEhTTEEsIHBvbGVCZzogSFNMQSk6IEhTTEEge1xuICAgIGNvbnN0IGlzRGFyayA9IGwgPCAwLjU7XG4gICAgbGV0IGlzTmV1dHJhbDogYm9vbGVhbjtcbiAgICBpZiAoaXNEYXJrKSB7XG4gICAgICAgIGlzTmV1dHJhbCA9IGwgPCAwLjIgfHwgcyA8IDAuMTI7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgaXNCbHVlID0gaCA+IDIwMCAmJiBoIDwgMjgwO1xuICAgICAgICBpc05ldXRyYWwgPSBzIDwgMC4yNCB8fCAobCA+IDAuOCAmJiBpc0JsdWUpO1xuICAgIH1cblxuICAgIGxldCBoeCA9IGg7XG4gICAgbGV0IHN4ID0gcztcbiAgICBpZiAoaXNOZXV0cmFsKSB7XG4gICAgICAgIGlmIChpc0RhcmspIHtcbiAgICAgICAgICAgIGh4ID0gcG9sZUZnLmg7XG4gICAgICAgICAgICBzeCA9IHBvbGVGZy5zO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaHggPSBwb2xlQmcuaDtcbiAgICAgICAgICAgIHN4ID0gcG9sZUJnLnM7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBseCA9IHNjYWxlKGwsIDAsIDEsIHBvbGVGZy5sLCBwb2xlQmcubCk7XG5cbiAgICByZXR1cm4ge2g6IGh4LCBzOiBzeCwgbDogbHgsIGF9O1xufVxuXG5jb25zdCBNQVhfQkdfTElHSFRORVNTID0gMC40O1xuXG5mdW5jdGlvbiBtb2RpZnlCZ0hTTCh7aCwgcywgbCwgYX06IEhTTEEsIHBvbGU6IEhTTEEpOiBIU0xBIHtcbiAgICBjb25zdCBpc0RhcmsgPSBsIDwgMC41O1xuICAgIGNvbnN0IGlzQmx1ZSA9IGggPiAyMDAgJiYgaCA8IDI4MDtcbiAgICBjb25zdCBpc05ldXRyYWwgPSBzIDwgMC4xMiB8fCAobCA+IDAuOCAmJiBpc0JsdWUpO1xuICAgIGlmIChpc0RhcmspIHtcbiAgICAgICAgY29uc3QgbHggPSBzY2FsZShsLCAwLCAwLjUsIDAsIE1BWF9CR19MSUdIVE5FU1MpO1xuICAgICAgICBpZiAoaXNOZXV0cmFsKSB7XG4gICAgICAgICAgICBjb25zdCBoeCA9IHBvbGUuaDtcbiAgICAgICAgICAgIGNvbnN0IHN4ID0gcG9sZS5zO1xuICAgICAgICAgICAgcmV0dXJuIHtoOiBoeCwgczogc3gsIGw6IGx4LCBhfTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4ge2gsIHMsIGw6IGx4LCBhfTtcbiAgICB9XG5cbiAgICBsZXQgbHggPSBzY2FsZShsLCAwLjUsIDEsIE1BWF9CR19MSUdIVE5FU1MsIHBvbGUubCk7XG5cbiAgICBpZiAoaXNOZXV0cmFsKSB7XG4gICAgICAgIGNvbnN0IGh4ID0gcG9sZS5oO1xuICAgICAgICBjb25zdCBzeCA9IHBvbGUucztcbiAgICAgICAgcmV0dXJuIHtoOiBoeCwgczogc3gsIGw6IGx4LCBhfTtcbiAgICB9XG5cbiAgICBsZXQgaHggPSBoO1xuICAgIGNvbnN0IGlzWWVsbG93ID0gaCA+IDYwICYmIGggPCAxODA7XG4gICAgaWYgKGlzWWVsbG93KSB7XG4gICAgICAgIGNvbnN0IGlzQ2xvc2VyVG9HcmVlbiA9IGggPiAxMjA7XG4gICAgICAgIGlmIChpc0Nsb3NlclRvR3JlZW4pIHtcbiAgICAgICAgICAgIGh4ID0gc2NhbGUoaCwgMTIwLCAxODAsIDEzNSwgMTgwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGh4ID0gc2NhbGUoaCwgNjAsIDEyMCwgNjAsIDEwNSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBMb3dlciB0aGUgbGlnaHRuZXNzLCBpZiB0aGUgcmVzdWx0aW5nXG4gICAgLy8gaHVlIGlzIGluIGxvd2VyIHllbGxvdyBzcGVjdHJ1bS5cbiAgICBpZiAoaHggPiA0MCAmJiBoeCA8IDgwKSB7XG4gICAgICAgIGx4ICo9IDAuNzU7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtoOiBoeCwgcywgbDogbHgsIGF9O1xufVxuXG5mdW5jdGlvbiBfbW9kaWZ5QmFja2dyb3VuZENvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lKSB7XG4gICAgaWYgKHRoZW1lLm1vZGUgPT09IDApIHtcbiAgICAgICAgaWYgKF9fUExVU19fKSB7XG4gICAgICAgICAgICBjb25zdCBwb2xlcyA9IGdldEJhY2tncm91bmRQb2xlcyh0aGVtZSk7XG4gICAgICAgICAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5TGlnaHRTY2hlbWVDb2xvckV4dGVuZGVkLCBwb2xlc1swXSwgcG9sZXNbMV0pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBtb2RpZnlMaWdodFNjaGVtZUNvbG9yKHJnYiwgdGhlbWUpO1xuICAgIH1cbiAgICBpZiAoX19QTFVTX18pIHtcbiAgICAgICAgY29uc3QgcG9sZXMgPSBnZXRCYWNrZ3JvdW5kUG9sZXModGhlbWUpO1xuICAgICAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5QmdDb2xvckV4dGVuZGVkLCBwb2xlc1swXSwgcG9sZXNbMV0pO1xuICAgIH1cbiAgICBjb25zdCBwb2xlID0gZ2V0QmdQb2xlKHRoZW1lKTtcbiAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5QmdIU0wsIHBvbGUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbW9kaWZ5QmFja2dyb3VuZENvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lLCBzaG91bGRSZWdpc3RlckNvbG9yVmFyaWFibGUgPSB0cnVlKTogc3RyaW5nIHtcbiAgICBpZiAoIXNob3VsZFJlZ2lzdGVyQ29sb3JWYXJpYWJsZSkge1xuICAgICAgICByZXR1cm4gX21vZGlmeUJhY2tncm91bmRDb2xvcihyZ2IsIHRoZW1lKTtcbiAgICB9XG4gICAgcmV0dXJuIG1vZGlmeUFuZFJlZ2lzdGVyQ29sb3IoJ2JhY2tncm91bmQnLCByZ2IsIHRoZW1lLCBfbW9kaWZ5QmFja2dyb3VuZENvbG9yKTtcbn1cblxuY29uc3QgTUlOX0ZHX0xJR0hUTkVTUyA9IDAuNTU7XG5cbmZ1bmN0aW9uIG1vZGlmeUJsdWVGZ0h1ZShodWU6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIHNjYWxlKGh1ZSwgMjA1LCAyNDUsIDIwNSwgMjIwKTtcbn1cblxuZnVuY3Rpb24gbW9kaWZ5RmdIU0woe2gsIHMsIGwsIGF9OiBIU0xBLCBwb2xlOiBIU0xBKTogSFNMQSB7XG4gICAgY29uc3QgaXNMaWdodCA9IGwgPiAwLjU7XG4gICAgY29uc3QgaXNOZXV0cmFsID0gbCA8IDAuMiB8fCBzIDwgMC4yNDtcbiAgICBjb25zdCBpc0JsdWUgPSAhaXNOZXV0cmFsICYmIGggPiAyMDUgJiYgaCA8IDI0NTtcbiAgICBpZiAoaXNMaWdodCkge1xuICAgICAgICBjb25zdCBseCA9IHNjYWxlKGwsIDAuNSwgMSwgTUlOX0ZHX0xJR0hUTkVTUywgcG9sZS5sKTtcbiAgICAgICAgaWYgKGlzTmV1dHJhbCkge1xuICAgICAgICAgICAgY29uc3QgaHggPSBwb2xlLmg7XG4gICAgICAgICAgICBjb25zdCBzeCA9IHBvbGUucztcbiAgICAgICAgICAgIHJldHVybiB7aDogaHgsIHM6IHN4LCBsOiBseCwgYX07XG4gICAgICAgIH1cbiAgICAgICAgbGV0IGh4ID0gaDtcbiAgICAgICAgaWYgKGlzQmx1ZSkge1xuICAgICAgICAgICAgaHggPSBtb2RpZnlCbHVlRmdIdWUoaCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHtoOiBoeCwgcywgbDogbHgsIGF9O1xuICAgIH1cblxuICAgIGlmIChpc05ldXRyYWwpIHtcbiAgICAgICAgY29uc3QgaHggPSBwb2xlLmg7XG4gICAgICAgIGNvbnN0IHN4ID0gcG9sZS5zO1xuICAgICAgICBjb25zdCBseCA9IHNjYWxlKGwsIDAsIDAuNSwgcG9sZS5sLCBNSU5fRkdfTElHSFRORVNTKTtcbiAgICAgICAgcmV0dXJuIHtoOiBoeCwgczogc3gsIGw6IGx4LCBhfTtcbiAgICB9XG5cbiAgICBsZXQgaHggPSBoO1xuICAgIGxldCBseDogbnVtYmVyO1xuICAgIGlmIChpc0JsdWUpIHtcbiAgICAgICAgaHggPSBtb2RpZnlCbHVlRmdIdWUoaCk7XG4gICAgICAgIGx4ID0gc2NhbGUobCwgMCwgMC41LCBwb2xlLmwsIE1hdGgubWluKDEsIE1JTl9GR19MSUdIVE5FU1MgKyAwLjA1KSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgbHggPSBzY2FsZShsLCAwLCAwLjUsIHBvbGUubCwgTUlOX0ZHX0xJR0hUTkVTUyk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtoOiBoeCwgcywgbDogbHgsIGF9O1xufVxuXG5mdW5jdGlvbiBfbW9kaWZ5Rm9yZWdyb3VuZENvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lKSB7XG4gICAgaWYgKHRoZW1lLm1vZGUgPT09IDApIHtcbiAgICAgICAgaWYgKF9fUExVU19fKSB7XG4gICAgICAgICAgICBjb25zdCBwb2xlcyA9IGdldFRleHRQb2xlcyh0aGVtZSk7XG4gICAgICAgICAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5TGlnaHRTY2hlbWVDb2xvckV4dGVuZGVkLCBwb2xlc1swXSwgcG9sZXNbMV0pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBtb2RpZnlMaWdodFNjaGVtZUNvbG9yKHJnYiwgdGhlbWUpO1xuICAgIH1cbiAgICBpZiAoX19QTFVTX18pIHtcbiAgICAgICAgY29uc3QgcG9sZXMgPSBnZXRUZXh0UG9sZXModGhlbWUpO1xuICAgICAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5RmdDb2xvckV4dGVuZGVkLCBwb2xlc1swXSwgcG9sZXNbMV0pO1xuICAgIH1cbiAgICBjb25zdCBwb2xlID0gZ2V0RmdQb2xlKHRoZW1lKTtcbiAgICByZXR1cm4gbW9kaWZ5Q29sb3JXaXRoQ2FjaGUocmdiLCB0aGVtZSwgbW9kaWZ5RmdIU0wsIHBvbGUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbW9kaWZ5Rm9yZWdyb3VuZENvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lLCBzaG91bGRSZWdpc3RlckNvbG9yVmFyaWFibGUgPSB0cnVlKTogc3RyaW5nIHtcbiAgICBpZiAoIXNob3VsZFJlZ2lzdGVyQ29sb3JWYXJpYWJsZSkge1xuICAgICAgICByZXR1cm4gX21vZGlmeUZvcmVncm91bmRDb2xvcihyZ2IsIHRoZW1lKTtcbiAgICB9XG4gICAgcmV0dXJuIG1vZGlmeUFuZFJlZ2lzdGVyQ29sb3IoJ3RleHQnLCByZ2IsIHRoZW1lLCBfbW9kaWZ5Rm9yZWdyb3VuZENvbG9yKTtcbn1cblxuZnVuY3Rpb24gbW9kaWZ5Qm9yZGVySFNMKHtoLCBzLCBsLCBhfTogSFNMQSwgcG9sZUZnOiBIU0xBLCBwb2xlQmc6IEhTTEEpOiBIU0xBIHtcbiAgICBjb25zdCBpc0RhcmsgPSBsIDwgMC41O1xuICAgIGNvbnN0IGlzTmV1dHJhbCA9IGwgPCAwLjIgfHwgcyA8IDAuMjQ7XG5cbiAgICBsZXQgaHggPSBoO1xuICAgIGxldCBzeCA9IHM7XG5cbiAgICBpZiAoaXNOZXV0cmFsKSB7XG4gICAgICAgIGlmIChpc0RhcmspIHtcbiAgICAgICAgICAgIGh4ID0gcG9sZUZnLmg7XG4gICAgICAgICAgICBzeCA9IHBvbGVGZy5zO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaHggPSBwb2xlQmcuaDtcbiAgICAgICAgICAgIHN4ID0gcG9sZUJnLnM7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBseCA9IHNjYWxlKGwsIDAsIDEsIDAuNSwgMC4yKTtcblxuICAgIHJldHVybiB7aDogaHgsIHM6IHN4LCBsOiBseCwgYX07XG59XG5cbmZ1bmN0aW9uIF9tb2RpZnlCb3JkZXJDb2xvcihyZ2I6IFJHQkEsIHRoZW1lOiBUaGVtZSkge1xuICAgIGlmICh0aGVtZS5tb2RlID09PSAwKSB7XG4gICAgICAgIHJldHVybiBtb2RpZnlMaWdodFNjaGVtZUNvbG9yKHJnYiwgdGhlbWUpO1xuICAgIH1cbiAgICBjb25zdCBwb2xlRmcgPSBnZXRGZ1BvbGUodGhlbWUpO1xuICAgIGNvbnN0IHBvbGVCZyA9IGdldEJnUG9sZSh0aGVtZSk7XG4gICAgcmV0dXJuIG1vZGlmeUNvbG9yV2l0aENhY2hlKHJnYiwgdGhlbWUsIG1vZGlmeUJvcmRlckhTTCwgcG9sZUZnLCBwb2xlQmcpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbW9kaWZ5Qm9yZGVyQ29sb3IocmdiOiBSR0JBLCB0aGVtZTogVGhlbWUsIHNob3VsZFJlZ2lzdGVyQ29sb3JWYXJpYWJsZSA9IHRydWUpOiBzdHJpbmcge1xuICAgIGlmICghc2hvdWxkUmVnaXN0ZXJDb2xvclZhcmlhYmxlKSB7XG4gICAgICAgIHJldHVybiBfbW9kaWZ5Qm9yZGVyQ29sb3IocmdiLCB0aGVtZSk7XG4gICAgfVxuICAgIHJldHVybiBtb2RpZnlBbmRSZWdpc3RlckNvbG9yKCdib3JkZXInLCByZ2IsIHRoZW1lLCBfbW9kaWZ5Qm9yZGVyQ29sb3IpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbW9kaWZ5U2hhZG93Q29sb3IocmdiOiBSR0JBLCB0aGVtZTogVGhlbWUpOiBzdHJpbmcge1xuICAgIHJldHVybiBtb2RpZnlCYWNrZ3JvdW5kQ29sb3IocmdiLCB0aGVtZSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtb2RpZnlHcmFkaWVudENvbG9yKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lKTogc3RyaW5nIHtcbiAgICByZXR1cm4gbW9kaWZ5QmFja2dyb3VuZENvbG9yKHJnYiwgdGhlbWUpO1xufVxuIiwiaW1wb3J0IHR5cGUge1RoZW1lfSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge21vZGlmeUJhY2tncm91bmRDb2xvciwgbW9kaWZ5Rm9yZWdyb3VuZENvbG9yLCBtb2RpZnlCb3JkZXJDb2xvcn0gZnJvbSAnLi4vaW5qZWN0L2R5bmFtaWMtdGhlbWUvbW9kaWZ5LWNvbG9ycyc7XG5pbXBvcnQgdHlwZSB7UkdCQX0gZnJvbSAnLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtwYXJzZUNvbG9yV2l0aENhY2hlfSBmcm9tICcuLi91dGlscy9jb2xvcic7XG5cbi8vIFRPRE86IHJlbW92ZSB0eXBlIGFmdGVyIGRlcGVuZGVuY3kgdXBkYXRlXG5kZWNsYXJlIGNvbnN0IGJyb3dzZXI6IHtcbiAgICB0aGVtZToge1xuICAgICAgICB1cGRhdGU6ICgodGhlbWU6IGFueSkgPT4gUHJvbWlzZTx2b2lkPik7XG4gICAgICAgIHJlc2V0OiAoKCkgPT4gUHJvbWlzZTx2b2lkPik7XG4gICAgfTtcbn07XG5cbmNvbnN0IHRoZW1lQ29sb3JUeXBlczogeyBba2V5OiBzdHJpbmddOiAnYmcnIHwgJ3RleHQnIHwgJ2JvcmRlcicgfSA9IHtcbiAgICBhY2NlbnRjb2xvcjogJ2JnJyxcbiAgICBidXR0b25fYmFja2dyb3VuZF9hY3RpdmU6ICd0ZXh0JyxcbiAgICBidXR0b25fYmFja2dyb3VuZF9ob3ZlcjogJ3RleHQnLFxuICAgIGZyYW1lOiAnYmcnLFxuICAgIGljb25zOiAndGV4dCcsXG4gICAgaWNvbnNfYXR0ZW50aW9uOiAndGV4dCcsXG4gICAgbnRwX2JhY2tncm91bmQ6ICdiZycsXG4gICAgbnRwX3RleHQ6ICd0ZXh0JyxcbiAgICBwb3B1cDogJ2JnJyxcbiAgICBwb3B1cF9ib3JkZXI6ICdiZycsXG4gICAgcG9wdXBfaGlnaGxpZ2h0OiAnYmcnLFxuICAgIHBvcHVwX2hpZ2hsaWdodF90ZXh0OiAndGV4dCcsXG4gICAgcG9wdXBfdGV4dDogJ3RleHQnLFxuICAgIHNpZGViYXI6ICdiZycsXG4gICAgc2lkZWJhcl9ib3JkZXI6ICdib3JkZXInLFxuICAgIHNpZGViYXJfdGV4dDogJ3RleHQnLFxuICAgIHRhYl9iYWNrZ3JvdW5kX3RleHQ6ICd0ZXh0JyxcbiAgICB0YWJfbGluZTogJ2JnJyxcbiAgICB0YWJfbG9hZGluZzogJ2JnJyxcbiAgICB0YWJfc2VsZWN0ZWQ6ICdiZycsXG4gICAgdGV4dGNvbG9yOiAndGV4dCcsXG4gICAgdG9vbGJhcjogJ2JnJyxcbiAgICB0b29sYmFyX2JvdHRvbV9zZXBhcmF0b3I6ICdib3JkZXInLFxuICAgIHRvb2xiYXJfZmllbGQ6ICdiZycsXG4gICAgdG9vbGJhcl9maWVsZF9ib3JkZXI6ICdib3JkZXInLFxuICAgIHRvb2xiYXJfZmllbGRfYm9yZGVyX2ZvY3VzOiAnYm9yZGVyJyxcbiAgICB0b29sYmFyX2ZpZWxkX2ZvY3VzOiAnYmcnLFxuICAgIHRvb2xiYXJfZmllbGRfc2VwYXJhdG9yOiAnYm9yZGVyJyxcbiAgICB0b29sYmFyX2ZpZWxkX3RleHQ6ICd0ZXh0JyxcbiAgICB0b29sYmFyX2ZpZWxkX3RleHRfZm9jdXM6ICd0ZXh0JyxcbiAgICB0b29sYmFyX3RleHQ6ICd0ZXh0JyxcbiAgICB0b29sYmFyX3RvcF9zZXBhcmF0b3I6ICdib3JkZXInLFxuICAgIHRvb2xiYXJfdmVydGljYWxfc2VwYXJhdG9yOiAnYm9yZGVyJyxcbn07XG5cbmNvbnN0ICRjb2xvcnM6IHsgW2tleTogc3RyaW5nXTogc3RyaW5nIH0gPSB7XG4gICAgLy8gJ2FjY2VudGNvbG9yJyBpcyB0aGUgZGVwcmVjYXRlZCBwcmVkZWNlc3NvciBvZiAnZnJhbWUnLlxuICAgIC8vIGh0dHBzOi8vZGV2ZWxvcGVyLm1vemlsbGEub3JnL2VuLVVTL2RvY3MvTW96aWxsYS9BZGQtb25zL1dlYkV4dGVuc2lvbnMvbWFuaWZlc3QuanNvbi90aGVtZSNjb2xvcnNcbiAgICBhY2NlbnRjb2xvcjogJyMxMTExMTEnLFxuICAgIGZyYW1lOiAnIzExMTExMScsXG4gICAgbnRwX2JhY2tncm91bmQ6ICd3aGl0ZScsXG4gICAgbnRwX3RleHQ6ICdibGFjaycsXG4gICAgcG9wdXA6ICcjY2NjY2NjJyxcbiAgICBwb3B1cF90ZXh0OiAnYmxhY2snLFxuICAgIHNpZGViYXI6ICcjY2NjY2NjJyxcbiAgICBzaWRlYmFyX2JvcmRlcjogJyMzMzMnLFxuICAgIHNpZGViYXJfdGV4dDogJ2JsYWNrJyxcbiAgICB0YWJfYmFja2dyb3VuZF90ZXh0OiAnd2hpdGUnLFxuICAgIHRhYl9sb2FkaW5nOiAnIzIzYWVmZicsXG4gICAgLy8gJ3RleHRjb2xvcicgaXMgdGhlIHByZWRlY2Vzc29yIG9mICd0YWJfYmFja2dyb3VuZF90ZXh0Jy5cbiAgICAvLyBodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy9lbi1VUy9kb2NzL01vemlsbGEvQWRkLW9ucy9XZWJFeHRlbnNpb25zL21hbmlmZXN0Lmpzb24vdGhlbWUjY29sb3JzXG4gICAgdGV4dGNvbG9yOiAnd2hpdGUnLFxuICAgIHRvb2xiYXI6ICcjNzA3MDcwJyxcbiAgICB0b29sYmFyX2ZpZWxkOiAnbGlnaHRncmF5JyxcbiAgICB0b29sYmFyX2ZpZWxkX3RleHQ6ICdibGFjaycsXG59O1xuXG5leHBvcnQgZnVuY3Rpb24gc2V0V2luZG93VGhlbWUodGhlbWU6IFRoZW1lKTogdm9pZCB7XG4gICAgY29uc3QgY29sb3JzID0gT2JqZWN0LmVudHJpZXMoJGNvbG9ycykucmVkdWNlKChvYmo6IHsgW2tleTogc3RyaW5nXTogc3RyaW5nIH0sIFtrZXksIHZhbHVlXSkgPT4ge1xuICAgICAgICBjb25zdCB0eXBlOiAnYmcnIHwgJ3RleHQnIHwgJ2JvcmRlcicgPSB0aGVtZUNvbG9yVHlwZXNba2V5XTtcbiAgICAgICAgY29uc3QgbW9kaWZ5OiAoKHJnYjogUkdCQSwgdGhlbWU6IFRoZW1lLCBzaG91bGRSZWdpc3RlcjogYm9vbGVhbikgPT4gc3RyaW5nKSA9IHtcbiAgICAgICAgICAgICdiZyc6IG1vZGlmeUJhY2tncm91bmRDb2xvcixcbiAgICAgICAgICAgICd0ZXh0JzogbW9kaWZ5Rm9yZWdyb3VuZENvbG9yLFxuICAgICAgICAgICAgJ2JvcmRlcic6IG1vZGlmeUJvcmRlckNvbG9yLFxuICAgICAgICB9W3R5cGVdO1xuICAgICAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKHZhbHVlKSE7XG4gICAgICAgIGNvbnN0IG1vZGlmaWVkID0gbW9kaWZ5KHJnYiwgdGhlbWUsIGZhbHNlKTtcbiAgICAgICAgb2JqW2tleV0gPSBtb2RpZmllZDtcbiAgICAgICAgcmV0dXJuIG9iajtcbiAgICB9LCB7fSk7XG4gICAgaWYgKHR5cGVvZiBicm93c2VyICE9PSAndW5kZWZpbmVkJyAmJiBicm93c2VyLnRoZW1lICYmIGJyb3dzZXIudGhlbWUudXBkYXRlKSB7XG4gICAgICAgIGJyb3dzZXIudGhlbWUudXBkYXRlKHtjb2xvcnN9KTtcbiAgICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZXNldFdpbmRvd1RoZW1lKCk6IHZvaWQge1xuICAgIGlmICh0eXBlb2YgYnJvd3NlciAhPT0gJ3VuZGVmaW5lZCcgJiYgYnJvd3Nlci50aGVtZSAmJiBicm93c2VyLnRoZW1lLnJlc2V0KSB7XG4gICAgICAgIC8vIEJVRzogcmVzZXRzIGJyb3dzZXIgdGhlbWUgdG8gZW50aXJlXG4gICAgICAgIC8vIGh0dHBzOi8vYnVnemlsbGEubW96aWxsYS5vcmcvc2hvd19idWcuY2dpP2lkPTE0MTUyNjdcbiAgICAgICAgYnJvd3Nlci50aGVtZS5yZXNldCgpO1xuICAgIH1cbn1cbiIsImltcG9ydCB0eXBlIHtFeHRlbnNpb25EYXRhLCBUaGVtZSwgU2hvcnRjdXRzLCBVc2VyU2V0dGluZ3MsIFRhYkluZm8sIFRhYkRhdGEsIENvbW1hbmQsIERldlRvb2xzRGF0YX0gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IGNyZWF0ZUNTU0ZpbHRlclN0eWxlc2hlZXQgZnJvbSAnLi4vZ2VuZXJhdG9ycy9jc3MtZmlsdGVyJztcbmltcG9ydCB7Z2V0RGV0ZWN0b3JIaW50c0Zvcn0gZnJvbSAnLi4vZ2VuZXJhdG9ycy9kZXRlY3Rvci1oaW50cyc7XG5pbXBvcnQge2dldER5bmFtaWNUaGVtZUZpeGVzRm9yfSBmcm9tICcuLi9nZW5lcmF0b3JzL2R5bmFtaWMtdGhlbWUnO1xuaW1wb3J0IGNyZWF0ZVN0YXRpY1N0eWxlc2hlZXQgZnJvbSAnLi4vZ2VuZXJhdG9ycy9zdGF0aWMtdGhlbWUnO1xuaW1wb3J0IHtjcmVhdGVTVkdGaWx0ZXJTdHlsZXNoZWV0LCBnZXRTVkdGaWx0ZXJNYXRyaXhWYWx1ZSwgZ2V0U1ZHUmV2ZXJzZUZpbHRlck1hdHJpeFZhbHVlfSBmcm9tICcuLi9nZW5lcmF0b3JzL3N2Zy1maWx0ZXInO1xuaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi4vZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzJztcbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4uL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHtkZWJvdW5jZX0gZnJvbSAnLi4vdXRpbHMvZGVib3VuY2UnO1xuaW1wb3J0IHtpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCwgcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3Rvcn0gZnJvbSAnLi4vdXRpbHMvbWVkaWEtcXVlcnknO1xuaW1wb3J0IHtNZXNzYWdlVHlwZUJHdG9DU30gZnJvbSAnLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtQcm9taXNlQmFycmllcn0gZnJvbSAnLi4vdXRpbHMvcHJvbWlzZS1iYXJyaWVyJztcbmltcG9ydCB7U3RhdGVNYW5hZ2VyfSBmcm9tICcuLi91dGlscy9zdGF0ZS1tYW5hZ2VyJztcbmltcG9ydCB7Z2V0QWN0aXZlVGFifSBmcm9tICcuLi91dGlscy90YWJzJztcbmltcG9ydCB7aXNJblRpbWVJbnRlcnZhbExvY2FsLCBuZXh0VGltZUludGVydmFsLCBpc05pZ2h0QXRMb2NhdGlvbiwgbmV4dFRpbWVDaGFuZ2VBdExvY2F0aW9uLCBnZXREdXJhdGlvbn0gZnJvbSAnLi4vdXRpbHMvdGltZSc7XG5pbXBvcnQge2lzVVJMSW5MaXN0LCBnZXRVUkxIb3N0T3JQcm90b2NvbCwgaXNVUkxFbmFibGVkLCBpc1BERn0gZnJvbSAnLi4vdXRpbHMvdXJsJztcblxuaW1wb3J0IENvbmZpZ01hbmFnZXIgZnJvbSAnLi9jb25maWctbWFuYWdlcic7XG5pbXBvcnQgRGV2VG9vbHMgZnJvbSAnLi9kZXZ0b29scyc7XG5pbXBvcnQgSWNvbk1hbmFnZXIgZnJvbSAnLi9pY29uLW1hbmFnZXInO1xuaW1wb3J0IHR5cGUge0V4dGVuc2lvbkFkYXB0ZXJ9IGZyb20gJy4vbWVzc2VuZ2VyJztcbmltcG9ydCBNZXNzZW5nZXIgZnJvbSAnLi9tZXNzZW5nZXInO1xuaW1wb3J0IE5ld3NtYWtlciBmcm9tICcuL25ld3NtYWtlcic7XG5pbXBvcnQgVGFiTWFuYWdlciBmcm9tICcuL3RhYi1tYW5hZ2VyJztcbmltcG9ydCBVSUhpZ2hsaWdodHMgZnJvbSAnLi91aS1oaWdobGlnaHRzJztcbmltcG9ydCBVc2VyU3RvcmFnZSBmcm9tICcuL3VzZXItc3RvcmFnZSc7XG5pbXBvcnQge2dldENvbW1hbmRzLCBjYW5JbmplY3RTY3JpcHQsIHdyaXRlTG9jYWxTdG9yYWdlLCByZW1vdmVMb2NhbFN0b3JhZ2V9IGZyb20gJy4vdXRpbHMvZXh0ZW5zaW9uLWFwaSc7XG5pbXBvcnQge2xvZ0luZm8sIGxvZ1dhcm59IGZyb20gJy4vdXRpbHMvbG9nJztcbmltcG9ydCB7c2V0V2luZG93VGhlbWUsIHJlc2V0V2luZG93VGhlbWV9IGZyb20gJy4vd2luZG93LXRoZW1lJztcblxuXG50eXBlIEF1dG9tYXRpb25TdGF0ZSA9ICd0dXJuLW9uJyB8ICd0dXJuLW9mZicgfCAnc2NoZW1lLWRhcmsnIHwgJ3NjaGVtZS1saWdodCcgfCAnJztcblxuaW50ZXJmYWNlIEV4dGVuc2lvblN0YXRlIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIGF1dG9TdGF0ZTogQXV0b21hdGlvblN0YXRlO1xuICAgIHdhc0VuYWJsZWRPbkxhc3RDaGVjazogYm9vbGVhbiB8IG51bGw7XG4gICAgcmVnaXN0ZXJlZENvbnRleHRNZW51czogYm9vbGVhbiB8IG51bGw7XG59XG5cbmludGVyZmFjZSBTeXN0ZW1Db2xvclN0YXRlIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHdhc0xhc3RDb2xvclNjaGVtZURhcms6IGJvb2xlYW4gfCBudWxsO1xufVxuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fUExVU19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5cbmV4cG9ydCBjbGFzcyBFeHRlbnNpb24ge1xuICAgIHByaXZhdGUgc3RhdGljIGF1dG9TdGF0ZTogQXV0b21hdGlvblN0YXRlID0gJyc7XG4gICAgcHJpdmF0ZSBzdGF0aWMgd2FzRW5hYmxlZE9uTGFzdENoZWNrOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVnaXN0ZXJlZENvbnRleHRNZW51czogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuICAgIC8qKlxuICAgICAqIFRoaXMgdmFsdWUgaXMgdXNlZCBmb3IgdHdvIHB1cnBvc2VzOlxuICAgICAqICAtIHRvIGJ5cGFzcyBGaXJlZm94IGJ1Z1xuICAgICAqICAtIHRvIGZpbHRlciBvdXQgZXhjZXNzaXZlIEV4dGVuc2lvbi5vbkNvbG9yU2NoZW1lQ2hhbmdlKCkgaW52b2NhdGlvbnNcbiAgICAgKi9cbiAgICBwcml2YXRlIHN0YXRpYyB3YXNMYXN0Q29sb3JTY2hlbWVEYXJrOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gICAgcHJpdmF0ZSBzdGF0aWMgc3RhcnRCYXJyaWVyOiBQcm9taXNlQmFycmllcjx2b2lkLCB2b2lkPiB8IG51bGwgPSBudWxsO1xuICAgIHByaXZhdGUgc3RhdGljIHN0YXRlTWFuYWdlcjogU3RhdGVNYW5hZ2VyPEV4dGVuc2lvblN0YXRlPiB8IG51bGwgPSBudWxsO1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgQUxBUk1fTkFNRSA9ICdhdXRvLXRpbWUtYWxhcm0nO1xuICAgIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IExPQ0FMX1NUT1JBR0VfS0VZID0gJ0V4dGVuc2lvbi1zdGF0ZSc7XG5cbiAgICAvLyBTdG9yZSBzeXN0ZW0gY29sb3IgdGhlbWVcbiAgICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBTWVNURU1fQ09MT1JfTE9DQUxfU1RPUkFHRV9LRVkgPSAnc3lzdGVtLWNvbG9yLXN0YXRlJztcbiAgICBwcml2YXRlIHN0YXRpYyBzeXN0ZW1Db2xvclN0YXRlTWFuYWdlcjogU3RhdGVNYW5hZ2VyPFN5c3RlbUNvbG9yU3RhdGU+O1xuXG4gICAgLy8gUmVjb3JkIHdoZXRoZXIgRXh0ZW5zaW9uLmluaXQoKSBhbHJlYWR5IHJhbiBzaW5jZSB0aGUgbGFzdCBHQiBzdGFydFxuICAgIHByaXZhdGUgc3RhdGljIGluaXRpYWxpemVkID0gZmFsc2U7XG5cbiAgICBzdGF0aWMgaXNGaXJzdExvYWQgPSBmYWxzZTtcblxuICAgIC8vIFRoaXMgc3luYyBpbml0aWFsaXplciBuZWVkcyB0byBydW4gb24gZXZlcnkgQkcgcmVzdGFydCBiZWZvcmUgYW55dGhpbmcgZWxzZSBjYW4gaGFwcGVuXG4gICAgcHJpdmF0ZSBzdGF0aWMgaW5pdCgpIHtcbiAgICAgICAgaWYgKEV4dGVuc2lvbi5pbml0aWFsaXplZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIEV4dGVuc2lvbi5pbml0aWFsaXplZCA9IHRydWU7XG5cbiAgICAgICAgRGV2VG9vbHMuaW5pdChFeHRlbnNpb24ub25TZXR0aW5nc0NoYW5nZWQpO1xuICAgICAgICBNZXNzZW5nZXIuaW5pdChFeHRlbnNpb24uZ2V0TWVzc2VuZ2VyQWRhcHRlcigpKTtcbiAgICAgICAgVGFiTWFuYWdlci5pbml0KHtcbiAgICAgICAgICAgIGdldENvbm5lY3Rpb25NZXNzYWdlOiBFeHRlbnNpb24uZ2V0Q29ubmVjdGlvbk1lc3NhZ2UsXG4gICAgICAgICAgICBnZXRUYWJNZXNzYWdlOiBFeHRlbnNpb24uZ2V0VGFiTWVzc2FnZSxcbiAgICAgICAgICAgIG9uQ29sb3JTY2hlbWVDaGFuZ2U6IEV4dGVuc2lvbi5vbkNvbG9yU2NoZW1lQ2hhbmdlLFxuICAgICAgICB9KTtcblxuICAgICAgICBFeHRlbnNpb24uc3RhcnRCYXJyaWVyID0gbmV3IFByb21pc2VCYXJyaWVyKCk7XG4gICAgICAgIEV4dGVuc2lvbi5zdGF0ZU1hbmFnZXIgPSBuZXcgU3RhdGVNYW5hZ2VyPEV4dGVuc2lvblN0YXRlPihFeHRlbnNpb24uTE9DQUxfU1RPUkFHRV9LRVksIEV4dGVuc2lvbiwge1xuICAgICAgICAgICAgYXV0b1N0YXRlOiAnJyxcbiAgICAgICAgICAgIHdhc0VuYWJsZWRPbkxhc3RDaGVjazogbnVsbCxcbiAgICAgICAgICAgIHJlZ2lzdGVyZWRDb250ZXh0TWVudXM6IG51bGwsXG4gICAgICAgIH0sIGxvZ1dhcm4pO1xuXG4gICAgICAgIGNocm9tZS5hbGFybXMub25BbGFybS5hZGRMaXN0ZW5lcihFeHRlbnNpb24uYWxhcm1MaXN0ZW5lcik7XG5cbiAgICAgICAgaWYgKGNocm9tZS5jb21tYW5kcykge1xuICAgICAgICAgICAgLy8gRmlyZWZveCBBbmRyb2lkIGRvZXMgbm90IHN1cHBvcnQgY2hyb21lLmNvbW1hbmRzXG4gICAgICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICAgICAgLy8gRmlyZWZveCBtYXkgbm90IHJlZ2lzdGVyIG9uQ29tbWFuZCBsaXN0ZW5lciBvbiBleHRlbnNpb24gc3RhcnR1cCBzbyB3ZSBuZWVkIHRvIHVzZSBzZXRUaW1lb3V0XG4gICAgICAgICAgICAgICAgc2V0VGltZW91dCgoKSA9PiBjaHJvbWUuY29tbWFuZHMub25Db21tYW5kLmFkZExpc3RlbmVyKGFzeW5jIChjb21tYW5kKSA9PiBFeHRlbnNpb24ub25Db21tYW5kKGNvbW1hbmQgYXMgQ29tbWFuZCwgbnVsbCwgbnVsbCwgbnVsbCkpKTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgY2hyb21lLmNvbW1hbmRzLm9uQ29tbWFuZC5hZGRMaXN0ZW5lcihhc3luYyAoY29tbWFuZCwgdGFiKSA9PiBFeHRlbnNpb24ub25Db21tYW5kKGNvbW1hbmQgYXMgQ29tbWFuZCwgdGFiICYmIHRhYi5pZCEgfHwgbnVsbCwgMCwgbnVsbCkpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgaWYgKGNocm9tZS5wZXJtaXNzaW9ucy5vblJlbW92ZWQpIHtcbiAgICAgICAgICAgIGNocm9tZS5wZXJtaXNzaW9ucy5vblJlbW92ZWQuYWRkTGlzdGVuZXIoKHBlcm1pc3Npb25zKSA9PiB7XG4gICAgICAgICAgICAgICAgLy8gQXMgZmFyIGFzIHdlIGtub3csIHRoaXMgY29kZSBpcyBuZXZlciBhY3R1YWxseSBydW4gYmVjYXVzZSB0aGVyZVxuICAgICAgICAgICAgICAgIC8vIGlzIG5vIGJyb3dzZXIgVUkgZm9yIHJlbW92aW5nICdjb250ZXh0TWVudXMnIHBlcm1pc3Npb24uXG4gICAgICAgICAgICAgICAgLy8gVGhpcyBjb2RlIGV4aXN0cyBmb3IgZnV0dXJlLXByb29maW5nIGluIGNhc2UgYnJvd3NlcnMgZXZlciBhZGQgc3VjaCBVSS5cbiAgICAgICAgICAgICAgICBpZiAoIXBlcm1pc3Npb25zPy5wZXJtaXNzaW9ucz8uaW5jbHVkZXMoJ2NvbnRleHRNZW51cycpKSB7XG4gICAgICAgICAgICAgICAgICAgIEV4dGVuc2lvbi5yZWdpc3RlcmVkQ29udGV4dE1lbnVzID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBNVjNzeW5jU3lzdGVtQ29sb3JTdGF0ZU1hbmFnZXIoaXNEYXJrOiBib29sZWFuIHwgbnVsbCk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoIV9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBpZiAoIUV4dGVuc2lvbi5zeXN0ZW1Db2xvclN0YXRlTWFuYWdlcikge1xuICAgICAgICAgICAgRXh0ZW5zaW9uLnN5c3RlbUNvbG9yU3RhdGVNYW5hZ2VyID0gbmV3IFN0YXRlTWFuYWdlcjxTeXN0ZW1Db2xvclN0YXRlPihFeHRlbnNpb24uU1lTVEVNX0NPTE9SX0xPQ0FMX1NUT1JBR0VfS0VZLCBFeHRlbnNpb24sIHtcbiAgICAgICAgICAgICAgICB3YXNMYXN0Q29sb3JTY2hlbWVEYXJrOiBpc0RhcmssXG4gICAgICAgICAgICB9LCBsb2dXYXJuKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoaXNEYXJrID09PSBudWxsKSB7XG4gICAgICAgICAgICAvLyBBdHRlbXB0IHRvIHJlc3RvcmUgZGF0YSBmcm9tIHN0b3JhZ2VcbiAgICAgICAgICAgIHJldHVybiBFeHRlbnNpb24uc3lzdGVtQ29sb3JTdGF0ZU1hbmFnZXIubG9hZFN0YXRlKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoRXh0ZW5zaW9uLndhc0xhc3RDb2xvclNjaGVtZURhcmsgIT09IGlzRGFyaykge1xuICAgICAgICAgICAgRXh0ZW5zaW9uLndhc0xhc3RDb2xvclNjaGVtZURhcmsgPSBpc0Rhcms7XG4gICAgICAgICAgICByZXR1cm4gRXh0ZW5zaW9uLnN5c3RlbUNvbG9yU3RhdGVNYW5hZ2VyLnNhdmVTdGF0ZSgpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYWxhcm1MaXN0ZW5lciA9IChhbGFybTogY2hyb21lLmFsYXJtcy5BbGFybSk6IHZvaWQgPT4ge1xuICAgICAgICBpZiAoYWxhcm0ubmFtZSA9PT0gRXh0ZW5zaW9uLkFMQVJNX05BTUUpIHtcbiAgICAgICAgICAgIEV4dGVuc2lvbi5sb2FkRGF0YSgpLnRoZW4oKCkgPT4gRXh0ZW5zaW9uLmhhbmRsZUF1dG9tYXRpb25DaGVjaygpKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBwcml2YXRlIHN0YXRpYyBpc0V4dGVuc2lvblN3aXRjaGVkT24oKSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICBFeHRlbnNpb24uYXV0b1N0YXRlID09PSAndHVybi1vbicgfHxcbiAgICAgICAgICAgIEV4dGVuc2lvbi5hdXRvU3RhdGUgPT09ICdzY2hlbWUtZGFyaycgfHxcbiAgICAgICAgICAgIEV4dGVuc2lvbi5hdXRvU3RhdGUgPT09ICdzY2hlbWUtbGlnaHQnIHx8XG4gICAgICAgICAgICAoRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9PT0gJycgJiYgVXNlclN0b3JhZ2Uuc2V0dGluZ3MuZW5hYmxlZClcbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyB1cGRhdGVBdXRvU3RhdGUoKSB7XG4gICAgICAgIGNvbnN0IHttb2RlLCBiZWhhdmlvciwgZW5hYmxlZH0gPSBVc2VyU3RvcmFnZS5zZXR0aW5ncy5hdXRvbWF0aW9uO1xuXG4gICAgICAgIGxldCBpc0F1dG9EYXJrOiBib29sZWFuIHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgICAgICAgbGV0IG5leHRDaGVjazogbnVtYmVyIHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgICAgICAgc3dpdGNoIChtb2RlKSB7XG4gICAgICAgICAgICBjYXNlIEF1dG9tYXRpb25Nb2RlLlRJTUU6IHtcbiAgICAgICAgICAgICAgICBjb25zdCB7dGltZX0gPSBVc2VyU3RvcmFnZS5zZXR0aW5ncztcbiAgICAgICAgICAgICAgICBpc0F1dG9EYXJrID0gaXNJblRpbWVJbnRlcnZhbExvY2FsKHRpbWUuYWN0aXZhdGlvbiwgdGltZS5kZWFjdGl2YXRpb24pO1xuICAgICAgICAgICAgICAgIG5leHRDaGVjayA9IG5leHRUaW1lSW50ZXJ2YWwodGltZS5hY3RpdmF0aW9uLCB0aW1lLmRlYWN0aXZhdGlvbik7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjYXNlIEF1dG9tYXRpb25Nb2RlLlNZU1RFTTpcbiAgICAgICAgICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICAgICAgICAgICAgICBpc0F1dG9EYXJrID0gRXh0ZW5zaW9uLndhc0xhc3RDb2xvclNjaGVtZURhcms7XG4gICAgICAgICAgICAgICAgICAgIGlmIChFeHRlbnNpb24ud2FzTGFzdENvbG9yU2NoZW1lRGFyayA9PT0gbnVsbCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgbG9nV2FybignU3lzdGVtIGNvbG9yIHNjaGVtZSBpcyB1bmtub3duLiBEZWZhdWx0aW5nIHRvIERhcmsuJyk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpc0F1dG9EYXJrID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgaXNBdXRvRGFyayA9IEV4dGVuc2lvbi53YXNMYXN0Q29sb3JTY2hlbWVEYXJrID09PSBudWxsXG4gICAgICAgICAgICAgICAgICAgID8gaXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWQoKVxuICAgICAgICAgICAgICAgICAgICA6IEV4dGVuc2lvbi53YXNMYXN0Q29sb3JTY2hlbWVEYXJrO1xuICAgICAgICAgICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgICAgICAgICAgcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3RvcihFeHRlbnNpb24ub25Db2xvclNjaGVtZUNoYW5nZSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgY2FzZSBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTjoge1xuICAgICAgICAgICAgICAgIGNvbnN0IHtsYXRpdHVkZSwgbG9uZ2l0dWRlfSA9IFVzZXJTdG9yYWdlLnNldHRpbmdzLmxvY2F0aW9uO1xuICAgICAgICAgICAgICAgIGlmIChsYXRpdHVkZSAhPSBudWxsICYmIGxvbmdpdHVkZSAhPSBudWxsKSB7XG4gICAgICAgICAgICAgICAgICAgIGlzQXV0b0RhcmsgPSBpc05pZ2h0QXRMb2NhdGlvbihsYXRpdHVkZSwgbG9uZ2l0dWRlKTtcbiAgICAgICAgICAgICAgICAgICAgbmV4dENoZWNrID0gbmV4dFRpbWVDaGFuZ2VBdExvY2F0aW9uKGxhdGl0dWRlLCBsb25naXR1ZGUpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNhc2UgQXV0b21hdGlvbk1vZGUuTk9ORTpcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuXG4gICAgICAgIGxldCBzdGF0ZTogQXV0b21hdGlvblN0YXRlID0gJyc7XG4gICAgICAgIGlmIChlbmFibGVkKSB7XG4gICAgICAgICAgICBpZiAoYmVoYXZpb3IgPT09ICdPbk9mZicpIHtcbiAgICAgICAgICAgICAgICBzdGF0ZSA9IGlzQXV0b0RhcmsgPyAndHVybi1vbicgOiAndHVybi1vZmYnO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChiZWhhdmlvciA9PT0gJ1NjaGVtZScpIHtcbiAgICAgICAgICAgICAgICBzdGF0ZSA9IGlzQXV0b0RhcmsgPyAnc2NoZW1lLWRhcmsnIDogJ3NjaGVtZS1saWdodCc7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9IHN0YXRlO1xuXG4gICAgICAgIGlmIChuZXh0Q2hlY2spIHtcbiAgICAgICAgICAgIGlmIChuZXh0Q2hlY2sgPCBEYXRlLm5vdygpKSB7XG4gICAgICAgICAgICAgICAgbG9nV2FybihgQWxhcm0gaXMgc2V0IGluIHRoZSBwYXN0OiAke25leHRDaGVja30uIFRoZSB0aW1lIGlzOiAke25ldyBEYXRlKCl9LiBJU086ICR7KG5ldyBEYXRlKCkpLnRvSVNPU3RyaW5nKCl9YCk7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGNocm9tZS5hbGFybXMuY3JlYXRlKEV4dGVuc2lvbi5BTEFSTV9OQU1FLCB7d2hlbjogbmV4dENoZWNrfSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyB3YWtlSW50ZXJ2YWw6IG51bWJlciA9IC0xO1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgcnVuV2FrZURldGVjdG9yKCkge1xuICAgICAgICBjb25zdCBXQUtFX0NIRUNLX0lOVEVSVkFMID0gZ2V0RHVyYXRpb24oe21pbnV0ZXM6IDF9KTtcbiAgICAgICAgY29uc3QgV0FLRV9DSEVDS19JTlRFUlZBTF9FUlJPUiA9IGdldER1cmF0aW9uKHtzZWNvbmRzOiAxMH0pO1xuICAgICAgICBpZiAodGhpcy53YWtlSW50ZXJ2YWwgPj0gMCkge1xuICAgICAgICAgICAgY2xlYXJJbnRlcnZhbCh0aGlzLndha2VJbnRlcnZhbCk7XG4gICAgICAgIH1cblxuICAgICAgICBsZXQgbGFzdFJ1biA9IERhdGUubm93KCk7XG4gICAgICAgIHRoaXMud2FrZUludGVydmFsID0gc2V0SW50ZXJ2YWwoKCkgPT4ge1xuICAgICAgICAgICAgY29uc3Qgbm93ID0gRGF0ZS5ub3coKTtcbiAgICAgICAgICAgIGlmIChub3cgLSBsYXN0UnVuID4gV0FLRV9DSEVDS19JTlRFUlZBTCArIFdBS0VfQ0hFQ0tfSU5URVJWQUxfRVJST1IpIHtcbiAgICAgICAgICAgICAgICBFeHRlbnNpb24uaGFuZGxlQXV0b21hdGlvbkNoZWNrKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBsYXN0UnVuID0gbm93O1xuICAgICAgICB9LCBXQUtFX0NIRUNLX0lOVEVSVkFMKTtcbiAgICB9XG5cbiAgICBzdGF0aWMgYXN5bmMgc3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIEV4dGVuc2lvbi5pbml0KCk7XG4gICAgICAgIGF3YWl0IFRhYk1hbmFnZXIuY2xlYW5TdGF0ZSgpO1xuICAgICAgICBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICAgICAgICBDb25maWdNYW5hZ2VyLmxvYWQoe2xvY2FsOiB0cnVlfSksXG4gICAgICAgICAgICBFeHRlbnNpb24uTVYzc3luY1N5c3RlbUNvbG9yU3RhdGVNYW5hZ2VyKG51bGwpLFxuICAgICAgICAgICAgVXNlclN0b3JhZ2UubG9hZFNldHRpbmdzKCksXG4gICAgICAgIF0pO1xuXG4gICAgICAgIGlmIChVc2VyU3RvcmFnZS5zZXR0aW5ncy5lbmFibGVDb250ZXh0TWVudXMgJiYgIUV4dGVuc2lvbi5yZWdpc3RlcmVkQ29udGV4dE1lbnVzKSB7XG4gICAgICAgICAgICBjaHJvbWUucGVybWlzc2lvbnMuY29udGFpbnMoe3Blcm1pc3Npb25zOiBbJ2NvbnRleHRNZW51cyddfSwgKHBlcm1pdHRlZCkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChwZXJtaXR0ZWQpIHtcbiAgICAgICAgICAgICAgICAgICAgRXh0ZW5zaW9uLnJlZ2lzdGVyQ29udGV4dE1lbnVzKCk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgbG9nV2FybignVXNlciBoYXMgZW5hYmxlZCBjb250ZXh0IG1lbnVzLCBidXQgZGlkIG5vdCBwcm92aWRlIHBlcm1pc3Npb24uJyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKFVzZXJTdG9yYWdlLnNldHRpbmdzLnN5bmNTaXRlc0ZpeGVzKSB7XG4gICAgICAgICAgICBhd2FpdCBDb25maWdNYW5hZ2VyLmxvYWQoe2xvY2FsOiBmYWxzZX0pO1xuICAgICAgICB9XG4gICAgICAgIEV4dGVuc2lvbi51cGRhdGVBdXRvU3RhdGUoKTtcbiAgICAgICAgRXh0ZW5zaW9uLnJ1bldha2VEZXRlY3RvcigpO1xuICAgICAgICBFeHRlbnNpb24ub25BcHBUb2dnbGUoKTtcbiAgICAgICAgbG9nSW5mbygnbG9hZGVkJywgVXNlclN0b3JhZ2Uuc2V0dGluZ3MpO1xuXG4gICAgICAgIGlmIChfX1RIVU5ERVJCSVJEX18pIHtcbiAgICAgICAgICAgIFRhYk1hbmFnZXIucmVnaXN0ZXJNYWlsRGlzcGxheVNjcmlwdCgpO1xuICAgICAgICB9IGVsc2UgaWYgKCFfX0NIUk9NSVVNX01WM19fIHx8IEV4dGVuc2lvbi5pc0ZpcnN0TG9hZCkge1xuICAgICAgICAgICAgVGFiTWFuYWdlci51cGRhdGVDb250ZW50U2NyaXB0KHtydW5PblByb3RlY3RlZFBhZ2VzOiBVc2VyU3RvcmFnZS5zZXR0aW5ncy5lbmFibGVGb3JQcm90ZWN0ZWRQYWdlc30pO1xuICAgICAgICB9XG5cbiAgICAgICAgVXNlclN0b3JhZ2Uuc2V0dGluZ3MuZmV0Y2hOZXdzICYmIE5ld3NtYWtlci5zdWJzY3JpYmUoKTtcbiAgICAgICAgRXh0ZW5zaW9uLnN0YXJ0QmFycmllciEucmVzb2x2ZSgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGdldE1lc3NlbmdlckFkYXB0ZXIoKTogRXh0ZW5zaW9uQWRhcHRlciB7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBjb2xsZWN0OiBhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGF3YWl0IEV4dGVuc2lvbi5jb2xsZWN0RGF0YSgpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGNvbGxlY3REZXZUb29sc0RhdGE6IGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgICAgICByZXR1cm4gYXdhaXQgRXh0ZW5zaW9uLmNvbGxlY3REZXZUb29sc0RhdGEoKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBjaGFuZ2VTZXR0aW5nczogRXh0ZW5zaW9uLmNoYW5nZVNldHRpbmdzLFxuICAgICAgICAgICAgc2V0VGhlbWU6IEV4dGVuc2lvbi5zZXRUaGVtZSxcbiAgICAgICAgICAgIHRvZ2dsZUFjdGl2ZVRhYjogRXh0ZW5zaW9uLnRvZ2dsZUFjdGl2ZVRhYixcbiAgICAgICAgICAgIG1hcmtOZXdzQXNSZWFkOiBOZXdzbWFrZXIubWFya0FzUmVhZCxcbiAgICAgICAgICAgIG1hcmtOZXdzQXNEaXNwbGF5ZWQ6IE5ld3NtYWtlci5tYXJrQXNEaXNwbGF5ZWQsXG4gICAgICAgICAgICBsb2FkQ29uZmlnOiBDb25maWdNYW5hZ2VyLmxvYWQsXG4gICAgICAgICAgICBhcHBseURldkR5bmFtaWNUaGVtZUZpeGVzOiBEZXZUb29scy5hcHBseUR5bmFtaWNUaGVtZUZpeGVzLFxuICAgICAgICAgICAgcmVzZXREZXZEeW5hbWljVGhlbWVGaXhlczogRGV2VG9vbHMucmVzZXREeW5hbWljVGhlbWVGaXhlcyxcbiAgICAgICAgICAgIGFwcGx5RGV2SW52ZXJzaW9uRml4ZXM6IERldlRvb2xzLmFwcGx5SW52ZXJzaW9uRml4ZXMsXG4gICAgICAgICAgICByZXNldERldkludmVyc2lvbkZpeGVzOiBEZXZUb29scy5yZXNldEludmVyc2lvbkZpeGVzLFxuICAgICAgICAgICAgYXBwbHlEZXZTdGF0aWNUaGVtZXM6IERldlRvb2xzLmFwcGx5U3RhdGljVGhlbWVzLFxuICAgICAgICAgICAgcmVzZXREZXZTdGF0aWNUaGVtZXM6IERldlRvb2xzLnJlc2V0U3RhdGljVGhlbWVzLFxuICAgICAgICAgICAgc3RhcnRBY3RpdmF0aW9uOiBFeHRlbnNpb24uc3RhcnRBY3RpdmF0aW9uLFxuICAgICAgICAgICAgcmVzZXRBY3RpdmF0aW9uOiBFeHRlbnNpb24ucmVzZXRBY3RpdmF0aW9uLFxuICAgICAgICAgICAgaGlkZUhpZ2hsaWdodHM6IFVJSGlnaGxpZ2h0cy5oaWRlSGlnaGxpZ2h0cyxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBvbkNvbW1hbmRJbnRlcm5hbCA9IGFzeW5jIChjb21tYW5kOiBDb21tYW5kLCB0YWJJZDogbnVtYmVyIHwgbnVsbCwgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCwgZnJhbWVVUkw6IHN0cmluZyB8IG51bGwpID0+IHtcbiAgICAgICAgaWYgKEV4dGVuc2lvbi5zdGFydEJhcnJpZXIhLmlzUGVuZGluZygpKSB7XG4gICAgICAgICAgICBhd2FpdCBFeHRlbnNpb24uc3RhcnRCYXJyaWVyIS5lbnRyeSgpO1xuICAgICAgICB9XG4gICAgICAgIEV4dGVuc2lvbi5zdGF0ZU1hbmFnZXIhLmxvYWRTdGF0ZSgpO1xuICAgICAgICBzd2l0Y2ggKGNvbW1hbmQpIHtcbiAgICAgICAgICAgIGNhc2UgJ3RvZ2dsZSc6XG4gICAgICAgICAgICAgICAgbG9nSW5mbygnVG9nZ2xlIGNvbW1hbmQgZW50ZXJlZCcpO1xuICAgICAgICAgICAgICAgIEV4dGVuc2lvbi5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgICAgIGVuYWJsZWQ6ICFFeHRlbnNpb24uaXNFeHRlbnNpb25Td2l0Y2hlZE9uKCksXG4gICAgICAgICAgICAgICAgICAgIGF1dG9tYXRpb246IHsuLi5Vc2VyU3RvcmFnZS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57ZW5hYmxlZDogZmFsc2V9fSxcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIGNhc2UgJ2FkZFNpdGUnOiB7XG4gICAgICAgICAgICAgICAgbG9nSW5mbygnQWRkIFNpdGUgY29tbWFuZCBlbnRlcmVkJyk7XG4gICAgICAgICAgICAgICAgYXN5bmMgZnVuY3Rpb24gc2NyaXB0UERGKHRhYklkOiBudW1iZXIsIGZyYW1lSWQ6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgICAgICAgICAgICAgICAgICAvLyBXZSBjYW4gbm90IGRldGVjdCBQREYgaWYgd2UgZG8gbm90IGtub3cgd2hlcmUgd2UgYXJlIGxvb2tpbmcgZm9yIGl0XG4gICAgICAgICAgICAgICAgICAgIGlmICghKE51bWJlci5pc0ludGVnZXIodGFiSWQpICYmIE51bWJlci5pc0ludGVnZXIoZnJhbWVJZCkpKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZnVuY3Rpb24gZGV0ZWN0UERGKCk6IGJvb2xlYW4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGRvY3VtZW50LmJvZHkuY2hpbGRFbGVtZW50Q291bnQgIT09IDEpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCB7bm9kZU5hbWUsIHR5cGV9ID0gZG9jdW1lbnQuYm9keS5jaGlsZE5vZGVzWzBdIGFzIEhUTUxFbWJlZEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gbm9kZU5hbWUgPT09ICdFTUJFRCcgJiYgdHlwZSA9PT0gJ2FwcGxpY2F0aW9uL3BkZic7XG4gICAgICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIChhd2FpdCBjaHJvbWUuc2NyaXB0aW5nLmV4ZWN1dGVTY3JpcHQoe1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRhcmdldDoge3RhYklkLCBmcmFtZUlkczogW2ZyYW1lSWRdfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBmdW5jOiBkZXRlY3RQREYsXG4gICAgICAgICAgICAgICAgICAgICAgICB9KSlbMF0ucmVzdWx0IHx8IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKF9fQ0hST01JVU1fTVYyX18pIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxib29sZWFuPigocmVzb2x2ZSkgPT4gY2hyb21lLnRhYnMuZXhlY3V0ZVNjcmlwdCh0YWJJZCwge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGZyYW1lSWQsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29kZTogYCgke2RldGVjdFBERi50b1N0cmluZygpfSkoKWAsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LCAocmVzdWx0cykgPT4gcmVzb2x2ZShyZXN1bHRzPy5bMF0pKSk7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIGNvbnN0IHBkZiA9IGFzeW5jICgpID0+IGlzUERGKGZyYW1lVVJMIHx8IGF3YWl0IFRhYk1hbmFnZXIuZ2V0QWN0aXZlVGFiVVJMKCkpO1xuICAgICAgICAgICAgICAgIGlmICgoKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgYXdhaXQgc2NyaXB0UERGKHRhYklkISwgZnJhbWVJZCEpKSB8fCBhd2FpdCBwZGYoKSkge1xuICAgICAgICAgICAgICAgICAgICBFeHRlbnNpb24uY2hhbmdlU2V0dGluZ3Moe2VuYWJsZUZvclBERjogIVVzZXJTdG9yYWdlLnNldHRpbmdzLmVuYWJsZUZvclBERn0pO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIEV4dGVuc2lvbi50b2dnbGVBY3RpdmVUYWIoKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjYXNlICdzd2l0Y2hFbmdpbmUnOiB7XG4gICAgICAgICAgICAgICAgbG9nSW5mbygnU3dpdGNoIEVuZ2luZSBjb21tYW5kIGVudGVyZWQnKTtcbiAgICAgICAgICAgICAgICBjb25zdCBlbmdpbmVzID0gT2JqZWN0LnZhbHVlcyhUaGVtZUVuZ2luZSk7XG4gICAgICAgICAgICAgICAgY29uc3QgaW5kZXggPSBlbmdpbmVzLmluZGV4T2YoVXNlclN0b3JhZ2Uuc2V0dGluZ3MudGhlbWUuZW5naW5lKTtcbiAgICAgICAgICAgICAgICBjb25zdCBuZXh0ID0gZW5naW5lc1soaW5kZXggKyAxKSAlIGVuZ2luZXMubGVuZ3RoXTtcbiAgICAgICAgICAgICAgICBFeHRlbnNpb24uc2V0VGhlbWUoe2VuZ2luZTogbmV4dH0pO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfTtcblxuICAgIC8vIDc1IGlzIHNtYWxsIGVub3VnaCB0byBub3Qgbm90aWNlIGl0LCBhbmQgc3RpbGwgY2F0Y2hlcyB3aGVuIHNvbWVvbmVcbiAgICAvLyBpcyBob2xkaW5nIGRvd24gYSBjZXJ0YWluIHNob3J0Y3V0LlxuICAgIHByaXZhdGUgc3RhdGljIG9uQ29tbWFuZCA9IGRlYm91bmNlKDc1LCBFeHRlbnNpb24ub25Db21tYW5kSW50ZXJuYWwpO1xuXG4gICAgcHJpdmF0ZSBzdGF0aWMgcmVnaXN0ZXJDb250ZXh0TWVudXMoKSB7XG4gICAgICAgIGNocm9tZS5jb250ZXh0TWVudXMub25DbGlja2VkLmFkZExpc3RlbmVyKGFzeW5jICh7bWVudUl0ZW1JZCwgZnJhbWVJZCwgZnJhbWVVcmwsIHBhZ2VVcmx9LCB0YWIpID0+XG4gICAgICAgICAgICBFeHRlbnNpb24ub25Db21tYW5kKG1lbnVJdGVtSWQgYXMgQ29tbWFuZCwgdGFiICYmIHRhYi5pZCB8fCBudWxsLCBmcmFtZUlkIHx8IG51bGwsIGZyYW1lVXJsIHx8IHBhZ2VVcmwgfHwgbnVsbCkpO1xuICAgICAgICBjaHJvbWUuY29udGV4dE1lbnVzLnJlbW92ZUFsbCgoKSA9PiB7XG4gICAgICAgICAgICBFeHRlbnNpb24ucmVnaXN0ZXJlZENvbnRleHRNZW51cyA9IGZhbHNlO1xuICAgICAgICAgICAgY2hyb21lLmNvbnRleHRNZW51cy5jcmVhdGUoe1xuICAgICAgICAgICAgICAgIGlkOiAnRGFya1JlYWRlci10b3AnLFxuICAgICAgICAgICAgICAgIHRpdGxlOiAnRGFya3l5JyxcbiAgICAgICAgICAgIH0sICgpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoY2hyb21lLnJ1bnRpbWUubGFzdEVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIC8vIEZhaWxlZCB0byBjcmVhdGUgdGhlIGNvbnRleHQgbWVudVxuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IG1zZ1RvZ2dsZSA9IGNocm9tZS5pMThuLmdldE1lc3NhZ2UoJ3RvZ2dsZV9leHRlbnNpb24nKTtcbiAgICAgICAgICAgICAgICBjb25zdCBtc2dBZGRTaXRlID0gY2hyb21lLmkxOG4uZ2V0TWVzc2FnZSgndG9nZ2xlX2N1cnJlbnRfc2l0ZScpO1xuICAgICAgICAgICAgICAgIGNvbnN0IG1zZ1N3aXRjaEVuZ2luZSA9IGNocm9tZS5pMThuLmdldE1lc3NhZ2UoJ3RoZW1lX2dlbmVyYXRpb25fbW9kZScpO1xuICAgICAgICAgICAgICAgIGNocm9tZS5jb250ZXh0TWVudXMuY3JlYXRlKHtcbiAgICAgICAgICAgICAgICAgICAgaWQ6ICd0b2dnbGUnLFxuICAgICAgICAgICAgICAgICAgICBwYXJlbnRJZDogJ0RhcmtSZWFkZXItdG9wJyxcbiAgICAgICAgICAgICAgICAgICAgdGl0bGU6IG1zZ1RvZ2dsZSB8fCAnVG9nZ2xlIGV2ZXJ5d2hlcmUnLFxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgIGNocm9tZS5jb250ZXh0TWVudXMuY3JlYXRlKHtcbiAgICAgICAgICAgICAgICAgICAgaWQ6ICdhZGRTaXRlJyxcbiAgICAgICAgICAgICAgICAgICAgcGFyZW50SWQ6ICdEYXJrUmVhZGVyLXRvcCcsXG4gICAgICAgICAgICAgICAgICAgIHRpdGxlOiBtc2dBZGRTaXRlIHx8ICdUb2dnbGUgZm9yIGN1cnJlbnQgc2l0ZScsXG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgY2hyb21lLmNvbnRleHRNZW51cy5jcmVhdGUoe1xuICAgICAgICAgICAgICAgICAgICBpZDogJ3N3aXRjaEVuZ2luZScsXG4gICAgICAgICAgICAgICAgICAgIHBhcmVudElkOiAnRGFya1JlYWRlci10b3AnLFxuICAgICAgICAgICAgICAgICAgICB0aXRsZTogbXNnU3dpdGNoRW5naW5lIHx8ICdTd2l0Y2ggZW5naW5lJyxcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICBFeHRlbnNpb24ucmVnaXN0ZXJlZENvbnRleHRNZW51cyA9IHRydWU7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgZ2V0U2hvcnRjdXRzKCkge1xuICAgICAgICBjb25zdCBjb21tYW5kcyA9IGF3YWl0IGdldENvbW1hbmRzKCk7XG4gICAgICAgIHJldHVybiBjb21tYW5kcy5yZWR1Y2UoKG1hcCwgY21kKSA9PiBPYmplY3QuYXNzaWduKG1hcCwge1tjbWQubmFtZSFdOiBjbWQuc2hvcnRjdXR9KSwge30gYXMgU2hvcnRjdXRzKTtcbiAgICB9XG5cbiAgICBzdGF0aWMgYXN5bmMgY29sbGVjdERhdGEoKTogUHJvbWlzZTxFeHRlbnNpb25EYXRhPiB7XG4gICAgICAgIGF3YWl0IEV4dGVuc2lvbi5sb2FkRGF0YSgpO1xuICAgICAgICBjb25zdCBbXG4gICAgICAgICAgICBuZXdzLFxuICAgICAgICAgICAgc2hvcnRjdXRzLFxuICAgICAgICAgICAgYWN0aXZlVGFiLFxuICAgICAgICAgICAgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcyxcbiAgICAgICAgICAgIHVpSGlnaGxpZ2h0cyxcbiAgICAgICAgXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgICAgIE5ld3NtYWtlci5nZXRMYXRlc3QoKSxcbiAgICAgICAgICAgIEV4dGVuc2lvbi5nZXRTaG9ydGN1dHMoKSxcbiAgICAgICAgICAgIEV4dGVuc2lvbi5nZXRBY3RpdmVUYWJJbmZvKCksXG4gICAgICAgICAgICBuZXcgUHJvbWlzZTxib29sZWFuPigocikgPT4gY2hyb21lLmV4dGVuc2lvbi5pc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKHIpKSxcbiAgICAgICAgICAgIFVJSGlnaGxpZ2h0cy5nZXRIaWdobGlnaHRzVG9TaG93KCksXG4gICAgICAgIF0pO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgaXNFbmFibGVkOiBFeHRlbnNpb24uaXNFeHRlbnNpb25Td2l0Y2hlZE9uKCksXG4gICAgICAgICAgICBpc1JlYWR5OiB0cnVlLFxuICAgICAgICAgICAgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcyxcbiAgICAgICAgICAgIHNldHRpbmdzOiBVc2VyU3RvcmFnZS5zZXR0aW5ncyxcbiAgICAgICAgICAgIG5ld3MsXG4gICAgICAgICAgICBzaG9ydGN1dHMsXG4gICAgICAgICAgICBjb2xvclNjaGVtZTogQ29uZmlnTWFuYWdlci5DT0xPUl9TQ0hFTUVTX1JBVyEsXG4gICAgICAgICAgICBmb3JjZWRTY2hlbWU6IEV4dGVuc2lvbi5hdXRvU3RhdGUgPT09ICdzY2hlbWUtZGFyaycgPyAnZGFyaycgOiBFeHRlbnNpb24uYXV0b1N0YXRlID09PSAnc2NoZW1lLWxpZ2h0JyA/ICdsaWdodCcgOiBudWxsLFxuICAgICAgICAgICAgYWN0aXZlVGFiLFxuICAgICAgICAgICAgdWlIaWdobGlnaHRzLFxuICAgICAgICB9O1xuICAgIH1cblxuICAgIHN0YXRpYyBhc3luYyBjb2xsZWN0RGV2VG9vbHNEYXRhKCk6IFByb21pc2U8RGV2VG9vbHNEYXRhPiB7XG4gICAgICAgIGNvbnN0IFtcbiAgICAgICAgICAgIGR5bmFtaWNGaXhlc1RleHQsXG4gICAgICAgICAgICBmaWx0ZXJGaXhlc1RleHQsXG4gICAgICAgICAgICBzdGF0aWNUaGVtZXNUZXh0LFxuICAgICAgICBdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgICAgICAgRGV2VG9vbHMuZ2V0RHluYW1pY1RoZW1lRml4ZXNUZXh0KCksXG4gICAgICAgICAgICBEZXZUb29scy5nZXRJbnZlcnNpb25GaXhlc1RleHQoKSxcbiAgICAgICAgICAgIERldlRvb2xzLmdldFN0YXRpY1RoZW1lc1RleHQoKSxcbiAgICAgICAgXSk7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBkeW5hbWljRml4ZXNUZXh0LFxuICAgICAgICAgICAgZmlsdGVyRml4ZXNUZXh0LFxuICAgICAgICAgICAgc3RhdGljVGhlbWVzVGV4dCxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBnZXRBY3RpdmVUYWJJbmZvKCk6IFByb21pc2U8VGFiSW5mbz4ge1xuICAgICAgICBhd2FpdCBFeHRlbnNpb24ubG9hZERhdGEoKTtcbiAgICAgICAgY29uc3QgdGFiID0gYXdhaXQgZ2V0QWN0aXZlVGFiKCk7XG4gICAgICAgIGNvbnN0IHVybCA9IGF3YWl0IFRhYk1hbmFnZXIuZ2V0VGFiVVJMKHRhYik7XG4gICAgICAgIGNvbnN0IHtpc0luRGFya0xpc3QsIGlzUHJvdGVjdGVkfSA9IEV4dGVuc2lvbi5nZXRUYWJJbmZvKHVybCk7XG4gICAgICAgIGNvbnN0IGlzSW5qZWN0ZWQgPSBUYWJNYW5hZ2VyLmNhbkFjY2Vzc1RhYih0YWIpO1xuICAgICAgICBjb25zdCBkb2N1bWVudElkID0gVGFiTWFuYWdlci5nZXRUYWJEb2N1bWVudElkKHRhYik7XG4gICAgICAgIGxldCBpc0RhcmtUaGVtZURldGVjdGVkID0gbnVsbDtcbiAgICAgICAgaWYgKFVzZXJTdG9yYWdlLnNldHRpbmdzLmRldGVjdERhcmtUaGVtZSkge1xuICAgICAgICAgICAgaXNEYXJrVGhlbWVEZXRlY3RlZCA9IFRhYk1hbmFnZXIuaXNUYWJEYXJrVGhlbWVEZXRlY3RlZCh0YWIpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGlkID0gdGFiICYmIHRhYi5pZCB8fCBudWxsO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgaWQsXG4gICAgICAgICAgICBkb2N1bWVudElkLFxuICAgICAgICAgICAgdXJsLFxuICAgICAgICAgICAgaXNJbkRhcmtMaXN0LFxuICAgICAgICAgICAgaXNQcm90ZWN0ZWQsXG4gICAgICAgICAgICBpc0luamVjdGVkLFxuICAgICAgICAgICAgaXNEYXJrVGhlbWVEZXRlY3RlZCxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBnZXRDb25uZWN0aW9uTWVzc2FnZSh0YWJVUkw6IHN0cmluZywgdXJsOiBzdHJpbmcsIGlzVG9wRnJhbWU6IGJvb2xlYW4sIHRvcEZyYW1lSGFzRGFya1RoZW1lPzogYm9vbGVhbikge1xuICAgICAgICBhd2FpdCBFeHRlbnNpb24ubG9hZERhdGEoKTtcbiAgICAgICAgcmV0dXJuIEV4dGVuc2lvbi5nZXRUYWJNZXNzYWdlKHRhYlVSTCwgdXJsLCBpc1RvcEZyYW1lLCB0b3BGcmFtZUhhc0RhcmtUaGVtZSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgbG9hZERhdGEoKSB7XG4gICAgICAgIEV4dGVuc2lvbi5pbml0KCk7XG4gICAgICAgIGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgICAgIEV4dGVuc2lvbi5zdGF0ZU1hbmFnZXIhLmxvYWRTdGF0ZSgpLFxuICAgICAgICAgICAgVXNlclN0b3JhZ2UubG9hZFNldHRpbmdzKCksXG4gICAgICAgIF0pO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIG9uQ29sb3JTY2hlbWVDaGFuZ2UgPSBhc3luYyAoaXNEYXJrOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGlmIChFeHRlbnNpb24ud2FzTGFzdENvbG9yU2NoZW1lRGFyayA9PT0gaXNEYXJrKSB7XG4gICAgICAgICAgICAvLyBJZiBjb2xvciBzY2hlbWUgd2FzIGFscmVhZHkgY29ycmVjdCwgd2UgZG8gbm90IG5lZWQgdG8gZG8gYW55dGhpbmdcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBFeHRlbnNpb24ud2FzTGFzdENvbG9yU2NoZW1lRGFyayA9IGlzRGFyaztcbiAgICAgICAgRXh0ZW5zaW9uLk1WM3N5bmNTeXN0ZW1Db2xvclN0YXRlTWFuYWdlcihpc0RhcmspO1xuICAgICAgICBhd2FpdCBFeHRlbnNpb24ubG9hZERhdGEoKTtcbiAgICAgICAgaWYgKFVzZXJTdG9yYWdlLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSAhPT0gQXV0b21hdGlvbk1vZGUuU1lTVEVNKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgRXh0ZW5zaW9uLmhhbmRsZUF1dG9tYXRpb25DaGVjaygpO1xuICAgIH07XG5cbiAgICBwcml2YXRlIHN0YXRpYyBoYW5kbGVBdXRvbWF0aW9uQ2hlY2sgPSAoKSA9PiB7XG4gICAgICAgIEV4dGVuc2lvbi51cGRhdGVBdXRvU3RhdGUoKTtcblxuICAgICAgICBjb25zdCBpc1N3aXRjaGVkT24gPSBFeHRlbnNpb24uaXNFeHRlbnNpb25Td2l0Y2hlZE9uKCk7XG4gICAgICAgIGlmIChcbiAgICAgICAgICAgIEV4dGVuc2lvbi53YXNFbmFibGVkT25MYXN0Q2hlY2sgPT09IG51bGwgfHxcbiAgICAgICAgICAgIEV4dGVuc2lvbi53YXNFbmFibGVkT25MYXN0Q2hlY2sgIT09IGlzU3dpdGNoZWRPbiB8fFxuICAgICAgICAgICAgRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9PT0gJ3NjaGVtZS1kYXJrJyB8fFxuICAgICAgICAgICAgRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9PT0gJ3NjaGVtZS1saWdodCdcbiAgICAgICAgKSB7XG4gICAgICAgICAgICBFeHRlbnNpb24ud2FzRW5hYmxlZE9uTGFzdENoZWNrID0gaXNTd2l0Y2hlZE9uO1xuICAgICAgICAgICAgRXh0ZW5zaW9uLm9uQXBwVG9nZ2xlKCk7XG4gICAgICAgICAgICBUYWJNYW5hZ2VyLnNlbmRNZXNzYWdlKCk7XG4gICAgICAgICAgICBFeHRlbnNpb24ucmVwb3J0Q2hhbmdlcygpO1xuICAgICAgICAgICAgRXh0ZW5zaW9uLnN0YXRlTWFuYWdlciEuc2F2ZVN0YXRlKCk7XG4gICAgICAgIH1cbiAgICB9O1xuXG4gICAgc3RhdGljIGFzeW5jIGNoYW5nZVNldHRpbmdzKCRzZXR0aW5nczogUGFydGlhbDxVc2VyU2V0dGluZ3M+LCBvbmx5VXBkYXRlQWN0aXZlVGFiID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgY29uc3QgcHJvbWlzZXMgPSBbXTtcbiAgICAgICAgY29uc3QgcHJldiA9IHsuLi5Vc2VyU3RvcmFnZS5zZXR0aW5nc307XG5cbiAgICAgICAgVXNlclN0b3JhZ2Uuc2V0KCRzZXR0aW5ncyk7XG5cbiAgICAgICAgaWYgKFxuICAgICAgICAgICAgKHByZXYuZW5hYmxlZCAhPT0gVXNlclN0b3JhZ2Uuc2V0dGluZ3MuZW5hYmxlZCkgfHxcbiAgICAgICAgICAgIChwcmV2LmF1dG9tYXRpb24uZW5hYmxlZCAhPT0gVXNlclN0b3JhZ2Uuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkKSB8fFxuICAgICAgICAgICAgKHByZXYuYXV0b21hdGlvbi5tb2RlICE9PSBVc2VyU3RvcmFnZS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUpIHx8XG4gICAgICAgICAgICAocHJldi5hdXRvbWF0aW9uLmJlaGF2aW9yICE9PSBVc2VyU3RvcmFnZS5zZXR0aW5ncy5hdXRvbWF0aW9uLmJlaGF2aW9yKSB8fFxuICAgICAgICAgICAgKHByZXYudGltZS5hY3RpdmF0aW9uICE9PSBVc2VyU3RvcmFnZS5zZXR0aW5ncy50aW1lLmFjdGl2YXRpb24pIHx8XG4gICAgICAgICAgICAocHJldi50aW1lLmRlYWN0aXZhdGlvbiAhPT0gVXNlclN0b3JhZ2Uuc2V0dGluZ3MudGltZS5kZWFjdGl2YXRpb24pIHx8XG4gICAgICAgICAgICAocHJldi5sb2NhdGlvbi5sYXRpdHVkZSAhPT0gVXNlclN0b3JhZ2Uuc2V0dGluZ3MubG9jYXRpb24ubGF0aXR1ZGUpIHx8XG4gICAgICAgICAgICAocHJldi5sb2NhdGlvbi5sb25naXR1ZGUgIT09IFVzZXJTdG9yYWdlLnNldHRpbmdzLmxvY2F0aW9uLmxvbmdpdHVkZSlcbiAgICAgICAgKSB7XG4gICAgICAgICAgICBFeHRlbnNpb24udXBkYXRlQXV0b1N0YXRlKCk7XG4gICAgICAgICAgICBFeHRlbnNpb24ub25BcHBUb2dnbGUoKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAocHJldi5zeW5jU2V0dGluZ3MgIT09IFVzZXJTdG9yYWdlLnNldHRpbmdzLnN5bmNTZXR0aW5ncykge1xuICAgICAgICAgICAgY29uc3QgcHJvbWlzZSA9IFVzZXJTdG9yYWdlLnNhdmVTeW5jU2V0dGluZyhVc2VyU3RvcmFnZS5zZXR0aW5ncy5zeW5jU2V0dGluZ3MpO1xuICAgICAgICAgICAgcHJvbWlzZXMucHVzaChwcm9taXNlKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoRXh0ZW5zaW9uLmlzRXh0ZW5zaW9uU3dpdGNoZWRPbigpICYmICRzZXR0aW5ncy5jaGFuZ2VCcm93c2VyVGhlbWUgIT0gbnVsbCAmJiBwcmV2LmNoYW5nZUJyb3dzZXJUaGVtZSAhPT0gJHNldHRpbmdzLmNoYW5nZUJyb3dzZXJUaGVtZSkge1xuICAgICAgICAgICAgaWYgKCRzZXR0aW5ncy5jaGFuZ2VCcm93c2VyVGhlbWUpIHtcbiAgICAgICAgICAgICAgICBzZXRXaW5kb3dUaGVtZShVc2VyU3RvcmFnZS5zZXR0aW5ncy50aGVtZSk7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIHJlc2V0V2luZG93VGhlbWUoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAocHJldi5mZXRjaE5ld3MgIT09IFVzZXJTdG9yYWdlLnNldHRpbmdzLmZldGNoTmV3cykge1xuICAgICAgICAgICAgVXNlclN0b3JhZ2Uuc2V0dGluZ3MuZmV0Y2hOZXdzID8gTmV3c21ha2VyLnN1YnNjcmliZSgpIDogTmV3c21ha2VyLnVuU3Vic2NyaWJlKCk7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAocHJldi5lbmFibGVDb250ZXh0TWVudXMgIT09IFVzZXJTdG9yYWdlLnNldHRpbmdzLmVuYWJsZUNvbnRleHRNZW51cykge1xuICAgICAgICAgICAgaWYgKFVzZXJTdG9yYWdlLnNldHRpbmdzLmVuYWJsZUNvbnRleHRNZW51cykge1xuICAgICAgICAgICAgICAgIEV4dGVuc2lvbi5yZWdpc3RlckNvbnRleHRNZW51cygpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBjaHJvbWUuY29udGV4dE1lbnVzLnJlbW92ZUFsbCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByb21pc2UgPSBFeHRlbnNpb24ub25TZXR0aW5nc0NoYW5nZWQob25seVVwZGF0ZUFjdGl2ZVRhYik7XG4gICAgICAgIHByb21pc2VzLnB1c2gocHJvbWlzZSk7XG4gICAgICAgIGF3YWl0IFByb21pc2UuYWxsKHByb21pc2VzKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBzZXRUaGVtZSgkdGhlbWU6IFBhcnRpYWw8VGhlbWU+KSB7XG4gICAgICAgIFVzZXJTdG9yYWdlLnNldCh7dGhlbWU6IHsuLi5Vc2VyU3RvcmFnZS5zZXR0aW5ncy50aGVtZSwgLi4uJHRoZW1lfX0pO1xuXG4gICAgICAgIGlmIChFeHRlbnNpb24uaXNFeHRlbnNpb25Td2l0Y2hlZE9uKCkgJiYgVXNlclN0b3JhZ2Uuc2V0dGluZ3MuY2hhbmdlQnJvd3NlclRoZW1lKSB7XG4gICAgICAgICAgICBzZXRXaW5kb3dUaGVtZShVc2VyU3RvcmFnZS5zZXR0aW5ncy50aGVtZSk7XG4gICAgICAgIH1cblxuICAgICAgICBFeHRlbnNpb24ub25TZXR0aW5nc0NoYW5nZWQoKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyByZXBvcnRDaGFuZ2VzKCkge1xuICAgICAgICBjb25zdCBpbmZvID0gYXdhaXQgRXh0ZW5zaW9uLmNvbGxlY3REYXRhKCk7XG4gICAgICAgIE1lc3Nlbmdlci5yZXBvcnRDaGFuZ2VzKGluZm8pO1xuICAgIH1cblxuICAgIHByaXZhdGUgc3RhdGljIGFzeW5jIHRvZ2dsZUFjdGl2ZVRhYigpIHtcbiAgICAgICAgY29uc3Qgc2V0dGluZ3MgPSBVc2VyU3RvcmFnZS5zZXR0aW5ncztcbiAgICAgICAgY29uc3QgdGFiID0gYXdhaXQgRXh0ZW5zaW9uLmdldEFjdGl2ZVRhYkluZm8oKTtcbiAgICAgICAgaWYgKCF0YWIpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB7dXJsfSA9IHRhYjtcbiAgICAgICAgY29uc3QgaXNJbkRhcmtMaXN0ID0gQ29uZmlnTWFuYWdlci5pc1VSTEluRGFya0xpc3QodXJsKTtcbiAgICAgICAgY29uc3QgaG9zdCA9IGdldFVSTEhvc3RPclByb3RvY29sKHVybCk7XG5cbiAgICAgICAgZnVuY3Rpb24gZ2V0VG9nZ2xlZExpc3Qoc291cmNlTGlzdDogc3RyaW5nW10pIHtcbiAgICAgICAgICAgIGNvbnN0IGxpc3QgPSBzb3VyY2VMaXN0LnNsaWNlKCk7XG5cbiAgICAgICAgICAgIGxldCBpbmRleCA9IGxpc3QuaW5kZXhPZihob3N0KTtcbiAgICAgICAgICAgIGlmIChpbmRleCA8IDAgJiYgaG9zdC5zdGFydHNXaXRoKCd3d3cuJykpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBub1d3d0hvc3QgPSBob3N0LnN1YnN0cmluZyg0KTtcbiAgICAgICAgICAgICAgICBpbmRleCA9IGxpc3QuaW5kZXhPZihub1d3d0hvc3QpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBpZiAoaW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgbGlzdC5wdXNoKGhvc3QpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBsaXN0LnNwbGljZShpbmRleCwgMSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbGlzdDtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IGRhcmtUaGVtZURldGVjdGVkID0gc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCAmJiBzZXR0aW5ncy5kZXRlY3REYXJrVGhlbWUgJiYgdGFiLmlzRGFya1RoZW1lRGV0ZWN0ZWQ7XG4gICAgICAgIGlmICghc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCB8fCBpc0luRGFya0xpc3QgfHwgZGFya1RoZW1lRGV0ZWN0ZWQpIHtcbiAgICAgICAgICAgIGNvbnN0IHRvZ2dsZWRMaXN0ID0gZ2V0VG9nZ2xlZExpc3Qoc2V0dGluZ3MuZW5hYmxlZEZvcik7XG4gICAgICAgICAgICBFeHRlbnNpb24uY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRGb3I6IHRvZ2dsZWRMaXN0fSwgdHJ1ZSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHQgJiYgc2V0dGluZ3MuZW5hYmxlZEZvci5pbmNsdWRlcyhob3N0KSkge1xuICAgICAgICAgICAgY29uc3QgZW5hYmxlZEZvciA9IGdldFRvZ2dsZWRMaXN0KHNldHRpbmdzLmVuYWJsZWRGb3IpO1xuICAgICAgICAgICAgY29uc3QgZGlzYWJsZWRGb3IgPSBnZXRUb2dnbGVkTGlzdChzZXR0aW5ncy5kaXNhYmxlZEZvcik7XG4gICAgICAgICAgICBFeHRlbnNpb24uY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRGb3IsIGRpc2FibGVkRm9yfSwgdHJ1ZSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCB0b2dnbGVkTGlzdCA9IGdldFRvZ2dsZWRMaXN0KHNldHRpbmdzLmRpc2FibGVkRm9yKTtcbiAgICAgICAgRXh0ZW5zaW9uLmNoYW5nZVNldHRpbmdzKHtkaXNhYmxlZEZvcjogdG9nZ2xlZExpc3R9LCB0cnVlKTtcbiAgICB9XG5cbiAgICAvLy0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxuICAgIC8vXG4gICAgLy8gICAgICAgSGFuZGxlIGNvbmZpZyBjaGFuZ2VzXG4gICAgLy9cblxuICAgIHByaXZhdGUgc3RhdGljIG9uQXBwVG9nZ2xlKCkge1xuICAgICAgICBpZiAoRXh0ZW5zaW9uLmlzRXh0ZW5zaW9uU3dpdGNoZWRPbigpKSB7XG4gICAgICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHtpc0FjdGl2ZTogdHJ1ZSwgY29sb3JTY2hlbWU6IFVzZXJTdG9yYWdlLnNldHRpbmdzLnRoZW1lLm1vZGUgPyAnZGFyaycgOiAnbGlnaHQnfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHtpc0FjdGl2ZTogZmFsc2UsIGNvbG9yU2NoZW1lOiBVc2VyU3RvcmFnZS5zZXR0aW5ncy50aGVtZS5tb2RlID8gJ2RhcmsnIDogJ2xpZ2h0J30pO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKFVzZXJTdG9yYWdlLnNldHRpbmdzLmNoYW5nZUJyb3dzZXJUaGVtZSkge1xuICAgICAgICAgICAgaWYgKEV4dGVuc2lvbi5pc0V4dGVuc2lvblN3aXRjaGVkT24oKSAmJiBFeHRlbnNpb24uYXV0b1N0YXRlICE9PSAnc2NoZW1lLWxpZ2h0Jykge1xuICAgICAgICAgICAgICAgIHNldFdpbmRvd1RoZW1lKFVzZXJTdG9yYWdlLnNldHRpbmdzLnRoZW1lKTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmVzZXRXaW5kb3dUaGVtZSgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgb25TZXR0aW5nc0NoYW5nZWQob25seVVwZGF0ZUFjdGl2ZVRhYiA9IGZhbHNlKSB7XG4gICAgICAgIGF3YWl0IEV4dGVuc2lvbi5sb2FkRGF0YSgpO1xuICAgICAgICBFeHRlbnNpb24ud2FzRW5hYmxlZE9uTGFzdENoZWNrID0gRXh0ZW5zaW9uLmlzRXh0ZW5zaW9uU3dpdGNoZWRPbigpO1xuICAgICAgICBUYWJNYW5hZ2VyLnNlbmRNZXNzYWdlKG9ubHlVcGRhdGVBY3RpdmVUYWIpO1xuICAgICAgICBFeHRlbnNpb24uc2F2ZVVzZXJTZXR0aW5ncygpO1xuICAgICAgICBFeHRlbnNpb24ucmVwb3J0Q2hhbmdlcygpO1xuICAgICAgICBJY29uTWFuYWdlci5zZXRJY29uKHtjb2xvclNjaGVtZTogVXNlclN0b3JhZ2Uuc2V0dGluZ3MudGhlbWUubW9kZSA/ICdkYXJrJyA6ICdsaWdodCd9KTtcbiAgICAgICAgRXh0ZW5zaW9uLnN0YXRlTWFuYWdlciEuc2F2ZVN0YXRlKCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgc3RhcnRBY3RpdmF0aW9uKGVtYWlsOiBzdHJpbmcsIGtleTogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IGRlbGF5ID0gMjAwMCArIE1hdGgucm91bmQoTWF0aC5yYW5kb20oKSAqIDIwMDApO1xuICAgICAgICBjb25zdCBjaGVja0VtYWlsID0gKGVtYWlsOiBzdHJpbmcpID0+IGVtYWlsICYmIGVtYWlsLnRyaW0oKS5pbmNsdWRlcygnQCcpO1xuICAgICAgICBjb25zdCBjaGVja0tleSA9IChrZXk6IHN0cmluZykgPT4ga2V5LnJlcGxhY2VBbGwoJy0nLCAnJykubGVuZ3RoID09PSAyNSAmJiBrZXkudG9Mb2NhbGVMb3dlckNhc2UoKS5zdGFydHNXaXRoKCdkcicpICYmIGtleS5yZXBsYWNlQWxsKCctJywgJycpLm1hdGNoKC9eWzAtOWEtel17MjV9JC9pKTtcbiAgICAgICAgc2V0VGltZW91dChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBhd2FpdCB3cml0ZUxvY2FsU3RvcmFnZSh7YWN0aXZhdGlvbkVtYWlsOiBlbWFpbCwgYWN0aXZhdGlvbktleToga2V5fSk7XG4gICAgICAgICAgICBpZiAoY2hlY2tFbWFpbChlbWFpbCkgJiYgY2hlY2tLZXkoa2V5KSkge1xuICAgICAgICAgICAgICAgIGF3YWl0IFVJSGlnaGxpZ2h0cy5oaWRlSGlnaGxpZ2h0cyhbJ2Fubml2ZXJzYXJ5J10pO1xuICAgICAgICAgICAgICAgIGlmIChfX1BMVVNfXykge1xuICAgICAgICAgICAgICAgICAgICBhd2FpdCBFeHRlbnNpb24uY2hhbmdlU2V0dGluZ3Moe3ByZXZpZXdOZXdlc3REZXNpZ246IHRydWV9KTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBFeHRlbnNpb24ucmVwb3J0Q2hhbmdlcygpO1xuICAgICAgICB9LCBkZWxheSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgYXN5bmMgcmVzZXRBY3RpdmF0aW9uKCkge1xuICAgICAgICBhd2FpdCByZW1vdmVMb2NhbFN0b3JhZ2UoWydhY3RpdmF0aW9uRW1haWwnLCAnYWN0aXZhdGlvbktleSddKTtcbiAgICAgICAgYXdhaXQgVUlIaWdobGlnaHRzLnJlc3RvcmVIaWdobGlnaHRzKFsnYW5uaXZlcnNhcnknXSk7XG4gICAgICAgIGlmIChfX1BMVVNfXykge1xuICAgICAgICAgICAgYXdhaXQgRXh0ZW5zaW9uLmNoYW5nZVNldHRpbmdzKHtwcmV2aWV3TmV3ZXN0RGVzaWduOiBmYWxzZX0pO1xuICAgICAgICB9XG4gICAgICAgIEV4dGVuc2lvbi5yZXBvcnRDaGFuZ2VzKCk7XG4gICAgfVxuXG4gICAgLy8tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXG4gICAgLy9cbiAgICAvLyBBZGQvcmVtb3ZlIGNzcyB0byB0YWJcbiAgICAvL1xuICAgIC8vLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgZ2V0VGFiSW5mbyh0YWJVUkw6IHN0cmluZyk6IFBpY2s8VGFiSW5mbywgJ2lzSW5EYXJrTGlzdCcgfCAnaXNQcm90ZWN0ZWQnPiB7XG4gICAgICAgIGNvbnN0IGlzSW5EYXJrTGlzdCA9IENvbmZpZ01hbmFnZXIuaXNVUkxJbkRhcmtMaXN0KHRhYlVSTCk7XG4gICAgICAgIGNvbnN0IGlzUHJvdGVjdGVkID0gIWNhbkluamVjdFNjcmlwdCh0YWJVUkwpO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgaXNJbkRhcmtMaXN0LFxuICAgICAgICAgICAgaXNQcm90ZWN0ZWQsXG4gICAgICAgIH07XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBzdGF0aWMgZ2V0VGFiTWVzc2FnZSA9ICh0YWJVUkw6IHN0cmluZywgdXJsOiBzdHJpbmcsIGlzVG9wRnJhbWU6IGJvb2xlYW4sIHRvcEZyYW1lSGFzRGFya1RoZW1lPzogYm9vbGVhbik6IFRhYkRhdGEgPT4ge1xuICAgICAgICBjb25zdCBzZXR0aW5ncyA9IFVzZXJTdG9yYWdlLnNldHRpbmdzO1xuICAgICAgICBjb25zdCB0YWJJbmZvID0gRXh0ZW5zaW9uLmdldFRhYkluZm8odGFiVVJMKTtcbiAgICAgICAgaWYgKEV4dGVuc2lvbi5pc0V4dGVuc2lvblN3aXRjaGVkT24oKSAmJiBpc1VSTEVuYWJsZWQodGFiVVJMLCBzZXR0aW5ncywgdGFiSW5mbykgJiYgIXRvcEZyYW1lSGFzRGFya1RoZW1lKSB7XG4gICAgICAgICAgICBjb25zdCBjdXN0b20gPSBzZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZCgoe3VybDogdXJsTGlzdH0pID0+IGlzVVJMSW5MaXN0KHRhYlVSTCwgdXJsTGlzdCkpO1xuICAgICAgICAgICAgY29uc3QgcHJlc2V0ID0gY3VzdG9tID8gbnVsbCA6IHNldHRpbmdzLnByZXNldHMuZmluZCgoe3VybHN9KSA9PiBpc1VSTEluTGlzdCh0YWJVUkwsIHVybHMpKTtcbiAgICAgICAgICAgIGxldCB0aGVtZSA9IGN1c3RvbSA/IGN1c3RvbS50aGVtZSA6IHByZXNldCA/IHByZXNldC50aGVtZSA6IHNldHRpbmdzLnRoZW1lO1xuICAgICAgICAgICAgaWYgKEV4dGVuc2lvbi5hdXRvU3RhdGUgPT09ICdzY2hlbWUtZGFyaycgfHwgRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9PT0gJ3NjaGVtZS1saWdodCcpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBtb2RlID0gRXh0ZW5zaW9uLmF1dG9TdGF0ZSA9PT0gJ3NjaGVtZS1kYXJrJyA/IDEgOiAwO1xuICAgICAgICAgICAgICAgIHRoZW1lID0gey4uLnRoZW1lLCBtb2RlfTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IGRldGVjdG9ySGludHMgPSBzZXR0aW5ncy5kZXRlY3REYXJrVGhlbWUgPyBnZXREZXRlY3RvckhpbnRzRm9yKHVybCwgQ29uZmlnTWFuYWdlci5ERVRFQ1RPUl9ISU5UU19SQVchLCBDb25maWdNYW5hZ2VyLkRFVEVDVE9SX0hJTlRTX0lOREVYISkgOiBudWxsO1xuICAgICAgICAgICAgY29uc3QgZGV0ZWN0RGFya1RoZW1lID0gKFxuICAgICAgICAgICAgICAgIHNldHRpbmdzLmRldGVjdERhcmtUaGVtZSAmJlxuICAgICAgICAgICAgICAgIChpc1RvcEZyYW1lIHx8IGRldGVjdG9ySGludHM/LnNvbWUoKGgpID0+IGguaWZyYW1lKSkgJiZcbiAgICAgICAgICAgICAgICAhaXNVUkxJbkxpc3QodGFiVVJMLCBzZXR0aW5ncy5lbmFibGVkRm9yKSAmJlxuICAgICAgICAgICAgICAgICFpc1BERih0YWJVUkwpXG4gICAgICAgICAgICApO1xuXG4gICAgICAgICAgICBsb2dJbmZvKGBDcmVhdGluZyBDU1MgZm9yIHVybDogJHt1cmx9YCk7XG4gICAgICAgICAgICBsb2dJbmZvKGBDdXN0b20gdGhlbWUgJHtjdXN0b20gPyAnd2FzIGZvdW5kJyA6ICd3YXMgbm90IGZvdW5kJ30sIFByZXNldCB0aGVtZSAke3ByZXNldCA/ICd3YXMgZm91bmQnIDogJ3dhcyBub3QgZm91bmQnfVxuICAgICAgICAgICAgVGhlIHRoZW1lKCR7Y3VzdG9tID8gJ2N1c3RvbScgOiBwcmVzZXQgPyAncHJlc2V0JyA6ICdnbG9iYWwnfSBzZXR0aW5ncykgdXNlZCBpczogJHtKU09OLnN0cmluZ2lmeSh0aGVtZSl9YCk7XG4gICAgICAgICAgICBzd2l0Y2ggKHRoZW1lLmVuZ2luZSkge1xuICAgICAgICAgICAgICAgIGNhc2UgVGhlbWVFbmdpbmUuY3NzRmlsdGVyOiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiBNZXNzYWdlVHlwZUJHdG9DUy5BRERfQ1NTX0ZJTFRFUixcbiAgICAgICAgICAgICAgICAgICAgICAgIGRhdGE6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjc3M6IGNyZWF0ZUNTU0ZpbHRlclN0eWxlc2hlZXQodGhlbWUsIHVybCwgaXNUb3BGcmFtZSwgQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfUkFXISwgQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfSU5ERVghKSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXRlY3REYXJrVGhlbWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGV0ZWN0b3JIaW50cyxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGVtZSxcbiAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgVGhlbWVFbmdpbmUuc3ZnRmlsdGVyOiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuQUREX0NTU19GSUxURVIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGF0YToge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjc3M6IGNyZWF0ZVNWR0ZpbHRlclN0eWxlc2hlZXQodGhlbWUsIHVybCwgaXNUb3BGcmFtZSwgQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfUkFXISwgQ29uZmlnTWFuYWdlci5JTlZFUlNJT05fRklYRVNfSU5ERVghKSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZGV0ZWN0RGFya1RoZW1lLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXRlY3RvckhpbnRzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGVtZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuQUREX1NWR19GSUxURVIsXG4gICAgICAgICAgICAgICAgICAgICAgICBkYXRhOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY3NzOiBjcmVhdGVTVkdGaWx0ZXJTdHlsZXNoZWV0KHRoZW1lLCB1cmwsIGlzVG9wRnJhbWUsIENvbmZpZ01hbmFnZXIuSU5WRVJTSU9OX0ZJWEVTX1JBVyEsIENvbmZpZ01hbmFnZXIuSU5WRVJTSU9OX0ZJWEVTX0lOREVYISksXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc3ZnTWF0cml4OiBnZXRTVkdGaWx0ZXJNYXRyaXhWYWx1ZSh0aGVtZSksXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc3ZnUmV2ZXJzZU1hdHJpeDogZ2V0U1ZHUmV2ZXJzZUZpbHRlck1hdHJpeFZhbHVlKCksXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGV0ZWN0RGFya1RoZW1lLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGRldGVjdG9ySGludHMsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhlbWUsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBjYXNlIFRoZW1lRW5naW5lLnN0YXRpY1RoZW1lOiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiBNZXNzYWdlVHlwZUJHdG9DUy5BRERfU1RBVElDX1RIRU1FLFxuICAgICAgICAgICAgICAgICAgICAgICAgZGF0YToge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNzczogdGhlbWUuc3R5bGVzaGVldCAmJiB0aGVtZS5zdHlsZXNoZWV0LnRyaW0oKSA/XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRoZW1lLnN0eWxlc2hlZXQgOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjcmVhdGVTdGF0aWNTdHlsZXNoZWV0KHRoZW1lLCB1cmwsIGlzVG9wRnJhbWUsIENvbmZpZ01hbmFnZXIuU1RBVElDX1RIRU1FU19SQVchLCBDb25maWdNYW5hZ2VyLlNUQVRJQ19USEVNRVNfSU5ERVghKSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXRlY3REYXJrVGhlbWU6IHNldHRpbmdzLmRldGVjdERhcmtUaGVtZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXRlY3RvckhpbnRzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRoZW1lLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY2FzZSBUaGVtZUVuZ2luZS5keW5hbWljVGhlbWU6IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZml4ZXMgPSBnZXREeW5hbWljVGhlbWVGaXhlc0Zvcih1cmwsIGlzVG9wRnJhbWUsIENvbmZpZ01hbmFnZXIuRFlOQU1JQ19USEVNRV9GSVhFU19SQVchLCBDb25maWdNYW5hZ2VyLkRZTkFNSUNfVEhFTUVfRklYRVNfSU5ERVghLCBVc2VyU3RvcmFnZS5zZXR0aW5ncy5lbmFibGVGb3JQREYpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVCR3RvQ1MuQUREX0RZTkFNSUNfVEhFTUUsXG4gICAgICAgICAgICAgICAgICAgICAgICBkYXRhOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhlbWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZml4ZXMsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaXNJRnJhbWU6ICFpc1RvcEZyYW1lLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGRldGVjdERhcmtUaGVtZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXRlY3RvckhpbnRzLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbmtub3duIGVuZ2luZSAke3RoZW1lLmVuZ2luZX1gKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGxvZ0luZm8oYFNpdGUgaXMgbm90IGludmVydGVkOiAke3RhYlVSTH1gKTtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIHR5cGU6IE1lc3NhZ2VUeXBlQkd0b0NTLkNMRUFOX1VQLFxuICAgICAgICB9O1xuICAgIH07XG5cbiAgICAvLy0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyAgICAgICAgICBVc2VyIHNldHRpbmdzXG5cbiAgICBwcml2YXRlIHN0YXRpYyBhc3luYyBzYXZlVXNlclNldHRpbmdzKCkge1xuICAgICAgICBhd2FpdCBVc2VyU3RvcmFnZS5zYXZlU2V0dGluZ3MoKTtcbiAgICAgICAgbG9nSW5mbygnc2F2ZWQnLCBVc2VyU3RvcmFnZS5zZXR0aW5ncyk7XG4gICAgfVxufVxuIiwiaW1wb3J0IHR5cGUge01lc3NhZ2VDU3RvQkcsIE1lc3NhZ2VVSXRvQkd9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TWVzc2FnZVR5cGVDU3RvQkcsIE1lc3NhZ2VUeXBlVUl0b0JHfSBmcm9tICcuLi91dGlscy9tZXNzYWdlJztcblxuaW1wb3J0IHtpc1BhbmVsfSBmcm9tICcuL3V0aWxzL3RhYic7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjJfXzogYm9vbGVhbjtcblxuLy8gVGhpcyBmdW5jdGlvbiBleGlzdHMgdG8gcHJldmVudCBDaHJvbWUgZnJvbSBsb2dnaW5nIGFuIGVycm9yIGFib3V0XG4vLyBjbG9zZWQgY29uZHVpdC4gSXQganVzdCBzZW5kcyBhIGR1bW15IG1lc3NhZ2UgaW4gcmVzcG9uc2UgdG8gaW5jb21taW5nIG1lc3NhZ2Vcbi8vIHRvIHV0aWxpc2Ugb3BlbiBjb25kdWl0LiBUaGlzIHJlc3BvbnNlIG1lc3NhZ2UgaXMgbm90IGV2ZW4gdXNlZCBvbiB0aGUgb3RoZXIgc2lkZS5cbmV4cG9ydCBmdW5jdGlvbiBtYWtlQ2hyb21pdW1IYXBweSgpOiB2b2lkIHtcbiAgICBpZiAoIV9fQ0hST01JVU1fTVYyX18pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKG1lc3NhZ2U6IE1lc3NhZ2VVSXRvQkcgfCBNZXNzYWdlQ1N0b0JHLCBzZW5kZXIsIHNlbmRSZXNwb25zZSkgPT4ge1xuICAgICAgICBpZiAoIVtcbiAgICAgICAgICAgIC8vIE1lc3NlbmdlclxuICAgICAgICAgICAgTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RBVEEsXG4gICAgICAgICAgICBNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSxcbiAgICAgICAgICAgIE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLFxuICAgICAgICAgICAgTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUyxcbiAgICAgICAgICAgIE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9TVEFUSUNfVEhFTUVTLFxuICAgICAgICBdLmluY2x1ZGVzKG1lc3NhZ2UudHlwZSBhcyBNZXNzYWdlVHlwZVVJdG9CRykgJiZcbiAgICAgICAgICAgIChtZXNzYWdlLnR5cGUgIT09IE1lc3NhZ2VUeXBlQ1N0b0JHLkRPQ1VNRU5UX0NPTk5FQ1QgfHwgIWlzUGFuZWwoc2VuZGVyKSkpIHtcbiAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7dHlwZTogJ8KvXFxcXF8o44OEKV8vwq8nfSk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cbiIsImltcG9ydCB7Y2FuSW5qZWN0U2NyaXB0LCBrZWVwTGlzdGVuaW5nVG9FdmVudHN9IGZyb20gJy4uL2JhY2tncm91bmQvdXRpbHMvZXh0ZW5zaW9uLWFwaSc7XG5pbXBvcnQgdHlwZSB7Q29sb3JTY2hlbWUsIERlYnVnTWVzc2FnZUJHdG9DUywgRGVidWdNZXNzYWdlQkd0b1VJLCBEZWJ1Z01lc3NhZ2VDU3RvQkcsIEV4dGVuc2lvbkRhdGEsIE5ld3MsIFVzZXJTZXR0aW5nc30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRIZWxwVVJMLCBVTklOU1RBTExfVVJMfSBmcm9tICcuLi91dGlscy9saW5rcyc7XG5pbXBvcnQge2VtdWxhdGVDb2xvclNjaGVtZSwgaXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWR9IGZyb20gJy4uL3V0aWxzL21lZGlhLXF1ZXJ5JztcbmltcG9ydCB7RGVidWdNZXNzYWdlVHlwZUJHdG9DUywgRGVidWdNZXNzYWdlVHlwZUJHdG9VSSwgRGVidWdNZXNzYWdlVHlwZUNTdG9CR30gZnJvbSAnLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5pbXBvcnQge0V4dGVuc2lvbn0gZnJvbSAnLi9leHRlbnNpb24nO1xuaW1wb3J0IHttYWtlQ2hyb21pdW1IYXBweX0gZnJvbSAnLi9tYWtlLWNocm9taXVtLWhhcHB5JztcbmltcG9ydCB7c2V0TmV3c0ZvclRlc3Rpbmd9IGZyb20gJy4vbmV3c21ha2VyJztcbmltcG9ydCB7QVNTRVJUfSBmcm9tICcuL3V0aWxzL2xvZyc7XG5pbXBvcnQge3NlbmRMb2d9IGZyb20gJy4vdXRpbHMvc2VuZExvZyc7XG5cblxudHlwZSBUZXN0TWVzc2FnZSA9IHtcbiAgICB0eXBlOiAnZ2V0TWFuaWZlc3QnO1xuICAgIGlkOiBudW1iZXI7XG59IHwge1xuICAgIHR5cGU6ICdjaGFuZ2VTZXR0aW5ncyc7XG4gICAgZGF0YTogUGFydGlhbDxVc2VyU2V0dGluZ3M+O1xuICAgIGlkOiBudW1iZXI7XG59IHwge1xuICAgIHR5cGU6ICdjb2xsZWN0RGF0YSc7XG4gICAgaWQ6IG51bWJlcjtcbn0gfCB7XG4gICAgdHlwZTogJ2dldENocm9tZVN0b3JhZ2UnO1xuICAgIGRhdGE6IHtcbiAgICAgICAgcmVnaW9uOiAnbG9jYWwnIHwgJ3N5bmMnO1xuICAgICAgICBrZXlzOiBzdHJpbmcgfCBzdHJpbmdbXTtcbiAgICB9O1xuICAgIGlkOiBudW1iZXI7XG59IHwge1xuICAgIHR5cGU6ICdjaGFuZ2VDaHJvbWVTdG9yYWdlJztcbiAgICBkYXRhOiB7XG4gICAgICAgIHJlZ2lvbjogJ2xvY2FsJyB8ICdzeW5jJztcbiAgICAgICAgZGF0YToge1trZXk6IHN0cmluZ106IGFueX07XG4gICAgfTtcbiAgICBpZDogbnVtYmVyO1xufSB8IHtcbiAgICB0eXBlOiAnZmlyZWZveC1jcmVhdGVUYWInO1xuICAgIGRhdGE6IHN0cmluZztcbiAgICBpZDogbnVtYmVyO1xufSB8IHtcbiAgICB0eXBlOiAnZmlyZWZveC1nZXRDb2xvclNjaGVtZSc7XG4gICAgaWQ6IG51bWJlcjtcbn0gfCB7XG4gICAgdHlwZTogJ2ZpcmVmb3gtZW11bGF0ZUNvbG9yU2NoZW1lJztcbiAgICBkYXRhOiBDb2xvclNjaGVtZTtcbiAgICBpZDogbnVtYmVyO1xufSB8IHtcbiAgICB0eXBlOiAnc2V0TmV3cyc7XG4gICAgZGF0YTogTmV3c1tdO1xuICAgIGlkOiBudW1iZXI7XG59O1xuXG4vLyBTdGFydCBleHRlbnNpb25cbmNvbnN0IGV4dGVuc2lvbiA9IEV4dGVuc2lvbi5zdGFydCgpO1xuXG5jb25zdCB3ZWxjb21lID0gYCAgLycnJydcXFxcXG4gKDApPT0oMClcbi9fX3x8fHxfX1xcXFxcbldlbGNvbWUgdG8gRGFya3l5IWA7XG5jb25zb2xlLmxvZyh3ZWxjb21lKTtcblxuZGVjbGFyZSBjb25zdCBfX0RFQlVHX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fV0FUQ0hfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19MT0dfXzogc3RyaW5nIHwgZmFsc2U7XG5kZWNsYXJlIGNvbnN0IF9fUE9SVF9fOiBudW1iZXI7XG5kZWNsYXJlIGNvbnN0IF9fVEVTVF9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0ZJUkVGT1hfTVYyX186IGJvb2xlYW47XG5cbmlmIChfX0NIUk9NSVVNX01WM19fKSB7XG4gICAgY2hyb21lLnJ1bnRpbWUub25JbnN0YWxsZWQuYWRkTGlzdGVuZXIoYXN5bmMgKCkgPT4ge1xuICAgICAgICBFeHRlbnNpb24uaXNGaXJzdExvYWQgPSB0cnVlO1xuICAgIH0pO1xuICAgIGtlZXBMaXN0ZW5pbmdUb0V2ZW50cygpO1xufVxuXG5pZiAoX19XQVRDSF9fKSB7XG4gICAgY29uc3QgUE9SVCA9IF9fUE9SVF9fO1xuICAgIGNvbnN0IEFMQVJNX05BTUUgPSAnc29ja2V0LWNsb3NlJztcbiAgICBjb25zdCBQSU5HX0lOVEVSVkFMX0lOX01JTlVURVMgPSAxIC8gNjA7XG5cbiAgICBjb25zdCBzb2NrZXRBbGFybUxpc3RlbmVyID0gKGFsYXJtOiBjaHJvbWUuYWxhcm1zLkFsYXJtKSA9PiB7XG4gICAgICAgIGlmIChhbGFybS5uYW1lID09PSBBTEFSTV9OQU1FKSB7XG4gICAgICAgICAgICBsaXN0ZW4oKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBjb25zdCBsaXN0ZW4gPSAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHNvY2tldCA9IG5ldyBXZWJTb2NrZXQoYHdzOi8vbG9jYWxob3N0OiR7UE9SVH1gKTtcbiAgICAgICAgY29uc3Qgc2VuZCA9IChtZXNzYWdlOiB7dHlwZTogc3RyaW5nfSkgPT4gc29ja2V0LnNlbmQoSlNPTi5zdHJpbmdpZnkobWVzc2FnZSkpO1xuICAgICAgICBzb2NrZXQub25tZXNzYWdlID0gKGUpID0+IHtcbiAgICAgICAgICAgIGNocm9tZS5hbGFybXMub25BbGFybS5yZW1vdmVMaXN0ZW5lcihzb2NrZXRBbGFybUxpc3RlbmVyKTtcblxuICAgICAgICAgICAgY29uc3QgbWVzc2FnZSA9IEpTT04ucGFyc2UoZS5kYXRhKTtcbiAgICAgICAgICAgIGlmIChtZXNzYWdlLnR5cGUuc3RhcnRzV2l0aCgncmVsb2FkOicpKSB7XG4gICAgICAgICAgICAgICAgc2VuZCh7dHlwZTogJ3JlbG9hZGluZyd9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHN3aXRjaCAobWVzc2FnZS50eXBlKSB7XG4gICAgICAgICAgICAgICAgY2FzZSAncmVsb2FkOmNzcyc6XG4gICAgICAgICAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPERlYnVnTWVzc2FnZUJHdG9VST4oe3R5cGU6IERlYnVnTWVzc2FnZVR5cGVCR3RvVUkuQ1NTX1VQREFURX0pO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICBjYXNlICdyZWxvYWQ6dWknOlxuICAgICAgICAgICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxEZWJ1Z01lc3NhZ2VCR3RvVUk+KHt0eXBlOiBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLlVQREFURX0pO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICBjYXNlICdyZWxvYWQ6ZnVsbCc6XG4gICAgICAgICAgICAgICAgICAgIGNocm9tZS50YWJzLnF1ZXJ5KHt9LCAodGFicykgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgbWVzc2FnZTogRGVidWdNZXNzYWdlQkd0b0NTID0ge3R5cGU6IERlYnVnTWVzc2FnZVR5cGVCR3RvQ1MuUkVMT0FEfTtcbiAgICAgICAgICAgICAgICAgICAgICAgIC8vIFNvbWUgY29udGV4dHMgYXJlIG5vdCBjb25zaWRlcmVkIHRvIGJlIHRhYnMgYW5kIGNhbiBub3QgcmVjZWl2ZSByZWd1bGFyIG1lc3NhZ2VzXG4gICAgICAgICAgICAgICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxEZWJ1Z01lc3NhZ2VCR3RvQ1M+KG1lc3NhZ2UpO1xuICAgICAgICAgICAgICAgICAgICAgICAgZm9yIChjb25zdCB0YWIgb2YgdGFicykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlmIChjYW5JbmplY3RTY3JpcHQodGFiLnVybCkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPERlYnVnTWVzc2FnZUJHdG9DUz4odGFiLmlkISwgbWVzc2FnZSkuY2F0Y2goKCkgPT4geyAvKiBub29wICovIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8RGVidWdNZXNzYWdlQkd0b0NTPih0YWIuaWQhLCBtZXNzYWdlKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICBjaHJvbWUucnVudGltZS5yZWxvYWQoKTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9O1xuICAgICAgICBzb2NrZXQub25jbG9zZSA9ICgpID0+IHtcbiAgICAgICAgICAgIGNocm9tZS5hbGFybXMub25BbGFybS5hZGRMaXN0ZW5lcihzb2NrZXRBbGFybUxpc3RlbmVyKTtcbiAgICAgICAgICAgIGNocm9tZS5hbGFybXMuY3JlYXRlKEFMQVJNX05BTUUsIHtkZWxheUluTWludXRlczogUElOR19JTlRFUlZBTF9JTl9NSU5VVEVTfSk7XG4gICAgICAgIH07XG4gICAgfTtcblxuICAgIGxpc3RlbigpO1xufSBlbHNlIGlmICghX19ERUJVR19fICYmICFfX1RFU1RfXykge1xuICAgIGNocm9tZS5ydW50aW1lLm9uSW5zdGFsbGVkLmFkZExpc3RlbmVyKCh7cmVhc29ufSkgPT4ge1xuICAgICAgICBpZiAocmVhc29uID09PSAnaW5zdGFsbCcpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7dXJsOiBnZXRIZWxwVVJMKCl9KTtcbiAgICAgICAgfVxuICAgIH0pO1xuXG4gICAgY2hyb21lLnJ1bnRpbWUuc2V0VW5pbnN0YWxsVVJMKFVOSU5TVEFMTF9VUkwpO1xufVxuXG5pZiAoX19URVNUX18pIHtcbiAgICAvLyBPcGVuIHBvcHVwIGFuZCBEZXZUb29scyBwYWdlc1xuICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7dXJsOiBjaHJvbWUucnVudGltZS5nZXRVUkwoJy91aS9wb3B1cC9pbmRleC5odG1sJyksIGFjdGl2ZTogZmFsc2V9KTtcbiAgICBjaHJvbWUudGFicy5jcmVhdGUoe3VybDogY2hyb21lLnJ1bnRpbWUuZ2V0VVJMKCcvdWkvZGV2dG9vbHMvaW5kZXguaHRtbCcpLCBhY3RpdmU6IGZhbHNlfSk7XG5cbiAgICBsZXQgdGVzdFRhYklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgICBpZiAoX19GSVJFRk9YX01WMl9fKSB7XG4gICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7dXJsOiAnYWJvdXQ6YmxhbmsnLCBhY3RpdmU6IHRydWV9LCAoe2lkfSkgPT4gdGVzdFRhYklkID0gaWQhKTtcbiAgICB9XG5cbiAgICBjb25zdCBzb2NrZXQgPSBuZXcgV2ViU29ja2V0KGB3czovL2xvY2FsaG9zdDo4ODk0YCk7XG4gICAgc29ja2V0Lm9ub3BlbiA9IGFzeW5jICgpID0+IHtcbiAgICAgICAgLy8gV2FpdCBmb3IgZXh0ZW5zaW9uIHRvIHN0YXJ0XG4gICAgICAgIGF3YWl0IGV4dGVuc2lvbjtcbiAgICAgICAgc29ja2V0LnNlbmQoSlNPTi5zdHJpbmdpZnkoe1xuICAgICAgICAgICAgZGF0YToge1xuICAgICAgICAgICAgICAgIHR5cGU6ICdiYWNrZ3JvdW5kJyxcbiAgICAgICAgICAgICAgICBleHRlbnNpb25PcmlnaW46IGNocm9tZS5ydW50aW1lLmdldFVSTCgnJyksXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgaWQ6IG51bGwsXG4gICAgICAgIH0pKTtcbiAgICB9O1xuICAgIHNvY2tldC5vbm1lc3NhZ2UgPSAoZSkgPT4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgbWVzc2FnZTogVGVzdE1lc3NhZ2UgPSBKU09OLnBhcnNlKGUuZGF0YSk7XG4gICAgICAgICAgICBjb25zdCB7aWQsIHR5cGV9ID0gbWVzc2FnZTtcbiAgICAgICAgICAgIGNvbnN0IHJlc3BvbmQgPSAoZGF0YT86IEV4dGVuc2lvbkRhdGEgfCBzdHJpbmcgfCBib29sZWFuIHwge1trZXk6IHN0cmluZ106IHN0cmluZ30gfCBudWxsKSA9PiBzb2NrZXQuc2VuZChKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgZGF0YSxcbiAgICAgICAgICAgICAgICBpZCxcbiAgICAgICAgICAgIH0pKTtcblxuICAgICAgICAgICAgc3dpdGNoICh0eXBlKSB7XG4gICAgICAgICAgICAgICAgY2FzZSAnY2hhbmdlU2V0dGluZ3MnOlxuICAgICAgICAgICAgICAgICAgICBFeHRlbnNpb24uY2hhbmdlU2V0dGluZ3MobWVzc2FnZS5kYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCgpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICBjYXNlICdjb2xsZWN0RGF0YSc6XG4gICAgICAgICAgICAgICAgICAgIEV4dGVuc2lvbi5jb2xsZWN0RGF0YSgpLnRoZW4ocmVzcG9uZCk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIGNhc2UgJ2dldE1hbmlmZXN0Jzoge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBkYXRhID0gY2hyb21lLnJ1bnRpbWUuZ2V0TWFuaWZlc3QoKTtcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZChkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgJ2NoYW5nZUNocm9tZVN0b3JhZ2UnOiB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHJlZ2lvbiA9IG1lc3NhZ2UuZGF0YS5yZWdpb247XG4gICAgICAgICAgICAgICAgICAgIGNocm9tZS5zdG9yYWdlW3JlZ2lvbl0uc2V0KG1lc3NhZ2UuZGF0YS5kYXRhLCAoKSA9PiByZXNwb25kKCkpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY2FzZSAnZ2V0Q2hyb21lU3RvcmFnZSc6IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3Qga2V5cyA9IG1lc3NhZ2UuZGF0YS5rZXlzO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCByZWdpb24gPSBtZXNzYWdlLmRhdGEucmVnaW9uO1xuICAgICAgICAgICAgICAgICAgICBjaHJvbWUuc3RvcmFnZVtyZWdpb25dLmdldChrZXlzIGFzIGFueSwgcmVzcG9uZCk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBjYXNlICdzZXROZXdzJzpcbiAgICAgICAgICAgICAgICAgICAgc2V0TmV3c0ZvclRlc3RpbmcobWVzc2FnZS5kYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCgpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICAvLyBUT0RPKGFudG9uKTogcmVtb3ZlIHRoaXMgb25jZSBGaXJlZm94IHN1cHBvcnRzIHRhYi5ldmFsKCkgdmlhIFdlYkRyaXZlciBCaURpXG4gICAgICAgICAgICAgICAgY2FzZSAnZmlyZWZveC1jcmVhdGVUYWInOlxuICAgICAgICAgICAgICAgICAgICBBU1NFUlQoJ0ZpcmVmb3gtc3BlY2lmaWMgZnVuY3Rpb24nLCBpc0ZpcmVmb3gpO1xuICAgICAgICAgICAgICAgICAgICBjaHJvbWUudGFicy51cGRhdGUodGVzdFRhYklkISwge3VybDogbWVzc2FnZS5kYXRhLCBhY3RpdmU6IHRydWV9LCAoKSA9PiByZXNwb25kKCkpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICBjYXNlICdmaXJlZm94LWdldENvbG9yU2NoZW1lJzoge1xuICAgICAgICAgICAgICAgICAgICBBU1NFUlQoJ0ZpcmVmb3gtc3BlY2lmaWMgZnVuY3Rpb24nLCBpc0ZpcmVmb3gpO1xuICAgICAgICAgICAgICAgICAgICByZXNwb25kKGlzU3lzdGVtRGFya01vZGVFbmFibGVkKCkgPyAnZGFyaycgOiAnbGlnaHQnKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgJ2ZpcmVmb3gtZW11bGF0ZUNvbG9yU2NoZW1lJzoge1xuICAgICAgICAgICAgICAgICAgICBBU1NFUlQoJ0ZpcmVmb3gtc3BlY2lmaWMgZnVuY3Rpb24nLCBpc0ZpcmVmb3gpO1xuICAgICAgICAgICAgICAgICAgICBlbXVsYXRlQ29sb3JTY2hlbWUobWVzc2FnZS5kYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCgpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICAgICAgc29ja2V0LnNlbmQoSlNPTi5zdHJpbmdpZnkoe2Vycm9yOiBTdHJpbmcoZXJyKSwgb3JpZ2luYWw6IGUuZGF0YX0pKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBjaHJvbWUuZG93bmxvYWRzLm9uQ3JlYXRlZC5hZGRMaXN0ZW5lcigoe2lkLCBtaW1lLCB1cmwsIGRhbmdlciwgcGF1c2VkfSkgPT4ge1xuICAgICAgICAvLyBDYW5jZWwgZG93bmxvYWRcbiAgICAgICAgY2hyb21lLmRvd25sb2Fkcy5jYW5jZWwoaWQpO1xuXG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCB7cHJvdG9jb2wsIG9yaWdpbn0gPSBuZXcgVVJMKHVybCk7XG4gICAgICAgICAgICBjb25zdCByZWFsT3JpZ2luID0gKG5ldyBVUkwoY2hyb21lLnJ1bnRpbWUuZ2V0VVJMKCcnKSkpLm9yaWdpbjtcbiAgICAgICAgICAgIGNvbnN0IG9rID0gcGF1c2VkID09PSBmYWxzZSAmJiBkYW5nZXIgPT09ICdzYWZlJyAmJiBwcm90b2NvbCA9PT0gJ2Jsb2I6JyAmJiBvcmlnaW4gPT09IHJlYWxPcmlnaW47XG4gICAgICAgICAgICBzb2NrZXQuc2VuZChKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgZGF0YToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiAnZG93bmxvYWQnLFxuICAgICAgICAgICAgICAgICAgICBvayxcbiAgICAgICAgICAgICAgICAgICAgbWltZSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIGlkOiBudWxsLFxuICAgICAgICAgICAgfSkpO1xuICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgICAvLyBEbyBub3RoaW5nXG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuaWYgKF9fREVCVUdfXyAmJiBfX0xPR19fKSB7XG4gICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlOiBEZWJ1Z01lc3NhZ2VDU3RvQkcpID0+IHtcbiAgICAgICAgaWYgKG1lc3NhZ2UudHlwZSA9PT0gRGVidWdNZXNzYWdlVHlwZUNTdG9CRy5MT0cpIHtcbiAgICAgICAgICAgIHNlbmRMb2cobWVzc2FnZS5kYXRhLmxldmVsLCBtZXNzYWdlLmRhdGEubG9nKTtcbiAgICAgICAgfVxuICAgIH0pO1xufVxuXG5tYWtlQ2hyb21pdW1IYXBweSgpO1xuXG5mdW5jdGlvbiB3cml0ZUluc3RhbGxhdGlvblZlcnNpb24oXG4gICAgc3RvcmFnZTogY2hyb21lLnN0b3JhZ2UuU3luY1N0b3JhZ2VBcmVhIHwgY2hyb21lLnN0b3JhZ2UuTG9jYWxTdG9yYWdlQXJlYSxcbiAgICBkZXRhaWxzOiBjaHJvbWUucnVudGltZS5JbnN0YWxsZWREZXRhaWxzLFxuKSB7XG4gICAgc3RvcmFnZS5nZXQoe2luc3RhbGxhdGlvbjoge3ZlcnNpb246ICcnfX0sIChkYXRhKSA9PiB7XG4gICAgICAgIGlmIChkYXRhPy5pbnN0YWxsYXRpb24/LnZlcnNpb24pIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBzdG9yYWdlLnNldCh7aW5zdGFsbGF0aW9uOiB7XG4gICAgICAgICAgICBkYXRlOiBEYXRlLm5vdygpLFxuICAgICAgICAgICAgcmVhc29uOiBkZXRhaWxzLnJlYXNvbixcbiAgICAgICAgICAgIHZlcnNpb246IGRldGFpbHMucHJldmlvdXNWZXJzaW9uID8/IGNocm9tZS5ydW50aW1lLmdldE1hbmlmZXN0KCkudmVyc2lvbixcbiAgICAgICAgfX0pO1xuICAgIH0pO1xufVxuXG5jaHJvbWUucnVudGltZS5vbkluc3RhbGxlZC5hZGRMaXN0ZW5lcigoZGV0YWlscykgPT4ge1xuICAgIHdyaXRlSW5zdGFsbGF0aW9uVmVyc2lvbihjaHJvbWUuc3RvcmFnZS5sb2NhbCwgZGV0YWlscyk7XG4gICAgd3JpdGVJbnN0YWxsYXRpb25WZXJzaW9uKGNocm9tZS5zdG9yYWdlLnN5bmMsIGRldGFpbHMpO1xufSk7XG4iXSwibmFtZXMiOlsiX2EiLCJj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dkYsWUFBQSxFQUFFLEtBQUssR0FBRyxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxJQUFJLEtBQUssR0FBRyxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxJQUFJLEtBQUssR0FBRyxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLENBQUM7Z0JBQ3ZGLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztnQkFDZixDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUM7YUFDbEI7UUFDTCxDQUFDO0lBRUQsSUFBQSxTQUFTLENBQUMsQ0FBUyxFQUFBO1lBQ2YsT0FBTztJQUNILFlBQUEsRUFBRSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQzdGLFlBQUEsRUFBRSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQzdGLFlBQUEsRUFBRSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxNQUFNLEdBQUcsTUFBTSxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBQyxDQUFDO2dCQUM3RixDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFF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QUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUNqSixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGVBQWUsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsU0FBUyxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUEsRUFBRyxDQUFDLENBQUEsU0FBQSxFQUFZLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUMvSixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxDQUFDLENBQUMsV0FBVyxDQUFDLENBQUEsQ0FBRSxDQUFDLENBQUM7UUFDNUUsYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxpQkFBaUIsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxDQUFDLENBQUMsV0FBVyxDQUFDLENBQUEsQ0FBRSxDQUFDLENBQUM7UUFDbEYsYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxpQkFBaUIsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFBLENBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUEsRUFBRyxDQUFDLENBQUEsTUFBQSxDQUFRLENBQUM7UUFDMUksYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxpQkFBaUIsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFBLEVBQUcsQ0FBQyxDQUFBLFNBQUEsRUFBWSxDQUFDLENBQUEsTUFBQSxDQUFRLENBQUM7SUFDeEosSUFBQSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGFBQWEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsY0FBQSxFQUFpQixHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxTQUFTLEVBQUUsQ0FBQyxDQUFDLFdBQVcsRUFBRSxFQUFFLENBQUMsTUFBTSxDQUFDLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUVsSCxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLEtBQUssRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUMzRSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUNqRixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUN0SSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUEsRUFBRyxDQUFDLENBQUEsU0FBQSxFQUFZLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUNwSixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLE9BQU8sRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxDQUFDLENBQUMsT0FBTyxDQUFDLENBQUEsQ0FBRSxDQUFDLENBQUM7UUFDcEUsYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxhQUFhLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFBLE9BQUEsRUFBVSxHQUFHLENBQUMsQ0FBQyxDQUFDLE9BQU8sQ0FBQyxDQUFBLENBQUUsQ0FBQyxDQUFDO1FBQzFFLGFBQWEsQ0FBQyxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUMsYUFBYSxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQSxPQUFBLEVBQVUsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsT0FBTyxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUNoSSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGFBQWEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLE9BQU8sRUFBRSxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFBLEVBQUcsQ0FBQyxDQUFBLFNBQUEsRUFBWSxDQUFDLENBQUEsTUFBQSxDQUFRLENBQUM7SUFDOUksSUFBQSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFNBQVMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsY0FBQSxFQUFpQixHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLEVBQUUsQ0FBQyxDQUFDLE9BQU8sRUFBRSxFQUFFLENBQUMsTUFBTSxDQUFDLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUV0RyxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLE9BQU8sRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxPQUFPLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUMvRSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGFBQWEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxPQUFPLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUNyRixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGFBQWEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsT0FBTyxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUM3SSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGFBQWEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsT0FBTyxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUEsRUFBRyxDQUFDLENBQUEsU0FBQSxFQUFZLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUMzSixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFNBQVMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxDQUFDLENBQUMsU0FBUyxDQUFDLENBQUEsQ0FBRSxDQUFDLENBQUM7UUFDeEUsYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxlQUFlLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFBLE9BQUEsRUFBVSxHQUFHLENBQUMsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFBLENBQUUsQ0FBQyxDQUFDO1FBQzlFLGFBQWEsQ0FBQyxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUMsZUFBZSxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQSxPQUFBLEVBQVUsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsU0FBUyxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUN0SSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGVBQWUsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLFNBQVMsRUFBRSxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFBLEVBQUcsQ0FBQyxDQUFBLFNBQUEsRUFBWSxDQUFDLENBQUEsTUFBQSxDQUFRLENBQUM7SUFDcEosSUFBQSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsY0FBQSxFQUFpQixHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxPQUFPLEVBQUUsQ0FBQyxDQUFDLFNBQVMsRUFBRSxFQUFFLENBQUMsTUFBTSxDQUFDLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUU1RyxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLE1BQU0sRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxNQUFNLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUM3RSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFlBQVksRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxNQUFNLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUNuRixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFlBQVksRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsTUFBTSxFQUFFLENBQUMsQ0FBQyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUN6SSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFlBQVksRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsTUFBTSxFQUFFLENBQUMsQ0FBQyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUEsRUFBRyxDQUFDLENBQUEsU0FBQSxFQUFZLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUN2SixhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFFBQVEsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUEsQ0FBRSxDQUFDLENBQUM7UUFDdEUsYUFBYSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxjQUFjLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFBLE9BQUEsRUFBVSxHQUFHLENBQUMsQ0FBQyxDQUFDLFFBQVEsQ0FBQyxDQUFBLENBQUUsQ0FBQyxDQUFDO1FBQzVFLGFBQWEsQ0FBQyxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUMsY0FBYyxFQUFFLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQSxPQUFBLEVBQVUsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsUUFBUSxFQUFFLENBQUMsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUEsQ0FBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQSxFQUFHLENBQUMsQ0FBQSxNQUFBLENBQVEsQ0FBQztRQUNwSSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLGNBQWMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsT0FBQSxFQUFVLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLFFBQVEsRUFBRSxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFBLEVBQUcsQ0FBQyxDQUFBLFNBQUEsRUFBWSxDQUFDLENBQUEsTUFBQSxDQUFRLENBQUM7SUFDbEosSUFBQSxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLFVBQVUsRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsY0FBQSxFQUFpQixHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxDQUFDLFFBQVEsRUFBRSxFQUFFLENBQUMsTUFBTSxDQUFDLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUV6RyxhQUFhLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxDQUFDLE1BQU0sRUFBRSxDQUFDLENBQUMsS0FBSyxDQUFDLENBQUEsa0JBQUEsRUFBcUIsR0FBRyxDQUFDLENBQUMsQ0FBQyxNQUFNLENBQUMsQ0FBQSxDQUFFLENBQUMsQ0FBQztRQUM3RSxhQUFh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QUFDLEdBQUcsQ0FBQyxFQUFPLEVBQUE7SUFDM0MsSUFBQSxJQUFJLENBQUMsS0FBSyxDQUFDLEVBQUU7SUFDVCxRQUFBLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLEtBQUssSUFBSSxDQUFDLEtBQUssQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUM7WUFDM0QsT0FBTyxFQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQztRQUN2QjtJQUVBLElBQUEsTUFBTSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxJQUFJLENBQUM7UUFDdkMsTUFBTSxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUM7SUFDOUMsSUFBQSxNQUFNLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLENBQUM7UUFDbkIsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsQ0FDZCxDQUFDLEdBQUcsRUFBRSxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUM7SUFDZCxRQUFBLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUNmLFlBQUEsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ2YsZ0JBQUEsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ2Ysb0JBQUEsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFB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
