(function () {
    'use strict';

    /* malevic@0.20.2 - Aug 10, 2024 */
    function m$1(tagOrComponent, props, ...children) {
        props = props || {};
        if (typeof tagOrComponent === 'string') {
            const tag = tagOrComponent;
            return { type: tag, props, children };
        }
        if (typeof tagOrComponent === 'function') {
            const component = tagOrComponent;
            return { type: component, props, children };
        }
        throw new Error('Unsupported spec type');
    }

    /* malevic@0.20.2 - Aug 10, 2024 */
    function createPluginsStore() {
        const plugins = [];
        return {
            add(plugin) {
                plugins.push(plugin);
                return this;
            },
            apply(props) {
                let result;
                let plugin;
                const usedPlugins = new Set();
                for (let i = plugins.length - 1; i >= 0; i--) {
                    plugin = plugins[i];
                    if (usedPlugins.has(plugin)) {
                        continue;
                    }
                    result = plugin(props);
                    if (result != null) {
                        return result;
                    }
                    usedPlugins.add(plugin);
                }
                return null;
            },
            delete(plugin) {
                for (let i = plugins.length - 1; i >= 0; i--) {
                    if (plugins[i] === plugin) {
                        plugins.splice(i, 1);
                        break;
                    }
                }
                return this;
            },
            empty() {
                return plugins.length === 0;
            },
        };
    }
    function iterateComponentPlugins(type, pairs, iterator) {
        pairs
            .filter(([key]) => type[key])
            .forEach(([key, plugins]) => {
            return type[key].forEach((plugin) => iterator(plugins, plugin));
        });
    }
    function addComponentPlugins(type, pairs) {
        iterateComponentPlugins(type, pairs, (plugins, plugin) => plugins.add(plugin));
    }
    function deleteComponentPlugins(type, pairs) {
        iterateComponentPlugins(type, pairs, (plugins, plugin) => plugins.delete(plugin));
    }
    function createPluginsAPI(key) {
        const api = {
            add(type, plugin) {
                if (!type[key]) {
                    type[key] = [];
                }
                type[key].push(plugin);
                return api;
            },
        };
        return api;
    }

    const XHTML_NS = 'http://www.w3.org/1999/xhtml';
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const PLUGINS_CREATE_ELEMENT = Symbol();
    const pluginsCreateElement = createPluginsStore();
    function createElement(spec, parent) {
        const result = pluginsCreateElement.apply({ spec, parent });
        if (result) {
            return result;
        }
        const tag = spec.type;
        if (tag === 'svg') {
            return document.createElementNS(SVG_NS, 'svg');
        }
        const namespace = parent.namespaceURI;
        if (namespace === XHTML_NS || namespace == null) {
            return document.createElement(tag);
        }
        return document.createElementNS(namespace, tag);
    }

    function classes$1(...args) {
        const classes = [];
        const process = (c) => {
            if (!c)
                return;
            if (typeof c === 'string') {
                classes.push(c);
            }
            else if (Array.isArray(c)) {
                c.forEach(process);
            }
            else if (typeof c === 'object') {
                classes.push(...Object.keys(c).filter((key) => Boolean(c[key])));
            }
        };
        args.forEach(process);
        return classes.join(' ');
    }
    function setInlineCSSPropertyValue(element, prop, $value) {
        if ($value != null && $value !== '') {
            let value = String($value);
            let important = '';
            if (value.endsWith('!important')) {
                value = value.substring(0, value.length - 10);
                important = 'important';
            }
            element.style.setProperty(prop, value, important);
        }
        else {
            element.style.removeProperty(prop);
        }
    }

    function isObject(value) {
        return value != null && typeof value === 'object';
    }

    const eventListeners = new WeakMap();
    function addEventListener(element, event, listener) {
        let listeners;
        if (eventListeners.has(element)) {
            listeners = eventListeners.get(element);
        }
        else {
            listeners = new Map();
            eventListeners.set(element, listeners);
        }
        if (listeners.get(event) !== listener) {
            if (listeners.has(event)) {
                element.removeEventListener(event, listeners.get(event));
            }
            element.addEventListener(event, listener);
            listeners.set(event, listener);
        }
    }
    function removeEventListener(element, event) {
        if (!eventListeners.has(element)) {
            return;
        }
        const listeners = eventListeners.get(element);
        element.removeEventListener(event, listeners.get(event));
        listeners.delete(event);
    }

    function setClassObject(element, classObj) {
        const cls = Array.isArray(classObj)
            ? classes$1(...classObj)
            : classes$1(classObj);
        if (cls) {
            element.setAttribute('class', cls);
        }
        else {
            element.removeAttribute('class');
        }
    }
    function mergeValues(obj, old) {
        const values = new Map();
        const newProps = new Set(Object.keys(obj));
        const oldProps = Object.keys(old);
        oldProps
            .filter((prop) => !newProps.has(prop))
            .forEach((prop) => values.set(prop, null));
        newProps.forEach((prop) => values.set(prop, obj[prop]));
        return values;
    }
    function setStyleObject(element, styleObj, prev) {
        let prevObj;
        if (isObject(prev)) {
            prevObj = prev;
        }
        else {
            prevObj = {};
            element.removeAttribute('style');
        }
        const declarations = mergeValues(styleObj, prevObj);
        declarations.forEach(($value, prop) => setInlineCSSPropertyValue(element, prop, $value));
    }
    function setEventListener(element, event, listener) {
        if (typeof listener === 'function') {
            addEventListener(element, event, listener);
        }
        else {
            removeEventListener(element, event);
        }
    }
    const specialAttrs = new Set([
        'key',
        'oncreate',
        'onupdate',
        'onrender',
        'onremove',
    ]);
    const PLUGINS_SET_ATTRIBUTE = Symbol();
    const pluginsSetAttribute = createPluginsStore();
    function getPropertyValue(obj, prop) {
        return obj && obj.hasOwnProperty(prop) ? obj[prop] : null;
    }
    function syncAttrs(element, attrs, prev) {
        const values = mergeValues(attrs, prev || {});
        values.forEach((value, attr) => {
            if (!pluginsSetAttribute.empty()) {
                const result = pluginsSetAttribute.apply({
                    element,
                    attr,
                    value,
                    get prev() {
                        return getPropertyValue(prev, attr);
                    },
                });
                if (result != null) {
                    return;
                }
            }
            if (attr === 'class' && isObject(value)) {
                setClassObject(element, value);
            }
            else if (attr === 'style' && isObject(value)) {
                const prevValue = getPropertyValue(prev, attr);
                setStyleObject(element, value, prevValue);
            }
            else if (attr.startsWith('on')) {
                const event = attr.substring(2);
                setEventListener(element, event, value);
            }
            else if (specialAttrs.has(attr)) ;
            else if (value == null || value === false) {
                element.removeAttribute(attr);
            }
            else {
                element.setAttribute(attr, value === true ? '' : String(value));
            }
        });
    }

    class LinkedList {
        constructor(...items) {
            this.nexts = new WeakMap();
            this.prevs = new WeakMap();
            this.first = null;
            this.last = null;
            items.forEach((item) => this.push(item));
        }
        empty() {
            return this.first == null;
        }
        push(item) {
            if (this.empty()) {
                this.first = item;
                this.last = item;
            }
            else {
                this.nexts.set(this.last, item);
                this.prevs.set(item, this.last);
                this.last = item;
            }
        }
        insertBefore(newItem, refItem) {
            const prev = this.before(refItem);
            this.prevs.set(newItem, prev);
            this.nexts.set(newItem, refItem);
            this.prevs.set(refItem, newItem);
            prev && this.nexts.set(prev, newItem);
            refItem === this.first && (this.first = newItem);
        }
        delete(item) {
            const prev = this.before(item);
            const next = this.after(item);
            prev && this.nexts.set(prev, next);
            next && this.prevs.set(next, prev);
            item === this.first && (this.first = next);
            item === this.last && (this.last = prev);
        }
        before(item) {
            return this.prevs.get(item) || null;
        }
        after(item) {
            return this.nexts.get(item) || null;
        }
        loop(iterator) {
            if (this.empty()) {
                return;
            }
            let current = this.first;
            do {
                if (iterator(current)) {
                    break;
                }
            } while ((current = this.after(current)));
        }
        copy() {
            const list = new LinkedList();
            this.loop((item) => {
                list.push(item);
                return false;
            });
            return list;
        }
        forEach(iterator) {
            this.loop((item) => {
                iterator(item);
                return false;
            });
        }
        find(iterator) {
            let result = null;
            this.loop((item) => {
                if (iterator(item)) {
                    result = item;
                    return true;
                }
                return false;
            });
            return result;
        }
        map(iterator) {
            const results = [];
            this.loop((item) => {
                results.push(iterator(item));
                return false;
            });
            return results;
        }
    }

    function matchChildren(vnode, old) {
        const oldChildren = old.children();
        const oldChildrenByKey = new Map();
        const oldChildrenWithoutKey = [];
        oldChildren.forEach((v) => {
            const key = v.key();
            if (key == null) {
                oldChildrenWithoutKey.push(v);
            }
            else {
                oldChildrenByKey.set(key, v);
            }
        });
        const children = vnode.children();
        const matches = [];
        const unmatched = new Set(oldChildren);
        const keys = new Set();
        children.forEach((v) => {
            let match = null;
            let guess = null;
            const key = v.key();
            if (key != null) {
                if (keys.has(key)) {
                    throw new Error('Duplicate key');
                }
                keys.add(key);
                if (oldChildrenByKey.has(key)) {
                    guess = oldChildrenByKey.get(key);
                }
            }
            else if (oldChildrenWithoutKey.length > 0) {
                guess = oldChildrenWithoutKey.shift();
            }
            if (v.matches(guess)) {
                match = guess;
            }
            matches.push([v, match]);
            if (match) {
                unmatched.delete(match);
            }
        });
        return { matches, unmatched };
    }

    function execute(vnode, old, vdom) {
        const didMatch = vnode && old && vnode.matches(old);
        if (didMatch && vnode.parent() === old.parent()) {
            vdom.replaceVNode(old, vnode);
        }
        else if (vnode) {
            vdom.addVNode(vnode);
        }
        const context = vdom.getVNodeContext(vnode);
        const oldContext = vdom.getVNodeContext(old);
        if (old && !didMatch) {
            old.detach(oldContext);
            old.children().forEach((v) => execute(null, v, vdom));
            old.detached(oldContext);
        }
        if (vnode && !didMatch) {
            vnode.attach(context);
            vnode.children().forEach((v) => execute(v, null, vdom));
            vnode.attached(context);
        }
        if (didMatch) {
            const result = vnode.update(old, context);
            if (result !== vdom.LEAVE) {
                const { matches, unmatched } = matchChildren(vnode, old);
                unmatched.forEach((v) => execute(null, v, vdom));
                matches.forEach(([v, o]) => execute(v, o, vdom));
                vnode.updated(context);
            }
        }
    }

    function m(tagOrComponent, props, ...children) {
        props = props || {};
        if (typeof tagOrComponent === 'string') {
            const tag = tagOrComponent;
            return { type: tag, props, children };
        }
        if (typeof tagOrComponent === 'function') {
            const component = tagOrComponent;
            return { type: component, props, children };
        }
        throw new Error('Unsupported spec type');
    }
    function isSpec(x) {
        return isObject(x) && x.type != null && x.nodeType == null;
    }
    function isNodeSpec(x) {
        return isSpec(x) && typeof x.type === 'string';
    }
    function isComponentSpec(x) {
        return isSpec(x) && typeof x.type === 'function';
    }

    class VNodeBase {
        constructor(parent) {
            this.parentVNode = parent;
        }
        key() {
            return null;
        }
        parent(vnode) {
            if (vnode) {
                this.parentVNode = vnode;
                return;
            }
            return this.parentVNode;
        }
        children() {
            return [];
        }
        attach(context) { }
        detach(context) { }
        update(old, context) {
            return null;
        }
        attached(context) { }
        detached(context) { }
        updated(context) { }
    }
    function nodeMatchesSpec(node, spec) {
        return (node instanceof Element &&
            ((node.namespaceURI === XHTML_NS &&
                spec.type === node.tagName.toLocaleLowerCase()) ||
                (node.namespaceURI !== XHTML_NS && spec.type === node.tagName)));
    }
    const refinedElements = new WeakMap();
    function markElementAsRefined(element, vdom) {
        let refined;
        if (refinedElements.has(vdom)) {
            refined = refinedElements.get(vdom);
        }
        else {
            refined = new WeakSet();
            refinedElements.set(vdom, refined);
        }
        refined.add(element);
    }
    function isElementRefined(element, vdom) {
        return refinedElements.has(vdom) && refinedElements.get(vdom).has(element);
    }
    class ElementVNode extends VNodeBase {
        constructor(spec, parent) {
            super(parent);
            this.spec = spec;
        }
        matches(other) {
            return (other instanceof ElementVNode && this.spec.type === other.spec.type);
        }
        key() {
            return this.spec.props.key;
        }
        children() {
            return [this.child];
        }
        getExistingElement(context) {
            const parent = context.parent;
            const existing = context.node;
            let element;
            if (nodeMatchesSpec(existing, this.spec)) {
                element = existing;
            }
            else if (!isElementRefined(parent, context.vdom) &&
                context.vdom.isDOMNodeCaptured(parent)) {
                const sibling = context.sibling;
                const guess = sibling
                    ? sibling.nextElementSibling
                    : parent.firstElementChild;
                if (guess && !context.vdom.isDOMNodeCaptured(guess)) {
                    if (nodeMatchesSpec(guess, this.spec)) {
                        element = guess;
                    }
                    else {
                        parent.removeChild(guess);
                    }
                }
            }
            return element;
        }
        attach(context) {
            let element;
            const existing = this.getExistingElement(context);
            if (existing) {
                element = existing;
            }
            else {
                element = createElement(this.spec, context.parent);
                markElementAsRefined(element, context.vdom);
            }
            syncAttrs(element, this.spec.props, null);
            this.child = createDOMVNode(element, this.spec.children, this, false);
        }
        update(prev, context) {
            const prevContext = context.vdom.getVNodeContext(prev);
            const element = prevContext.node;
            syncAttrs(element, this.spec.props, prev.spec.props);
            this.child = createDOMVNode(element, this.spec.children, this, false);
        }
        attached(context) {
            const { oncreate, onrender } = this.spec.props;
            if (oncreate) {
                oncreate(context.node);
            }
            if (onrender) {
                onrender(context.node);
            }
        }
        detached(context) {
            const { onremove } = this.spec.props;
            if (onremove) {
                onremove(context.node);
            }
        }
        updated(context) {
            const { onupdate, onrender } = this.spec.props;
            if (onupdate) {
                onupdate(context.node);
            }
            if (onrender) {
                onrender(context.node);
            }
        }
    }
    const symbols = {
        CREATED: Symbol(),
        REMOVED: Symbol(),
        UPDATED: Symbol(),
        RENDERED: Symbol(),
        ACTIVE: Symbol(),
        DEFAULTS_ASSIGNED: Symbol(),
    };
    const domPlugins = [
        [PLUGINS_CREATE_ELEMENT, pluginsCreateElement],
        [PLUGINS_SET_ATTRIBUTE, pluginsSetAttribute],
    ];
    class ComponentVNode extends VNodeBase {
        constructor(spec, parent) {
            super(parent);
            this.lock = false;
            this.spec = spec;
            this.prev = null;
            this.store = {};
            this.store[symbols.ACTIVE] = this;
        }
        matches(other) {
            return (other instanceof ComponentVNode &&
                this.spec.type === other.spec.type);
        }
        key() {
            return this.spec.props.key;
        }
        children() {
            return [this.child];
        }
        createContext(context) {
            const { parent } = context;
            const { spec, prev, store } = this;
            return {
                spec,
                prev,
                store,
                get node() {
                    return context.node;
                },
                get nodes() {
                    return context.nodes;
                },
                parent,
                onCreate: (fn) => (store[symbols.CREATED] = fn),
                onUpdate: (fn) => (store[symbols.UPDATED] = fn),
                onRemove: (fn) => (store[symbols.REMOVED] = fn),
                onRender: (fn) => (store[symbols.RENDERED] = fn),
                refresh: () => {
                    const activeVNode = store[symbols.ACTIVE];
                    activeVNode.refresh(context);
                },
                leave: () => context.vdom.LEAVE,
                getStore: (defaults) => {
                    if (defaults && !store[symbols.DEFAULTS_ASSIGNED]) {
                        Object.entries(defaults).forEach(([prop, value]) => {
                            store[prop] = value;
                        });
                        store[symbols.DEFAULTS_ASSIGNED] = true;
                    }
                    return store;
                },
            };
        }
        unbox(context) {
            const Component = this.spec.type;
            const props = this.spec.props;
            const children = this.spec.children;
            this.lock = true;
            const prevContext = ComponentVNode.context;
            ComponentVNode.context = this.createContext(context);
            let unboxed = null;
            try {
                unboxed = Component(props, ...children);
            }
            finally {
                ComponentVNode.context = prevContext;
                this.lock = false;
            }
            return unboxed;
        }
        refresh(context) {
            if (this.lock) {
                throw new Error('Calling refresh during unboxing causes infinite loop');
            }
            this.prev = this.spec;
            const latestContext = context.vdom.getVNodeContext(this);
            const unboxed = this.unbox(latestContext);
            if (unboxed === context.vdom.LEAVE) {
                return;
            }
            const prevChild = this.child;
            this.child = createVNode(unboxed, this);
            context.vdom.execute(this.child, prevChild);
            this.updated(context);
        }
        addPlugins() {
            addComponentPlugins(this.spec.type, domPlugins);
        }
        deletePlugins() {
            deleteComponentPlugins(this.spec.type, domPlugins);
        }
        attach(context) {
            this.addPlugins();
            const unboxed = this.unbox(context);
            const childSpec = unboxed === context.vdom.LEAVE ? null : unboxed;
            this.child = createVNode(childSpec, this);
        }
        update(prev, context) {
            this.store = prev.store;
            this.prev = prev.spec;
            this.store[symbols.ACTIVE] = this;
            const prevContext = context.vdom.getVNodeContext(prev);
            this.addPlugins();
            const unboxed = this.unbox(prevContext);
            let result = null;
            if (unboxed === context.vdom.LEAVE) {
                result = unboxed;
                this.child = prev.child;
                context.vdom.adoptVNode(this.child, this);
            }
            else {
                this.child = createVNode(unboxed, this);
            }
            return result;
        }
        handle(event, context) {
            const fn = this.store[event];
            if (fn) {
                const nodes = context.nodes.length === 0 ? [null] : context.nodes;
                fn(...nodes);
            }
        }
        attached(context) {
            this.deletePlugins();
            this.handle(symbols.CREATED, context);
            this.handle(symbols.RENDERED, context);
        }
        detached(context) {
            this.handle(symbols.REMOVED, context);
        }
        updated(context) {
            this.deletePlugins();
            this.handle(symbols.UPDATED, context);
            this.handle(symbols.RENDERED, context);
        }
    }
    ComponentVNode.context = null;
    function getComponentContext() {
        return ComponentVNode.context;
    }
    class TextVNode extends VNodeBase {
        constructor(text, parent) {
            super(parent);
            this.text = text;
        }
        matches(other) {
            return other instanceof TextVNode;
        }
        children() {
            return [this.child];
        }
        getExistingNode(context) {
            const { parent } = context;
            let node;
            if (context.node instanceof Text) {
                node = context.node;
            }
            else if (!isElementRefined(parent, context.vdom) &&
                context.vdom.isDOMNodeCaptured(parent)) {
                const sibling = context.sibling;
                const guess = sibling ? sibling.nextSibling : parent.firstChild;
                if (guess &&
                    !context.vdom.isDOMNodeCaptured(guess) &&
                    guess instanceof Text) {
                    node = guess;
                }
            }
            return node;
        }
        attach(context) {
            const existing = this.getExistingNode(context);
            let node;
            if (existing) {
                node = existing;
                node.textContent = this.text;
            }
            else {
                node = document.createTextNode(this.text);
            }
            this.child = createVNode(node, this);
        }
        update(prev, context) {
            const prevContext = context.vdom.getVNodeContext(prev);
            const { node } = prevContext;
            if (this.text !== prev.text) {
                node.textContent = this.text;
            }
            this.child = createVNode(node, this);
        }
    }
    class InlineFunctionVNode extends VNodeBase {
        constructor(fn, parent) {
            super(parent);
            this.fn = fn;
        }
        matches(other) {
            return other instanceof InlineFunctionVNode;
        }
        children() {
            return [this.child];
        }
        call(context) {
            const fn = this.fn;
            const inlineFnContext = {
                parent: context.parent,
                get node() {
                    return context.node;
                },
                get nodes() {
                    return context.nodes;
                },
            };
            const result = fn(inlineFnContext);
            this.child = createVNode(result, this);
        }
        attach(context) {
            this.call(context);
        }
        update(prev, context) {
            const prevContext = context.vdom.getVNodeContext(prev);
            this.call(prevContext);
        }
    }
    class NullVNode extends VNodeBase {
        matches(other) {
            return other instanceof NullVNode;
        }
    }
    class DOMVNode extends VNodeBase {
        constructor(node, childSpecs, parent, isNative) {
            super(parent);
            this.node = node;
            this.childSpecs = childSpecs;
            this.isNative = isNative;
        }
        matches(other) {
            return other instanceof DOMVNode && this.node === other.node;
        }
        wrap() {
            this.childVNodes = this.childSpecs.map((spec) => createVNode(spec, this));
        }
        insertNode(context) {
            const { parent, sibling } = context;
            const shouldInsert = !(parent === this.node.parentElement &&
                sibling === this.node.previousSibling);
            if (shouldInsert) {
                const target = sibling ? sibling.nextSibling : parent.firstChild;
                parent.insertBefore(this.node, target);
            }
        }
        attach(context) {
            this.wrap();
            this.insertNode(context);
        }
        detach(context) {
            context.parent.removeChild(this.node);
        }
        update(prev, context) {
            this.wrap();
            this.insertNode(context);
        }
        cleanupDOMChildren(context) {
            const element = this.node;
            for (let current = element.lastChild; current != null;) {
                if (context.vdom.isDOMNodeCaptured(current)) {
                    current = current.previousSibling;
                }
                else {
                    const prev = current.previousSibling;
                    element.removeChild(current);
                    current = prev;
                }
            }
        }
        refine(context) {
            if (!this.isNative) {
                this.cleanupDOMChildren(context);
            }
            const element = this.node;
            markElementAsRefined(element, context.vdom);
        }
        attached(context) {
            const { node } = this;
            if (node instanceof Element &&
                !isElementRefined(node, context.vdom) &&
                context.vdom.isDOMNodeCaptured(node)) {
                this.refine(context);
            }
        }
        children() {
            return this.childVNodes;
        }
    }
    function isDOMVNode(v) {
        return v instanceof DOMVNode;
    }
    function createDOMVNode(node, childSpecs, parent, isNative) {
        return new DOMVNode(node, childSpecs, parent, isNative);
    }
    class ArrayVNode extends VNodeBase {
        constructor(items, key, parent) {
            super(parent);
            this.items = items;
            this.id = key;
        }
        matches(other) {
            return other instanceof ArrayVNode;
        }
        key() {
            return this.id;
        }
        children() {
            return this.childVNodes;
        }
        wrap() {
            this.childVNodes = this.items.map((spec) => createVNode(spec, this));
        }
        attach() {
            this.wrap();
        }
        update() {
            this.wrap();
        }
    }
    function createVNode(spec, parent) {
        if (isNodeSpec(spec)) {
            return new ElementVNode(spec, parent);
        }
        if (isComponentSpec(spec)) {
            if (spec.type === Array) {
                return new ArrayVNode(spec.children, spec.props.key, parent);
            }
            return new ComponentVNode(spec, parent);
        }
        if (typeof spec === 'string') {
            return new TextVNode(spec, parent);
        }
        if (spec == null) {
            return new NullVNode(parent);
        }
        if (typeof spec === 'function') {
            return new InlineFunctionVNode(spec, parent);
        }
        if (spec instanceof Node) {
            return createDOMVNode(spec, [], parent, true);
        }
        if (Array.isArray(spec)) {
            return new ArrayVNode(spec, null, parent);
        }
        throw new Error('Unable to create virtual node for spec');
    }

    function createVDOM(rootNode) {
        const contexts = new WeakMap();
        const hubs = new WeakMap();
        const parentNodes = new WeakMap();
        const passingLinks = new WeakMap();
        const linkedParents = new WeakSet();
        const LEAVE = Symbol();
        function execute$1(vnode, old) {
            execute(vnode, old, vdom);
        }
        function creatVNodeContext(vnode) {
            const parentNode = parentNodes.get(vnode);
            contexts.set(vnode, {
                parent: parentNode,
                get node() {
                    const linked = passingLinks
                        .get(vnode)
                        .find((link) => link.node != null);
                    return linked ? linked.node : null;
                },
                get nodes() {
                    return passingLinks
                        .get(vnode)
                        .map((link) => link.node)
                        .filter((node) => node);
                },
                get sibling() {
                    if (parentNode === rootNode.parentElement) {
                        return passingLinks.get(vnode).first.node.previousSibling;
                    }
                    const hub = hubs.get(parentNode);
                    let current = passingLinks.get(vnode).first;
                    while ((current = hub.links.before(current))) {
                        if (current.node) {
                            return current.node;
                        }
                    }
                    return null;
                },
                vdom,
            });
        }
        function createRootVNodeLinks(vnode) {
            const parentNode = rootNode.parentElement || document.createDocumentFragment();
            const node = rootNode;
            const links = new LinkedList({
                parentNode,
                node,
            });
            passingLinks.set(vnode, links.copy());
            parentNodes.set(vnode, parentNode);
            hubs.set(parentNode, {
                node: parentNode,
                links,
            });
        }
        function createVNodeLinks(vnode) {
            const parent = vnode.parent();
            const isBranch = linkedParents.has(parent);
            const parentNode = isDOMVNode(parent)
                ? parent.node
                : parentNodes.get(parent);
            parentNodes.set(vnode, parentNode);
            const vnodeLinks = new LinkedList();
            passingLinks.set(vnode, vnodeLinks);
            if (isBranch) {
                const newLink = {
                    parentNode,
                    node: null,
                };
                let current = vnode;
                do {
                    passingLinks.get(current).push(newLink);
                    current = current.parent();
                } while (current && !isDOMVNode(current));
                hubs.get(parentNode).links.push(newLink);
            }
            else {
                linkedParents.add(parent);
                const links = isDOMVNode(parent)
                    ? hubs.get(parentNode).links
                    : passingLinks.get(parent);
                links.forEach((link) => vnodeLinks.push(link));
            }
        }
        function connectDOMVNode(vnode) {
            if (isDOMVNode(vnode)) {
                const { node } = vnode;
                hubs.set(node, {
                    node,
                    links: new LinkedList({
                        parentNode: node,
                        node: null,
                    }),
                });
                passingLinks.get(vnode).forEach((link) => (link.node = node));
            }
        }
        function addVNode(vnode) {
            const parent = vnode.parent();
            if (parent == null) {
                createRootVNodeLinks(vnode);
            }
            else {
                createVNodeLinks(vnode);
            }
            connectDOMVNode(vnode);
            creatVNodeContext(vnode);
        }
        function getVNodeContext(vnode) {
            return contexts.get(vnode);
        }
        function getAncestorsLinks(vnode) {
            const parentNode = parentNodes.get(vnode);
            const hub = hubs.get(parentNode);
            const allLinks = [];
            let current = vnode;
            while ((current = current.parent()) && !isDOMVNode(current)) {
                allLinks.push(passingLinks.get(current));
            }
            allLinks.push(hub.links);
            return allLinks;
        }
        function replaceVNode(old, vnode) {
            if (vnode.parent() == null) {
                addVNode(vnode);
                return;
            }
            const oldContext = contexts.get(old);
            const { parent: parentNode } = oldContext;
            parentNodes.set(vnode, parentNode);
            const oldLinks = passingLinks.get(old);
            const newLink = {
                parentNode,
                node: null,
            };
            getAncestorsLinks(vnode).forEach((links) => {
                const nextLink = links.after(oldLinks.last);
                oldLinks.forEach((link) => links.delete(link));
                if (nextLink) {
                    links.insertBefore(newLink, nextLink);
                }
                else {
                    links.push(newLink);
                }
            });
            const vnodeLinks = new LinkedList(newLink);
            passingLinks.set(vnode, vnodeLinks);
            creatVNodeContext(vnode);
        }
        function adoptVNode(vnode, parent) {
            const vnodeLinks = passingLinks.get(vnode);
            const parentLinks = passingLinks.get(parent).copy();
            vnode.parent(parent);
            getAncestorsLinks(vnode).forEach((links) => {
                vnodeLinks.forEach((link) => links.insertBefore(link, parentLinks.first));
                parentLinks.forEach((link) => links.delete(link));
            });
        }
        function isDOMNodeCaptured(node) {
            return hubs.has(node) && node !== rootNode.parentElement;
        }
        const vdom = {
            execute: execute$1,
            addVNode,
            getVNodeContext,
            replaceVNode,
            adoptVNode,
            isDOMNodeCaptured,
            LEAVE,
        };
        return vdom;
    }

    const roots = new WeakMap();
    const vdoms = new WeakMap();
    function realize(node, vnode) {
        const old = roots.get(node) || null;
        roots.set(node, vnode);
        let vdom;
        if (vdoms.has(node)) {
            vdom = vdoms.get(node);
        }
        else {
            vdom = createVDOM(node);
            vdoms.set(node, vdom);
        }
        vdom.execute(vnode, old);
        return vdom.getVNodeContext(vnode);
    }
    function render$1(element, spec) {
        const vnode = createDOMVNode(element, Array.isArray(spec) ? spec : [spec], null, false);
        realize(element, vnode);
        return element;
    }
    function sync(node, spec) {
        const vnode = createVNode(spec, null);
        const context = realize(node, vnode);
        const { nodes } = context;
        if (nodes.length !== 1 || nodes[0] !== node) {
            throw new Error('Spec does not match the node');
        }
        return nodes[0];
    }

    function normalize(attrsOrChild, ...otherChildren) {
        const attrs = isObject(attrsOrChild) && !isSpec(attrsOrChild) ? attrsOrChild : null;
        const children = attrs == null
            ? [attrsOrChild].concat(otherChildren)
            : otherChildren;
        return { attrs, children };
    }
    function createTagFunction(tag) {
        return (attrsOrChild, ...otherChildren) => {
            const { attrs, children } = normalize(attrsOrChild, otherChildren);
            return m(tag, attrs, children);
        };
    }
    new Proxy({}, {
        get: (_, tag) => {
            return createTagFunction(tag);
        },
    });

    const plugins = {
        setAttribute: createPluginsAPI(PLUGINS_SET_ATTRIBUTE),
    };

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
    ((userAgent.includes('opr') || userAgent.includes('opera')));
    const isEdge = (userAgent.includes('edg'));
    const isWindows = platform.startsWith('win');
    const isMacOS = platform.startsWith('mac');
    const isMobile = (isNavigatorDefined && navigator.userAgentData) ? navigator.userAgentData.mobile : (userAgent.includes('mobile') || (false));
    // Return true if browser is known to have a bug with Media Queries, specifically Chromium on Linux and Kiwi on Android
    // We assume that if we are on Android, then we are running in Kiwi since it is the only mobile browser we can install Dark Reader in
    const isMatchMediaChangeEventListenerBuggy = (((isNavigatorDefined && navigator.userAgentData) && ['Linux', 'Android'].includes(navigator.userAgentData.platform))
        || platform.startsWith('linux'));
    (() => {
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

    class Connector {
        constructor() {
            this.onChangesReceived = ({ type, data }) => {
                if (type === MessageTypeBGtoUI.CHANGES) {
                    this.changeSubscribers.forEach((callback) => callback(data));
                }
            };
            this.changeSubscribers = new Set();
        }
        async sendRequest(type, data) {
            return new Promise((resolve, reject) => {
                chrome.runtime.sendMessage({ type, data }, ({ data, error }) => {
                    if (error) {
                        reject(error);
                    }
                    else {
                        resolve(data);
                    }
                });
            });
        }
        async firefoxSendRequestWithResponse(type, data) {
            return new Promise((resolve, reject) => {
                const dataPort = chrome.runtime.connect({ name: type });
                dataPort.onDisconnect.addListener(() => reject());
                dataPort.onMessage.addListener(({ data, error }) => {
                    if (error) {
                        reject(error);
                    }
                    else {
                        resolve(data);
                    }
                    dataPort.disconnect();
                });
                data && dataPort.postMessage({ data });
            });
        }
        async getData() {
            return await this.sendRequest(MessageTypeUItoBG.GET_DATA);
        }
        async getDevToolsData() {
            return await this.sendRequest(MessageTypeUItoBG.GET_DEVTOOLS_DATA);
        }
        subscribeToChanges(callback) {
            this.changeSubscribers.add(callback);
            if (this.changeSubscribers.size === 1) {
                chrome.runtime.onMessage.addListener(this.onChangesReceived);
                chrome.runtime.sendMessage({ type: MessageTypeUItoBG.SUBSCRIBE_TO_CHANGES });
            }
        }
        /**
         *
         * @param command The command to be updated
         * @param shortcut The new shortcut pattern after the operation completes
         */
        async setShortcut(command, shortcut) {
            return null;
        }
        changeSettings(settings) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.CHANGE_SETTINGS, data: settings });
        }
        setTheme(theme) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.SET_THEME, data: theme });
        }
        toggleActiveTab() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.TOGGLE_ACTIVE_TAB, data: {} });
        }
        markNewsAsRead(ids) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.MARK_NEWS_AS_READ, data: ids });
        }
        markNewsAsDisplayed(ids) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.MARK_NEWS_AS_DISPLAYED, data: ids });
        }
        loadConfig(options) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.LOAD_CONFIG, data: options });
        }
        async applyDevDynamicThemeFixes(text) {
            return await this.sendRequest(MessageTypeUItoBG.APPLY_DEV_DYNAMIC_THEME_FIXES, text);
        }
        resetDevDynamicThemeFixes() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_DEV_DYNAMIC_THEME_FIXES });
        }
        async applyDevInversionFixes(text) {
            return await this.sendRequest(MessageTypeUItoBG.APPLY_DEV_INVERSION_FIXES, text);
        }
        resetDevInversionFixes() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_DEV_INVERSION_FIXES });
        }
        async applyDevStaticThemes(text) {
            return await this.sendRequest(MessageTypeUItoBG.APPLY_DEV_STATIC_THEMES, text);
        }
        resetDevStaticThemes() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_DEV_STATIC_THEMES });
        }
        startActivation(email, key) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.START_ACTIVATION, data: { email, key } });
        }
        resetActivation() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_ACTIVATION });
        }
        async hideHighlights(ids) {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.HIDE_HIGHLIGHTS, data: ids });
        }
        disconnect() {
            if (this.changeSubscribers.size > 0) {
                this.changeSubscribers.clear();
                chrome.runtime.onMessage.removeListener(this.onChangesReceived);
                chrome.runtime.sendMessage({ type: MessageTypeUItoBG.UNSUBSCRIBE_FROM_CHANGES });
            }
        }
    }

    function classes(...args) {
        const classes = [];
        args.filter((c) => Boolean(c)).forEach((c) => {
            if (typeof c === 'string') {
                classes.push(c);
            }
            else if (typeof c === 'object') {
                classes.push(...Object.keys(c).filter((key) => Boolean(c[key])));
            }
        });
        return classes.join(' ');
    }
    function compose(type, ...wrappers) {
        return wrappers.reduce((t, w) => w(t), type);
    }
    function saveFile(name, content) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([content]));
        a.download = name;
        a.click();
    }
    function throttle$1(callback) {
        let frameId = null;
        return ((...args) => {
            if (!frameId) {
                callback(...args);
                frameId = requestAnimationFrame(() => (frameId = null));
            }
        });
    }
    function onSwipeStart(startEventObj, startHandler) {
        const isTouchEvent = typeof TouchEvent !== 'undefined' &&
            startEventObj instanceof TouchEvent;
        const touchId = isTouchEvent
            ? (startEventObj).changedTouches[0].identifier
            : null;
        const pointerMoveEvent = isTouchEvent ? 'touchmove' : 'mousemove';
        const pointerUpEvent = isTouchEvent ? 'touchend' : 'mouseup';
        if (!isTouchEvent) {
            startEventObj.preventDefault();
        }
        function getSwipeEventObject(e) {
            const { clientX, clientY } = isTouchEvent
                ? getTouch(e)
                : e;
            return { clientX, clientY };
        }
        const startSE = getSwipeEventObject(startEventObj);
        const { move: moveHandler, up: upHandler } = startHandler(startSE, startEventObj);
        function getTouch(e) {
            return Array.from(e.changedTouches).find(({ identifier: id }) => id === touchId);
        }
        const onPointerMove = throttle$1((e) => {
            const se = getSwipeEventObject(e);
            moveHandler(se, e);
        });
        function onPointerUp(e) {
            unsubscribe();
            const se = getSwipeEventObject(e);
            upHandler(se, e);
        }
        function unsubscribe() {
            window.removeEventListener(pointerMoveEvent, onPointerMove);
            window.removeEventListener(pointerUpEvent, onPointerUp);
        }
        window.addEventListener(pointerMoveEvent, onPointerMove, { passive: true });
        window.addEventListener(pointerUpEvent, onPointerUp, { passive: true });
    }
    function createSwipeHandler(startHandler) {
        return (e) => onSwipeStart(e, startHandler);
    }
    async function getFontList() {
        return new Promise((resolve) => {
            if (!chrome.fontSettings) {
                // Todo: Remove it as soon as Firefox and Edge get support.
                resolve([
                    'serif',
                    'sans-serif',
                    'monospace',
                    'cursive',
                    'fantasy',
                    'system-ui',
                ]);
                return;
            }
            chrome.fontSettings.getFontList((list) => {
                const fonts = list.map((f) => f.fontId);
                resolve(fonts);
            });
        });
    }
    async function getExtensionPageTab(url) {
        return new Promise((resolve) => {
            chrome.tabs.query({
                url,
            }, ([tab]) => resolve(tab || null));
        });
    }
    async function openExtensionPage(page) {
        const url = chrome.runtime.getURL(`/ui/${page}/index.html`);
        if (isMobile || page === 'options') {
            const extensionPageTab = await getExtensionPageTab(url);
            if (extensionPageTab !== null) {
                chrome.tabs.update(extensionPageTab.id, { active: true });
                window.close();
            }
            else {
                chrome.tabs.create({ url });
                window.close();
            }
        }
        else {
            const extensionPageTab = await getExtensionPageTab(url);
            if (extensionPageTab !== null) {
                chrome.windows.update(extensionPageTab.windowId, { focused: true });
                window.close();
            }
            else {
                chrome.windows.create({
                    type: 'popup',
                    url,
                    width: 800,
                    height: 600,
                });
                window.close();
            }
        }
    }

    /* malevic@0.20.2 - Aug 10, 2024 */

    function withForms(type) {
        plugins.setAttribute.add(type, ({ element, attr, value }) => {
            if (attr === 'value' && element instanceof HTMLInputElement) {
                const text = (element.value = value == null ? '' : value);
                element.value = text;
                return true;
            }
            return null;
        });
        return type;
    }

    /* malevic@0.20.2 - Aug 10, 2024 */

    let currentUseStateFn = null;
    function useState(initialState) {
        if (!currentUseStateFn) {
            throw new Error('`useState()` should be called inside a component');
        }
        return currentUseStateFn(initialState);
    }
    function withState(type) {
        const Stateful = (props, ...children) => {
            const context = getComponentContext();
            const useState = (initial) => {
                if (!context) {
                    return { state: initial, setState: null };
                }
                const { store, refresh } = context;
                store.state = store.state || initial;
                const setState = (newState) => {
                    if (lock) {
                        throw new Error('Setting state during unboxing causes infinite loop');
                    }
                    store.state = Object.assign(Object.assign({}, store.state), newState);
                    refresh();
                };
                return {
                    state: store.state,
                    setState,
                };
            };
            let lock = true;
            const prevUseStateFn = currentUseStateFn;
            currentUseStateFn = useState;
            let result;
            try {
                result = type(props, ...children);
            }
            finally {
                currentUseStateFn = prevUseStateFn;
                lock = false;
            }
            return result;
        };
        return Stateful;
    }

    function getLocalMessage(messageName) {
        return chrome.i18n.getMessage(messageName) || messageName;
    }

    function toArray(x) {
        return Array.isArray(x) ? x : [x];
    }
    function mergeClass(cls, propsCls) {
        const normalized = toArray(cls).concat(toArray(propsCls));
        return classes(...normalized);
    }
    function omitAttrs(omit, attrs) {
        const result = {};
        Object.keys(attrs).forEach((key) => {
            if (omit.indexOf(key) < 0) {
                result[key] = attrs[key];
            }
        });
        return result;
    }
    function isElementHidden(element) {
        return element.offsetParent === null;
    }

    function Button(props, ...children) {
        const cls = mergeClass('button', props.class);
        const attrs = omitAttrs(['class'], props);
        return (m$1("button", { class: cls, ...attrs },
            m$1("span", { class: "button__wrapper" }, ...children)));
    }

    function CheckBox(props, ...children) {
        const cls = mergeClass('checkbox', props.class);
        const attrs = omitAttrs(['class', 'checked', 'onchange'], props);
        const check = (domNode) => domNode.checked = Boolean(props.checked);
        return (m$1("label", { class: cls, ...attrs },
            m$1("input", { class: "checkbox__input", type: "checkbox", checked: props.checked, onchange: props.onchange, onrender: check }),
            m$1("span", { class: "checkbox__checkmark" }),
            m$1("span", { class: "checkbox__content" }, children)));
    }

    function ControlGroup(props, control, description) {
        return (m$1("span", { class: ['control-group', props.class] },
            control,
            description));
    }
    function Control(props, ...content) {
        return (m$1("span", { class: ['control-group__control', props.class] }, ...content));
    }
    function Description(props, ...content) {
        return (m$1("span", { class: ['control-group__description', props.class] }, ...content));
    }
    var ControlGroup$1 = Object.assign(ControlGroup, { Control, Description });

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

    const isSystemDarkModeEnabled = () => (matchMedia('(prefers-color-scheme: dark)')).matches;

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
    function rgbToHexString({ r, g, b, a }) {
        return `#${([r, g, b]).map((x) => {
        return `${x < 16 ? '0' : ''}${x.toString(16)}`;
    }).join('')}`;
    }
    function hslToString(hsl) {
        const { h, s, l} = hsl;
        return `hsl(${toFixed(h)}, ${toFixed(s * 100)}%, ${toFixed(l * 100)}%)`;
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

    function TextBox(props) {
        const cls = mergeClass('textbox', props.class);
        const attrs = omitAttrs(['class', 'type'], props);
        const type = props.type || 'text';
        return (m$1("input", { class: cls, type: type, spellcheck: "false", ...attrs }));
    }

    function scale(x, inLow, inHigh, outLow, outHigh) {
        return (x - inLow) * (outHigh - outLow) / (inHigh - inLow) + outLow;
    }
    function clamp(x, min, max) {
        return Math.min(max, Math.max(min, x));
    }

    const hsbPickerDefaults = {
        wasPrevHidden: true,
        hueCanvasRendered: false,
        activeHSB: null,
        activeChangeHandler: null,
        hueTouchStartHandler: null,
        sbTouchStartHandler: null,
    };
    function rgbToHSB({ r, g, b }) {
        const min = Math.min(r, g, b);
        const max = Math.max(r, g, b);
        return {
            h: rgbToHSL({ r, g, b }).h,
            s: max === 0 ? 0 : (1 - (min / max)),
            b: max / 255,
        };
    }
    function hsbToRGB({ h: hue, s: sat, b: br }) {
        let c;
        if (hue < 60) {
            c = [1, hue / 60, 0];
        }
        else if (hue < 120) {
            c = [(120 - hue) / 60, 1, 0];
        }
        else if (hue < 180) {
            c = [0, 1, (hue - 120) / 60];
        }
        else if (hue < 240) {
            c = [0, (240 - hue) / 60, 1];
        }
        else if (hue < 300) {
            c = [(hue - 240) / 60, 0, 1];
        }
        else {
            c = [1, 0, (360 - hue) / 60];
        }
        const max = Math.max(...c);
        const [r, g, b] = c
            .map((v) => v + (max - v) * (1 - sat))
            .map((v) => v * br)
            .map((v) => Math.round(v * 255));
        return { r, g, b, a: 1 };
    }
    function hsbToString(hsb) {
        const rgb = hsbToRGB(hsb);
        return rgbToHexString(rgb);
    }
    function render(canvas, getPixel) {
        const { width, height } = canvas;
        const context = canvas.getContext('2d');
        const imageData = context.getImageData(0, 0, width, height);
        const d = imageData.data;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = 4 * (y * width + x);
                const c = getPixel(x, y);
                for (let j = 0; j < 4; j++) {
                    d[i + j] = c[j];
                }
            }
        }
        context.putImageData(imageData, 0, 0);
    }
    function renderHue(canvas) {
        const { height } = canvas;
        render(canvas, (_, y) => {
            const hue = scale(y, 0, height, 0, 360);
            const { r, g, b } = hsbToRGB({ h: hue, s: 1, b: 1 });
            return new Uint8ClampedArray([r, g, b, 255]);
        });
    }
    function renderSB(hue, canvas) {
        const { width, height } = canvas;
        render(canvas, (x, y) => {
            const sat = scale(x, 0, width - 1, 0, 1);
            const br = scale(y, 0, height - 1, 1, 0);
            const { r, g, b } = hsbToRGB({ h: hue, s: sat, b: br });
            return new Uint8ClampedArray([r, g, b, 255]);
        });
    }
    function HSBPicker(props) {
        const context = getComponentContext();
        const store = context.getStore(hsbPickerDefaults);
        store.activeChangeHandler = props.onChange;
        const prevColor = context.prev && context.prev.props.color;
        const prevActiveColor = store.activeHSB ? hsbToString(store.activeHSB) : null;
        const didColorChange = props.color !== prevColor && props.color !== prevActiveColor;
        let activeHSB;
        if (didColorChange) {
            const rgb = parseColorWithCache(props.color);
            activeHSB = rgbToHSB(rgb);
            store.activeHSB = activeHSB;
        }
        else {
            activeHSB = store.activeHSB;
        }
        function onSBCanvasRender(canvas) {
            if (isElementHidden(canvas)) {
                return;
            }
            const hue = activeHSB.h;
            const prevHue = prevColor && rgbToHSB(parseColorWithCache(prevColor)).h;
            if (store.wasPrevHidden || hue !== prevHue) {
                renderSB(hue, canvas);
            }
            store.wasPrevHidden = false;
        }
        function onHueCanvasRender(canvas) {
            if (store.hueCanvasRendered || isElementHidden(canvas)) {
                return;
            }
            store.hueCanvasRendered = true;
            renderHue(canvas);
        }
        function createHSBSwipeHandler(getEventHSB) {
            return createSwipeHandler((startEvt, startNativeEvt) => {
                const rect = startNativeEvt.currentTarget.getBoundingClientRect();
                function onPointerMove(e) {
                    store.activeHSB = getEventHSB({ ...e, rect });
                    props.onColorPreview(hsbToString(store.activeHSB));
                    context.refresh();
                }
                function onPointerUp(e) {
                    const hsb = getEventHSB({ ...e, rect });
                    store.activeHSB = hsb;
                    props.onChange(hsbToString(hsb));
                }
                store.activeHSB = getEventHSB({ ...startEvt, rect });
                context.refresh();
                return {
                    move: onPointerMove,
                    up: onPointerUp,
                };
            });
        }
        const onSBPointerDown = createHSBSwipeHandler(({ clientX, clientY, rect }) => {
            const sat = clamp((clientX - rect.left) / rect.width, 0, 1);
            const br = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
            return { ...activeHSB, s: sat, b: br };
        });
        const onHuePointerDown = createHSBSwipeHandler(({ clientY, rect }) => {
            const hue = clamp((clientY - rect.top) / rect.height, 0, 1) * 360;
            return { ...activeHSB, h: hue };
        });
        const hueCursorStyle = {
            'background-color': hslToString({ h: activeHSB.h, s: 1, l: 0.5}),
            'left': '0%',
            'top': `${activeHSB.h / 360 * 100}%`,
        };
        const sbCursorStyle = {
            'background-color': rgbToHexString(hsbToRGB(activeHSB)),
            'left': `${activeHSB.s * 100}%`,
            'top': `${(1 - activeHSB.b) * 100}%`,
        };
        return (m$1("span", { class: "hsb-picker" },
            m$1("span", { class: "hsb-picker__sb-container", onmousedown: onSBPointerDown, onupdate: (el) => {
                    if (store.sbTouchStartHandler) {
                        el.removeEventListener('touchstart', store.sbTouchStartHandler);
                    }
                    el.addEventListener('touchstart', onSBPointerDown, { passive: true });
                    store.sbTouchStartHandler = onSBPointerDown;
                } },
                m$1("canvas", { class: "hsb-picker__sb-canvas", onrender: onSBCanvasRender }),
                m$1("span", { class: "hsb-picker__sb-cursor", style: sbCursorStyle })),
            m$1("span", { class: "hsb-picker__hue-container", onmousedown: onHuePointerDown, onupdate: (el) => {
                    if (store.hueTouchStartHandler) {
                        el.removeEventListener('touchstart', store.hueTouchStartHandler);
                    }
                    el.addEventListener('touchstart', onHuePointerDown, { passive: true });
                    store.hueTouchStartHandler = onHuePointerDown;
                } },
                m$1("canvas", { class: "hsb-picker__hue-canvas", onrender: onHueCanvasRender }),
                m$1("span", { class: "hsb-picker__hue-cursor", style: hueCursorStyle }))));
    }

    function isValidColor(color) {
        return Boolean(parseColorWithCache(color));
    }
    const colorPickerFocuses = new WeakMap();
    function focusColorPicker(node) {
        const focus = colorPickerFocuses.get(node);
        focus();
    }
    function ColorPicker(props) {
        const context = getComponentContext();
        context.onRender((node) => colorPickerFocuses.set(node, focus));
        const store = context.store;
        const isColorValid = isValidColor(props.color);
        function onColorPreview(previewColor) {
            store.previewNode.style.backgroundColor = previewColor;
            store.textBoxNode.value = previewColor;
            store.textBoxNode.blur();
        }
        function onColorChange(rawValue) {
            const value = rawValue.trim();
            if (isValidColor(value)) {
                props.onChange(value);
            }
            else {
                props.onChange(props.color);
            }
        }
        function focus() {
            if (store.isFocused) {
                return;
            }
            store.isFocused = true;
            context.refresh();
            window.addEventListener('mousedown', onOuterClick, { passive: true });
        }
        function blur() {
            if (!store.isFocused) {
                return;
            }
            window.removeEventListener('mousedown', onOuterClick);
            store.isFocused = false;
            context.refresh();
        }
        function toggleFocus() {
            if (store.isFocused) {
                blur();
            }
            else {
                focus();
            }
        }
        function onOuterClick(e) {
            if (!e.composedPath().some((el) => el === context.node)) {
                blur();
            }
        }
        const textBox = (m$1(TextBox, { class: "color-picker__input", onrender: (el) => {
                store.textBoxNode = el;
                store.textBoxNode.value = isColorValid ? props.color : '';
            }, onkeypress: (e) => {
                const input = e.target;
                if (e.key === 'Enter') {
                    const { value } = input;
                    onColorChange(value);
                    blur();
                    onColorPreview(value);
                }
            }, onfocus: focus }));
        const previewElement = (m$1("span", { class: "color-picker__preview", onclick: toggleFocus, onrender: (el) => {
                store.previewNode = el;
                el.style.backgroundColor = isColorValid ? props.color : 'transparent';
            } }));
        const resetButton = props.canReset ? (m$1("span", { role: "button", class: "color-picker__reset", onclick: () => {
                props.onReset();
                blur();
            } })) : null;
        const textBoxLine = (m$1("span", { class: "color-picker__textbox-line" },
            textBox,
            previewElement,
            resetButton));
        const hsbLine = isColorValid ? (m$1("span", { class: "color-picker__hsb-line" },
            m$1(HSBPicker, { color: props.color, onChange: onColorChange, onColorPreview: onColorPreview }))) : null;
        return (m$1("span", { class: ['color-picker', store.isFocused && 'color-picker--focused', props.class] },
            m$1("span", { class: "color-picker__wrapper" },
                textBoxLine,
                hsbLine)));
    }
    var ColorPicker$1 = Object.assign(ColorPicker, { focus: focusColorPicker });

    function DropDown(props) {
        const context = getComponentContext();
        const store = context.store;
        if (context.prev) {
            const currOptions = props.options.map((o) => o.id);
            const prevOptions = context.prev.props.options.map((o) => o.id);
            if (currOptions.length !== prevOptions.length || currOptions.some((o, i) => o !== prevOptions[i])) {
                store.isOpen = false;
            }
        }
        function saveListNode(el) {
            store.listNode = el;
        }
        function saveSelectedNode(el) {
            store.selectedNode = el;
        }
        function onSelectedClick() {
            store.isOpen = !store.isOpen;
            context.refresh();
            if (store.isOpen) {
                const onOuterClick = (e) => {
                    window.removeEventListener('mousedown', onOuterClick);
                    const listRect = store.listNode.getBoundingClientRect();
                    const ex = e.clientX;
                    const ey = e.clientY;
                    if (ex < listRect.left ||
                        ex > listRect.right ||
                        ey < listRect.top ||
                        ey > listRect.bottom) {
                        store.isOpen = false;
                        context.refresh();
                    }
                };
                window.addEventListener('mousedown', onOuterClick, { passive: true });
            }
        }
        function createListItem(value) {
            return (m$1("span", { class: {
                    'dropdown__list__item': true,
                    'dropdown__list__item--selected': value.id === props.selected,
                    [props.class]: Boolean(props.class),
                }, onclick: () => {
                    store.isOpen = false;
                    context.refresh();
                    props.onChange(value.id);
                } }, value.content));
        }
        const selectedContent = props.options.find((value) => value.id === props.selected).content;
        return (m$1("span", { class: {
                'dropdown': true,
                'dropdown--open': store.isOpen,
                [props.class]: Boolean(props.class),
            } },
            m$1("span", { class: "dropdown__list", oncreate: saveListNode }, props.options
                .slice()
                .sort((a, b) => a.id === props.selected ? -1 : b.id === props.selected ? 1 : 0)
                .map(createListItem)),
            m$1("span", { class: "dropdown__selected", oncreate: saveSelectedNode, onclick: onSelectedClick },
                m$1("span", { class: "dropdown__selected__text" }, selectedContent))));
    }

    function ColorDropDown(props) {
        const context = getComponentContext();
        const store = context.store;
        const labels = {
            DEFAULT: 'Default',
            AUTO: 'Auto',
            CUSTOM: 'Custom',
        };
        const dropDownOptions = [
            props.hasDefaultOption ? { id: 'default', content: labels.DEFAULT } : null,
            props.hasAutoOption ? { id: 'auto', content: labels.AUTO } : null,
            { id: 'custom', content: labels.CUSTOM },
        ].filter((v) => v);
        const selectedDropDownValue = (props.value === '' ? 'default' :
            props.value === 'auto' ? 'auto' :
                'custom');
        function onDropDownChange(value) {
            const result = {
                default: '',
                auto: 'auto',
                custom: props.colorSuggestion,
            }[value];
            props.onChange(result);
        }
        const isPickerVisible = Boolean(parseColorWithCache(props.value));
        const prevValue = context.prev ? context.prev.props.value : null;
        const shouldFocusOnPicker = ((props.value !== '' && props.value !== 'auto') &&
            prevValue != null &&
            (prevValue === '' || prevValue === 'auto'));
        function onRootRender(root) {
            if (shouldFocusOnPicker) {
                const pickerNode = root.querySelector('.color-dropdown__picker');
                ColorPicker$1.focus(pickerNode);
            }
        }
        return (m$1("span", { class: {
                'color-dropdown': true,
                'color-dropdown--open': store.isOpen,
                [props.class]: Boolean(props.class),
            }, onrender: onRootRender },
            m$1(DropDown, { class: "color-dropdown__options", options: dropDownOptions, selected: selectedDropDownValue, onChange: onDropDownChange }),
            m$1(ColorPicker$1, { class: {
                    'color-dropdown__picker': true,
                    'color-dropdown__picker--hidden': !isPickerVisible,
                }, color: props.value, onChange: props.onChange, canReset: true, onReset: props.onReset })));
    }

    const DEFAULT_OVERLAY_KEY = Symbol();
    const overlayNodes = new Map();
    const clickListeners = new WeakMap();
    function getOverlayDOMNode(key) {
        if (key == null) {
            key = DEFAULT_OVERLAY_KEY;
        }
        if (!overlayNodes.has(key)) {
            const node = document.createElement('div');
            node.classList.add('overlay');
            node.addEventListener('click', (e) => {
                if (clickListeners.has(node) && e.currentTarget === node) {
                    const listener = clickListeners.get(node);
                    listener();
                }
            }, { passive: true });
            overlayNodes.set(key, node);
        }
        return overlayNodes.get(key);
    }
    function Overlay(props) {
        return getOverlayDOMNode(props.key);
    }
    function Portal(props, ...content) {
        const context = getComponentContext();
        context.onRender(() => {
            const node = getOverlayDOMNode(props.key);
            if (props.onOuterClick) {
                clickListeners.set(node, props.onOuterClick);
            }
            else {
                clickListeners.delete(node);
            }
            render$1(node, content);
        });
        context.onRemove(() => {
            const container = getOverlayDOMNode(props.key);
            render$1(container, null);
        });
        return context.leave();
    }
    var Overlay$1 = Object.assign(Overlay, { Portal });

    function MessageBox(props) {
        return (m$1(Overlay$1.Portal, { key: props.portalKey, onOuterClick: props.onCancel },
            m$1("div", { class: "message-box" },
                m$1("label", { class: "message-box__caption" }, props.caption),
                m$1("div", { class: "message-box__buttons" },
                    m$1(Button, { class: "message-box__button message-box__button-ok", onclick: props.onOK }, "OK"),
                    props.hideCancel ? null :
                        m$1(Button, { class: "message-box__button message-box__button-cancel", onclick: props.onCancel }, "Cancel")))));
    }

    function MultiSwitch(props, ...children) {
        return (m$1("span", { class: ['multi-switch', props.class] },
            m$1("span", { class: "multi-switch__highlight", style: {
                    'left': `${props.options.indexOf(props.value) / props.options.length * 100}%`,
                    'width': `${1 / props.options.length * 100}%`,
                } }),
            props.options.map((option) => (m$1("span", { class: {
                    'multi-switch__option': true,
                    'multi-switch__option--selected': option === props.value,
                }, onclick: () => option !== props.value && props.onChange(option) }, option))),
            ...children));
    }

    function ResetButton$1(props, ...content) {
        return (m$1(Button, { class: ['nav-button', props.class], onclick: props.onClick },
            m$1("span", { class: "nav-button__content" }, ...content)));
    }

    function ResetButton(props, ...content) {
        return (m$1(Button, { class: "reset-button", onclick: props.onClick },
            m$1("span", { class: "reset-button__content" },
                m$1("span", { class: "reset-button__icon" }),
                ...content)));
    }

    function VirtualScroll(props) {
        if (props.items.length === 0) {
            return props.root;
        }
        const { store } = getComponentContext();
        function renderContent(root, scrollToIndex) {
            if (root.clientWidth === 0) {
                return;
            }
            if (store.itemHeight == null) {
                const tempItem = {
                    ...props.items[0],
                    props: {
                        ...props.items[0].props,
                        oncreate: null,
                        onupdate: null,
                        onrender: null,
                    },
                };
                const tempNode = render$1(root, tempItem).firstElementChild;
                store.itemHeight = tempNode.getBoundingClientRect().height;
            }
            const { itemHeight } = store;
            const wrapper = render$1(root, (m$1("div", { style: {
                    'flex': 'none',
                    'height': `${props.items.length * itemHeight}px`,
                    'overflow': 'hidden',
                    'position': 'relative',
                } }))).firstElementChild;
            if (scrollToIndex >= 0) {
                root.scrollTop = scrollToIndex * itemHeight;
            }
            const containerHeight = document.documentElement.clientHeight - root.getBoundingClientRect().top; // Use this height as a fix for animated height
            // Prevent removing focused element
            let focusedIndex = -1;
            if (document.activeElement) {
                let current = document.activeElement;
                while (current && current.parentElement !== wrapper) {
                    current = current.parentElement;
                }
                if (current) {
                    focusedIndex = store.nodesIndices.get(current);
                }
            }
            store.nodesIndices = store.nodesIndices || new WeakMap();
            const saveNodeIndex = (node, index) => store.nodesIndices.set(node, index);
            const items = props.items
                .map((item, index) => {
                return { item, index };
            })
                .filter(({ index }) => {
                const eTop = index * itemHeight;
                const eBottom = (index + 1) * itemHeight;
                const rTop = root.scrollTop;
                const rBottom = root.scrollTop + containerHeight;
                const isTopBoundVisible = eTop >= rTop && eTop <= rBottom;
                const isBottomBoundVisible = eBottom >= rTop && eBottom <= rBottom;
                return isTopBoundVisible || isBottomBoundVisible || focusedIndex === index;
            })
                .map(({ item, index }) => (m$1("div", { key: index, onrender: (node) => saveNodeIndex(node, index), style: {
                    'left': '0',
                    'position': 'absolute',
                    'top': `${index * itemHeight}px`,
                    'width': '100%',
                } }, item)));
            render$1(wrapper, items);
        }
        let rootNode;
        let prevScrollTop;
        const rootDidMount = props.root.props.oncreate;
        const rootDidUpdate = props.root.props.onupdate;
        const rootDidRender = props.root.props.onrender;
        return {
            ...props.root,
            props: {
                ...props.root.props,
                oncreate: rootDidMount,
                onupdate: rootDidUpdate,
                onrender: (node) => {
                    rootNode = node;
                    rootDidRender && rootDidRender(rootNode);
                    // TODO: remove type cast after dependency update
                    renderContent(rootNode, isNaN(props.scrollToIndex) ? -1 : props.scrollToIndex);
                },
                onscroll: () => {
                    if (rootNode.scrollTop === prevScrollTop) {
                        return;
                    }
                    prevScrollTop = rootNode.scrollTop;
                    renderContent(rootNode, -1);
                },
            },
            children: [],
        };
    }

    function Select(props) {
        const { state, setState } = useState({ isExpanded: false, focusedIndex: null });
        const values = Object.keys(props.options);
        const { store } = getComponentContext();
        const valueNodes = store.valueNodes || (store.valueNodes = new Map());
        const nodesValues = store.nodesValues || (store.nodesValues = new WeakMap());
        function onRender(node) {
            store.rootNode = node;
        }
        function onOuterClick(e) {
            const r = store.rootNode.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
                window.removeEventListener('click', onOuterClick);
                collapseList();
            }
        }
        function onTextInput(e) {
            const text = e.target
                .value
                .toLowerCase()
                .trim();
            expandList();
            values.some((value) => {
                if (value.toLowerCase().indexOf(text) === 0) {
                    scrollToValue(value);
                    return true;
                }
            });
        }
        function onKeyPress(e) {
            const input = e.target;
            if (e.key === 'Enter') {
                const value = input.value;
                input.blur();
                collapseList();
                props.onChange(value);
            }
        }
        function scrollToValue(value) {
            setState({ focusedIndex: values.indexOf(value) });
        }
        function onExpandClick() {
            if (state.isExpanded) {
                collapseList();
            }
            else {
                expandList();
            }
        }
        function expandList() {
            setState({ isExpanded: true });
            scrollToValue(props.value);
            window.addEventListener('click', onOuterClick, { passive: true });
        }
        function collapseList() {
            setState({ isExpanded: false });
        }
        function onSelectOption(e) {
            let current = e.target;
            while (current && !nodesValues.has(current)) {
                current = current.parentElement;
            }
            if (current) {
                const value = nodesValues.get(current);
                props.onChange(value);
            }
            collapseList();
        }
        function saveValueNode(value, domNode) {
            valueNodes.set(value, domNode);
            nodesValues.set(domNode, value);
        }
        function removeValueNode(value) {
            const el = valueNodes.get(value);
            valueNodes.delete(value);
            nodesValues.delete(el);
        }
        return (m$1("span", { class: [
                'select',
                state.isExpanded && 'select--expanded',
                props.class,
            ], onrender: onRender },
            m$1("span", { class: "select__line" },
                m$1(TextBox, { class: "select__textbox", value: props.value, oninput: onTextInput, onkeypress: onKeyPress }),
                m$1(Button, { class: "select__expand", onclick: onExpandClick },
                    m$1("span", { class: "select__expand__icon" }))),
            m$1(VirtualScroll, { root: m$1("span", { class: {
                        'select__list': true,
                        'select__list--expanded': state.isExpanded,
                        'select__list--short': Object.keys(props.options).length <= 7,
                    }, onclick: onSelectOption }), items: Object.entries(props.options).map(([value, content]) => (m$1("span", { class: "select__option", data: value, onrender: (domNode) => saveValueNode(value, domNode), onremove: () => removeValueNode(value) }, content))), scrollToIndex: state.focusedIndex })));
    }
    var Select$1 = withState(Select);

    /**
     * Displays a shortcut and navigates
     * to Chrome Commands page on click.
     */
    function ShortcutLink(props) {
        const shortcut = props.shortcuts[props.commandName];
        const shortcutMessage = props.textTemplate(shortcut);
        const cls = mergeClass('shortcut', [shortcut ? 'shortcut--set' : null, props.class]);
        function onClick(e) {
            e.preventDefault();
            if (isEdge) {
                chrome.tabs.create({
                    url: `edge://extensions/shortcuts`,
                    active: true,
                });
                return;
            }
            chrome.tabs.create({
                url: `chrome://extensions/configureCommands#command-${chrome.runtime.id}-${props.commandName}`,
                active: true,
            });
        }
        function onRender(node) {
            node.textContent = shortcutMessage;
        }
        return (m$1("a", { class: cls, href: "#", onclick: onClick, oncreate: onRender }));
    }

    function throttle(callback) {
        let pending = false;
        let frameId = null;
        let lastArgs;
        const throttled = ((...args) => {
            lastArgs = args;
            if (frameId) {
                pending = true;
            }
            else {
                callback(...lastArgs);
                frameId = requestAnimationFrame(() => {
                    frameId = null;
                    if (pending) {
                        callback(...lastArgs);
                        pending = false;
                    }
                });
            }
        });
        const cancel = () => {
            // TODO: resolve cast once types are updated
            cancelAnimationFrame(frameId);
            pending = false;
            frameId = null;
        };
        return Object.assign(throttled, { cancel });
    }

    function stickToStep(x, step) {
        const s = Math.round(x / step) * step;
        const exp = Math.floor(Math.log10(step));
        if (exp >= 0) {
            const m = 10 ** exp;
            return Math.round(s / m) * m;
        }
        const m = 10 ** -exp;
        return Math.round(s * m) / m;
    }
    function Slider(props) {
        const context = getComponentContext();
        const store = context.store;
        store.activeProps = props;
        function onRootCreate(rootNode) {
            rootNode.addEventListener('touchstart', onPointerDown, { passive: true });
            rootNode.addEventListener('wheel', onWheel, { passive: false });
        }
        function saveTrackNode(el) {
            store.trackNode = el;
        }
        function getTrackNode() {
            return store.trackNode;
        }
        function saveThumbNode(el) {
            store.thumbNode = el;
        }
        function getThumbNode() {
            return store.thumbNode;
        }
        function onPointerDown(startEvt) {
            if (store.isActive) {
                return;
            }
            const { getClientX, pointerMoveEvent, pointerUpEvent, } = (() => {
                const isTouchEvent = typeof TouchEvent !== 'undefined' &&
                    startEvt instanceof TouchEvent;
                const touchId = isTouchEvent
                    ? startEvt.changedTouches[0].identifier
                    : null;
                function getTouch(e) {
                    const find = (touches) => Array.from(touches).find((t) => t.identifier === touchId);
                    return find(e.changedTouches) || find(e.touches);
                }
                function getClientX(e) {
                    const { clientX } = isTouchEvent
                        ? getTouch(e)
                        : e;
                    return clientX;
                }
                const pointerMoveEvent = isTouchEvent ? 'touchmove' : 'mousemove';
                const pointerUpEvent = isTouchEvent ? 'touchend' : 'mouseup';
                return { getClientX, pointerMoveEvent, pointerUpEvent };
            })();
            const dx = (() => {
                const thumbRect = getThumbNode().getBoundingClientRect();
                const startClientX = getClientX(startEvt);
                const isThumbPressed = startClientX >= thumbRect.left && startClientX <= thumbRect.right;
                return isThumbPressed ? (thumbRect.left + thumbRect.width / 2 - startClientX) : 0;
            })();
            function getEventValue(e) {
                const { min, max } = store.activeProps;
                const clientX = getClientX(e);
                const rect = getTrackNode().getBoundingClientRect();
                const scaled = scale(clientX + dx, rect.left, rect.right, min, max);
                const clamped = clamp(scaled, min, max);
                return clamped;
            }
            function onPointerMove(e) {
                const value = getEventValue(e);
                store.activeValue = value;
                context.refresh();
                const { onPreview } = store.activeProps;
                onPreview === null || onPreview === void 0 ? void 0 : onPreview(value);
            }
            function onPointerUp(e) {
                unsubscribe();
                const value = getEventValue(e);
                store.isActive = false;
                context.refresh();
                store.activeValue = null;
                const { onChange, step } = store.activeProps;
                onChange(stickToStep(value, step));
            }
            function onKeyPress(e) {
                if (e.key === 'Escape') {
                    unsubscribe();
                    store.isActive = false;
                    store.activeValue = null;
                    context.refresh();
                }
            }
            function subscribe() {
                window.addEventListener(pointerMoveEvent, onPointerMove, { passive: true });
                window.addEventListener(pointerUpEvent, onPointerUp, { passive: true });
                window.addEventListener('keypress', onKeyPress, { passive: true });
            }
            function unsubscribe() {
                window.removeEventListener(pointerMoveEvent, onPointerMove);
                window.removeEventListener(pointerUpEvent, onPointerUp);
                window.removeEventListener('keypress', onKeyPress);
            }
            subscribe();
            store.isActive = true;
            store.activeValue = getEventValue(startEvt);
            context.refresh();
        }
        function getValue() {
            return store.activeValue == null ? props.value : store.activeValue;
        }
        const percent = scale(getValue(), props.min, props.max, 0, 100);
        const thumbPositionStyleValue = `${percent}%`;
        const shouldFlipText = percent > 75;
        const formattedValue = props.formatValue(stickToStep(getValue(), props.step));
        function scaleWheelDelta(delta) {
            return scale(delta, 0, -1e3, 0, props.max - props.min);
        }
        const refreshOnWheel = throttle(() => {
            store.activeValue = stickToStep(store.wheelValue, props.step);
            store.wheelTimeoutId = setTimeout(() => {
                if (store.activeValue != null) {
                    const { onChange } = store.activeProps;
                    onChange(store.activeValue);
                }
                store.isActive = false;
                store.activeValue = null;
                store.wheelValue = null;
            }, 400);
            context.refresh();
        });
        function onWheel(event) {
            if (store.wheelValue == null) {
                store.wheelValue = getValue();
            }
            store.isActive = true;
            clearTimeout(store.wheelTimeoutId);
            event.preventDefault();
            const accumulatedValue = store.wheelValue + scaleWheelDelta(event.deltaY);
            store.wheelValue = clamp(accumulatedValue, props.min, props.max);
            refreshOnWheel();
        }
        return (m$1("span", { class: { 'slider': true, 'slider--active': store.isActive }, oncreate: onRootCreate, onmousedown: onPointerDown },
            m$1("span", { class: "slider__track", oncreate: saveTrackNode },
                m$1("span", { class: "slider__track__fill", style: { width: thumbPositionStyleValue } })),
            m$1("span", { class: "slider__thumb-wrapper" },
                m$1("span", { class: "slider__thumb", oncreate: saveThumbNode, style: { left: thumbPositionStyleValue } },
                    m$1("span", { class: {
                            'slider__thumb__value': true,
                            'slider__thumb__value--flip': shouldFlipText,
                        } }, formattedValue))),
            m$1("span", { class: "slider__value" }, formattedValue)));
    }

    function Tab({ isActive }, ...children) {
        const tabCls = {
            'tab-panel__tab': true,
            'tab-panel__tab--active': isActive,
        };
        return (m$1("div", { class: tabCls }, children));
    }

    function TabPanel(props) {
        const tabsNames = Object.keys(props.tabs);
        function isActiveTab(name, index) {
            return (name == null
                ? index === 0
                : name === props.activeTab);
        }
        const buttons = tabsNames.map((name, i) => {
            const btnCls = {
                'tab-panel__button': true,
                'tab-panel__button--active': isActiveTab(name, i),
            };
            return (m$1(Button, { class: btnCls, onclick: () => props.onSwitchTab(name) }, props.tabLabels[name]));
        });
        const tabs = tabsNames.map((name, i) => (m$1(Tab, { isActive: isActiveTab(name, i) }, props.tabs[name])));
        return (m$1("div", { class: "tab-panel" },
            m$1("div", { class: "tab-panel__buttons" }, buttons),
            m$1("div", { class: "tab-panel__tabs" }, tabs)));
    }

    function TextList(props) {
        const context = getComponentContext();
        context.store.indices = context.store.indices || new WeakMap();
        function onTextChange(e) {
            const index = context.store.indices.get(e.target);
            const values = props.values.slice();
            const value = e.target.value.trim();
            if (values.includes(value)) {
                return;
            }
            if (!value) {
                values.splice(index, 1);
            }
            else if (index === values.length) {
                values.push(value);
            }
            else {
                values.splice(index, 1, value);
            }
            props.onChange(values);
        }
        function createTextBox(text, index) {
            const saveIndex = (node) => context.store.indices.set(node, index);
            return (m$1(TextBox, { class: "text-list__textbox", value: text, onrender: saveIndex, placeholder: props.placeholder }));
        }
        let shouldFocus = false;
        const node = context.node;
        const prevProps = context.prev ? context.prev.props : null;
        if (node && props.isFocused && (!prevProps ||
            !prevProps.isFocused ||
            prevProps.values.length < props.values.length)) {
            focusLastNode();
        }
        function didMount(node) {
            context.store.node = node;
            if (props.isFocused) {
                focusLastNode();
            }
        }
        function focusLastNode() {
            const node = context.store.node;
            shouldFocus = true;
            requestAnimationFrame(() => {
                const inputs = node.querySelectorAll('.text-list__textbox');
                const last = inputs.item(inputs.length - 1);
                last.focus();
            });
        }
        return (m$1(VirtualScroll, { root: (m$1("div", { class: ['text-list', props.class], onchange: onTextChange, oncreate: didMount })), items: props.values
                .map(createTextBox)
                .concat(createTextBox('', props.values.length)), scrollToIndex: shouldFocus ? props.values.length : -1 }));
    }

    function parseTime($time) {
        const parts = $time.split(':').slice(0, 2);
        const lowercased = $time.trim().toLowerCase();
        const isAM = lowercased.endsWith('am') || lowercased.endsWith('a.m.');
        const isPM = lowercased.endsWith('pm') || lowercased.endsWith('p.m.');
        let hours = parts.length > 0 ? parseInt(parts[0]) : 0;
        if (isNaN(hours) || hours > 23) {
            hours = 0;
        }
        if (isAM && hours === 12) {
            hours = 0;
        }
        if (isPM && hours < 12) {
            hours += 12;
        }
        let minutes = parts.length > 1 ? parseInt(parts[1]) : 0;
        if (isNaN(minutes) || minutes > 59) {
            minutes = 0;
        }
        return [hours, minutes];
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

    function toLong24HTime($time) {
        const [hours, minutes] = parseTime($time);
        const hh = `${hours < 10 ? '0' : ''}${hours}`;
        const mm = `${minutes < 10 ? '0' : ''}${minutes}`;
        return `${hh}:${mm}`;
    }
    function to24HTime($time) {
        const [hours, minutes] = parseTime($time);
        const mm = `${minutes < 10 ? '0' : ''}${minutes}`;
        return `${hours}:${mm}`;
    }
    function TimeRangePicker(props) {
        function onStartTimeChange($startTime) {
            props.onChange([to24HTime($startTime), props.endTime]);
        }
        function onEndTimeChange($endTime) {
            props.onChange([props.startTime, to24HTime($endTime)]);
        }
        function setStartTime(node) {
            node.value = toLong24HTime(props.startTime);
        }
        function setEndTime(node) {
            node.value = toLong24HTime(props.endTime);
        }
        return (m$1("span", { class: "time-range-picker" },
            m$1(TextBox, { class: "time-range-picker__input time-range-picker__input--start", type: "time", placeholder: "18:00", onrender: setStartTime, onchange: (e) => onStartTimeChange(e.target.value), onkeypress: (e) => {
                    if (e.key === 'Enter') {
                        const input = e.target;
                        input.blur();
                        onStartTimeChange(input.value);
                    }
                } }),
            m$1(TextBox, { class: "time-range-picker__input time-range-picker__input--end", type: "time", placeholder: "09:00", onrender: setEndTime, onchange: (e) => onEndTimeChange(e.target.value), onkeypress: (e) => {
                    if (e.key === 'Enter') {
                        const input = e.target;
                        input.blur();
                        onEndTimeChange(input.value);
                    }
                } })));
    }

    function Toggle(props) {
        const { checked, onChange } = props;
        const cls = [
            'toggle',
            checked ? 'toggle--checked' : null,
            props.class,
        ];
        const clsOn = {
            'toggle__btn': true,
            'toggle__on': true,
            'toggle__btn--active': checked,
        };
        const clsOff = {
            'toggle__btn': true,
            'toggle__off': true,
            'toggle__btn--active': !checked,
        };
        return (m$1("span", { class: cls },
            m$1("span", { class: clsOn, onclick: onChange ? () => !checked && onChange(true) : undefined }, props.labelOn),
            m$1("span", { class: clsOff, onclick: onChange ? () => checked && onChange(false) : undefined }, props.labelOff)));
    }

    function Track(props) {
        const valueStyle = { 'width': `${props.value * 100}%` };
        const isClickable = Boolean(props.onChange);
        function onMouseDown(e) {
            const targetNode = e.currentTarget;
            const valueNode = targetNode.firstElementChild;
            targetNode.classList.add('track--active');
            function getValue(clientX) {
                const rect = targetNode.getBoundingClientRect();
                return (clientX - rect.left) / rect.width;
            }
            function setWidth(value) {
                valueNode.style.width = `${value * 100}%`;
            }
            function onMouseMove(e) {
                const value = getValue(e.clientX);
                setWidth(value);
            }
            function onMouseUp(e) {
                const value = getValue(e.clientX);
                props.onChange(value);
                cleanup();
            }
            function onKeyPress(e) {
                if (e.key === 'Escape') {
                    setWidth(props.value);
                    cleanup();
                }
            }
            function cleanup() {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
                window.removeEventListener('keypress', onKeyPress);
                targetNode.classList.remove('track--active');
            }
            window.addEventListener('mousemove', onMouseMove, { passive: true });
            window.addEventListener('mouseup', onMouseUp, { passive: true });
            window.addEventListener('keypress', onKeyPress, { passive: true });
            const value = getValue(e.clientX);
            setWidth(value);
        }
        return (m$1("span", { class: {
                'track': true,
                'track--clickable': Boolean(props.onChange),
            }, onmousedown: isClickable ? onMouseDown : undefined },
            m$1("span", { class: "track__value", style: valueStyle }),
            m$1("label", { class: "track__label" }, props.label)));
    }

    function UpDown(props) {
        const buttonDownCls = {
            'updown__button': true,
            'updown__button--disabled': props.value === props.min,
        };
        const buttonUpCls = {
            'updown__button': true,
            'updown__button--disabled': props.value === props.max,
        };
        function normalize(x) {
            const s = Math.round(x / props.step) * props.step;
            const exp = Math.floor(Math.log10(props.step));
            if (exp >= 0) {
                const m = 10 ** exp;
                return Math.round(s / m) * m;
            }
            const m = 10 ** -exp;
            return Math.round(s * m) / m;
        }
        function clamp(x) {
            return Math.max(props.min, Math.min(props.max, x));
        }
        function onButtonDownClick() {
            props.onChange(clamp(normalize(props.value - props.step)));
        }
        function onButtonUpClick() {
            props.onChange(clamp(normalize(props.value + props.step)));
        }
        function onTrackValueChange(trackValue) {
            props.onChange(clamp(normalize(trackValue * (props.max - props.min) + props.min)));
        }
        const trackValue = (props.value - props.min) / (props.max - props.min);
        const valueText = (props.value === props.default
            ? getLocalMessage('off').toLocaleLowerCase()
            : props.value > props.default
                ? `+${normalize(props.value - props.default)}`
                : `-${normalize(props.default - props.value)}`);
        return (m$1("div", { class: "updown" },
            m$1("div", { class: "updown__line" },
                m$1(Button, { class: buttonDownCls, onclick: onButtonDownClick },
                    m$1("span", { class: "updown__icon updown__icon-down" })),
                m$1(Track, { value: trackValue, label: props.name, onChange: onTrackValueChange }),
                m$1(Button, { class: buttonUpCls, onclick: onButtonUpClick },
                    m$1("span", { class: "updown__icon updown__icon-up" }))),
            m$1("label", { class: "updown__value-text" }, valueText)));
    }

    var AutomationMode;
    (function (AutomationMode) {
        AutomationMode["NONE"] = "";
        AutomationMode["TIME"] = "time";
        AutomationMode["SYSTEM"] = "system";
        AutomationMode["LOCATION"] = "location";
    })(AutomationMode || (AutomationMode = {}));

    function KeyboardIcon() {
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("rect", { fill: "none", stroke: "var(--icon-color, currentColor)", "stroke-width": "1", x: "2", y: "4", width: "12", height: "8" }),
            m$1("g", { stroke: "var(--icon-color, currentColor)", "stroke-width": "1" },
                m$1("line", { x1: "4", y1: "10", x2: "12", y2: "10" }),
                m$1("line", { x1: "4", y1: "6", x2: "6", y2: "6" }),
                m$1("line", { x1: "7", y1: "6", x2: "9", y2: "6" }),
                m$1("line", { x1: "10", y1: "6", x2: "12", y2: "6" }),
                m$1("line", { x1: "5.5", y1: "8", x2: "7.5", y2: "8" }),
                m$1("line", { x1: "8.5", y1: "8", x2: "10.5", y2: "8" }))));
    }

    function SettingsIcon(props) {
        var _a;
        return (m$1("svg", { viewBox: "0 0 16 16", class: props.class },
            m$1("defs", null,
                m$1("path", { id: "cog", d: "M-1.25,-6.5 h2.5 l1,3 h-4.5 z" })),
            m$1("g", { transform: "translate(8 8)", fill: (_a = props.color) !== null && _a !== void 0 ? _a : 'currentColor' },
                m$1("path", { d: "M0,-5 a5,5 0 0 1 0,10 a5,5 0 0 1 0,-10 z M0,-3 a3,3 0 0 0 0,6 a3,3 0 0 0 0,-6 z" }),
                m$1("use", { href: "#cog" }),
                m$1("use", { href: "#cog", transform: "rotate(60)" }),
                m$1("use", { href: "#cog", transform: "rotate(120)" }),
                m$1("use", { href: "#cog", transform: "rotate(180)" }),
                m$1("use", { href: "#cog", transform: "rotate(240)" }),
                m$1("use", { href: "#cog", transform: "rotate(300)" }))));
    }

    function SunMoonIcon({ date, latitude, longitude }) {
        if (latitude == null || longitude == null) {
            // question mark icon
            return (m$1("svg", { viewBox: "0 0 16 16" },
                m$1("text", { fill: "white", "font-size": "16", "font-weight": "bold", "text-anchor": "middle", x: "8", y: "14" }, "?")));
        }
        if (isNightAtLocation(latitude, longitude, date)) {
            // moon icon
            return (m$1("svg", { viewBox: "0 0 16 16" },
                m$1("path", { fill: "white", stroke: "none", d: "M 6 3 Q 10 8 6 13 Q 12 13 12 8 Q 12 3 6 3" })));
        }
        // sun icon
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("circle", { fill: "white", stroke: "none", cx: "8", cy: "8", r: "3" }),
            m$1("g", { fill: "none", stroke: "white", "stroke-linecap": "round", "stroke-width": "1.5" }, ...(Array.from({ length: 8 }).map((_, i) => {
                const cx = 8;
                const cy = 8;
                const angle = i * Math.PI / 4 + Math.PI / 8;
                const pt = [5, 6].map((l) => [
                    cx + l * Math.cos(angle),
                    cy + l * Math.sin(angle),
                ]);
                return (m$1("line", { x1: pt[0][0], y1: pt[0][1], x2: pt[1][0], y2: pt[1][1] }));
            })))));
    }

    function SystemIcon() {
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("path", { fill: "white", stroke: "none", d: "M3,3 h10 v7 h-3 v2 h1 v1 h-6 v-1 h1 v-2 h-3 z M4.5,4.5 v4 h7 v-4 z" })));
    }

    function WatchIcon(props) {
        const { hours, minutes, color = 'white' } = props;
        const cx = 8;
        const cy = 8.5;
        const lenHour = 3;
        const lenMinute = 4;
        const clockR = 5.5;
        const btnSize = 2;
        const btnPad = 1.5;
        const ah = ((hours > 11 ? hours - 12 : hours) + minutes / 60) / 12 * Math.PI * 2;
        const am = minutes / 60 * Math.PI * 2;
        const hx = cx + lenHour * Math.sin(ah);
        const hy = cy - lenHour * Math.cos(ah);
        const mx = cx + lenMinute * Math.sin(am);
        const my = cy - lenMinute * Math.cos(am);
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("circle", { fill: "none", stroke: color, "stroke-width": "1.5", cx: cx, cy: cy, r: clockR }),
            m$1("line", { stroke: color, "stroke-width": "1.5", x1: cx, y1: cy, x2: hx, y2: hy }),
            m$1("line", { stroke: color, "stroke-width": "1.5", opacity: "0.67", x1: cx, y1: cy, x2: mx, y2: my }),
            [30, -30].map((angle) => {
                return (m$1("path", { fill: color, transform: `rotate(${angle})`, "transform-origin": `${cx} ${cy}`, d: `M${cx - btnSize},${cy - clockR - btnPad} a${btnSize},${btnSize} 0 0 1 ${2 * btnSize},0 z` }));
            })));
    }

    function AppSwitch(props) {
        const isOn = props.data.settings.enabled === true && !props.data.settings.automation.enabled;
        const isOff = props.data.settings.enabled === false && !props.data.settings.automation.enabled;
        const isAutomation = props.data.settings.automation.enabled;
        const isTimeAutomation = props.data.settings.automation.mode === AutomationMode.TIME;
        const isLocationAutomation = props.data.settings.automation.mode === AutomationMode.LOCATION;
        const now = new Date();
        // TODO: Replace messages with some IDs.
        const values = [
            getLocalMessage('on'),
            'Auto',
            getLocalMessage('off'),
        ];
        const value = isOn ? values[0] : isOff ? values[2] : values[1];
        function onSwitchChange(v) {
            const index = values.indexOf(v);
            if (index === 0) {
                props.actions.changeSettings({
                    enabled: true,
                    automation: { ...props.data.settings.automation, ...{ enabled: false } },
                });
            }
            else if (index === 2) {
                props.actions.changeSettings({
                    enabled: false,
                    automation: { ...props.data.settings.automation, ...{ enabled: false } },
                });
            }
            else if (index === 1) {
                props.actions.changeSettings({
                    automation: { ...props.data.settings.automation, ...{ mode: AutomationMode.SYSTEM, enabled: true } },
                });
            }
        }
        const descriptionText = isOn ?
            'Extension is enabled' :
            isOff ?
                'Extension is disabled' :
                isTimeAutomation ?
                    'Switches according to specified time' :
                    isLocationAutomation ?
                        'Switched according to location' :
                        'Switches according to system dark mode';
        const description = (m$1("span", { class: {
                'app-switch__description': true,
                'app-switch__description--on': props.data.isEnabled,
                'app-switch__description--off': !props.data.isEnabled,
            } }, descriptionText));
        return (m$1(ControlGroup$1, { class: "app-switch" },
            m$1(ControlGroup$1.Control, null,
                m$1(MultiSwitch, { class: "app-switch__control", options: values, value: value, onChange: onSwitchChange },
                    m$1("span", { class: {
                            'app-switch__time': true,
                            'app-switch__time--active': isAutomation,
                        } }, (isTimeAutomation
                        ? m$1(WatchIcon, { hours: now.getHours(), minutes: now.getMinutes() })
                        : (isLocationAutomation
                            ? (m$1(SunMoonIcon, { date: now, latitude: props.data.settings.location.latitude, longitude: props.data.settings.location.longitude }))
                            : m$1(SystemIcon, null)))))),
            m$1(ControlGroup$1.Description, null, description)));
    }

    function HelpGroup() {
        return null;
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
    function isLocalFile(url) {
        return Boolean(url) && url.startsWith('file:///');
    }

    function CheckmarkIcon({ isChecked }) {
        return (m$1("svg", { viewBox: "0 0 8 8" },
            m$1("path", { d: (isChecked ?
                    'M1,4 l2,2 l4,-4 v1 l-4,4 l-2,-2 Z' :
                    'M2,2 l4,4 v1 l-4,-4 Z M2,6 l4,-4 v1 l-4,4 Z') })));
    }

    function getSiteToggleData(props) {
        const { data, actions } = props;
        const tab = data.activeTab;
        function onSiteToggleClick() {
            if (pdf) {
                actions.changeSettings({ enableForPDF: !data.settings.enableForPDF });
            }
            else {
                actions.toggleActiveTab();
            }
        }
        const pdf = isPDF(tab.url);
        const toggleHasEffect = (data.settings.enableForProtectedPages ||
            (!tab.isProtected && !pdf) ||
            tab.isInjected);
        const isSiteEnabled = isURLEnabled(tab.url, data.settings, tab, data.isAllowedFileSchemeAccess) && Boolean(tab.isInjected);
        const host = getURLHostOrProtocol(tab.url);
        const displayHost = host.startsWith('www.') ? host.substring(4) : host;
        const urlText = pdf ? 'PDF' : displayHost
            .split('.')
            .reduce((elements, part, i) => elements.concat(i > 0 ? m$1("wbr", null) : null, `${i > 0 ? '.' : ''}${part}`), []);
        return { urlText, onSiteToggleClick, toggleHasEffect, isSiteEnabled };
    }
    function SiteToggleButton(props) {
        const { urlText, onSiteToggleClick, toggleHasEffect, isSiteEnabled } = getSiteToggleData(props);
        return (m$1(Button, { class: {
                'site-toggle': true,
                'site-toggle--active': isSiteEnabled,
                'site-toggle--disabled': !toggleHasEffect,
            }, onclick: onSiteToggleClick },
            m$1("span", { class: "site-toggle__mark" },
                m$1(CheckmarkIcon, { isChecked: isSiteEnabled })),
            ' ',
            m$1("span", { class: "site-toggle__url" }, urlText)));
    }

    function SiteToggleGroup(props) {
        const tab = props.data.activeTab;
        const isPageEnabled = isURLEnabled(tab.url, props.data.settings, tab, props.data.isAllowedFileSchemeAccess);
        const isFile = isLocalFile(tab.url);
        const { isDarkThemeDetected, isProtected, isInDarkList } = tab;
        let descriptionText = '';
        if (isFile && !props.data.isAllowedFileSchemeAccess) {
            descriptionText = getLocalMessage('local_files_forbidden');
        }
        else if (isPDF(tab.url)) {
            descriptionText = isPageEnabled ? 'Enabled for PDF files' : 'Disabled for PDF files';
        }
        else if (isDarkThemeDetected) {
            descriptionText = 'Dark theme detected on page';
        }
        else if (isPageEnabled) {
            descriptionText = 'Enabled for current website';
        }
        else if (isProtected) {
            descriptionText = getLocalMessage('page_protected');
        }
        else if (isInDarkList) {
            descriptionText = getLocalMessage('page_in_dark_list');
        }
        else {
            descriptionText = 'Disabled for current website';
        }
        const description = (m$1("span", { class: {
                'site-toggle-group__description': true,
                'site-toggle-group__description--on': isPageEnabled,
                'site-toggle-group__description--off': !isPageEnabled,
            } }, descriptionText));
        return (m$1(ControlGroup$1, { class: "site-toggle-group" },
            m$1(ControlGroup$1.Control, { class: "site-toggle-group__control" },
                m$1(SiteToggleButton, { ...props })),
            m$1(ControlGroup$1.Description, null, description)));
    }

    function ThemeControl(props, controls) {
        return (m$1("span", { class: "theme-control" },
            m$1("label", { class: "theme-control__label" }, props.label),
            controls));
    }

    function BackgroundColorEditor(props) {
        return (m$1(ThemeControl, { label: "Background" },
            m$1(ColorPicker$1, { color: props.value, onChange: props.onChange, canReset: props.canReset, onReset: props.onReset })));
    }

    function formatPercent(v) {
        return `${v}%`;
    }

    function Brightness(props) {
        return (m$1(ThemeControl, { label: getLocalMessage('brightness') },
            m$1(Slider, { value: props.value, min: 50, max: 150, step: 1, formatValue: formatPercent, onChange: props.onChange })));
    }

    function ColorSchemeDropDown(props) {
        function onColorSchemeChange(value) {
            props.onChange(value);
        }
        return (m$1(ThemeControl, { label: "Color Scheme" },
            m$1(DropDown, { selected: props.selected, options: props.values, onChange: onColorSchemeChange })));
    }

    function Contrast(props) {
        return (m$1(ThemeControl, { label: getLocalMessage('contrast') },
            m$1(Slider, { value: props.value, min: 50, max: 150, step: 1, formatValue: formatPercent, onChange: props.onChange })));
    }

    function ExportTheme({ data }) {
        const documentId = data.activeTab.documentId;
        const tabId = data.activeTab.id;
        const listener = ({ type, data }, sender) => {
            if (type === MessageTypeCStoUI.EXPORT_CSS_RESPONSE && sender.tab && sender.tab.id === tabId && (((!sender.documentId || sender.documentId === documentId) ))) {
                const url = getURLHostOrProtocol(sender.tab.url).replace(/[^a-z0-1\-]/g, '-');
                saveFile(`Darkyy-${url}.css`, data);
                chrome.runtime.onMessage.removeListener(listener);
            }
        };
        async function exportCSS() {
            if (!data.activeTab || !data.activeTab.id) {
                return;
            }
            chrome.runtime.onMessage.addListener(listener);
            // Here we use both frameId and documentId just in case page had already started navigation away
            chrome.tabs.sendMessage(data.activeTab.id, { type: MessageTypeUItoCS.EXPORT_CSS }, (documentId) ? { frameId: 0, documentId } : { frameId: 0 });
        }
        return (m$1(Button, { onclick: exportCSS, class: "export-theme-button" }, "Export Dynamic Theme"));
    }

    function FontPicker(props) {
        return (m$1(ThemeControl, { label: "Font name" },
            m$1(Select$1, { class: {
                    'font-picker': true,
                    'font-picker--disabled': !props.theme.useFont,
                }, value: props.theme.fontFamily, onChange: props.onChange, options: props.fonts.reduce((map, font) => {
                    map[font] = (m$1("div", { style: { 'font-family': font } }, font));
                    return map;
                }, {}) })));
    }

    function Grayscale(props) {
        return (m$1(ThemeControl, { label: getLocalMessage('grayscale') },
            m$1(Slider, { value: props.value, min: 0, max: 100, step: 1, formatValue: formatPercent, onChange: props.onChange })));
    }

    function ImmediateModify(props) {
        const options = [{ id: true, content: 'Yes' }, { id: false, content: 'No' }];
        return (m$1(ThemeControl, { label: "Immediate modify" },
            m$1(DropDown, { options: options, onChange: props.onChange, selected: props.value })));
    }

    var ThemeEngine;
    (function (ThemeEngine) {
        ThemeEngine["cssFilter"] = "cssFilter";
        ThemeEngine["svgFilter"] = "svgFilter";
        ThemeEngine["staticTheme"] = "staticTheme";
        ThemeEngine["dynamicTheme"] = "dynamicTheme";
    })(ThemeEngine || (ThemeEngine = {}));

    function Mode(props) {
        async function openCSSEditor() {
            await openExtensionPage('stylesheet-editor');
        }
        const modes = [
            { id: ThemeEngine.dynamicTheme, content: getLocalMessage('engine_dynamic') },
            { id: ThemeEngine.cssFilter, content: getLocalMessage('engine_filter') },
            { id: ThemeEngine.svgFilter, content: getLocalMessage('engine_filter_plus') },
            { id: ThemeEngine.staticTheme, content: getLocalMessage('engine_static') },
        ];
        return (m$1(ThemeControl, { label: "Mode" },
            m$1("div", { class: "mode-control-container" },
                m$1(DropDown, { selected: modes.find((m) => m.id === props.mode).id, options: modes, onChange: props.onChange }),
                m$1("span", { class: {
                        'static-edit-button': true,
                        'static-edit-button--hidden': props.mode !== ThemeEngine.staticTheme,
                    }, onclick: openCSSEditor }))));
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
    const filterModeSites = [
        '*.officeapps.live.com',
        '*.sharepoint.com',
        'docs.google.com',
        'onedrive.live.com',
    ];
    const DEFAULT_SETTINGS = {
        theme: DEFAULT_THEME,
        customThemes: filterModeSites.map((url) => {
            const engine = ThemeEngine.cssFilter;
            return {
                url: [url],
                theme: { ...DEFAULT_THEME, engine },
                builtIn: true,
            };
        }),
        automation: {
            mode: isEdge && isMobile ? AutomationMode.SYSTEM : AutomationMode.NONE}};

    function ResetButtonGroup(props) {
        function reset() {
            props.actions.setTheme(DEFAULT_SETTINGS.theme);
        }
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(ResetButton, { onClick: reset }, "Reset to defaults")),
            m$1(ControlGroup$1.Description, null, "Restore current theme values to defaults")));
    }

    function Scheme(props) {
        return (m$1(ThemeControl, { label: "Scheme" },
            m$1(DropDown, { selected: props.isDark, options: [
                    { id: true, content: getLocalMessage('dark') },
                    { id: false, content: getLocalMessage('light') },
                ], onChange: props.onChange })));
    }

    function ScrollbarEditor(props) {
        return (m$1(ThemeControl, { label: "Scrollbar" },
            m$1(ColorDropDown, { value: props.value, colorSuggestion: '#959799', onChange: props.onChange, onReset: props.onReset, hasAutoOption: true, hasDefaultOption: true })));
    }

    function SelectionColorEditor(props) {
        return (m$1(ThemeControl, { label: "Selection" },
            m$1(ColorDropDown, { value: props.value, colorSuggestion: '#005ccc', onChange: props.onChange, onReset: props.onReset, hasAutoOption: true, hasDefaultOption: true })));
    }

    function Sepia(props) {
        return (m$1(ThemeControl, { label: getLocalMessage('sepia') },
            m$1(Slider, { value: props.value, min: 0, max: 100, step: 1, formatValue: formatPercent, onChange: props.onChange })));
    }

    function StyleSystemControls(props) {
        const options = [{ id: true, content: 'Yes' }, { id: false, content: 'No' }];
        return (m$1(ThemeControl, { label: "Style system controls" },
            m$1(DropDown, { options: options, onChange: props.onChange, selected: props.value })));
    }

    function TextColorEditor(props) {
        return (m$1(ThemeControl, { label: "Text" },
            m$1(ColorPicker$1, { color: props.value, onChange: props.onChange, canReset: props.canReset, onReset: props.onReset })));
    }

    function TextStroke(props) {
        return (m$1(ThemeControl, { label: "Text stroke" },
            m$1(Slider, { value: props.value, min: 0, max: 1, step: 0.1, formatValue: String, onChange: props.onChange })));
    }

    function UseFont(props) {
        const options = [{ id: true, content: 'Yes' }, { id: false, content: 'No' }];
        return (m$1(ThemeControl, { label: "Change font" },
            m$1(DropDown, { options: options, onChange: props.onChange, selected: props.value })));
    }

    function hexify(number) {
        return ((number < 16 ? '0' : '') + number.toString(16));
    }
    function generateUID() {
        if ('randomUUID' in crypto) {
            const uuid = crypto.randomUUID();
            return uuid.substring(0, 8) + uuid.substring(9, 13) + uuid.substring(14, 18) + uuid.substring(19, 23) + uuid.substring(24);
        }
        if ('getRandomValues' in crypto) {
            return Array.from(crypto.getRandomValues(new Uint8Array(16))).map((x) => hexify(x)).join('');
        }
        return Math.floor(Math.random() * 2 ** 55).toString(36);
    }

    function PresetItem(props) {
        const context = getComponentContext();
        const store = context.store;
        function onRemoveClick(e) {
            e.stopPropagation();
            store.isConfirmationVisible = true;
            context.refresh();
        }
        function onConfirmRemoveClick() {
            const filtered = props.data.settings.presets.filter((p) => p.id !== props.preset.id);
            props.actions.changeSettings({ presets: filtered });
        }
        function onCancelRemoveClick() {
            store.isConfirmationVisible = false;
            context.refresh();
        }
        const confirmation = store.isConfirmationVisible ? (m$1(MessageBox, { caption: `Are you sure you want to remove ${props.preset.name}?`, onOK: onConfirmRemoveClick, onCancel: onCancelRemoveClick })) : null;
        return (m$1("span", { class: "theme-preset-picker__preset" },
            m$1("span", { class: "theme-preset-picker__preset__name" }, props.preset.name),
            m$1("span", { class: "theme-preset-picker__preset__remove-button", onclick: onRemoveClick }),
            confirmation));
    }
    const MAX_ALLOWED_PRESETS = 3;
    function PresetPicker(props) {
        const tab = props.data.activeTab;
        const host = getURLHostOrProtocol(tab.url);
        const preset = props.data.settings.presets.find(({ urls }) => isURLInList(tab.url, urls));
        const custom = props.data.settings.customThemes.find(({ url }) => isURLInList(tab.url, url));
        const selectedPresetId = custom ? 'custom' : preset ? preset.id : 'default';
        const defaultOption = { id: 'default', content: 'Theme for all websites' };
        const addNewPresetOption = props.data.settings.presets.length < MAX_ALLOWED_PRESETS ?
            { id: 'add-preset', content: '\uff0b Create new theme' } :
            null;
        const userPresetsOptions = props.data.settings.presets.map((preset) => {
            if (preset.id === selectedPresetId) {
                return { id: preset.id, content: preset.name };
            }
            return {
                id: preset.id,
                content: m$1(PresetItem, { ...props, preset: preset }),
            };
        });
        const customSitePresetOption = {
            id: 'custom',
            content: `${selectedPresetId === 'custom' ? '\u2605' : '\u2606'} Theme for ${host}`,
        };
        const dropdownOptions = [
            defaultOption,
            ...userPresetsOptions,
            addNewPresetOption,
            customSitePresetOption,
        ].filter(Boolean);
        function onPresetChange(id) {
            const filteredCustomThemes = props.data.settings.customThemes.filter(({ url }) => !isURLInList(tab.url, url));
            const filteredPresets = props.data.settings.presets.map((preset) => {
                return {
                    ...preset,
                    urls: preset.urls.filter((template) => !isURLMatched(tab.url, template)),
                };
            });
            if (id === 'default') {
                props.actions.changeSettings({
                    customThemes: filteredCustomThemes,
                    presets: filteredPresets,
                });
            }
            else if (id === 'custom') {
                const extended = filteredCustomThemes.concat({
                    url: [host],
                    theme: { ...props.data.settings.theme },
                });
                props.actions.changeSettings({
                    customThemes: extended,
                    presets: filteredPresets,
                });
            }
            else if (id === 'add-preset') {
                let newPresetName;
                for (let i = 0; i <= props.data.settings.presets.length; i++) {
                    newPresetName = `Theme ${i + 1}`;
                    if (props.data.settings.presets.every((p) => p.name !== newPresetName)) {
                        break;
                    }
                }
                const extended = filteredPresets.concat({
                    id: `preset-${generateUID()}`,
                    name: newPresetName,
                    urls: [host],
                    theme: { ...props.data.settings.theme },
                });
                props.actions.changeSettings({
                    customThemes: filteredCustomThemes,
                    presets: extended,
                });
            }
            else {
                const chosenPresetId = id;
                const extended = filteredPresets.map((preset) => {
                    if (preset.id === chosenPresetId) {
                        return {
                            ...preset,
                            urls: preset.urls.concat(host),
                        };
                    }
                    return preset;
                });
                props.actions.changeSettings({
                    customThemes: filteredCustomThemes,
                    presets: extended,
                });
            }
        }
        return (m$1(DropDown, { class: "theme-preset-picker", selected: selectedPresetId, options: dropdownOptions, onChange: onPresetChange }));
    }

    function getCurrentThemePreset(props) {
        const custom = props.data.settings.customThemes.find(({ url }) => isURLInList(props.data.activeTab.url, url));
        const preset = custom ? null : props.data.settings.presets.find(({ urls }) => isURLInList(props.data.activeTab.url, urls));
        let theme = custom ?
            custom.theme :
            preset ?
                preset.theme :
                props.data.settings.theme;
        if (props.data.forcedScheme) {
            const mode = props.data.forcedScheme === 'dark' ? 1 : 0;
            theme = { ...theme, mode };
        }
        function setTheme(config) {
            if (custom) {
                custom.theme = { ...custom.theme, ...config };
                props.actions.changeSettings({
                    customThemes: props.data.settings.customThemes,
                });
            }
            else if (preset) {
                preset.theme = { ...preset.theme, ...config };
                props.actions.changeSettings({
                    presets: props.data.settings.presets,
                });
            }
            else {
                props.actions.setTheme(config);
            }
            if (config.mode != null &&
                props.data.settings.automation.behavior === 'Scheme') {
                props.actions.changeSettings({
                    automation: { ...props.data.settings.automation, ...{ enabled: false } },
                });
            }
        }
        return {
            theme,
            change: setTheme,
        };
    }

    function ThemeControls(props) {
        const { theme, onChange } = props;
        return (m$1("section", { class: "m-section m-theme-controls" },
            m$1(Brightness, { value: theme.brightness, onChange: (v) => onChange({ brightness: v }) }),
            m$1(Contrast, { value: theme.contrast, onChange: (v) => onChange({ contrast: v }) }),
            m$1(Scheme, { isDark: theme.mode === 1, onChange: (isDark) => onChange({ mode: isDark ? 1 : 0 }) }),
            m$1(Mode, { mode: theme.engine, onChange: (mode) => onChange({ engine: mode }) })));
    }
    function ThemeGroup(props) {
        const preset = getCurrentThemePreset(props);
        return (m$1("div", { class: "theme-group" },
            m$1("div", { class: "theme-group__presets-wrapper" },
                m$1(PresetPicker, { ...props })),
            m$1("div", { class: "theme-group__controls-wrapper" },
                m$1(ThemeControls, { theme: preset.theme, onChange: preset.change }),
                m$1(Button, { class: "theme-group__more-button", onclick: props.onThemeNavClick }, "See all options")),
            m$1("label", { class: "theme-group__description" }, "Configure theme")));
    }

    function SwitchGroup(props) {
        return (m$1(Array, null,
            m$1(AppSwitch, { ...props }),
            m$1(SiteToggleGroup, { ...props })));
    }
    function SettingsNavButton(props) {
        return (m$1(ResetButton$1, { onClick: props.onClick },
            m$1("span", { class: "settings-button-icon" }),
            "Settings"));
    }
    function MainPage(props) {
        return (m$1(Array, null,
            m$1("section", { class: "m-section" },
                m$1(SwitchGroup, { ...props })),
            m$1("section", { class: "m-section" },
                m$1(ThemeGroup, { ...props })),
            m$1("section", { class: "m-section" },
                m$1(SettingsNavButton, { onClick: props.onSettingsNavClick }),
                m$1(HelpGroup, null))));
    }

    function isFresh(n) {
        try {
            const now = Date.now();
            const date = (new Date(n.date)).getTime();
            return (now - date) < getDuration({ days: 30 });
        }
        catch (err) {
            return false;
        }
    }
    function NewsLink(props) {
        const { news } = props;
        return (m$1("div", { class: {
                'news-section__news': true,
                'news-section__news--highlight': !news.read && isFresh(news),
                'news-section__news--has-icon': news.icon,
                'news-section__news--small': props.isSmall,
            }, onclick: props.onClick },
            news.icon ?
                m$1("span", { class: "news-section__news__icon", style: { 'background-image': `url('${news.icon}')` } })
                : null,
            m$1("span", { class: "news-section__news__text" }, news.headline)));
    }
    function NewsSection(props) {
        const context = getComponentContext();
        const store = context.getStore({
            expanded: false,
            didNewsSlideIn: false,
        });
        const { expanded, didNewsSlideIn } = store;
        const news = props.data.news;
        const latest = news && news.length > 0 ? news[0] : null;
        function markLatestAsRead() {
            if (latest) {
                props.actions.markNewsAsRead([latest.id]);
            }
        }
        function toggleNews() {
            if (expanded) {
                markLatestAsRead();
            }
            store.expanded = !expanded;
            store.didNewsSlideIn = didNewsSlideIn || !store.expanded;
            context.refresh();
        }
        context.onRender(() => {
            if (latest && !latest.read && !store.expanded && !store.didNewsSlideIn) {
                setTimeout(toggleNews, 750);
            }
        });
        return (m$1("div", { class: { 'news-section': true, 'news-section--expanded': expanded } },
            latest ? m$1(NewsLink, { isSmall: true, news: latest, onClick: markLatestAsRead }) : null,
            m$1("div", { class: "news-section__popover" },
                m$1("div", { class: "news-section__popover__top" },
                    m$1("div", { class: "news-section__title" }, "What's New"),
                    m$1("span", { role: "button", class: "news-section__close", onclick: toggleNews }, "\u2715")),
                latest ? m$1(NewsLink, { news: latest, onClick: markLatestAsRead }) : null)));
    }

    function Page(props, content) {
        return (m$1("div", { class: { 'page': true, 'page--active': props.active } },
            m$1("div", { class: "page__content" }, content),
            props.first ? null : (m$1(Button, { class: "page__back-button", onclick: props.onBackButtonClick }, "Back"))));
    }
    function PageViewer(props, ...pages) {
        return (m$1("div", { class: "page-viewer" }, pages.map((pageSpec, i) => {
            return {
                ...pageSpec,
                props: {
                    ...pageSpec.props,
                    active: props.activePage === pageSpec.props.id,
                    first: i === 0,
                    onBackButtonClick: props.onBackButtonClick,
                },
            };
        })));
    }

    function CollapsiblePanel({}, ...groups) {
        const context = getComponentContext();
        const store = context.store;
        if (store.activeGroup == null) {
            store.activeGroup = groups[0].props.id;
        }
        return (m$1("div", { class: "collapsible-panel" }, ...groups.map((spec, i) => {
            const activeIndex = groups.findIndex((g) => store.activeGroup === g.props.id);
            const collapsed = i !== activeIndex;
            const collapseTop = i < activeIndex;
            const collapseBottom = i > activeIndex;
            const onExpand = () => {
                store.activeGroup = spec.props.id;
                context.refresh();
            };
            return {
                ...spec,
                props: {
                    ...spec.props,
                    collapsed,
                    collapseBottom,
                    collapseTop,
                    onExpand,
                },
            };
        })));
    }
    function Group(props, content) {
        return (m$1("div", { class: {
                'collapsible-panel__group': true,
                'collapsible-panel__group--collapsed': props.collapsed,
                'collapsible-panel__group--collapse-top': props.collapseTop,
                'collapsible-panel__group--collapse-bottom': props.collapseBottom,
            } },
            m$1("div", { class: "collapsible-panel__group__content" }, content),
            m$1("span", { role: "button", class: "collapsible-panel__group__expand-button", onclick: props.onExpand }, props.label)));
    }
    var Collapsible = Object.assign(CollapsiblePanel, { Group });

    function MainGroup({ theme, change }) {
        return (m$1(Array, null,
            m$1(Brightness, { value: theme.brightness, onChange: (v) => change({ brightness: v }) }),
            m$1(Contrast, { value: theme.contrast, onChange: (v) => change({ contrast: v }) }),
            m$1(Sepia, { value: theme.sepia, onChange: (v) => change({ sepia: v }) }),
            m$1(Grayscale, { value: theme.grayscale, onChange: (v) => change({ grayscale: v }) }),
            m$1(Scheme, { isDark: theme.mode === 1, onChange: (isDark) => change({ mode: isDark ? 1 : 0 }) }),
            m$1(Mode, { mode: theme.engine, onChange: (mode) => change({ engine: mode }) })));
    }
    function ColorsGroup({ theme, change, colorSchemes }) {
        const isDarkScheme = theme.mode === 1;
        const csProp = isDarkScheme ? 'darkColorScheme' : 'lightColorScheme';
        const bgProp = isDarkScheme ? 'darkSchemeBackgroundColor' : 'lightSchemeBackgroundColor';
        const fgProp = isDarkScheme ? 'darkSchemeTextColor' : 'lightSchemeTextColor';
        const defaultSchemeColors = isDarkScheme ? DEFAULT_COLORS.darkScheme : DEFAULT_COLORS.lightScheme;
        const defaultMatrixValues = { brightness: DEFAULT_THEME.brightness, contrast: DEFAULT_THEME.contrast, sepia: DEFAULT_THEME.sepia, grayscale: DEFAULT_THEME.grayscale };
        const currentColorScheme = isDarkScheme ? theme.darkColorScheme : theme.lightColorScheme;
        const currentSchemeColors = isDarkScheme ? colorSchemes.dark : colorSchemes.light;
        const sortedColorSchemeValues = Object.keys(currentSchemeColors)
            .sort((a, b) => a.localeCompare(b))
            .map((value) => {
            return { id: value, content: value };
        });
        function onColorSchemeChange(newColor) {
            change({ [csProp]: newColor });
            change({ [bgProp]: currentSchemeColors[newColor].backgroundColor });
            change({ [fgProp]: currentSchemeColors[newColor].textColor });
        }
        return (m$1(Array, null,
            m$1(BackgroundColorEditor, { value: theme[bgProp] === 'auto' ? defaultSchemeColors.background : theme[bgProp], onChange: (v) => change({ [bgProp]: v, ...defaultMatrixValues, [csProp]: 'Default' }), canReset: theme[bgProp] !== defaultSchemeColors.background, onReset: () => change({ [bgProp]: DEFAULT_SETTINGS.theme[bgProp], [csProp]: 'Default' }) }),
            m$1(TextColorEditor, { value: theme[fgProp] === 'auto' ? defaultSchemeColors.text : theme[fgProp], onChange: (v) => change({ [fgProp]: v, ...defaultMatrixValues, [csProp]: 'Default' }), canReset: theme[fgProp] !== defaultSchemeColors.text, onReset: () => change({ [fgProp]: DEFAULT_SETTINGS.theme[fgProp], [csProp]: 'Default' }) }),
            m$1(ScrollbarEditor, { value: theme.scrollbarColor, onChange: (v) => change({ scrollbarColor: v }), onReset: () => change({ scrollbarColor: DEFAULT_SETTINGS.theme.scrollbarColor }) }),
            m$1(SelectionColorEditor, { value: theme.selectionColor, onChange: (v) => change({ selectionColor: v }), onReset: () => change({ selectionColor: DEFAULT_SETTINGS.theme.selectionColor }) }),
            m$1(ColorSchemeDropDown, { selected: currentColorScheme, values: sortedColorSchemeValues, onChange: (v) => onColorSchemeChange(v) })));
    }
    function FontGroup({ theme, fonts, viewProps, change }) {
        const { settings, activeTab, isAllowedFileSchemeAccess } = viewProps.data;
        const { isDarkThemeDetected, isInDarkList, isInjected, isProtected } = activeTab;
        const custom = settings.customThemes.find((custom) => isURLInList(activeTab.url, custom.url));
        const engine = custom ? custom.theme.engine : settings.theme.engine;
        const canExportTheme = engine === ThemeEngine.dynamicTheme && activeTab.id
            && !isDarkThemeDetected && !isInDarkList && !isProtected && isInjected !== false
            && isURLEnabled(activeTab.url, settings, activeTab, isAllowedFileSchemeAccess);
        return (m$1(Array, null,
            m$1(UseFont, { value: theme.useFont, onChange: (useFont) => change({ useFont }) }),
            m$1(FontPicker, { theme: theme, fonts: fonts, onChange: (fontFamily) => change({ fontFamily }) }),
            m$1(TextStroke, { value: theme.textStroke, onChange: (textStroke) => change({ textStroke }) }),
            m$1(StyleSystemControls, { value: theme.styleSystemControls, onChange: (styleSystemControls) => change({ styleSystemControls }) }),
            m$1(ImmediateModify, { value: theme.immediateModify, onChange: (immediateModify) => change({ immediateModify }) }),
            canExportTheme ? m$1(ExportTheme, { ...viewProps }) : null));
    }
    function ThemePage(props) {
        const { theme, change } = getCurrentThemePreset(props);
        return (m$1("section", { class: "m-section theme-page" },
            m$1(PresetPicker, { ...props }),
            m$1(Collapsible, null,
                m$1(Collapsible.Group, { id: "main", label: "Brightness, contrast, mode" },
                    m$1(MainGroup, { theme: theme, change: change })),
                m$1(Collapsible.Group, { id: "colors", label: "Colors" },
                    m$1(ColorsGroup, { theme: theme, change: change, colorSchemes: props.data.colorScheme })),
                m$1(Collapsible.Group, { id: "font", label: "Font & more" },
                    m$1(FontGroup, { theme: theme, fonts: props.fonts, viewProps: props, change: change }))),
            m$1(ResetButtonGroup, { ...props })));
    }

    function Logo() {
        return (m$1("span", { class: "m-logo" }, "Darkyy"));
    }
    let popstate = null;
    isMobile && window.addEventListener('popstate', () => popstate && popstate(), { passive: true });
    function Pages(props) {
        const context = getComponentContext();
        const store = context.store;
        if (store.activePage == null) {
            store.activePage = 'main';
        }
        function onThemeNavClick() {
            isMobile && history.pushState(undefined, '');
            store.activePage = 'theme';
            context.refresh();
        }
        function onSettingsNavClick() {
            openExtensionPage('options');
        }
        function goBack() {
            const activePage = store.activePage;
            const settingsPageSubpages = ['automation', 'manage-settings', 'site-list'];
            if (settingsPageSubpages.includes(activePage)) {
                store.activePage = 'settings';
            }
            else {
                store.activePage = 'main';
            }
            context.refresh();
        }
        popstate = goBack;
        function onBackClick() {
            if (isMobile) {
                history.back();
            }
            else {
                goBack();
            }
        }
        return (m$1(PageViewer, { activePage: store.activePage, onBackButtonClick: onBackClick },
            m$1(Page, { id: "main" },
                m$1(MainPage, { ...props, onThemeNavClick: onThemeNavClick, onSettingsNavClick: onSettingsNavClick })),
            m$1(Page, { id: "theme" },
                m$1(ThemePage, { ...props }))));
    }
    function Body$2(props) {
        const context = getComponentContext();
        context.onCreate(() => {
            if (isMobile) {
                window.addEventListener('contextmenu', ({ preventDefault }) => preventDefault());
            }
        });
        context.onRemove(() => {
            document.documentElement.classList.remove('preview');
        });
        return (m$1("body", null,
            m$1("section", { class: "m-section" },
                m$1(Logo, null)),
            m$1("section", { class: "m-section pages-section" },
                m$1(Pages, { ...props })),
            m$1(NewsSection, { ...props }),
            m$1(Overlay$1, null)));
    }

    function CustomSettingsToggle({ data, actions }) {
        const tab = data.activeTab;
        const host = getURLHostOrProtocol(tab.url);
        const isCustom = data.settings.customThemes.some(({ url }) => isURLInList(tab.url, url));
        const urlText = host
            .split('.')
            .reduce((elements, part, i) => elements.concat(m$1("wbr", null), `${i > 0 ? '.' : ''}${part}`), []);
        return (m$1(Button, { class: {
                'custom-settings-toggle': true,
                'custom-settings-toggle--checked': isCustom,
                'custom-settings-toggle--disabled': tab.isProtected,
            }, onclick: (e) => {
                if (isCustom) {
                    const filtered = data.settings.customThemes.filter(({ url }) => !isURLInList(tab.url, url));
                    actions.changeSettings({ customThemes: filtered });
                }
                else {
                    const extended = data.settings.customThemes.concat({
                        url: [host],
                        theme: { ...data.settings.theme },
                    });
                    actions.changeSettings({ customThemes: extended });
                    e.currentTarget.classList.add('custom-settings-toggle--checked'); // Speed-up reaction
                }
            } },
            m$1("span", { class: "custom-settings-toggle__wrapper" },
                getLocalMessage('only_for'),
                " ",
                m$1("span", { class: "custom-settings-toggle__url" }, urlText))));
    }

    function ModeToggle({ mode, onChange }) {
        return (m$1("div", { class: "mode-toggle" },
            m$1("div", { class: "mode-toggle__line" },
                m$1(Button, { class: { 'mode-toggle__button--active': mode === 1 }, onclick: () => onChange(1) },
                    m$1("span", { class: "icon icon--dark-mode" })),
                m$1(Toggle, { checked: mode === 1, labelOn: getLocalMessage('dark'), labelOff: getLocalMessage('light'), onChange: (checked) => onChange(checked ? 1 : 0) }),
                m$1(Button, { class: { 'mode-toggle__button--active': mode === 0 }, onclick: () => onChange(0) },
                    m$1("span", { class: "icon icon--light-mode" }))),
            m$1("label", { class: "mode-toggle__label" }, getLocalMessage('mode'))));
    }

    function FilterSettings({ data, actions }, ...children) {
        const custom = data.settings.customThemes.find(({ url }) => isURLInList(data.activeTab.url, url));
        const theme = custom ? custom.theme : data.settings.theme;
        function setConfig(config) {
            if (custom) {
                custom.theme = { ...custom.theme, ...config };
                actions.changeSettings({ customThemes: data.settings.customThemes });
            }
            else {
                actions.setTheme(config);
            }
        }
        const brightness = (m$1(UpDown, { value: theme.brightness, min: 50, max: 150, step: 5, default: 100, name: getLocalMessage('brightness'), onChange: (value) => setConfig({ brightness: value }) }));
        const contrast = (m$1(UpDown, { value: theme.contrast, min: 50, max: 150, step: 5, default: 100, name: getLocalMessage('contrast'), onChange: (value) => setConfig({ contrast: value }) }));
        const grayscale = (m$1(UpDown, { value: theme.grayscale, min: 0, max: 100, step: 5, default: 0, name: getLocalMessage('grayscale'), onChange: (value) => setConfig({ grayscale: value }) }));
        const sepia = (m$1(UpDown, { value: theme.sepia, min: 0, max: 100, step: 5, default: 0, name: getLocalMessage('sepia'), onChange: (value) => setConfig({ sepia: value }) }));
        return (m$1("section", { class: "filter-settings" },
            m$1(ModeToggle, { mode: theme.mode, onChange: (mode) => setConfig({ mode }) }),
            brightness,
            contrast,
            sepia,
            grayscale,
            m$1(CustomSettingsToggle, { data: data, actions: actions }),
            m$1("div", { class: "filter-settings__content" }, ...children)));
    }

    function MoreSiteSettings({ data, actions, isExpanded, onClose }) {
        function toggleEnabledByDefault() {
            actions.changeSettings({ enabledByDefault: !data.settings.enabledByDefault });
        }
        function toggleDetectDarkTheme() {
            actions.changeSettings({ detectDarkTheme: !data.settings.detectDarkTheme });
        }
        return (m$1("div", { class: {
                'header__more-site-settings': true,
                'header__more-settings': true,
                'header__more-settings--expanded': isExpanded,
            } },
            m$1("div", { class: "header__more-settings__top" },
                m$1("span", { class: "header__more-settings__top__text" }, getLocalMessage('site_toggle')),
                m$1("span", { class: "header__more-settings__top__close", role: "button", onclick: onClose }, "\u2715")),
            m$1("div", { class: "header__more-settings__content" },
                m$1("div", { class: [
                        'header__more-settings__line',
                        'header__more-settings__enabled-by-default',
                    ] },
                    m$1(CheckBox, { class: "header__more-settings__enabled-by-default__checkbox", checked: data.settings.enabledByDefault, onchange: toggleEnabledByDefault }),
                    m$1(Button, { class: {
                            'header__more-settings__enabled-by-default__button': true,
                            'header__more-settings__enabled-by-default__button--active': data.settings.enabledByDefault,
                        }, onclick: toggleEnabledByDefault }, getLocalMessage('enabled_by_default'))),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('enable_for_all_sites_by_default')),
                m$1("div", { class: [
                        'header__more-settings__line',
                        'header__more-settings__detect-dark-theme',
                    ] },
                    m$1(CheckBox, { class: "header__more-settings__detect-dark-theme__checkbox", checked: data.settings.detectDarkTheme, onchange: toggleDetectDarkTheme }),
                    m$1(Button, { class: {
                            'header__more-settings__detect-dark-theme__button': true,
                            'header__more-settings__detect-dark-theme__button--active': data.settings.detectDarkTheme,
                        }, onclick: toggleDetectDarkTheme }, getLocalMessage('detect_dark_theme'))),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('detect_website_dark_theme')),
                m$1("span", { class: {
                        'header__more-settings__shortcut-wrapper': true,
                        'header__more-settings__shortcut-wrapper--set': data.shortcuts['toggle'],
                    } },
                    m$1(ShortcutLink, { class: {
                            'header__more-settings__shortcut': true,
                            'header__more-settings__shortcut--set': data.shortcuts['toggle'],
                        }, commandName: "addSite", shortcuts: data.shortcuts, textTemplate: (hotkey) => (hotkey
                            ? hotkey
                            : getLocalMessage('click_to_set_shortcut')), onSetShortcut: (shortcut) => actions.setShortcut('addSite', shortcut) }),
                    m$1(KeyboardIcon, null)),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('website_toggle_shortcut')))));
    }

    function MoreToggleSettings({ data, actions, isExpanded, onClose }) {
        const isSystemAutomation = data.settings.automation.mode === AutomationMode.SYSTEM;
        const locationSettings = data.settings.location;
        const values = {
            'latitude': {
                min: -90,
                max: 90,
            },
            'longitude': {
                min: -180,
                max: 180,
            },
        };
        function getLocationString(location) {
            if (location == null) {
                return '';
            }
            return `${location}°`;
        }
        function locationChanged(inputElement, newValue, type) {
            if (newValue.trim() === '') {
                inputElement.value = '';
                actions.changeSettings({
                    location: {
                        ...locationSettings,
                        [type]: null,
                    },
                });
                return;
            }
            const min = values[type].min;
            const max = values[type].max;
            newValue = newValue.replace(',', '.').replace('°', '');
            let num = Number(newValue);
            if (isNaN(num)) {
                num = 0;
            }
            else if (num > max) {
                num = max;
            }
            else if (num < min) {
                num = min;
            }
            inputElement.value = getLocationString(num);
            actions.changeSettings({
                location: {
                    ...locationSettings,
                    [type]: num,
                },
            });
        }
        function changeAutomationMode(mode) {
            actions.changeSettings({ automation: { ...data.settings.automation, ...{ mode, enabled: Boolean(mode) } } });
        }
        return (m$1("div", { class: {
                'header__more-toggle-settings': true,
                'header__more-settings': true,
                'header__more-settings--expanded': isExpanded,
            } },
            m$1("div", { class: "header__more-settings__top" },
                m$1("span", { class: "header__more-settings__top__text" }, getLocalMessage('automation')),
                m$1("span", { class: "header__more-settings__top__close", role: "button", onclick: onClose }, "\u2715")),
            m$1("div", { class: "header__more-settings__content" },
                m$1("div", { class: "header__more-settings__line" },
                    m$1(CheckBox, { checked: data.settings.automation.mode === AutomationMode.TIME, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.TIME : AutomationMode.NONE) }),
                    m$1(TimeRangePicker, { startTime: data.settings.time.activation, endTime: data.settings.time.deactivation, onChange: ([start, end]) => actions.changeSettings({ time: { activation: start, deactivation: end } }) })),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('set_active_hours')),
                m$1("div", { class: "header__more-settings__line header__more-settings__location" },
                    m$1(CheckBox, { checked: data.settings.automation.mode === AutomationMode.LOCATION, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.LOCATION : AutomationMode.NONE) }),
                    m$1(TextBox, { class: "header__more-settings__location__latitude", placeholder: getLocalMessage('latitude'), onchange: (e) => locationChanged(e.target, e.target.value, 'latitude'), oncreate: (node) => node.value = getLocationString(locationSettings.latitude), onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                e.target.blur();
                            }
                        } }),
                    m$1(TextBox, { class: "header__more-settings__location__longitude", placeholder: getLocalMessage('longitude'), onchange: (e) => locationChanged(e.target, e.target.value, 'longitude'), oncreate: (node) => node.value = getLocationString(locationSettings.longitude), onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                e.target.blur();
                            }
                        } })),
                m$1("p", { class: "header__more-settings__location-description" }, getLocalMessage('set_location')),
                m$1("div", { class: [
                        'header__more-settings__line',
                        'header__more-settings__system-dark-mode',
                    ] },
                    m$1(CheckBox, { class: "header__more-settings__system-dark-mode__checkbox", checked: isSystemAutomation, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.SYSTEM : AutomationMode.NONE) }),
                    m$1(Button, { class: {
                            'header__more-settings__system-dark-mode__button': true,
                            'header__more-settings__system-dark-mode__button--active': isSystemAutomation,
                        }, onclick: () => changeAutomationMode(isSystemAutomation ? AutomationMode.NONE : AutomationMode.SYSTEM) }, getLocalMessage('system_dark_mode'))),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('system_dark_mode_description')),
                !isMatchMediaChangeEventListenerBuggy ? null :
                    m$1("p", { class: "header__more-settings__warning" }, getLocalMessage('system_dark_mode_chromium_warning')),
                m$1("span", { class: {
                        'header__more-settings__shortcut-wrapper': true,
                        'header__more-settings__shortcut-wrapper--set': data.shortcuts['toggle'],
                    } },
                    m$1(ShortcutLink, { class: {
                            'header__more-settings__shortcut': true,
                            'header__more-settings__shortcut--set': data.shortcuts['toggle'],
                        }, commandName: "toggle", shortcuts: data.shortcuts, textTemplate: (hotkey) => (hotkey
                            ? hotkey
                            : getLocalMessage('click_to_set_shortcut')), onSetShortcut: (shortcut) => actions.setShortcut('toggle', shortcut) }),
                    m$1(KeyboardIcon, null)),
                m$1("p", { class: "header__more-settings__description" }, getLocalMessage('extension_toggle_shortcut')))));
    }

    function getAutomationMessage(props) {
        const { data } = props;
        const isAutomation = data.settings.automation.enabled;
        const isTimeAutomation = data.settings.automation.mode === AutomationMode.TIME;
        const isLocationAutomation = data.settings.automation.mode === AutomationMode.LOCATION;
        return isAutomation
            ? (isTimeAutomation
                ? (data.isEnabled ? getLocalMessage('auto_night_time') : getLocalMessage('auto_day_time'))
                : isLocationAutomation
                    ? data.isEnabled ? getLocalMessage('auto_night_at_location') : getLocalMessage('auto_day_at_location')
                    : data.isEnabled ? getLocalMessage('auto_system_is_dark') : getLocalMessage('auto_system_is_light'))
            : getLocalMessage('configure_automation');
    }
    function toggleExtension(props, enabled) {
        const { data, actions } = props;
        actions.changeSettings({
            enabled,
            automation: { ...data.settings.automation, ...{ enabled: false } },
        });
    }
    function getSiteToggleMessage(props) {
        const { data } = props;
        const tab = data.activeTab;
        const isFile = isLocalFile(tab.url);
        const isProtected = !isFile && ((!tab.isInjected) || tab.isProtected);
        return isProtected ?
            getLocalMessage('page_protected')
            : isFile && !data.isAllowedFileSchemeAccess ?
                getLocalMessage('local_files_forbidden')
                : tab.isInDarkList ?
                    getLocalMessage('page_in_dark_list')
                    : tab.isDarkThemeDetected ?
                        getLocalMessage('dark_theme_detected')
                        : getLocalMessage('configure_site_toggle');
    }
    function Header(props) {
        const { data, actions, onMoreSiteSettingsClick, onMoreToggleSettingsClick } = props;
        function toggleApp(enabled) {
            toggleExtension(props, enabled);
        }
        const tab = data.activeTab;
        const isFile = isLocalFile(tab.url);
        const isAutomation = data.settings.automation.enabled;
        const isTimeAutomation = data.settings.automation.mode === AutomationMode.TIME;
        const isLocationAutomation = data.settings.automation.mode === AutomationMode.LOCATION;
        const now = new Date();
        const automationMessage = getAutomationMessage({ data });
        const isProtected = !isFile && ((!tab.isInjected) || tab.isProtected);
        const isProtectedFile = isFile && !data.isAllowedFileSchemeAccess;
        const isSiteEnabled = !(isProtected || isProtectedFile || tab.isInDarkList);
        const siteToggleMessage = getSiteToggleMessage(props);
        return (m$1("header", { class: "header" },
            m$1("span", { class: "header__logo" }, "Darkyy"),
            m$1("div", { class: "header__control header__site-toggle" },
                m$1(SiteToggleButton, { data: data, actions: actions }),
                m$1("span", { class: {
                        'header__more-settings-button': true,
                        'header__more-settings-button--off': !isSiteEnabled,
                    }, onclick: onMoreSiteSettingsClick },
                    m$1(SettingsIcon, { class: "header__more-settings-button__icon" }),
                    siteToggleMessage)),
            m$1("div", { class: "header__control header__app-toggle" },
                m$1(Toggle, { checked: data.isEnabled, labelOn: getLocalMessage('on'), labelOff: getLocalMessage('off'), onChange: toggleApp }),
                m$1("span", { class: {
                        'header__more-settings-button': true,
                        'header__more-settings-button--off': !data.isEnabled,
                    }, onclick: onMoreToggleSettingsClick },
                    m$1(SettingsIcon, { class: "header__more-settings-button__icon" }),
                    automationMessage),
                m$1("span", { class: {
                        'header__app-toggle__time': true,
                        'header__app-toggle__time--active': isAutomation,
                    } }, (isTimeAutomation
                    ? m$1(WatchIcon, { hours: now.getHours(), minutes: now.getMinutes() })
                    : (isLocationAutomation
                        ? (m$1(SunMoonIcon, { date: now, latitude: data.settings.location.latitude, longitude: data.settings.location.longitude }))
                        : m$1(SystemIcon, null)))))));
    }

    function Loader({ complete = false }) {
        const context = getComponentContext();
        const { state, setState } = useState({ finished: false, errorOccured: false });
        // Add a setTimeout for 3 seconds(in which the UI should be loaded already)
        // after the 3 seconds show a generic error message that the UI couldn't be loaded.
        if (!state.errorOccured && !complete) {
            context.store.loaderTimeoutID = setTimeout(() => {
                setState({ errorOccured: true });
                context.refresh();
            }, 3000);
        }
        if (complete) {
            clearTimeout(context.store.loaderTimeoutID);
        }
        const labelMessage = state.errorOccured ? "A unknown error has occured, the UI couldn't be loaded" : getLocalMessage('loading_please_wait');
        return (m$1("div", { class: {
                'loader': true,
                'loader--complete': complete,
                'loader--transition-end': state.finished,
            }, ontransitionend: () => setState({ finished: true }) },
            m$1("label", { class: {
                    'loader__message': true,
                    'loader__error': state.errorOccured,
                } }, labelMessage)));
    }
    var Loader$1 = withState(Loader);

    const engineNames = [
        [ThemeEngine.dynamicTheme, getLocalMessage('engine_dynamic')],
        [ThemeEngine.cssFilter, getLocalMessage('engine_filter')],
        [ThemeEngine.svgFilter, getLocalMessage('engine_filter_plus')],
        [ThemeEngine.staticTheme, getLocalMessage('engine_static')],
    ];
    function openCSSEditor() {
        openExtensionPage('stylesheet-editor');
    }
    function EngineSwitch({ engine, onChange }) {
        return (m$1("div", { class: "engine-switch" },
            m$1(MultiSwitch, { value: engineNames.find(([code]) => code === engine)[1], options: engineNames.map(([, name]) => name), onChange: (value) => onChange(engineNames.find(([, name]) => name === value)[0]) }),
            m$1("span", { class: {
                    'engine-switch__css-edit-button': true,
                    'engine-switch__css-edit-button_active': engine === ThemeEngine.staticTheme,
                }, onclick: openCSSEditor }),
            m$1("label", { class: "engine-switch__description" }, getLocalMessage('theme_generation_mode'))));
    }

    function FontSettings({ config, fonts, onChange }) {
        return (m$1("section", { class: "font-settings" },
            m$1("div", { class: "font-settings__font-select-container" },
                m$1("div", { class: "font-settings__font-select-container__line" },
                    m$1(CheckBox, { checked: config.useFont, onchange: (e) => onChange({ useFont: e.target.checked }) }),
                    m$1(Select$1, { value: config.fontFamily, onChange: (value) => onChange({
                            fontFamily: value,
                            useFont: true,
                        }), options: fonts.reduce((map, font) => {
                            map[font] = (m$1("div", { style: { 'font-family': font } }, font));
                            return map;
                        }, {}) })),
                m$1("label", { class: "font-settings__font-select-container__label" }, getLocalMessage('select_font'))),
            m$1(UpDown, { value: config.textStroke, min: 0, max: 1, step: 0.1, default: 0, name: getLocalMessage('text_stroke'), onChange: (value) => onChange({ textStroke: value }) })));
    }

    async function openSettings() {
        await openExtensionPage('options');
    }
    function MoreSettings({ data, actions, fonts }) {
        const tab = data.activeTab;
        const custom = data.settings.customThemes.find(({ url }) => isURLInList(tab.url, url));
        const theme = custom ? custom.theme : data.settings.theme;
        function setConfig(config) {
            if (custom) {
                custom.theme = { ...custom.theme, ...config };
                actions.changeSettings({ customThemes: data.settings.customThemes });
            }
            else {
                actions.setTheme(config);
            }
        }
        return (m$1("section", { class: "more-settings" },
            m$1("div", { class: "more-settings__section" },
                m$1(FontSettings, { config: theme, fonts: fonts, onChange: setConfig })),
            m$1("div", { class: "more-settings__section" },
                m$1(EngineSwitch, { engine: theme.engine, onChange: (engine) => setConfig({ engine }) })),
            m$1("div", { class: "more-settings__section" },
                m$1(CustomSettingsToggle, { data: data, actions: actions }),
                tab.isProtected ? (m$1("p", { class: "more-settings__description more-settings__description--warning" }, getLocalMessage('page_protected').replace(/\n/g, ' '))) : tab.isInDarkList ? (m$1("p", { class: "more-settings__description more-settings__description--warning" }, getLocalMessage('page_in_dark_list').replace(/\n/g, ' '))) : (m$1("p", { class: "more-settings__description" }, getLocalMessage('only_for_description')))),
            null,
            m$1("div", { class: "more-settings__section" },
                m$1(Button, { onclick: openSettings, class: "more-settings__settings-button" },
                    m$1("span", { class: "more-settings__settings-button__wrapper" },
                        m$1("span", { class: "more-settings__settings-button__icon" },
                            m$1(SettingsIcon, null)),
                        m$1("span", { class: "more-settings__settings-button__text" }, getLocalMessage('all_settings')))))));
    }

    function SiteListSettings({ data, actions, isFocused }) {
        function isSiteUrlValid(value) {
            return /^([^\.\s]+?\.?)+$/.test(value);
        }
        return (m$1("section", { class: "site-list-settings" },
            m$1(Toggle, { class: "site-list-settings__toggle", checked: !data.settings.enabledByDefault, labelOn: getLocalMessage('invert_listed_only'), labelOff: getLocalMessage('not_invert_listed'), onChange: (value) => actions.changeSettings({ enabledByDefault: !value }) }),
            m$1(TextList, { class: "site-list-settings__text-list", placeholder: "google.com/maps", values: data.settings.enabledByDefault ? data.settings.disabledFor : data.settings.enabledFor, isFocused: isFocused, onChange: (values) => {
                    const siteList = values.filter(isSiteUrlValid);
                    const changes = data.settings.enabledByDefault
                        ? { disabledFor: siteList }
                        : { enabledFor: siteList };
                    actions.changeSettings(changes);
                } }),
            m$1(ShortcutLink, { class: "site-list-settings__shortcut", commandName: "addSite", shortcuts: data.shortcuts, textTemplate: (hotkey) => (hotkey
                    ? `${getLocalMessage('add_site_to_list')}: ${hotkey}`
                    : getLocalMessage('setup_add_site_hotkey')), onSetShortcut: (shortcut) => actions.setShortcut('addSite', shortcut) })));
    }

    function Body(props) {
        var _a, _b;
        const { state, setState } = useState({
            activeTab: 'Filter',
            moreSiteSettingsOpen: false,
            moreToggleSettingsOpen: false,
            newToggleMenusHighlightHidden: false,
        });
        if (!props.data.isReady) {
            return (m$1("body", null,
                m$1(Loader$1, { complete: false })));
        }
        const v = (_b = (_a = props.installation) === null || _a === void 0 ? void 0 : _a.version) === null || _b === void 0 ? void 0 : _b.split('.').map((p) => parseInt(p));
        v && v.length >= 3 ? (v[0] * 1e6 + v[1] * 1e3 + v[2]) : 0;
        if (isMobile || props.data.settings.previewNewDesign) {
            return m$1(Body$2, { ...props, fonts: props.fonts });
        }
        function toggleMoreSiteSettings() {
            setState({ moreSiteSettingsOpen: !state.moreSiteSettingsOpen, moreToggleSettingsOpen: false, newToggleMenusHighlightHidden: true });
            if (props.data.uiHighlights.includes('new-toggle-menus')) {
                props.actions.hideHighlights(['new-toggle-menus']);
            }
        }
        function toggleMoreToggleSettings() {
            setState({ moreToggleSettingsOpen: !state.moreToggleSettingsOpen, moreSiteSettingsOpen: false, newToggleMenusHighlightHidden: true });
            if (props.data.uiHighlights.includes('new-toggle-menus')) {
                props.actions.hideHighlights(['new-toggle-menus']);
            }
        }
        const filterTab = m$1(FilterSettings, { data: props.data, actions: props.actions });
        const moreTab = m$1(MoreSettings, { data: props.data, actions: props.actions, fonts: props.fonts });
        return (m$1("body", { class: {
                'ext-disabled': !props.data.isEnabled,
            } },
            m$1(Loader$1, { complete: true }),
            m$1(Header, { data: props.data, actions: props.actions, onMoreSiteSettingsClick: toggleMoreSiteSettings, onMoreToggleSettingsClick: toggleMoreToggleSettings }),
            m$1(TabPanel, { activeTab: state.activeTab, onSwitchTab: (tab) => setState({ activeTab: tab }), tabs: {
                    'Filter': filterTab,
                    'Site list': (m$1(SiteListSettings, { data: props.data, actions: props.actions, isFocused: state.activeTab === 'Site list' })),
                    'More': moreTab,
                }, tabLabels: {
                    'Filter': getLocalMessage('filter'),
                    'Site list': getLocalMessage('site_list'),
                    'More': getLocalMessage('more'),
                } }),
            m$1(MoreSiteSettings, { data: props.data, actions: props.actions, isExpanded: state.moreSiteSettingsOpen, onClose: toggleMoreSiteSettings }),
            m$1(MoreToggleSettings, { data: props.data, actions: props.actions, isExpanded: state.moreToggleSettingsOpen, onClose: toggleMoreToggleSettings })));
    }
    var Body$1 = compose(Body, withState, withForms);

    function renderBody(data, fonts, installation, actions) {
        if (data.settings.previewNewDesign) {
            if (!document.documentElement.classList.contains('preview')) {
                document.documentElement.classList.add('preview');
            }
        }
        else if (document.documentElement.classList.contains('preview')) {
            document.documentElement.classList.remove('preview');
        }
        if (data.news && data.news.length > 0) {
            const latest = data.news[0];
            if (latest && !latest.displayed) {
                actions.markNewsAsDisplayed([latest.id]);
            }
        }
        sync(document.body, (m$1(Body$1, { data: data, actions: actions, fonts: fonts, installation: installation })));
    }
    async function getInstallationData() {
        return new Promise((resolve) => {
            chrome.storage.local.get({ installation: {} }, (data) => {
                var _a;
                if ((_a = data === null || data === void 0 ? void 0 : data.installation) === null || _a === void 0 ? void 0 : _a.version) {
                    resolve(data.installation);
                }
                else {
                    resolve({});
                }
            });
        });
    }
    async function start() {
        const connector = new Connector();
        window.addEventListener('unload', () => connector.disconnect());
        const [data, fonts, installation] = await Promise.all([
            connector.getData(),
            getFontList(),
            getInstallationData(),
        ]);
        renderBody(data, fonts, installation, connector);
        connector.subscribeToChanges((data) => renderBody(data, fonts, installation, connector));
    }
    window.addEventListener('load', start);
    document.documentElement.classList.toggle('mobile', isMobile);
    document.documentElement.classList.toggle('firefox', isFirefox);
    {
        chrome.runtime.onMessage.addListener(({ type }) => {
            if (type === DebugMessageTypeBGtoUI.CSS_UPDATE) {
                document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
                    const url = link.href;
                    link.disabled = true;
                    const newLink = document.createElement('link');
                    newLink.rel = 'stylesheet';
                    newLink.href = url.replace(/\?.*$/, `?nocache=${Date.now()}`);
                    link.parentElement.insertBefore(newLink, link);
                    link.remove();
                });
            }
            if (type === DebugMessageTypeBGtoUI.UPDATE) {
                location.reload();
            }
        });
    }

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2Zvcm1zLm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL3N0YXRlLm1qcyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9sb2NhbGVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3V0aWxzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2J1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY2hlY2tib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbnRyb2wtZ3JvdXAvY29udHJvbC1ncm91cC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWF0aC1ldmFsLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21lZGlhLXF1ZXJ5LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3RleHQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvY29sb3IudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdGV4dGJveC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWF0aC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb2xvci1waWNrZXIvaHNiLXBpY2tlci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9kcm9wZG93bi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItZHJvcGRvd24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL292ZXJsYXkvaW5kZXgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbWVzc2FnZS1ib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL211bHRpLXN3aXRjaC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbmF2LWJ1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvcmVzZXQtYnV0dG9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy92aXJ0dWFsLXNjcm9sbC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvc2VsZWN0L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9zaG9ydGN1dC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdGhyb3R0bGUudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvc2xpZGVyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90YWItcGFuZWwvdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90YWItcGFuZWwvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHQtbGlzdC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdGltZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90aW1lLXJhbmdlLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdG9nZ2xlL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy91cGRvd24vdHJhY2sudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3VwZG93bi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvYXV0b21hdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9rZXlib2FyZC1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zZXR0aW5ncy1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zdW4tbW9vbi1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zeXN0ZW0taWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvaWNvbnMvd2F0Y2gtaWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbWFpbi1wYWdlL2FwcC1zd2l0Y2gudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL21haW4tcGFnZS9oZWxwLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jYWNoZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy91cmwudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLXRvZ2dsZS9jaGVja21hcmstaWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLXRvZ2dsZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbWFpbi1wYWdlL3NpdGUtdG9nZ2xlLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90aGVtZS1jb250cm9sLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9iYWNrZ3JvdW5kLWNvbG9yLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9mb3JtYXQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvYnJpZ2h0bmVzcy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvY29sb3Itc2NoZW1lLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9jb250cmFzdC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvZXhwb3J0LXRoZW1lLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9mb250LXBpY2tlci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvZ3JheXNjYWxlLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9pbW1lZGlhdGUtbW9kaWZ5LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvbW9kZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZGVmYXVsdHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvcmVzZXQtYnV0dG9uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9zY2hlbWUudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL3RoZW1lL2NvbnRyb2xzL3Njcm9sbGJhci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvc2VsZWN0aW9uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9zZXBpYS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvc3R5bGUtc3lzdGVtLWNvbnRyb2xzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90ZXh0LWNvbG9yLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90ZXh0LXN0cm9rZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvdXNlLWZvbnQudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3VpZC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9wcmVzZXQtcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9tYWluLXBhZ2UvdGhlbWUtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL21haW4tcGFnZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbmV3cy1zZWN0aW9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9wYWdlLXZpZXdlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvcGFnZS9jb2xsYXBzaWJsZS1wYW5lbC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvcGFnZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvYm9keS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9jdXN0b20tc2V0dGluZ3MtdG9nZ2xlL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2ZpbHRlci1zZXR0aW5ncy9tb2RlLXRvZ2dsZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9maWx0ZXItc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvaGVhZGVyL21vcmUtc2l0ZS1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9oZWFkZXIvbW9yZS10b2dnbGUtc2V0dGluZ3MudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvaGVhZGVyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2xvYWRlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9lbmdpbmUtc3dpdGNoL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2ZvbnQtc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvbW9yZS1zZXR0aW5ncy9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLWxpc3Qtc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvYm9keS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvaW5kZXgudHN4Il0sInNvdXJjZXNDb250ZW50IjpbIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5mdW5jdGlvbiBtKHRhZ09yQ29tcG9uZW50LCBwcm9wcywgLi4uY2hpbGRyZW4pIHtcbiAgICBwcm9wcyA9IHByb3BzIHx8IHt9O1xuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgIGNvbnN0IHRhZyA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiB0YWcsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGNvbnN0IGNvbXBvbmVudCA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiBjb21wb25lbnQsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICB0aHJvdyBuZXcgRXJyb3IoJ1Vuc3VwcG9ydGVkIHNwZWMgdHlwZScpO1xufVxuXG5leHBvcnQgeyBtIH07XG4iLCIvKiBtYWxldmljQDAuMjAuMiAtIEF1ZyAxMCwgMjAyNCAqL1xuZnVuY3Rpb24gY3JlYXRlUGx1Z2luc1N0b3JlKCkge1xuICAgIGNvbnN0IHBsdWdpbnMgPSBbXTtcbiAgICByZXR1cm4ge1xuICAgICAgICBhZGQocGx1Z2luKSB7XG4gICAgICAgICAgICBwbHVnaW5zLnB1c2gocGx1Z2luKTtcbiAgICAgICAgICAgIHJldHVybiB0aGlzO1xuICAgICAgICB9LFxuICAgICAgICBhcHBseShwcm9wcykge1xuICAgICAgICAgICAgbGV0IHJlc3VsdDtcbiAgICAgICAgICAgIGxldCBwbHVnaW47XG4gICAgICAgICAgICBjb25zdCB1c2VkUGx1Z2lucyA9IG5ldyBTZXQoKTtcbiAgICAgICAgICAgIGZvciAobGV0IGkgPSBwbHVnaW5zLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICAgICAgICAgICAgcGx1Z2luID0gcGx1Z2luc1tpXTtcbiAgICAgICAgICAgICAgICBpZiAodXNlZFBsdWdpbnMuaGFzKHBsdWdpbikpIHtcbiAgICAgICAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHJlc3VsdCA9IHBsdWdpbihwcm9wcyk7XG4gICAgICAgICAgICAgICAgaWYgKHJlc3VsdCAhPSBudWxsKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHVzZWRQbHVnaW5zLmFkZChwbHVnaW4pO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgIH0sXG4gICAgICAgIGRlbGV0ZShwbHVnaW4pIHtcbiAgICAgICAgICAgIGZvciAobGV0IGkgPSBwbHVnaW5zLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICAgICAgICAgICAgaWYgKHBsdWdpbnNbaV0gPT09IHBsdWdpbikge1xuICAgICAgICAgICAgICAgICAgICBwbHVnaW5zLnNwbGljZShpLCAxKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIHRoaXM7XG4gICAgICAgIH0sXG4gICAgICAgIGVtcHR5KCkge1xuICAgICAgICAgICAgcmV0dXJuIHBsdWdpbnMubGVuZ3RoID09PSAwO1xuICAgICAgICB9LFxuICAgIH07XG59XG5mdW5jdGlvbiBpdGVyYXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycywgaXRlcmF0b3IpIHtcbiAgICBwYWlyc1xuICAgICAgICAuZmlsdGVyKChba2V5XSkgPT4gdHlwZVtrZXldKVxuICAgICAgICAuZm9yRWFjaCgoW2tleSwgcGx1Z2luc10pID0+IHtcbiAgICAgICAgcmV0dXJuIHR5cGVba2V5XS5mb3JFYWNoKChwbHVnaW4pID0+IGl0ZXJhdG9yKHBsdWdpbnMsIHBsdWdpbikpO1xuICAgIH0pO1xufVxuZnVuY3Rpb24gYWRkQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycykge1xuICAgIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCAocGx1Z2lucywgcGx1Z2luKSA9PiBwbHVnaW5zLmFkZChwbHVnaW4pKTtcbn1cbmZ1bmN0aW9uIGRlbGV0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMpIHtcbiAgICBpdGVyYXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycywgKHBsdWdpbnMsIHBsdWdpbikgPT4gcGx1Z2lucy5kZWxldGUocGx1Z2luKSk7XG59XG5mdW5jdGlvbiBjcmVhdGVQbHVnaW5zQVBJKGtleSkge1xuICAgIGNvbnN0IGFwaSA9IHtcbiAgICAgICAgYWRkKHR5cGUsIHBsdWdpbikge1xuICAgICAgICAgICAgaWYgKCF0eXBlW2tleV0pIHtcbiAgICAgICAgICAgICAgICB0eXBlW2tleV0gPSBbXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHR5cGVba2V5XS5wdXNoKHBsdWdpbik7XG4gICAgICAgICAgICByZXR1cm4gYXBpO1xuICAgICAgICB9LFxuICAgIH07XG4gICAgcmV0dXJuIGFwaTtcbn1cblxuY29uc3QgWEhUTUxfTlMgPSAnaHR0cDovL3d3dy53My5vcmcvMTk5OS94aHRtbCc7XG5jb25zdCBTVkdfTlMgPSAnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnO1xuXG5jb25zdCBQTFVHSU5TX0NSRUFURV9FTEVNRU5UID0gU3ltYm9sKCk7XG5jb25zdCBwbHVnaW5zQ3JlYXRlRWxlbWVudCA9IGNyZWF0ZVBsdWdpbnNTdG9yZSgpO1xuZnVuY3Rpb24gY3JlYXRlRWxlbWVudChzcGVjLCBwYXJlbnQpIHtcbiAgICBjb25zdCByZXN1bHQgPSBwbHVnaW5zQ3JlYXRlRWxlbWVudC5hcHBseSh7IHNwZWMsIHBhcmVudCB9KTtcbiAgICBpZiAocmVzdWx0KSB7XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIGNvbnN0IHRhZyA9IHNwZWMudHlwZTtcbiAgICBpZiAodGFnID09PSAnc3ZnJykge1xuICAgICAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKFNWR19OUywgJ3N2ZycpO1xuICAgIH1cbiAgICBjb25zdCBuYW1lc3BhY2UgPSBwYXJlbnQubmFtZXNwYWNlVVJJO1xuICAgIGlmIChuYW1lc3BhY2UgPT09IFhIVE1MX05TIHx8IG5hbWVzcGFjZSA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVFbGVtZW50KHRhZyk7XG4gICAgfVxuICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMobmFtZXNwYWNlLCB0YWcpO1xufVxuXG5mdW5jdGlvbiBjbGFzc2VzKC4uLmFyZ3MpIHtcbiAgICBjb25zdCBjbGFzc2VzID0gW107XG4gICAgY29uc3QgcHJvY2VzcyA9IChjKSA9PiB7XG4gICAgICAgIGlmICghYylcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgaWYgKHR5cGVvZiBjID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKGMpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoYykpIHtcbiAgICAgICAgICAgIGMuZm9yRWFjaChwcm9jZXNzKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmICh0eXBlb2YgYyA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaCguLi5PYmplY3Qua2V5cyhjKS5maWx0ZXIoKGtleSkgPT4gQm9vbGVhbihjW2tleV0pKSk7XG4gICAgICAgIH1cbiAgICB9O1xuICAgIGFyZ3MuZm9yRWFjaChwcm9jZXNzKTtcbiAgICByZXR1cm4gY2xhc3Nlcy5qb2luKCcgJyk7XG59XG5mdW5jdGlvbiBzZXRJbmxpbmVDU1NQcm9wZXJ0eVZhbHVlKGVsZW1lbnQsIHByb3AsICR2YWx1ZSkge1xuICAgIGlmICgkdmFsdWUgIT0gbnVsbCAmJiAkdmFsdWUgIT09ICcnKSB7XG4gICAgICAgIGxldCB2YWx1ZSA9IFN0cmluZygkdmFsdWUpO1xuICAgICAgICBsZXQgaW1wb3J0YW50ID0gJyc7XG4gICAgICAgIGlmICh2YWx1ZS5lbmRzV2l0aCgnIWltcG9ydGFudCcpKSB7XG4gICAgICAgICAgICB2YWx1ZSA9IHZhbHVlLnN1YnN0cmluZygwLCB2YWx1ZS5sZW5ndGggLSAxMCk7XG4gICAgICAgICAgICBpbXBvcnRhbnQgPSAnaW1wb3J0YW50JztcbiAgICAgICAgfVxuICAgICAgICBlbGVtZW50LnN0eWxlLnNldFByb3BlcnR5KHByb3AsIHZhbHVlLCBpbXBvcnRhbnQpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgZWxlbWVudC5zdHlsZS5yZW1vdmVQcm9wZXJ0eShwcm9wKTtcbiAgICB9XG59XG5cbmZ1bmN0aW9uIGlzT2JqZWN0KHZhbHVlKSB7XG4gICAgcmV0dXJuIHZhbHVlICE9IG51bGwgJiYgdHlwZW9mIHZhbHVlID09PSAnb2JqZWN0Jztcbn1cblxuY29uc3QgZXZlbnRMaXN0ZW5lcnMgPSBuZXcgV2Vha01hcCgpO1xuZnVuY3Rpb24gYWRkRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgbGlzdGVuZXIpIHtcbiAgICBsZXQgbGlzdGVuZXJzO1xuICAgIGlmIChldmVudExpc3RlbmVycy5oYXMoZWxlbWVudCkpIHtcbiAgICAgICAgbGlzdGVuZXJzID0gZXZlbnRMaXN0ZW5lcnMuZ2V0KGVsZW1lbnQpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgbGlzdGVuZXJzID0gbmV3IE1hcCgpO1xuICAgICAgICBldmVudExpc3RlbmVycy5zZXQoZWxlbWVudCwgbGlzdGVuZXJzKTtcbiAgICB9XG4gICAgaWYgKGxpc3RlbmVycy5nZXQoZXZlbnQpICE9PSBsaXN0ZW5lcikge1xuICAgICAgICBpZiAobGlzdGVuZXJzLmhhcyhldmVudCkpIHtcbiAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzLmdldChldmVudCkpO1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQuYWRkRXZlbnRMaXN0ZW5lcihldmVudCwgbGlzdGVuZXIpO1xuICAgICAgICBsaXN0ZW5lcnMuc2V0KGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgfVxufVxuZnVuY3Rpb24gcmVtb3ZlRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCkge1xuICAgIGlmICghZXZlbnRMaXN0ZW5lcnMuaGFzKGVsZW1lbnQpKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbGlzdGVuZXJzID0gZXZlbnRMaXN0ZW5lcnMuZ2V0KGVsZW1lbnQpO1xuICAgIGVsZW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzLmdldChldmVudCkpO1xuICAgIGxpc3RlbmVycy5kZWxldGUoZXZlbnQpO1xufVxuXG5mdW5jdGlvbiBzZXRDbGFzc09iamVjdChlbGVtZW50LCBjbGFzc09iaikge1xuICAgIGNvbnN0IGNscyA9IEFycmF5LmlzQXJyYXkoY2xhc3NPYmopXG4gICAgICAgID8gY2xhc3NlcyguLi5jbGFzc09iailcbiAgICAgICAgOiBjbGFzc2VzKGNsYXNzT2JqKTtcbiAgICBpZiAoY2xzKSB7XG4gICAgICAgIGVsZW1lbnQuc2V0QXR0cmlidXRlKCdjbGFzcycsIGNscyk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBlbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgnY2xhc3MnKTtcbiAgICB9XG59XG5mdW5jdGlvbiBtZXJnZVZhbHVlcyhvYmosIG9sZCkge1xuICAgIGNvbnN0IHZhbHVlcyA9IG5ldyBNYXAoKTtcbiAgICBjb25zdCBuZXdQcm9wcyA9IG5ldyBTZXQoT2JqZWN0LmtleXMob2JqKSk7XG4gICAgY29uc3Qgb2xkUHJvcHMgPSBPYmplY3Qua2V5cyhvbGQpO1xuICAgIG9sZFByb3BzXG4gICAgICAgIC5maWx0ZXIoKHByb3ApID0+ICFuZXdQcm9wcy5oYXMocHJvcCkpXG4gICAgICAgIC5mb3JFYWNoKChwcm9wKSA9PiB2YWx1ZXMuc2V0KHByb3AsIG51bGwpKTtcbiAgICBuZXdQcm9wcy5mb3JFYWNoKChwcm9wKSA9PiB2YWx1ZXMuc2V0KHByb3AsIG9ialtwcm9wXSkpO1xuICAgIHJldHVybiB2YWx1ZXM7XG59XG5mdW5jdGlvbiBzZXRTdHlsZU9iamVjdChlbGVtZW50LCBzdHlsZU9iaiwgcHJldikge1xuICAgIGxldCBwcmV2T2JqO1xuICAgIGlmIChpc09iamVjdChwcmV2KSkge1xuICAgICAgICBwcmV2T2JqID0gcHJldjtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHByZXZPYmogPSB7fTtcbiAgICAgICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUoJ3N0eWxlJyk7XG4gICAgfVxuICAgIGNvbnN0IGRlY2xhcmF0aW9ucyA9IG1lcmdlVmFsdWVzKHN0eWxlT2JqLCBwcmV2T2JqKTtcbiAgICBkZWNsYXJhdGlvbnMuZm9yRWFjaCgoJHZhbHVlLCBwcm9wKSA9PiBzZXRJbmxpbmVDU1NQcm9wZXJ0eVZhbHVlKGVsZW1lbnQsIHByb3AsICR2YWx1ZSkpO1xufVxuZnVuY3Rpb24gc2V0RXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgbGlzdGVuZXIpIHtcbiAgICBpZiAodHlwZW9mIGxpc3RlbmVyID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGFkZEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIGxpc3RlbmVyKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHJlbW92ZUV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQpO1xuICAgIH1cbn1cbmNvbnN0IHNwZWNpYWxBdHRycyA9IG5ldyBTZXQoW1xuICAgICdrZXknLFxuICAgICdvbmNyZWF0ZScsXG4gICAgJ29udXBkYXRlJyxcbiAgICAnb25yZW5kZXInLFxuICAgICdvbnJlbW92ZScsXG5dKTtcbmNvbnN0IFBMVUdJTlNfU0VUX0FUVFJJQlVURSA9IFN5bWJvbCgpO1xuY29uc3QgcGx1Z2luc1NldEF0dHJpYnV0ZSA9IGNyZWF0ZVBsdWdpbnNTdG9yZSgpO1xuZnVuY3Rpb24gZ2V0UHJvcGVydHlWYWx1ZShvYmosIHByb3ApIHtcbiAgICByZXR1cm4gb2JqICYmIG9iai5oYXNPd25Qcm9wZXJ0eShwcm9wKSA/IG9ialtwcm9wXSA6IG51bGw7XG59XG5mdW5jdGlvbiBzeW5jQXR0cnMoZWxlbWVudCwgYXR0cnMsIHByZXYpIHtcbiAgICBjb25zdCB2YWx1ZXMgPSBtZXJnZVZhbHVlcyhhdHRycywgcHJldiB8fCB7fSk7XG4gICAgdmFsdWVzLmZvckVhY2goKHZhbHVlLCBhdHRyKSA9PiB7XG4gICAgICAgIGlmICghcGx1Z2luc1NldEF0dHJpYnV0ZS5lbXB0eSgpKSB7XG4gICAgICAgICAgICBjb25zdCByZXN1bHQgPSBwbHVnaW5zU2V0QXR0cmlidXRlLmFwcGx5KHtcbiAgICAgICAgICAgICAgICBlbGVtZW50LFxuICAgICAgICAgICAgICAgIGF0dHIsXG4gICAgICAgICAgICAgICAgdmFsdWUsXG4gICAgICAgICAgICAgICAgZ2V0IHByZXYoKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBnZXRQcm9wZXJ0eVZhbHVlKHByZXYsIGF0dHIpO1xuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIGlmIChyZXN1bHQgIT0gbnVsbCkge1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAoYXR0ciA9PT0gJ2NsYXNzJyAmJiBpc09iamVjdCh2YWx1ZSkpIHtcbiAgICAgICAgICAgIHNldENsYXNzT2JqZWN0KGVsZW1lbnQsIHZhbHVlKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChhdHRyID09PSAnc3R5bGUnICYmIGlzT2JqZWN0KHZhbHVlKSkge1xuICAgICAgICAgICAgY29uc3QgcHJldlZhbHVlID0gZ2V0UHJvcGVydHlWYWx1ZShwcmV2LCBhdHRyKTtcbiAgICAgICAgICAgIHNldFN0eWxlT2JqZWN0KGVsZW1lbnQsIHZhbHVlLCBwcmV2VmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKGF0dHIuc3RhcnRzV2l0aCgnb24nKSkge1xuICAgICAgICAgICAgY29uc3QgZXZlbnQgPSBhdHRyLnN1YnN0cmluZygyKTtcbiAgICAgICAgICAgIHNldEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIHZhbHVlKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChzcGVjaWFsQXR0cnMuaGFzKGF0dHIpKSA7XG4gICAgICAgIGVsc2UgaWYgKHZhbHVlID09IG51bGwgfHwgdmFsdWUgPT09IGZhbHNlKSB7XG4gICAgICAgICAgICBlbGVtZW50LnJlbW92ZUF0dHJpYnV0ZShhdHRyKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGVsZW1lbnQuc2V0QXR0cmlidXRlKGF0dHIsIHZhbHVlID09PSB0cnVlID8gJycgOiBTdHJpbmcodmFsdWUpKTtcbiAgICAgICAgfVxuICAgIH0pO1xufVxuXG5jbGFzcyBMaW5rZWRMaXN0IHtcbiAgICBjb25zdHJ1Y3RvciguLi5pdGVtcykge1xuICAgICAgICB0aGlzLm5leHRzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgdGhpcy5wcmV2cyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgICAgIHRoaXMuZmlyc3QgPSBudWxsO1xuICAgICAgICB0aGlzLmxhc3QgPSBudWxsO1xuICAgICAgICBpdGVtcy5mb3JFYWNoKChpdGVtKSA9PiB0aGlzLnB1c2goaXRlbSkpO1xuICAgIH1cbiAgICBlbXB0eSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuZmlyc3QgPT0gbnVsbDtcbiAgICB9XG4gICAgcHVzaChpdGVtKSB7XG4gICAgICAgIGlmICh0aGlzLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIHRoaXMuZmlyc3QgPSBpdGVtO1xuICAgICAgICAgICAgdGhpcy5sYXN0ID0gaXRlbTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMubmV4dHMuc2V0KHRoaXMubGFzdCwgaXRlbSk7XG4gICAgICAgICAgICB0aGlzLnByZXZzLnNldChpdGVtLCB0aGlzLmxhc3QpO1xuICAgICAgICAgICAgdGhpcy5sYXN0ID0gaXRlbTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBpbnNlcnRCZWZvcmUobmV3SXRlbSwgcmVmSXRlbSkge1xuICAgICAgICBjb25zdCBwcmV2ID0gdGhpcy5iZWZvcmUocmVmSXRlbSk7XG4gICAgICAgIHRoaXMucHJldnMuc2V0KG5ld0l0ZW0sIHByZXYpO1xuICAgICAgICB0aGlzLm5leHRzLnNldChuZXdJdGVtLCByZWZJdGVtKTtcbiAgICAgICAgdGhpcy5wcmV2cy5zZXQocmVmSXRlbSwgbmV3SXRlbSk7XG4gICAgICAgIHByZXYgJiYgdGhpcy5uZXh0cy5zZXQocHJldiwgbmV3SXRlbSk7XG4gICAgICAgIHJlZkl0ZW0gPT09IHRoaXMuZmlyc3QgJiYgKHRoaXMuZmlyc3QgPSBuZXdJdGVtKTtcbiAgICB9XG4gICAgZGVsZXRlKGl0ZW0pIHtcbiAgICAgICAgY29uc3QgcHJldiA9IHRoaXMuYmVmb3JlKGl0ZW0pO1xuICAgICAgICBjb25zdCBuZXh0ID0gdGhpcy5hZnRlcihpdGVtKTtcbiAgICAgICAgcHJldiAmJiB0aGlzLm5leHRzLnNldChwcmV2LCBuZXh0KTtcbiAgICAgICAgbmV4dCAmJiB0aGlzLnByZXZzLnNldChuZXh0LCBwcmV2KTtcbiAgICAgICAgaXRlbSA9PT0gdGhpcy5maXJzdCAmJiAodGhpcy5maXJzdCA9IG5leHQpO1xuICAgICAgICBpdGVtID09PSB0aGlzLmxhc3QgJiYgKHRoaXMubGFzdCA9IHByZXYpO1xuICAgIH1cbiAgICBiZWZvcmUoaXRlbSkge1xuICAgICAgICByZXR1cm4gdGhpcy5wcmV2cy5nZXQoaXRlbSkgfHwgbnVsbDtcbiAgICB9XG4gICAgYWZ0ZXIoaXRlbSkge1xuICAgICAgICByZXR1cm4gdGhpcy5uZXh0cy5nZXQoaXRlbSkgfHwgbnVsbDtcbiAgICB9XG4gICAgbG9vcChpdGVyYXRvcikge1xuICAgICAgICBpZiAodGhpcy5lbXB0eSgpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgbGV0IGN1cnJlbnQgPSB0aGlzLmZpcnN0O1xuICAgICAgICBkbyB7XG4gICAgICAgICAgICBpZiAoaXRlcmF0b3IoY3VycmVudCkpIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSB3aGlsZSAoKGN1cnJlbnQgPSB0aGlzLmFmdGVyKGN1cnJlbnQpKSk7XG4gICAgfVxuICAgIGNvcHkoKSB7XG4gICAgICAgIGNvbnN0IGxpc3QgPSBuZXcgTGlua2VkTGlzdCgpO1xuICAgICAgICB0aGlzLmxvb3AoKGl0ZW0pID0+IHtcbiAgICAgICAgICAgIGxpc3QucHVzaChpdGVtKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiBsaXN0O1xuICAgIH1cbiAgICBmb3JFYWNoKGl0ZXJhdG9yKSB7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgaXRlcmF0b3IoaXRlbSk7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmaW5kKGl0ZXJhdG9yKSB7XG4gICAgICAgIGxldCByZXN1bHQgPSBudWxsO1xuICAgICAgICB0aGlzLmxvb3AoKGl0ZW0pID0+IHtcbiAgICAgICAgICAgIGlmIChpdGVyYXRvcihpdGVtKSkge1xuICAgICAgICAgICAgICAgIHJlc3VsdCA9IGl0ZW07XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBtYXAoaXRlcmF0b3IpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0cyA9IFtdO1xuICAgICAgICB0aGlzLmxvb3AoKGl0ZW0pID0+IHtcbiAgICAgICAgICAgIHJlc3VsdHMucHVzaChpdGVyYXRvcihpdGVtKSk7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgICAgICByZXR1cm4gcmVzdWx0cztcbiAgICB9XG59XG5cbmZ1bmN0aW9uIG1hdGNoQ2hpbGRyZW4odm5vZGUsIG9sZCkge1xuICAgIGNvbnN0IG9sZENoaWxkcmVuID0gb2xkLmNoaWxkcmVuKCk7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW5CeUtleSA9IG5ldyBNYXAoKTtcbiAgICBjb25zdCBvbGRDaGlsZHJlbldpdGhvdXRLZXkgPSBbXTtcbiAgICBvbGRDaGlsZHJlbi5mb3JFYWNoKCh2KSA9PiB7XG4gICAgICAgIGNvbnN0IGtleSA9IHYua2V5KCk7XG4gICAgICAgIGlmIChrZXkgPT0gbnVsbCkge1xuICAgICAgICAgICAgb2xkQ2hpbGRyZW5XaXRob3V0S2V5LnB1c2godik7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBvbGRDaGlsZHJlbkJ5S2V5LnNldChrZXksIHYpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgY29uc3QgY2hpbGRyZW4gPSB2bm9kZS5jaGlsZHJlbigpO1xuICAgIGNvbnN0IG1hdGNoZXMgPSBbXTtcbiAgICBjb25zdCB1bm1hdGNoZWQgPSBuZXcgU2V0KG9sZENoaWxkcmVuKTtcbiAgICBjb25zdCBrZXlzID0gbmV3IFNldCgpO1xuICAgIGNoaWxkcmVuLmZvckVhY2goKHYpID0+IHtcbiAgICAgICAgbGV0IG1hdGNoID0gbnVsbDtcbiAgICAgICAgbGV0IGd1ZXNzID0gbnVsbDtcbiAgICAgICAgY29uc3Qga2V5ID0gdi5rZXkoKTtcbiAgICAgICAgaWYgKGtleSAhPSBudWxsKSB7XG4gICAgICAgICAgICBpZiAoa2V5cy5oYXMoa2V5KSkge1xuICAgICAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcignRHVwbGljYXRlIGtleScpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAga2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICAgIGlmIChvbGRDaGlsZHJlbkJ5S2V5LmhhcyhrZXkpKSB7XG4gICAgICAgICAgICAgICAgZ3Vlc3MgPSBvbGRDaGlsZHJlbkJ5S2V5LmdldChrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKG9sZENoaWxkcmVuV2l0aG91dEtleS5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICBndWVzcyA9IG9sZENoaWxkcmVuV2l0aG91dEtleS5zaGlmdCgpO1xuICAgICAgICB9XG4gICAgICAgIGlmICh2Lm1hdGNoZXMoZ3Vlc3MpKSB7XG4gICAgICAgICAgICBtYXRjaCA9IGd1ZXNzO1xuICAgICAgICB9XG4gICAgICAgIG1hdGNoZXMucHVzaChbdiwgbWF0Y2hdKTtcbiAgICAgICAgaWYgKG1hdGNoKSB7XG4gICAgICAgICAgICB1bm1hdGNoZWQuZGVsZXRlKG1hdGNoKTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiB7IG1hdGNoZXMsIHVubWF0Y2hlZCB9O1xufVxuXG5mdW5jdGlvbiBleGVjdXRlKHZub2RlLCBvbGQsIHZkb20pIHtcbiAgICBjb25zdCBkaWRNYXRjaCA9IHZub2RlICYmIG9sZCAmJiB2bm9kZS5tYXRjaGVzKG9sZCk7XG4gICAgaWYgKGRpZE1hdGNoICYmIHZub2RlLnBhcmVudCgpID09PSBvbGQucGFyZW50KCkpIHtcbiAgICAgICAgdmRvbS5yZXBsYWNlVk5vZGUob2xkLCB2bm9kZSk7XG4gICAgfVxuICAgIGVsc2UgaWYgKHZub2RlKSB7XG4gICAgICAgIHZkb20uYWRkVk5vZGUodm5vZGUpO1xuICAgIH1cbiAgICBjb25zdCBjb250ZXh0ID0gdmRvbS5nZXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIGNvbnN0IG9sZENvbnRleHQgPSB2ZG9tLmdldFZOb2RlQ29udGV4dChvbGQpO1xuICAgIGlmIChvbGQgJiYgIWRpZE1hdGNoKSB7XG4gICAgICAgIG9sZC5kZXRhY2gob2xkQ29udGV4dCk7XG4gICAgICAgIG9sZC5jaGlsZHJlbigpLmZvckVhY2goKHYpID0+IGV4ZWN1dGUobnVsbCwgdiwgdmRvbSkpO1xuICAgICAgICBvbGQuZGV0YWNoZWQob2xkQ29udGV4dCk7XG4gICAgfVxuICAgIGlmICh2bm9kZSAmJiAhZGlkTWF0Y2gpIHtcbiAgICAgICAgdm5vZGUuYXR0YWNoKGNvbnRleHQpO1xuICAgICAgICB2bm9kZS5jaGlsZHJlbigpLmZvckVhY2goKHYpID0+IGV4ZWN1dGUodiwgbnVsbCwgdmRvbSkpO1xuICAgICAgICB2bm9kZS5hdHRhY2hlZChjb250ZXh0KTtcbiAgICB9XG4gICAgaWYgKGRpZE1hdGNoKSB7XG4gICAgICAgIGNvbnN0IHJlc3VsdCA9IHZub2RlLnVwZGF0ZShvbGQsIGNvbnRleHQpO1xuICAgICAgICBpZiAocmVzdWx0ICE9PSB2ZG9tLkxFQVZFKSB7XG4gICAgICAgICAgICBjb25zdCB7IG1hdGNoZXMsIHVubWF0Y2hlZCB9ID0gbWF0Y2hDaGlsZHJlbih2bm9kZSwgb2xkKTtcbiAgICAgICAgICAgIHVubWF0Y2hlZC5mb3JFYWNoKCh2KSA9PiBleGVjdXRlKG51bGwsIHYsIHZkb20pKTtcbiAgICAgICAgICAgIG1hdGNoZXMuZm9yRWFjaCgoW3YsIG9dKSA9PiBleGVjdXRlKHYsIG8sIHZkb20pKTtcbiAgICAgICAgICAgIHZub2RlLnVwZGF0ZWQoY29udGV4dCk7XG4gICAgICAgIH1cbiAgICB9XG59XG5cbmZ1bmN0aW9uIG0odGFnT3JDb21wb25lbnQsIHByb3BzLCAuLi5jaGlsZHJlbikge1xuICAgIHByb3BzID0gcHJvcHMgfHwge307XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgY29uc3QgdGFnID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IHRhZywgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29uc3QgY29tcG9uZW50ID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IGNvbXBvbmVudCwgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5zdXBwb3J0ZWQgc3BlYyB0eXBlJyk7XG59XG5mdW5jdGlvbiBpc1NwZWMoeCkge1xuICAgIHJldHVybiBpc09iamVjdCh4KSAmJiB4LnR5cGUgIT0gbnVsbCAmJiB4Lm5vZGVUeXBlID09IG51bGw7XG59XG5mdW5jdGlvbiBpc05vZGVTcGVjKHgpIHtcbiAgICByZXR1cm4gaXNTcGVjKHgpICYmIHR5cGVvZiB4LnR5cGUgPT09ICdzdHJpbmcnO1xufVxuZnVuY3Rpb24gaXNDb21wb25lbnRTcGVjKHgpIHtcbiAgICByZXR1cm4gaXNTcGVjKHgpICYmIHR5cGVvZiB4LnR5cGUgPT09ICdmdW5jdGlvbic7XG59XG5cbmNsYXNzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IocGFyZW50KSB7XG4gICAgICAgIHRoaXMucGFyZW50Vk5vZGUgPSBwYXJlbnQ7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHBhcmVudCh2bm9kZSkge1xuICAgICAgICBpZiAodm5vZGUpIHtcbiAgICAgICAgICAgIHRoaXMucGFyZW50Vk5vZGUgPSB2bm9kZTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdGhpcy5wYXJlbnRWTm9kZTtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiBbXTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHsgfVxuICAgIGRldGFjaChjb250ZXh0KSB7IH1cbiAgICB1cGRhdGUob2xkLCBjb250ZXh0KSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7IH1cbiAgICBkZXRhY2hlZChjb250ZXh0KSB7IH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHsgfVxufVxuZnVuY3Rpb24gbm9kZU1hdGNoZXNTcGVjKG5vZGUsIHNwZWMpIHtcbiAgICByZXR1cm4gKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50ICYmXG4gICAgICAgICgobm9kZS5uYW1lc3BhY2VVUkkgPT09IFhIVE1MX05TICYmXG4gICAgICAgICAgICBzcGVjLnR5cGUgPT09IG5vZGUudGFnTmFtZS50b0xvY2FsZUxvd2VyQ2FzZSgpKSB8fFxuICAgICAgICAgICAgKG5vZGUubmFtZXNwYWNlVVJJICE9PSBYSFRNTF9OUyAmJiBzcGVjLnR5cGUgPT09IG5vZGUudGFnTmFtZSkpKTtcbn1cbmNvbnN0IHJlZmluZWRFbGVtZW50cyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiBtYXJrRWxlbWVudEFzUmVmaW5lZChlbGVtZW50LCB2ZG9tKSB7XG4gICAgbGV0IHJlZmluZWQ7XG4gICAgaWYgKHJlZmluZWRFbGVtZW50cy5oYXModmRvbSkpIHtcbiAgICAgICAgcmVmaW5lZCA9IHJlZmluZWRFbGVtZW50cy5nZXQodmRvbSk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICByZWZpbmVkID0gbmV3IFdlYWtTZXQoKTtcbiAgICAgICAgcmVmaW5lZEVsZW1lbnRzLnNldCh2ZG9tLCByZWZpbmVkKTtcbiAgICB9XG4gICAgcmVmaW5lZC5hZGQoZWxlbWVudCk7XG59XG5mdW5jdGlvbiBpc0VsZW1lbnRSZWZpbmVkKGVsZW1lbnQsIHZkb20pIHtcbiAgICByZXR1cm4gcmVmaW5lZEVsZW1lbnRzLmhhcyh2ZG9tKSAmJiByZWZpbmVkRWxlbWVudHMuZ2V0KHZkb20pLmhhcyhlbGVtZW50KTtcbn1cbmNsYXNzIEVsZW1lbnRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Ioc3BlYywgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMuc3BlYyA9IHNwZWM7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIChvdGhlciBpbnN0YW5jZW9mIEVsZW1lbnRWTm9kZSAmJiB0aGlzLnNwZWMudHlwZSA9PT0gb3RoZXIuc3BlYy50eXBlKTtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5zcGVjLnByb3BzLmtleTtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiBbdGhpcy5jaGlsZF07XG4gICAgfVxuICAgIGdldEV4aXN0aW5nRWxlbWVudChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHBhcmVudCA9IGNvbnRleHQucGFyZW50O1xuICAgICAgICBjb25zdCBleGlzdGluZyA9IGNvbnRleHQubm9kZTtcbiAgICAgICAgbGV0IGVsZW1lbnQ7XG4gICAgICAgIGlmIChub2RlTWF0Y2hlc1NwZWMoZXhpc3RpbmcsIHRoaXMuc3BlYykpIHtcbiAgICAgICAgICAgIGVsZW1lbnQgPSBleGlzdGluZztcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmICghaXNFbGVtZW50UmVmaW5lZChwYXJlbnQsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChwYXJlbnQpKSB7XG4gICAgICAgICAgICBjb25zdCBzaWJsaW5nID0gY29udGV4dC5zaWJsaW5nO1xuICAgICAgICAgICAgY29uc3QgZ3Vlc3MgPSBzaWJsaW5nXG4gICAgICAgICAgICAgICAgPyBzaWJsaW5nLm5leHRFbGVtZW50U2libGluZ1xuICAgICAgICAgICAgICAgIDogcGFyZW50LmZpcnN0RWxlbWVudENoaWxkO1xuICAgICAgICAgICAgaWYgKGd1ZXNzICYmICFjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQoZ3Vlc3MpKSB7XG4gICAgICAgICAgICAgICAgaWYgKG5vZGVNYXRjaGVzU3BlYyhndWVzcywgdGhpcy5zcGVjKSkge1xuICAgICAgICAgICAgICAgICAgICBlbGVtZW50ID0gZ3Vlc3M7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICBwYXJlbnQucmVtb3ZlQ2hpbGQoZ3Vlc3MpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZWxlbWVudDtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgbGV0IGVsZW1lbnQ7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZXRFeGlzdGluZ0VsZW1lbnQoY29udGV4dCk7XG4gICAgICAgIGlmIChleGlzdGluZykge1xuICAgICAgICAgICAgZWxlbWVudCA9IGV4aXN0aW5nO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgZWxlbWVudCA9IGNyZWF0ZUVsZW1lbnQodGhpcy5zcGVjLCBjb250ZXh0LnBhcmVudCk7XG4gICAgICAgICAgICBtYXJrRWxlbWVudEFzUmVmaW5lZChlbGVtZW50LCBjb250ZXh0LnZkb20pO1xuICAgICAgICB9XG4gICAgICAgIHN5bmNBdHRycyhlbGVtZW50LCB0aGlzLnNwZWMucHJvcHMsIG51bGwpO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlRE9NVk5vZGUoZWxlbWVudCwgdGhpcy5zcGVjLmNoaWxkcmVuLCB0aGlzLCBmYWxzZSk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgY29uc3QgZWxlbWVudCA9IHByZXZDb250ZXh0Lm5vZGU7XG4gICAgICAgIHN5bmNBdHRycyhlbGVtZW50LCB0aGlzLnNwZWMucHJvcHMsIHByZXYuc3BlYy5wcm9wcyk7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCB0aGlzLnNwZWMuY2hpbGRyZW4sIHRoaXMsIGZhbHNlKTtcbiAgICB9XG4gICAgYXR0YWNoZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9uY3JlYXRlLCBvbnJlbmRlciB9ID0gdGhpcy5zcGVjLnByb3BzO1xuICAgICAgICBpZiAob25jcmVhdGUpIHtcbiAgICAgICAgICAgIG9uY3JlYXRlKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9ucmVuZGVyKSB7XG4gICAgICAgICAgICBvbnJlbmRlcihjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGRldGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbnJlbW92ZSB9ID0gdGhpcy5zcGVjLnByb3BzO1xuICAgICAgICBpZiAob25yZW1vdmUpIHtcbiAgICAgICAgICAgIG9ucmVtb3ZlKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgdXBkYXRlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb251cGRhdGUsIG9ucmVuZGVyIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbnVwZGF0ZSkge1xuICAgICAgICAgICAgb251cGRhdGUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAob25yZW5kZXIpIHtcbiAgICAgICAgICAgIG9ucmVuZGVyKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG59XG5jb25zdCBzeW1ib2xzID0ge1xuICAgIENSRUFURUQ6IFN5bWJvbCgpLFxuICAgIFJFTU9WRUQ6IFN5bWJvbCgpLFxuICAgIFVQREFURUQ6IFN5bWJvbCgpLFxuICAgIFJFTkRFUkVEOiBTeW1ib2woKSxcbiAgICBBQ1RJVkU6IFN5bWJvbCgpLFxuICAgIERFRkFVTFRTX0FTU0lHTkVEOiBTeW1ib2woKSxcbn07XG5jb25zdCBkb21QbHVnaW5zID0gW1xuICAgIFtQTFVHSU5TX0NSRUFURV9FTEVNRU5ULCBwbHVnaW5zQ3JlYXRlRWxlbWVudF0sXG4gICAgW1BMVUdJTlNfU0VUX0FUVFJJQlVURSwgcGx1Z2luc1NldEF0dHJpYnV0ZV0sXG5dO1xuY2xhc3MgQ29tcG9uZW50Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHNwZWMsIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLmxvY2sgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5zcGVjID0gc3BlYztcbiAgICAgICAgdGhpcy5wcmV2ID0gbnVsbDtcbiAgICAgICAgdGhpcy5zdG9yZSA9IHt9O1xuICAgICAgICB0aGlzLnN0b3JlW3N5bWJvbHMuQUNUSVZFXSA9IHRoaXM7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIChvdGhlciBpbnN0YW5jZW9mIENvbXBvbmVudFZOb2RlICYmXG4gICAgICAgICAgICB0aGlzLnNwZWMudHlwZSA9PT0gb3RoZXIuc3BlYy50eXBlKTtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5zcGVjLnByb3BzLmtleTtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiBbdGhpcy5jaGlsZF07XG4gICAgfVxuICAgIGNyZWF0ZUNvbnRleHQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IHBhcmVudCB9ID0gY29udGV4dDtcbiAgICAgICAgY29uc3QgeyBzcGVjLCBwcmV2LCBzdG9yZSB9ID0gdGhpcztcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIHNwZWMsXG4gICAgICAgICAgICBwcmV2LFxuICAgICAgICAgICAgc3RvcmUsXG4gICAgICAgICAgICBnZXQgbm9kZSgpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gY29udGV4dC5ub2RlO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGdldCBub2RlcygpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gY29udGV4dC5ub2RlcztcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBwYXJlbnQsXG4gICAgICAgICAgICBvbkNyZWF0ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5DUkVBVEVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uVXBkYXRlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlVQREFURURdID0gZm4pLFxuICAgICAgICAgICAgb25SZW1vdmU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuUkVNT1ZFRF0gPSBmbiksXG4gICAgICAgICAgICBvblJlbmRlcjogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5SRU5ERVJFRF0gPSBmbiksXG4gICAgICAgICAgICByZWZyZXNoOiAoKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgYWN0aXZlVk5vZGUgPSBzdG9yZVtzeW1ib2xzLkFDVElWRV07XG4gICAgICAgICAgICAgICAgYWN0aXZlVk5vZGUucmVmcmVzaChjb250ZXh0KTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBsZWF2ZTogKCkgPT4gY29udGV4dC52ZG9tLkxFQVZFLFxuICAgICAgICAgICAgZ2V0U3RvcmU6IChkZWZhdWx0cykgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChkZWZhdWx0cyAmJiAhc3RvcmVbc3ltYm9scy5ERUZBVUxUU19BU1NJR05FRF0pIHtcbiAgICAgICAgICAgICAgICAgICAgT2JqZWN0LmVudHJpZXMoZGVmYXVsdHMpLmZvckVhY2goKFtwcm9wLCB2YWx1ZV0pID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlW3Byb3BdID0gdmFsdWU7XG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZVtzeW1ib2xzLkRFRkFVTFRTX0FTU0lHTkVEXSA9IHRydWU7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHJldHVybiBzdG9yZTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgIH07XG4gICAgfVxuICAgIHVuYm94KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgQ29tcG9uZW50ID0gdGhpcy5zcGVjLnR5cGU7XG4gICAgICAgIGNvbnN0IHByb3BzID0gdGhpcy5zcGVjLnByb3BzO1xuICAgICAgICBjb25zdCBjaGlsZHJlbiA9IHRoaXMuc3BlYy5jaGlsZHJlbjtcbiAgICAgICAgdGhpcy5sb2NrID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBDb21wb25lbnRWTm9kZS5jb250ZXh0O1xuICAgICAgICBDb21wb25lbnRWTm9kZS5jb250ZXh0ID0gdGhpcy5jcmVhdGVDb250ZXh0KGNvbnRleHQpO1xuICAgICAgICBsZXQgdW5ib3hlZCA9IG51bGw7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICB1bmJveGVkID0gQ29tcG9uZW50KHByb3BzLCAuLi5jaGlsZHJlbik7XG4gICAgICAgIH1cbiAgICAgICAgZmluYWxseSB7XG4gICAgICAgICAgICBDb21wb25lbnRWTm9kZS5jb250ZXh0ID0gcHJldkNvbnRleHQ7XG4gICAgICAgICAgICB0aGlzLmxvY2sgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdW5ib3hlZDtcbiAgICB9XG4gICAgcmVmcmVzaChjb250ZXh0KSB7XG4gICAgICAgIGlmICh0aGlzLmxvY2spIHtcbiAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcignQ2FsbGluZyByZWZyZXNoIGR1cmluZyB1bmJveGluZyBjYXVzZXMgaW5maW5pdGUgbG9vcCcpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucHJldiA9IHRoaXMuc3BlYztcbiAgICAgICAgY29uc3QgbGF0ZXN0Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQodGhpcyk7XG4gICAgICAgIGNvbnN0IHVuYm94ZWQgPSB0aGlzLnVuYm94KGxhdGVzdENvbnRleHQpO1xuICAgICAgICBpZiAodW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgcHJldkNoaWxkID0gdGhpcy5jaGlsZDtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHVuYm94ZWQsIHRoaXMpO1xuICAgICAgICBjb250ZXh0LnZkb20uZXhlY3V0ZSh0aGlzLmNoaWxkLCBwcmV2Q2hpbGQpO1xuICAgICAgICB0aGlzLnVwZGF0ZWQoY29udGV4dCk7XG4gICAgfVxuICAgIGFkZFBsdWdpbnMoKSB7XG4gICAgICAgIGFkZENvbXBvbmVudFBsdWdpbnModGhpcy5zcGVjLnR5cGUsIGRvbVBsdWdpbnMpO1xuICAgIH1cbiAgICBkZWxldGVQbHVnaW5zKCkge1xuICAgICAgICBkZWxldGVDb21wb25lbnRQbHVnaW5zKHRoaXMuc3BlYy50eXBlLCBkb21QbHVnaW5zKTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5hZGRQbHVnaW5zKCk7XG4gICAgICAgIGNvbnN0IHVuYm94ZWQgPSB0aGlzLnVuYm94KGNvbnRleHQpO1xuICAgICAgICBjb25zdCBjaGlsZFNwZWMgPSB1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUgPyBudWxsIDogdW5ib3hlZDtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKGNoaWxkU3BlYywgdGhpcyk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuc3RvcmUgPSBwcmV2LnN0b3JlO1xuICAgICAgICB0aGlzLnByZXYgPSBwcmV2LnNwZWM7XG4gICAgICAgIHRoaXMuc3RvcmVbc3ltYm9scy5BQ1RJVkVdID0gdGhpcztcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICB0aGlzLmFkZFBsdWdpbnMoKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3gocHJldkNvbnRleHQpO1xuICAgICAgICBsZXQgcmVzdWx0ID0gbnVsbDtcbiAgICAgICAgaWYgKHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSkge1xuICAgICAgICAgICAgcmVzdWx0ID0gdW5ib3hlZDtcbiAgICAgICAgICAgIHRoaXMuY2hpbGQgPSBwcmV2LmNoaWxkO1xuICAgICAgICAgICAgY29udGV4dC52ZG9tLmFkb3B0Vk5vZGUodGhpcy5jaGlsZCwgdGhpcyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUodW5ib3hlZCwgdGhpcyk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgaGFuZGxlKGV2ZW50LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGZuID0gdGhpcy5zdG9yZVtldmVudF07XG4gICAgICAgIGlmIChmbikge1xuICAgICAgICAgICAgY29uc3Qgbm9kZXMgPSBjb250ZXh0Lm5vZGVzLmxlbmd0aCA9PT0gMCA/IFtudWxsXSA6IGNvbnRleHQubm9kZXM7XG4gICAgICAgICAgICBmbiguLi5ub2Rlcyk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgYXR0YWNoZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmRlbGV0ZVBsdWdpbnMoKTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5DUkVBVEVELCBjb250ZXh0KTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5SRU5ERVJFRCwgY29udGV4dCk7XG4gICAgfVxuICAgIGRldGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5SRU1PVkVELCBjb250ZXh0KTtcbiAgICB9XG4gICAgdXBkYXRlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuZGVsZXRlUGx1Z2lucygpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlVQREFURUQsIGNvbnRleHQpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTkRFUkVELCBjb250ZXh0KTtcbiAgICB9XG59XG5Db21wb25lbnRWTm9kZS5jb250ZXh0ID0gbnVsbDtcbmZ1bmN0aW9uIGdldENvbXBvbmVudENvbnRleHQoKSB7XG4gICAgcmV0dXJuIENvbXBvbmVudFZOb2RlLmNvbnRleHQ7XG59XG5jbGFzcyBUZXh0Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHRleHQsIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLnRleHQgPSB0ZXh0O1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIFRleHRWTm9kZTtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiBbdGhpcy5jaGlsZF07XG4gICAgfVxuICAgIGdldEV4aXN0aW5nTm9kZShjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50IH0gPSBjb250ZXh0O1xuICAgICAgICBsZXQgbm9kZTtcbiAgICAgICAgaWYgKGNvbnRleHQubm9kZSBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgICAgIG5vZGUgPSBjb250ZXh0Lm5vZGU7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoIWlzRWxlbWVudFJlZmluZWQocGFyZW50LCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQocGFyZW50KSkge1xuICAgICAgICAgICAgY29uc3Qgc2libGluZyA9IGNvbnRleHQuc2libGluZztcbiAgICAgICAgICAgIGNvbnN0IGd1ZXNzID0gc2libGluZyA/IHNpYmxpbmcubmV4dFNpYmxpbmcgOiBwYXJlbnQuZmlyc3RDaGlsZDtcbiAgICAgICAgICAgIGlmIChndWVzcyAmJlxuICAgICAgICAgICAgICAgICFjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQoZ3Vlc3MpICYmXG4gICAgICAgICAgICAgICAgZ3Vlc3MgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgICAgICAgICAgbm9kZSA9IGd1ZXNzO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiBub2RlO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZ2V0RXhpc3RpbmdOb2RlKGNvbnRleHQpO1xuICAgICAgICBsZXQgbm9kZTtcbiAgICAgICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICAgICAgICBub2RlID0gZXhpc3Rpbmc7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gdGhpcy50ZXh0O1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgbm9kZSA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKHRoaXMudGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKG5vZGUsIHRoaXMpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIGNvbnN0IHsgbm9kZSB9ID0gcHJldkNvbnRleHQ7XG4gICAgICAgIGlmICh0aGlzLnRleHQgIT09IHByZXYudGV4dCkge1xuICAgICAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHRoaXMudGV4dDtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUobm9kZSwgdGhpcyk7XG4gICAgfVxufVxuY2xhc3MgSW5saW5lRnVuY3Rpb25WTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IoZm4sIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLmZuID0gZm47XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgSW5saW5lRnVuY3Rpb25WTm9kZTtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiBbdGhpcy5jaGlsZF07XG4gICAgfVxuICAgIGNhbGwoY29udGV4dCkge1xuICAgICAgICBjb25zdCBmbiA9IHRoaXMuZm47XG4gICAgICAgIGNvbnN0IGlubGluZUZuQ29udGV4dCA9IHtcbiAgICAgICAgICAgIHBhcmVudDogY29udGV4dC5wYXJlbnQsXG4gICAgICAgICAgICBnZXQgbm9kZSgpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gY29udGV4dC5ub2RlO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGdldCBub2RlcygpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gY29udGV4dC5ub2RlcztcbiAgICAgICAgICAgIH0sXG4gICAgICAgIH07XG4gICAgICAgIGNvbnN0IHJlc3VsdCA9IGZuKGlubGluZUZuQ29udGV4dCk7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShyZXN1bHQsIHRoaXMpO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLmNhbGwoY29udGV4dCk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgdGhpcy5jYWxsKHByZXZDb250ZXh0KTtcbiAgICB9XG59XG5jbGFzcyBOdWxsVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgTnVsbFZOb2RlO1xuICAgIH1cbn1cbmNsYXNzIERPTVZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3Rvcihub2RlLCBjaGlsZFNwZWNzLCBwYXJlbnQsIGlzTmF0aXZlKSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMubm9kZSA9IG5vZGU7XG4gICAgICAgIHRoaXMuY2hpbGRTcGVjcyA9IGNoaWxkU3BlY3M7XG4gICAgICAgIHRoaXMuaXNOYXRpdmUgPSBpc05hdGl2ZTtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBET01WTm9kZSAmJiB0aGlzLm5vZGUgPT09IG90aGVyLm5vZGU7XG4gICAgfVxuICAgIHdyYXAoKSB7XG4gICAgICAgIHRoaXMuY2hpbGRWTm9kZXMgPSB0aGlzLmNoaWxkU3BlY3MubWFwKChzcGVjKSA9PiBjcmVhdGVWTm9kZShzcGVjLCB0aGlzKSk7XG4gICAgfVxuICAgIGluc2VydE5vZGUoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IHBhcmVudCwgc2libGluZyB9ID0gY29udGV4dDtcbiAgICAgICAgY29uc3Qgc2hvdWxkSW5zZXJ0ID0gIShwYXJlbnQgPT09IHRoaXMubm9kZS5wYXJlbnRFbGVtZW50ICYmXG4gICAgICAgICAgICBzaWJsaW5nID09PSB0aGlzLm5vZGUucHJldmlvdXNTaWJsaW5nKTtcbiAgICAgICAgaWYgKHNob3VsZEluc2VydCkge1xuICAgICAgICAgICAgY29uc3QgdGFyZ2V0ID0gc2libGluZyA/IHNpYmxpbmcubmV4dFNpYmxpbmcgOiBwYXJlbnQuZmlyc3RDaGlsZDtcbiAgICAgICAgICAgIHBhcmVudC5pbnNlcnRCZWZvcmUodGhpcy5ub2RlLCB0YXJnZXQpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMud3JhcCgpO1xuICAgICAgICB0aGlzLmluc2VydE5vZGUoY29udGV4dCk7XG4gICAgfVxuICAgIGRldGFjaChjb250ZXh0KSB7XG4gICAgICAgIGNvbnRleHQucGFyZW50LnJlbW92ZUNoaWxkKHRoaXMubm9kZSk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIHRoaXMud3JhcCgpO1xuICAgICAgICB0aGlzLmluc2VydE5vZGUoY29udGV4dCk7XG4gICAgfVxuICAgIGNsZWFudXBET01DaGlsZHJlbihjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSB0aGlzLm5vZGU7XG4gICAgICAgIGZvciAobGV0IGN1cnJlbnQgPSBlbGVtZW50Lmxhc3RDaGlsZDsgY3VycmVudCAhPSBudWxsOykge1xuICAgICAgICAgICAgaWYgKGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChjdXJyZW50KSkge1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnByZXZpb3VzU2libGluZztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgICAgIGNvbnN0IHByZXYgPSBjdXJyZW50LnByZXZpb3VzU2libGluZztcbiAgICAgICAgICAgICAgICBlbGVtZW50LnJlbW92ZUNoaWxkKGN1cnJlbnQpO1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBwcmV2O1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIHJlZmluZShjb250ZXh0KSB7XG4gICAgICAgIGlmICghdGhpcy5pc05hdGl2ZSkge1xuICAgICAgICAgICAgdGhpcy5jbGVhbnVwRE9NQ2hpbGRyZW4oY29udGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgZWxlbWVudCA9IHRoaXMubm9kZTtcbiAgICAgICAgbWFya0VsZW1lbnRBc1JlZmluZWQoZWxlbWVudCwgY29udGV4dC52ZG9tKTtcbiAgICB9XG4gICAgYXR0YWNoZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG5vZGUgfSA9IHRoaXM7XG4gICAgICAgIGlmIChub2RlIGluc3RhbmNlb2YgRWxlbWVudCAmJlxuICAgICAgICAgICAgIWlzRWxlbWVudFJlZmluZWQobm9kZSwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKG5vZGUpKSB7XG4gICAgICAgICAgICB0aGlzLnJlZmluZShjb250ZXh0KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuY2hpbGRWTm9kZXM7XG4gICAgfVxufVxuZnVuY3Rpb24gaXNET01WTm9kZSh2KSB7XG4gICAgcmV0dXJuIHYgaW5zdGFuY2VvZiBET01WTm9kZTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZURPTVZOb2RlKG5vZGUsIGNoaWxkU3BlY3MsIHBhcmVudCwgaXNOYXRpdmUpIHtcbiAgICByZXR1cm4gbmV3IERPTVZOb2RlKG5vZGUsIGNoaWxkU3BlY3MsIHBhcmVudCwgaXNOYXRpdmUpO1xufVxuY2xhc3MgQXJyYXlWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IoaXRlbXMsIGtleSwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMuaXRlbXMgPSBpdGVtcztcbiAgICAgICAgdGhpcy5pZCA9IGtleTtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBBcnJheVZOb2RlO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmlkO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuY2hpbGRWTm9kZXM7XG4gICAgfVxuICAgIHdyYXAoKSB7XG4gICAgICAgIHRoaXMuY2hpbGRWTm9kZXMgPSB0aGlzLml0ZW1zLm1hcCgoc3BlYykgPT4gY3JlYXRlVk5vZGUoc3BlYywgdGhpcykpO1xuICAgIH1cbiAgICBhdHRhY2goKSB7XG4gICAgICAgIHRoaXMud3JhcCgpO1xuICAgIH1cbiAgICB1cGRhdGUoKSB7XG4gICAgICAgIHRoaXMud3JhcCgpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIGNyZWF0ZVZOb2RlKHNwZWMsIHBhcmVudCkge1xuICAgIGlmIChpc05vZGVTcGVjKHNwZWMpKSB7XG4gICAgICAgIHJldHVybiBuZXcgRWxlbWVudFZOb2RlKHNwZWMsIHBhcmVudCk7XG4gICAgfVxuICAgIGlmIChpc0NvbXBvbmVudFNwZWMoc3BlYykpIHtcbiAgICAgICAgaWYgKHNwZWMudHlwZSA9PT0gQXJyYXkpIHtcbiAgICAgICAgICAgIHJldHVybiBuZXcgQXJyYXlWTm9kZShzcGVjLmNoaWxkcmVuLCBzcGVjLnByb3BzLmtleSwgcGFyZW50KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbmV3IENvbXBvbmVudFZOb2RlKHNwZWMsIHBhcmVudCk7XG4gICAgfVxuICAgIGlmICh0eXBlb2Ygc3BlYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBUZXh0Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHNwZWMgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gbmV3IE51bGxWTm9kZShwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHNwZWMgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBJbmxpbmVGdW5jdGlvblZOb2RlKHNwZWMsIHBhcmVudCk7XG4gICAgfVxuICAgIGlmIChzcGVjIGluc3RhbmNlb2YgTm9kZSkge1xuICAgICAgICByZXR1cm4gY3JlYXRlRE9NVk5vZGUoc3BlYywgW10sIHBhcmVudCwgdHJ1ZSk7XG4gICAgfVxuICAgIGlmIChBcnJheS5pc0FycmF5KHNwZWMpKSB7XG4gICAgICAgIHJldHVybiBuZXcgQXJyYXlWTm9kZShzcGVjLCBudWxsLCBwYXJlbnQpO1xuICAgIH1cbiAgICB0aHJvdyBuZXcgRXJyb3IoJ1VuYWJsZSB0byBjcmVhdGUgdmlydHVhbCBub2RlIGZvciBzcGVjJyk7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZVZET00ocm9vdE5vZGUpIHtcbiAgICBjb25zdCBjb250ZXh0cyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgaHVicyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgcGFyZW50Tm9kZXMgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IHBhc3NpbmdMaW5rcyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgbGlua2VkUGFyZW50cyA9IG5ldyBXZWFrU2V0KCk7XG4gICAgY29uc3QgTEVBVkUgPSBTeW1ib2woKTtcbiAgICBmdW5jdGlvbiBleGVjdXRlJDEodm5vZGUsIG9sZCkge1xuICAgICAgICBleGVjdXRlKHZub2RlLCBvbGQsIHZkb20pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdFZOb2RlQ29udGV4dCh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnROb2RlID0gcGFyZW50Tm9kZXMuZ2V0KHZub2RlKTtcbiAgICAgICAgY29udGV4dHMuc2V0KHZub2RlLCB7XG4gICAgICAgICAgICBwYXJlbnQ6IHBhcmVudE5vZGUsXG4gICAgICAgICAgICBnZXQgbm9kZSgpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBsaW5rZWQgPSBwYXNzaW5nTGlua3NcbiAgICAgICAgICAgICAgICAgICAgLmdldCh2bm9kZSlcbiAgICAgICAgICAgICAgICAgICAgLmZpbmQoKGxpbmspID0+IGxpbmsubm9kZSAhPSBudWxsKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gbGlua2VkID8gbGlua2VkLm5vZGUgOiBudWxsO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGdldCBub2RlcygpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gcGFzc2luZ0xpbmtzXG4gICAgICAgICAgICAgICAgICAgIC5nZXQodm5vZGUpXG4gICAgICAgICAgICAgICAgICAgIC5tYXAoKGxpbmspID0+IGxpbmsubm9kZSlcbiAgICAgICAgICAgICAgICAgICAgLmZpbHRlcigobm9kZSkgPT4gbm9kZSk7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IHNpYmxpbmcoKSB7XG4gICAgICAgICAgICAgICAgaWYgKHBhcmVudE5vZGUgPT09IHJvb3ROb2RlLnBhcmVudEVsZW1lbnQpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpLmZpcnN0Lm5vZGUucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBjb25zdCBodWIgPSBodWJzLmdldChwYXJlbnROb2RlKTtcbiAgICAgICAgICAgICAgICBsZXQgY3VycmVudCA9IHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpLmZpcnN0O1xuICAgICAgICAgICAgICAgIHdoaWxlICgoY3VycmVudCA9IGh1Yi5saW5rcy5iZWZvcmUoY3VycmVudCkpKSB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChjdXJyZW50Lm5vZGUpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBjdXJyZW50Lm5vZGU7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgdmRvbSxcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0ZVJvb3RWTm9kZUxpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSByb290Tm9kZS5wYXJlbnRFbGVtZW50IHx8IGRvY3VtZW50LmNyZWF0ZURvY3VtZW50RnJhZ21lbnQoKTtcbiAgICAgICAgY29uc3Qgbm9kZSA9IHJvb3ROb2RlO1xuICAgICAgICBjb25zdCBsaW5rcyA9IG5ldyBMaW5rZWRMaXN0KHtcbiAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICBub2RlLFxuICAgICAgICB9KTtcbiAgICAgICAgcGFzc2luZ0xpbmtzLnNldCh2bm9kZSwgbGlua3MuY29weSgpKTtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgaHVicy5zZXQocGFyZW50Tm9kZSwge1xuICAgICAgICAgICAgbm9kZTogcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIGxpbmtzLFxuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRlVk5vZGVMaW5rcyh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnQgPSB2bm9kZS5wYXJlbnQoKTtcbiAgICAgICAgY29uc3QgaXNCcmFuY2ggPSBsaW5rZWRQYXJlbnRzLmhhcyhwYXJlbnQpO1xuICAgICAgICBjb25zdCBwYXJlbnROb2RlID0gaXNET01WTm9kZShwYXJlbnQpXG4gICAgICAgICAgICA/IHBhcmVudC5ub2RlXG4gICAgICAgICAgICA6IHBhcmVudE5vZGVzLmdldChwYXJlbnQpO1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBjb25zdCB2bm9kZUxpbmtzID0gbmV3IExpbmtlZExpc3QoKTtcbiAgICAgICAgcGFzc2luZ0xpbmtzLnNldCh2bm9kZSwgdm5vZGVMaW5rcyk7XG4gICAgICAgIGlmIChpc0JyYW5jaCkge1xuICAgICAgICAgICAgY29uc3QgbmV3TGluayA9IHtcbiAgICAgICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgICAgIG5vZGU6IG51bGwsXG4gICAgICAgICAgICB9O1xuICAgICAgICAgICAgbGV0IGN1cnJlbnQgPSB2bm9kZTtcbiAgICAgICAgICAgIGRvIHtcbiAgICAgICAgICAgICAgICBwYXNzaW5nTGlua3MuZ2V0KGN1cnJlbnQpLnB1c2gobmV3TGluayk7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucGFyZW50KCk7XG4gICAgICAgICAgICB9IHdoaWxlIChjdXJyZW50ICYmICFpc0RPTVZOb2RlKGN1cnJlbnQpKTtcbiAgICAgICAgICAgIGh1YnMuZ2V0KHBhcmVudE5vZGUpLmxpbmtzLnB1c2gobmV3TGluayk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBsaW5rZWRQYXJlbnRzLmFkZChwYXJlbnQpO1xuICAgICAgICAgICAgY29uc3QgbGlua3MgPSBpc0RPTVZOb2RlKHBhcmVudClcbiAgICAgICAgICAgICAgICA/IGh1YnMuZ2V0KHBhcmVudE5vZGUpLmxpbmtzXG4gICAgICAgICAgICAgICAgOiBwYXNzaW5nTGlua3MuZ2V0KHBhcmVudCk7XG4gICAgICAgICAgICBsaW5rcy5mb3JFYWNoKChsaW5rKSA9PiB2bm9kZUxpbmtzLnB1c2gobGluaykpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNvbm5lY3RET01WTm9kZSh2bm9kZSkge1xuICAgICAgICBpZiAoaXNET01WTm9kZSh2bm9kZSkpIHtcbiAgICAgICAgICAgIGNvbnN0IHsgbm9kZSB9ID0gdm5vZGU7XG4gICAgICAgICAgICBodWJzLnNldChub2RlLCB7XG4gICAgICAgICAgICAgICAgbm9kZSxcbiAgICAgICAgICAgICAgICBsaW5rczogbmV3IExpbmtlZExpc3Qoe1xuICAgICAgICAgICAgICAgICAgICBwYXJlbnROb2RlOiBub2RlLFxuICAgICAgICAgICAgICAgICAgICBub2RlOiBudWxsLFxuICAgICAgICAgICAgICAgIH0pLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKS5mb3JFYWNoKChsaW5rKSA9PiAobGluay5ub2RlID0gbm9kZSkpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGZ1bmN0aW9uIGFkZFZOb2RlKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudCA9IHZub2RlLnBhcmVudCgpO1xuICAgICAgICBpZiAocGFyZW50ID09IG51bGwpIHtcbiAgICAgICAgICAgIGNyZWF0ZVJvb3RWTm9kZUxpbmtzKHZub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGNyZWF0ZVZOb2RlTGlua3Modm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGNvbm5lY3RET01WTm9kZSh2bm9kZSk7XG4gICAgICAgIGNyZWF0Vk5vZGVDb250ZXh0KHZub2RlKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gZ2V0Vk5vZGVDb250ZXh0KHZub2RlKSB7XG4gICAgICAgIHJldHVybiBjb250ZXh0cy5nZXQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnROb2RlID0gcGFyZW50Tm9kZXMuZ2V0KHZub2RlKTtcbiAgICAgICAgY29uc3QgaHViID0gaHVicy5nZXQocGFyZW50Tm9kZSk7XG4gICAgICAgIGNvbnN0IGFsbExpbmtzID0gW107XG4gICAgICAgIGxldCBjdXJyZW50ID0gdm5vZGU7XG4gICAgICAgIHdoaWxlICgoY3VycmVudCA9IGN1cnJlbnQucGFyZW50KCkpICYmICFpc0RPTVZOb2RlKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICBhbGxMaW5rcy5wdXNoKHBhc3NpbmdMaW5rcy5nZXQoY3VycmVudCkpO1xuICAgICAgICB9XG4gICAgICAgIGFsbExpbmtzLnB1c2goaHViLmxpbmtzKTtcbiAgICAgICAgcmV0dXJuIGFsbExpbmtzO1xuICAgIH1cbiAgICBmdW5jdGlvbiByZXBsYWNlVk5vZGUob2xkLCB2bm9kZSkge1xuICAgICAgICBpZiAodm5vZGUucGFyZW50KCkgPT0gbnVsbCkge1xuICAgICAgICAgICAgYWRkVk5vZGUodm5vZGUpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IG9sZENvbnRleHQgPSBjb250ZXh0cy5nZXQob2xkKTtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQ6IHBhcmVudE5vZGUgfSA9IG9sZENvbnRleHQ7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGNvbnN0IG9sZExpbmtzID0gcGFzc2luZ0xpbmtzLmdldChvbGQpO1xuICAgICAgICBjb25zdCBuZXdMaW5rID0ge1xuICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIG5vZGU6IG51bGwsXG4gICAgICAgIH07XG4gICAgICAgIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKS5mb3JFYWNoKChsaW5rcykgPT4ge1xuICAgICAgICAgICAgY29uc3QgbmV4dExpbmsgPSBsaW5rcy5hZnRlcihvbGRMaW5rcy5sYXN0KTtcbiAgICAgICAgICAgIG9sZExpbmtzLmZvckVhY2goKGxpbmspID0+IGxpbmtzLmRlbGV0ZShsaW5rKSk7XG4gICAgICAgICAgICBpZiAobmV4dExpbmspIHtcbiAgICAgICAgICAgICAgICBsaW5rcy5pbnNlcnRCZWZvcmUobmV3TGluaywgbmV4dExpbmspO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgbGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICAgIGNvbnN0IHZub2RlTGlua3MgPSBuZXcgTGlua2VkTGlzdChuZXdMaW5rKTtcbiAgICAgICAgcGFzc2luZ0xpbmtzLnNldCh2bm9kZSwgdm5vZGVMaW5rcyk7XG4gICAgICAgIGNyZWF0Vk5vZGVDb250ZXh0KHZub2RlKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gYWRvcHRWTm9kZSh2bm9kZSwgcGFyZW50KSB7XG4gICAgICAgIGNvbnN0IHZub2RlTGlua3MgPSBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKTtcbiAgICAgICAgY29uc3QgcGFyZW50TGlua3MgPSBwYXNzaW5nTGlua3MuZ2V0KHBhcmVudCkuY29weSgpO1xuICAgICAgICB2bm9kZS5wYXJlbnQocGFyZW50KTtcbiAgICAgICAgZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpLmZvckVhY2goKGxpbmtzKSA9PiB7XG4gICAgICAgICAgICB2bm9kZUxpbmtzLmZvckVhY2goKGxpbmspID0+IGxpbmtzLmluc2VydEJlZm9yZShsaW5rLCBwYXJlbnRMaW5rcy5maXJzdCkpO1xuICAgICAgICAgICAgcGFyZW50TGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuZGVsZXRlKGxpbmspKTtcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGlzRE9NTm9kZUNhcHR1cmVkKG5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGh1YnMuaGFzKG5vZGUpICYmIG5vZGUgIT09IHJvb3ROb2RlLnBhcmVudEVsZW1lbnQ7XG4gICAgfVxuICAgIGNvbnN0IHZkb20gPSB7XG4gICAgICAgIGV4ZWN1dGU6IGV4ZWN1dGUkMSxcbiAgICAgICAgYWRkVk5vZGUsXG4gICAgICAgIGdldFZOb2RlQ29udGV4dCxcbiAgICAgICAgcmVwbGFjZVZOb2RlLFxuICAgICAgICBhZG9wdFZOb2RlLFxuICAgICAgICBpc0RPTU5vZGVDYXB0dXJlZCxcbiAgICAgICAgTEVBVkUsXG4gICAgfTtcbiAgICByZXR1cm4gdmRvbTtcbn1cblxuY29uc3Qgcm9vdHMgPSBuZXcgV2Vha01hcCgpO1xuY29uc3QgdmRvbXMgPSBuZXcgV2Vha01hcCgpO1xuZnVuY3Rpb24gcmVhbGl6ZShub2RlLCB2bm9kZSkge1xuICAgIGNvbnN0IG9sZCA9IHJvb3RzLmdldChub2RlKSB8fCBudWxsO1xuICAgIHJvb3RzLnNldChub2RlLCB2bm9kZSk7XG4gICAgbGV0IHZkb207XG4gICAgaWYgKHZkb21zLmhhcyhub2RlKSkge1xuICAgICAgICB2ZG9tID0gdmRvbXMuZ2V0KG5vZGUpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgdmRvbSA9IGNyZWF0ZVZET00obm9kZSk7XG4gICAgICAgIHZkb21zLnNldChub2RlLCB2ZG9tKTtcbiAgICB9XG4gICAgdmRvbS5leGVjdXRlKHZub2RlLCBvbGQpO1xuICAgIHJldHVybiB2ZG9tLmdldFZOb2RlQ29udGV4dCh2bm9kZSk7XG59XG5mdW5jdGlvbiByZW5kZXIoZWxlbWVudCwgc3BlYykge1xuICAgIGNvbnN0IHZub2RlID0gY3JlYXRlRE9NVk5vZGUoZWxlbWVudCwgQXJyYXkuaXNBcnJheShzcGVjKSA/IHNwZWMgOiBbc3BlY10sIG51bGwsIGZhbHNlKTtcbiAgICByZWFsaXplKGVsZW1lbnQsIHZub2RlKTtcbiAgICByZXR1cm4gZWxlbWVudDtcbn1cbmZ1bmN0aW9uIHN5bmMobm9kZSwgc3BlYykge1xuICAgIGNvbnN0IHZub2RlID0gY3JlYXRlVk5vZGUoc3BlYywgbnVsbCk7XG4gICAgY29uc3QgY29udGV4dCA9IHJlYWxpemUobm9kZSwgdm5vZGUpO1xuICAgIGNvbnN0IHsgbm9kZXMgfSA9IGNvbnRleHQ7XG4gICAgaWYgKG5vZGVzLmxlbmd0aCAhPT0gMSB8fCBub2Rlc1swXSAhPT0gbm9kZSkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ1NwZWMgZG9lcyBub3QgbWF0Y2ggdGhlIG5vZGUnKTtcbiAgICB9XG4gICAgcmV0dXJuIG5vZGVzWzBdO1xufVxuZnVuY3Rpb24gdGVhcmRvd24obm9kZSkge1xuICAgIHJvb3RzLmRlbGV0ZShub2RlKTtcbiAgICB2ZG9tcy5kZWxldGUobm9kZSk7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZUNvbXBvbmVudChmbikge1xuICAgIGNvbnN0IGNvbXBvbmVudCA9IChwcm9wcywgLi4uY2hpbGRyZW4pID0+IHtcbiAgICAgICAgY29uc3QgY29udGV4dCA9IGdldENvbXBvbmVudENvbnRleHQoKTtcbiAgICAgICAgcmV0dXJuIGZuKGNvbnRleHQsIHByb3BzLCAuLi5jaGlsZHJlbik7XG4gICAgfTtcbiAgICByZXR1cm4gKHByb3BzLCAuLi5jaGlsZHJlbikgPT4ge1xuICAgICAgICByZXR1cm4gbShjb21wb25lbnQsIHByb3BzLCAuLi5jaGlsZHJlbik7XG4gICAgfTtcbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplKGF0dHJzT3JDaGlsZCwgLi4ub3RoZXJDaGlsZHJlbikge1xuICAgIGNvbnN0IGF0dHJzID0gaXNPYmplY3QoYXR0cnNPckNoaWxkKSAmJiAhaXNTcGVjKGF0dHJzT3JDaGlsZCkgPyBhdHRyc09yQ2hpbGQgOiBudWxsO1xuICAgIGNvbnN0IGNoaWxkcmVuID0gYXR0cnMgPT0gbnVsbFxuICAgICAgICA/IFthdHRyc09yQ2hpbGRdLmNvbmNhdChvdGhlckNoaWxkcmVuKVxuICAgICAgICA6IG90aGVyQ2hpbGRyZW47XG4gICAgcmV0dXJuIHsgYXR0cnMsIGNoaWxkcmVuIH07XG59XG5mdW5jdGlvbiBjcmVhdGVUYWdGdW5jdGlvbih0YWcpIHtcbiAgICByZXR1cm4gKGF0dHJzT3JDaGlsZCwgLi4ub3RoZXJDaGlsZHJlbikgPT4ge1xuICAgICAgICBjb25zdCB7IGF0dHJzLCBjaGlsZHJlbiB9ID0gbm9ybWFsaXplKGF0dHJzT3JDaGlsZCwgb3RoZXJDaGlsZHJlbik7XG4gICAgICAgIHJldHVybiBtKHRhZywgYXR0cnMsIGNoaWxkcmVuKTtcbiAgICB9O1xufVxuY29uc3QgdGFncyA9IG5ldyBQcm94eSh7fSwge1xuICAgIGdldDogKF8sIHRhZykgPT4ge1xuICAgICAgICByZXR1cm4gY3JlYXRlVGFnRnVuY3Rpb24odGFnKTtcbiAgICB9LFxufSk7XG5cbmZ1bmN0aW9uIHNwZWNGcm9tTm9kZShub2RlKSB7XG4gICAgcmV0dXJuIHdhbGtOb2RlKG5vZGUpO1xufVxuZnVuY3Rpb24gd2Fsa05vZGUobm9kZSkge1xuICAgIGlmIChub2RlIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICByZXR1cm4gbm9kZS50ZXh0Q29udGVudFxuICAgICAgICAgICAgLnRyaW0oKVxuICAgICAgICAgICAgLnJlcGxhY2VBbGwoL1xcci9nLCAnJylcbiAgICAgICAgICAgIC5yZXBsYWNlQWxsKC9cXHMqP1xcblxccyovZywgJ1xcbicpO1xuICAgIH1cbiAgICBpZiAoIShub2RlIGluc3RhbmNlb2YgRWxlbWVudCkpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGNvbnN0IHRhZyA9IG5vZGUubmFtZXNwYWNlVVJJID09PSBYSFRNTF9OU1xuICAgICAgICA/IG5vZGUudGFnTmFtZS50b0xvY2FsZUxvd2VyQ2FzZSgpXG4gICAgICAgIDogbm9kZS50YWdOYW1lO1xuICAgIGNvbnN0IGF0dHJzID0ge307XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBub2RlLmF0dHJpYnV0ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgYXR0ciA9IG5vZGUuYXR0cmlidXRlc1tpXTtcbiAgICAgICAgYXR0cnNbYXR0ci5uYW1lXSA9IFN0cmluZyhhdHRyLnZhbHVlKTtcbiAgICB9XG4gICAgY29uc3QgY2hpbGRyZW4gPSBBcnJheS5mcm9tKG5vZGUuY2hpbGROb2RlcylcbiAgICAgICAgLm1hcCh3YWxrTm9kZSlcbiAgICAgICAgLmZpbHRlcigoYykgPT4gYyA9PT0gbnVsbCB8fFxuICAgICAgICAodHlwZW9mIGMgPT09ICdzdHJpbmcnICYmIGMgIT09ICcnKSB8fFxuICAgICAgICB0eXBlb2YgYyA9PT0gJ29iamVjdCcpO1xuICAgIHJldHVybiBtKHRhZywgYXR0cnMsIC4uLmNoaWxkcmVuKTtcbn1cblxuY29uc3QgcGx1Z2lucyA9IHtcbiAgICBjcmVhdGVFbGVtZW50OiBjcmVhdGVQbHVnaW5zQVBJKFBMVUdJTlNfQ1JFQVRFX0VMRU1FTlQpLFxuICAgIHNldEF0dHJpYnV0ZTogY3JlYXRlUGx1Z2luc0FQSShQTFVHSU5TX1NFVF9BVFRSSUJVVEUpLFxufTtcblxuZXhwb3J0IHsgY3JlYXRlQ29tcG9uZW50IGFzIGNvbXBvbmVudCwgZ2V0Q29tcG9uZW50Q29udGV4dCBhcyBnZXRDb250ZXh0LCBwbHVnaW5zLCByZW5kZXIsIHNwZWNGcm9tTm9kZSwgc3luYywgY3JlYXRlVGFnRnVuY3Rpb24gYXMgdGFnLCB0YWdzLCB0ZWFyZG93biB9O1xuIiwiZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVVSXRvQkcge1xuICAgIEdFVF9EQVRBID0gJ3VpLWJnLWdldC1kYXRhJyxcbiAgICBHRVRfREVWVE9PTFNfREFUQSA9ICd1aS1iZy1nZXQtZGV2dG9vbHMtZGF0YScsXG4gICAgU1VCU0NSSUJFX1RPX0NIQU5HRVMgPSAndWktYmctc3Vic2NyaWJlLXRvLWNoYW5nZXMnLFxuICAgIFVOU1VCU0NSSUJFX0ZST01fQ0hBTkdFUyA9ICd1aS1iZy11bnN1YnNjcmliZS1mcm9tLWNoYW5nZXMnLFxuICAgIENIQU5HRV9TRVRUSU5HUyA9ICd1aS1iZy1jaGFuZ2Utc2V0dGluZ3MnLFxuICAgIFNFVF9USEVNRSA9ICd1aS1iZy1zZXQtdGhlbWUnLFxuICAgIFRPR0dMRV9BQ1RJVkVfVEFCID0gJ3VpLWJnLXRvZ2dsZS1hY3RpdmUtdGFiJyxcbiAgICBNQVJLX05FV1NfQVNfUkVBRCA9ICd1aS1iZy1tYXJrLW5ld3MtYXMtcmVhZCcsXG4gICAgTUFSS19ORVdTX0FTX0RJU1BMQVlFRCA9ICd1aS1iZy1tYXJrLW5ld3MtYXMtZGlzcGxheWVkJyxcbiAgICBMT0FEX0NPTkZJRyA9ICd1aS1iZy1sb2FkLWNvbmZpZycsXG4gICAgQVBQTFlfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMgPSAndWktYmctYXBwbHktZGV2LWR5bmFtaWMtdGhlbWUtZml4ZXMnLFxuICAgIFJFU0VUX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTID0gJ3VpLWJnLXJlc2V0LWRldi1keW5hbWljLXRoZW1lLWZpeGVzJyxcbiAgICBBUFBMWV9ERVZfSU5WRVJTSU9OX0ZJWEVTID0gJ3VpLWJnLWFwcGx5LWRldi1pbnZlcnNpb24tZml4ZXMnLFxuICAgIFJFU0VUX0RFVl9JTlZFUlNJT05fRklYRVMgPSAndWktYmctcmVzZXQtZGV2LWludmVyc2lvbi1maXhlcycsXG4gICAgQVBQTFlfREVWX1NUQVRJQ19USEVNRVMgPSAndWktYmctYXBwbHktZGV2LXN0YXRpYy10aGVtZXMnLFxuICAgIFJFU0VUX0RFVl9TVEFUSUNfVEhFTUVTID0gJ3VpLWJnLXJlc2V0LWRldi1zdGF0aWMtdGhlbWVzJyxcbiAgICBTVEFSVF9BQ1RJVkFUSU9OID0gJ3VpLWJnLXN0YXJ0LWFjdGl2YXRpb24nLFxuICAgIFJFU0VUX0FDVElWQVRJT04gPSAndWktYmctcmVzZXQtYWN0aXZhdGlvbicsXG4gICAgQ09MT1JfU0NIRU1FX0NIQU5HRSA9ICd1aS1iZy1jb2xvci1zY2hlbWUtY2hhbmdlJyxcbiAgICBISURFX0hJR0hMSUdIVFMgPSAndWktYmctaGlkZS1oaWdobGlnaHRzJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUJHdG9VSSB7XG4gICAgQ0hBTkdFUyA9ICdiZy11aS1jaGFuZ2VzJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJIHtcbiAgICBDU1NfVVBEQVRFID0gJ2RlYnVnLWJnLXVpLWNzcy11cGRhdGUnLFxuICAgIFVQREFURSA9ICdkZWJ1Zy1iZy11aS11cGRhdGUnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQkd0b0NTIHtcbiAgICBBRERfQ1NTX0ZJTFRFUiA9ICdiZy1jcy1hZGQtY3NzLWZpbHRlcicsXG4gICAgQUREX0RZTkFNSUNfVEhFTUUgPSAnYmctY3MtYWRkLWR5bmFtaWMtdGhlbWUnLFxuICAgIEFERF9TVEFUSUNfVEhFTUUgPSAnYmctY3MtYWRkLXN0YXRpYy10aGVtZScsXG4gICAgQUREX1NWR19GSUxURVIgPSAnYmctY3MtYWRkLXN2Zy1maWx0ZXInLFxuICAgIENMRUFOX1VQID0gJ2JnLWNzLWNsZWFuLXVwJyxcbiAgICBGRVRDSF9SRVNQT05TRSA9ICdiZy1jcy1mZXRjaC1yZXNwb25zZScsXG4gICAgVU5TVVBQT1JURURfU0VOREVSID0gJ2JnLWNzLXVuc3VwcG9ydGVkLXNlbmRlcidcbn1cblxuZXhwb3J0IGVudW0gRGVidWdNZXNzYWdlVHlwZUJHdG9DUyB7XG4gICAgUkVMT0FEID0gJ2RlYnVnLWJnLWNzLXJlbG9hZCdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVDU3RvQkcge1xuICAgIENPTE9SX1NDSEVNRV9DSEFOR0UgPSAnY3MtYmctY29sb3Itc2NoZW1lLWNoYW5nZScsXG4gICAgREFSS19USEVNRV9ERVRFQ1RFRCA9ICdjcy1iZy1kYXJrLXRoZW1lLWRldGVjdGVkJyxcbiAgICBEQVJLX1RIRU1FX05PVF9ERVRFQ1RFRCA9ICdjcy1iZy1kYXJrLXRoZW1lLW5vdC1kZXRlY3RlZCcsXG4gICAgRkVUQ0ggPSAnY3MtYmctZmV0Y2gnLFxuICAgIERPQ1VNRU5UX0NPTk5FQ1QgPSAnY3MtYmctZG9jdW1lbnQtY29ubmVjdCcsXG4gICAgRE9DVU1FTlRfRk9SR0VUID0gJ2NzLWJnLWRvY3VtZW50LWZvcmdldCcsXG4gICAgRE9DVU1FTlRfRlJFRVpFID0gJ2NzLWJnLWRvY3VtZW50LWZyZWV6ZScsXG4gICAgRE9DVU1FTlRfUkVTVU1FID0gJ2NzLWJnLWRvY3VtZW50LXJlc3VtZSdcbn1cblxuZXhwb3J0IGVudW0gRGVidWdNZXNzYWdlVHlwZUNTdG9CRyB7XG4gICAgTE9HID0gJ2RlYnVnLWNzLWJnLWxvZydcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVDU3RvVUkge1xuICAgIEVYUE9SVF9DU1NfUkVTUE9OU0UgPSAnY3MtdWktZXhwb3J0LWNzcy1yZXNwb25zZSdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVVSXRvQ1Mge1xuICAgIEVYUE9SVF9DU1MgPSAndWktY3MtZXhwb3J0LWNzcydcbn1cbiIsImRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19GSVJFRk9YX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fVEVTVF9fOiBib29sZWFuO1xuXG5pbnRlcmZhY2UgVXNlckFnZW50RGF0YSB7XG4gICAgYnJhbmRzOiBBcnJheTx7XG4gICAgICAgIGJyYW5kOiBzdHJpbmc7XG4gICAgICAgIHZlcnNpb246IHN0cmluZztcbiAgICB9PjtcbiAgICBtb2JpbGU6IGJvb2xlYW47XG4gICAgcGxhdGZvcm06IHN0cmluZztcbn1cblxuZGVjbGFyZSBnbG9iYWwge1xuICAgIGludGVyZmFjZSBOYXZpZ2F0b3JJRCB7XG4gICAgICAgIHVzZXJBZ2VudERhdGE6IFVzZXJBZ2VudERhdGE7XG4gICAgfVxufVxuXG5kZWNsYXJlIGNvbnN0IF9fUExVU19fOiBib29sZWFuO1xuXG5jb25zdCBpc05hdmlnYXRvckRlZmluZWQgPSB0eXBlb2YgbmF2aWdhdG9yICE9PSAndW5kZWZpbmVkJztcbmNvbnN0IHVzZXJBZ2VudCA9IGlzTmF2aWdhdG9yRGVmaW5lZCA/IChuYXZpZ2F0b3IudXNlckFnZW50RGF0YSAmJiBBcnJheS5pc0FycmF5KG5hdmlnYXRvci51c2VyQWdlbnREYXRhLmJyYW5kcykpID9cbiAgICBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5icmFuZHMubWFwKChicmFuZCkgPT4gYCR7YnJhbmQuYnJhbmQudG9Mb3dlckNhc2UoKX0gJHticmFuZC52ZXJzaW9ufWApLmpvaW4oJyAnKSA6IG5hdmlnYXRvci51c2VyQWdlbnQudG9Mb3dlckNhc2UoKVxuICAgIDogJ3NvbWUgdXNlcmFnZW50JztcblxuY29uc3QgcGxhdGZvcm0gPSBpc05hdmlnYXRvckRlZmluZWQgPyAobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEgJiYgdHlwZW9mIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLnBsYXRmb3JtID09PSAnc3RyaW5nJykgP1xuICAgIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLnBsYXRmb3JtLnRvTG93ZXJDYXNlKCkgOiBuYXZpZ2F0b3IucGxhdGZvcm0udG9Mb3dlckNhc2UoKVxuICAgIDogJ3NvbWUgcGxhdGZvcm0nO1xuXG4vLyBOb3RlOiBpZiB5b3UgYXJlIHVzaW5nIHRoZXNlIGNvbnN0YW50cyBpbiB0ZXN0cywgbWFrZSBzdXJlIHRoZXkgYXJlIG5vdCBjb21waWxlZCBvdXQgYnkgYWRkaW5nIF9fVEVTVF9fIHRvIHRoZW1cbmV4cG9ydCBjb25zdCBpc0Nocm9taXVtID0gX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fIHx8ICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnY2hyb21lJykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCdjaHJvbWl1bScpKSk7XG5leHBvcnQgY29uc3QgaXNGaXJlZm94ID0gX19GSVJFRk9YX01WMl9fIHx8IF9fVEhVTkRFUkJJUkRfXyB8fCAoKF9fVEVTVF9fIHx8ICghX19DSFJPTUlVTV9NVjJfXyAmJiAhX19DSFJPTUlVTV9NVjNfXykpICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ2ZpcmVmb3gnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ3RodW5kZXJiaXJkJykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCdsaWJyZXdvbGYnKSkpO1xuZXhwb3J0IGNvbnN0IGlzVml2YWxkaSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCd2aXZhbGRpJykpO1xuZXhwb3J0IGNvbnN0IGlzWWFCcm93c2VyID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3lhYnJvd3NlcicpKTtcbmV4cG9ydCBjb25zdCBpc09wZXJhID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdvcHInKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ29wZXJhJykpKTtcbmV4cG9ydCBjb25zdCBpc0VkZ2UgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygnZWRnJykpO1xuZXhwb3J0IGNvbnN0IGlzU2FmYXJpID0gIV9fQ0hST01JVU1fTVYyX18gJiYgIV9fQ0hST01JVU1fTVYzX18gJiYgIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygnc2FmYXJpJykgJiYgIWlzQ2hyb21pdW07XG5leHBvcnQgY29uc3QgaXNXaW5kb3dzID0gcGxhdGZvcm0uc3RhcnRzV2l0aCgnd2luJyk7XG5leHBvcnQgY29uc3QgaXNNYWNPUyA9IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ21hYycpO1xuZXhwb3J0IGNvbnN0IGlzTW9iaWxlID0gKGlzTmF2aWdhdG9yRGVmaW5lZCAmJiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YSkgPyBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5tb2JpbGUgOiAodXNlckFnZW50LmluY2x1ZGVzKCdtb2JpbGUnKSB8fCAoX19QTFVTX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdlZGdpb3MnKSkpO1xuZXhwb3J0IGNvbnN0IGlzU2hhZG93RG9tU3VwcG9ydGVkID0gdHlwZW9mIFNoYWRvd1Jvb3QgPT09ICdmdW5jdGlvbic7XG5leHBvcnQgY29uc3QgaXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZCA9IF9fQ0hST01JVU1fTVYzX18gfHwgKFxuICAgIHR5cGVvZiBNZWRpYVF1ZXJ5TGlzdCA9PT0gJ2Z1bmN0aW9uJyAmJlxuICAgIHR5cGVvZiBNZWRpYVF1ZXJ5TGlzdC5wcm90b3R5cGUuYWRkRXZlbnRMaXN0ZW5lciA9PT0gJ2Z1bmN0aW9uJ1xuKTtcbmV4cG9ydCBjb25zdCBpc0xheWVyUnVsZVN1cHBvcnRlZCA9IHR5cGVvZiBDU1NMYXllckJsb2NrUnVsZSA9PT0gJ2Z1bmN0aW9uJztcbi8vIFJldHVybiB0cnVlIGlmIGJyb3dzZXIgaXMga25vd24gdG8gaGF2ZSBhIGJ1ZyB3aXRoIE1lZGlhIFF1ZXJpZXMsIHNwZWNpZmljYWxseSBDaHJvbWl1bSBvbiBMaW51eCBhbmQgS2l3aSBvbiBBbmRyb2lkXG4vLyBXZSBhc3N1bWUgdGhhdCBpZiB3ZSBhcmUgb24gQW5kcm9pZCwgdGhlbiB3ZSBhcmUgcnVubmluZyBpbiBLaXdpIHNpbmNlIGl0IGlzIHRoZSBvbmx5IG1vYmlsZSBicm93c2VyIHdlIGNhbiBpbnN0YWxsIERhcmsgUmVhZGVyIGluXG5leHBvcnQgY29uc3QgaXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lckJ1Z2d5ID0gIV9fVEVTVF9fICYmICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoXG4gICAgKChpc05hdmlnYXRvckRlZmluZWQgJiYgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEpICYmIFsnTGludXgnLCAnQW5kcm9pZCddLmluY2x1ZGVzKG5hdmlnYXRvci51c2VyQWdlbnREYXRhLnBsYXRmb3JtKSlcbiAgICB8fCBwbGF0Zm9ybS5zdGFydHNXaXRoKCdsaW51eCcpKTtcbi8vIE5vdGU6IG1ha2Ugc3VyZSB0aGF0IHRoaXMgdmFsdWUgbWF0Y2hlcyBtYW5pZmVzdC5qc29uIGtleXNcbmV4cG9ydCBjb25zdCBpc05vblBlcnNpc3RlbnQgPSAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKF9fQ0hST01JVU1fTVYzX18gfHwgaXNTYWZhcmkpO1xuXG5leHBvcnQgY29uc3QgY2hyb21pdW1WZXJzaW9uID0gKCgpID0+IHtcbiAgICBjb25zdCBtID0gdXNlckFnZW50Lm1hdGNoKC9jaHJvbSg/OmV8aXVtKSg/OlxcL3wgKShbXiBdKykvKTtcbiAgICBpZiAobSAmJiBtWzFdKSB7XG4gICAgICAgIHJldHVybiBtWzFdO1xuICAgIH1cbiAgICByZXR1cm4gJyc7XG59KSgpO1xuXG5leHBvcnQgY29uc3QgZmlyZWZveFZlcnNpb24gPSAoKCkgPT4ge1xuICAgIGNvbnN0IG0gPSB1c2VyQWdlbnQubWF0Y2goLyg/OmZpcmVmb3h8bGlicmV3b2xmKSg/OlxcL3wgKShbXiBdKykvKTtcbiAgICBpZiAobSAmJiBtWzFdKSB7XG4gICAgICAgIHJldHVybiBtWzFdO1xuICAgIH1cbiAgICByZXR1cm4gJyc7XG59KSgpO1xuXG5leHBvcnQgY29uc3QgaXNEZWZpbmVkU2VsZWN0b3JTdXBwb3J0ZWQgPSAoKCkgPT4ge1xuICAgIHRyeSB7XG4gICAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJzpkZWZpbmVkJyk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxufSkoKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhcmVDaHJvbWVWZXJzaW9ucygkYTogc3RyaW5nLCAkYjogc3RyaW5nKTogLTEgfCAwIHwgMSB7XG4gICAgY29uc3QgYSA9ICRhLnNwbGl0KCcuJykubWFwKCh4KSA9PiBwYXJzZUludCh4KSk7XG4gICAgY29uc3QgYiA9ICRiLnNwbGl0KCcuJykubWFwKCh4KSA9PiBwYXJzZUludCh4KSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBhLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmIChhW2ldICE9PSBiW2ldKSB7XG4gICAgICAgICAgICByZXR1cm4gYVtpXSA8IGJbaV0gPyAtMSA6IDE7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIDA7XG59XG5cbmV4cG9ydCBjb25zdCBpc1hNTEh0dHBSZXF1ZXN0U3VwcG9ydGVkID0gdHlwZW9mIFhNTEh0dHBSZXF1ZXN0ID09PSAnZnVuY3Rpb24nO1xuXG5leHBvcnQgY29uc3QgaXNGZXRjaFN1cHBvcnRlZCA9IHR5cGVvZiBmZXRjaCA9PT0gJ2Z1bmN0aW9uJztcblxuZXhwb3J0IGNvbnN0IGlzQ1NTQ29sb3JTY2hlbWVQcm9wU3VwcG9ydGVkID0gX19DSFJPTUlVTV9NVjNfXyB8fCAoKCkgPT4ge1xuICAgIHRyeSB7XG4gICAgICAgIGlmICh0eXBlb2YgZG9jdW1lbnQgPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgICAgaWYgKCFlbCB8fCB0eXBlb2YgZWwuc3R5bGUgIT09ICdvYmplY3QnKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHR5cGVvZiBlbC5zdHlsZS5jb2xvclNjaGVtZSA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gVE9ETzogcmVtb3ZlIHRoZSBmb2xsb3dpbmcgY29kZSBhZnRlciBlbmZvcmNpbmcgc3Ryb25nIENTUCBpbiBhbGwgYnVpbGRzXG4gICAgICAgIC8vIFRoaXMgZmVhdHVyZSBkZXRlY3Rpb24gbWV0aG9kIHJlcXVpcmVzIHdlYWsgb3IgbWlzc2luZyBDU1AgaW4gbWFuaWZlc3QuanNvblxuICAgICAgICBlbC5zZXRBdHRyaWJ1dGUoJ3N0eWxlJywgJ2NvbG9yLXNjaGVtZTogZGFyaycpO1xuICAgICAgICByZXR1cm4gZWwuc3R5bGUuY29sb3JTY2hlbWUgPT09ICdkYXJrJztcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59KSgpO1xuIiwiaW1wb3J0IHR5cGUge0V4dGVuc2lvbkRhdGEsIEV4dGVuc2lvbkFjdGlvbnMsIFRoZW1lLCBVc2VyU2V0dGluZ3MsIERldlRvb2xzRGF0YSwgTWVzc2FnZVVJdG9CRywgTWVzc2FnZUJHdG9VSX0gZnJvbSAnLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtNZXNzYWdlVHlwZUJHdG9VSSwgTWVzc2FnZVR5cGVVSXRvQkd9IGZyb20gJy4uLy4uL3V0aWxzL21lc3NhZ2UnO1xuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBicm93c2VyOiB7XG4gICAgY29tbWFuZHM6IHtcbiAgICAgICAgdXBkYXRlKHtuYW1lLCBzaG9ydGN1dH06IGNocm9tZS5jb21tYW5kcy5Db21tYW5kKTogUHJvbWlzZTx2b2lkPjtcbiAgICAgICAgZ2V0QWxsKCk6IFByb21pc2U8Y2hyb21lLmNvbW1hbmRzLkNvbW1hbmRbXT47XG4gICAgfTtcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIENvbm5lY3RvciBpbXBsZW1lbnRzIEV4dGVuc2lvbkFjdGlvbnMge1xuICAgIHByaXZhdGUgY2hhbmdlU3Vic2NyaWJlcnM6IFNldDwoZGF0YTogRXh0ZW5zaW9uRGF0YSkgPT4gdm9pZD47XG5cbiAgICBjb25zdHJ1Y3RvcigpIHtcbiAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycyA9IG5ldyBTZXQoKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIHNlbmRSZXF1ZXN0PFQ+KHR5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLCBkYXRhPzogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZSwgZGF0YX0sICh7ZGF0YSwgZXJyb3J9OiBNZXNzYWdlVUl0b0JHKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIHJlamVjdChlcnJvcik7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZShkYXRhKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBmaXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8VD4odHlwZTogTWVzc2FnZVR5cGVVSXRvQkcsIGRhdGE/OiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgICAgICAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGRhdGFQb3J0ID0gY2hyb21lLnJ1bnRpbWUuY29ubmVjdCh7bmFtZTogdHlwZX0pO1xuICAgICAgICAgICAgZGF0YVBvcnQub25EaXNjb25uZWN0LmFkZExpc3RlbmVyKCgpID0+IHJlamVjdCgpKTtcbiAgICAgICAgICAgIGRhdGFQb3J0Lm9uTWVzc2FnZS5hZGRMaXN0ZW5lcigoe2RhdGEsIGVycm9yfSkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChlcnJvcikge1xuICAgICAgICAgICAgICAgICAgICByZWplY3QoZXJyb3IpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHJlc29sdmUoZGF0YSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRhdGFQb3J0LmRpc2Nvbm5lY3QoKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgZGF0YSAmJiBkYXRhUG9ydC5wb3N0TWVzc2FnZSh7ZGF0YX0pO1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBhc3luYyBnZXREYXRhKCk6IFByb21pc2U8RXh0ZW5zaW9uRGF0YT4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8RXh0ZW5zaW9uRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RBVEEpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PEV4dGVuc2lvbkRhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9EQVRBKTtcbiAgICB9XG5cbiAgICBhc3luYyBnZXREZXZUb29sc0RhdGEoKTogUHJvbWlzZTxEZXZUb29sc0RhdGE+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPERldlRvb2xzRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RFVlRPT0xTX0RBVEEpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PERldlRvb2xzRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RFVlRPT0xTX0RBVEEpO1xuICAgIH1cblxuICAgIHByaXZhdGUgb25DaGFuZ2VzUmVjZWl2ZWQgPSAoe3R5cGUsIGRhdGF9OiBNZXNzYWdlQkd0b1VJKSA9PiB7XG4gICAgICAgIGlmICh0eXBlID09PSBNZXNzYWdlVHlwZUJHdG9VSS5DSEFOR0VTKSB7XG4gICAgICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzLmZvckVhY2goKGNhbGxiYWNrKSA9PiBjYWxsYmFjayhkYXRhKSk7XG4gICAgICAgIH1cbiAgICB9O1xuXG4gICAgc3Vic2NyaWJlVG9DaGFuZ2VzKGNhbGxiYWNrOiAoZGF0YTogRXh0ZW5zaW9uRGF0YSkgPT4gdm9pZCk6IHZvaWQge1xuICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzLmFkZChjYWxsYmFjayk7XG4gICAgICAgIGlmICh0aGlzLmNoYW5nZVN1YnNjcmliZXJzLnNpemUgPT09IDEpIHtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLm9uTWVzc2FnZS5hZGRMaXN0ZW5lcih0aGlzLm9uQ2hhbmdlc1JlY2VpdmVkKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5TVUJTQ1JJQkVfVE9fQ0hBTkdFU30pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICpcbiAgICAgKiBAcGFyYW0gY29tbWFuZCBUaGUgY29tbWFuZCB0byBiZSB1cGRhdGVkXG4gICAgICogQHBhcmFtIHNob3J0Y3V0IFRoZSBuZXcgc2hvcnRjdXQgcGF0dGVybiBhZnRlciB0aGUgb3BlcmF0aW9uIGNvbXBsZXRlc1xuICAgICAqL1xuICAgIGFzeW5jIHNldFNob3J0Y3V0KGNvbW1hbmQ6IHN0cmluZywgc2hvcnRjdXQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94ICYmIHR5cGVvZiBicm93c2VyICE9PSAndW5kZWZpbmVkJyAmJiBicm93c2VyLmNvbW1hbmRzICYmIGJyb3dzZXIuY29tbWFuZHMudXBkYXRlICYmIGJyb3dzZXIuY29tbWFuZHMuZ2V0QWxsKSB7XG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGF3YWl0IGJyb3dzZXIuY29tbWFuZHMudXBkYXRlKHtuYW1lOiBjb21tYW5kLCBzaG9ydGN1dH0pO1xuICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgLy8gSWdub3JlIHRoaXMgZXJyb3JcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIFF1ZXJ5IHRoZSByZWFsIHNob3J0Y3V0IHRvIGdldCB0aGUgZXhhY3QgdmFsdWUgZGlzcGxheWVkIGJ5IEZpcmVmb3ggb24gYWJvdXQ6YWRkb25zXG4gICAgICAgICAgICAvLyBvciBpbiBjYXNlIHVzZXIgaGFzIG5vbi1zdGFuZGFyZCBrZXlib2FyZCBsYXlvdXRcbiAgICAgICAgICAgIGNvbnN0IGNvbW1hbmRzID0gYXdhaXQgYnJvd3Nlci5jb21tYW5kcy5nZXRBbGwoKTtcbiAgICAgICAgICAgIGNvbnN0IGNtZCA9IGNvbW1hbmRzLmZpbmQoKGNtZCkgPT4gY21kLm5hbWUgPT09IGNvbW1hbmQpO1xuICAgICAgICAgICAgcmV0dXJuIGNtZCAmJiBjbWQuc2hvcnRjdXQgfHwgbnVsbDtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjaGFuZ2VTZXR0aW5ncyhzZXR0aW5nczogUGFydGlhbDxVc2VyU2V0dGluZ3M+KTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5DSEFOR0VfU0VUVElOR1MsIGRhdGE6IHNldHRpbmdzfSk7XG4gICAgfVxuXG4gICAgc2V0VGhlbWUodGhlbWU6IFBhcnRpYWw8VGhlbWU+KTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5TRVRfVEhFTUUsIGRhdGE6IHRoZW1lfSk7XG4gICAgfVxuXG4gICAgdG9nZ2xlQWN0aXZlVGFiKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuVE9HR0xFX0FDVElWRV9UQUIsIGRhdGE6IHt9fSk7XG4gICAgfVxuXG4gICAgbWFya05ld3NBc1JlYWQoaWRzOiBzdHJpbmdbXSk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuTUFSS19ORVdTX0FTX1JFQUQsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIG1hcmtOZXdzQXNEaXNwbGF5ZWQoaWRzOiBzdHJpbmdbXSk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuTUFSS19ORVdTX0FTX0RJU1BMQVlFRCwgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgbG9hZENvbmZpZyhvcHRpb25zOiB7bG9jYWw6IGJvb2xlYW59KTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5MT0FEX0NPTkZJRywgZGF0YTogb3B0aW9uc30pO1xuICAgIH1cblxuICAgIGFzeW5jIGFwcGx5RGV2RHluYW1pY1RoZW1lRml4ZXModGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2RHluYW1pY1RoZW1lRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfRFlOQU1JQ19USEVNRV9GSVhFU30pO1xuICAgIH1cblxuICAgIGFzeW5jIGFwcGx5RGV2SW52ZXJzaW9uRml4ZXModGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfSU5WRVJTSU9OX0ZJWEVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfSU5WRVJTSU9OX0ZJWEVTLCB0ZXh0KTtcbiAgICB9XG5cbiAgICByZXNldERldkludmVyc2lvbkZpeGVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFU30pO1xuICAgIH1cblxuICAgIGFzeW5jIGFwcGx5RGV2U3RhdGljVGhlbWVzKHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX1NUQVRJQ19USEVNRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9TVEFUSUNfVEhFTUVTLCB0ZXh0KTtcbiAgICB9XG5cbiAgICByZXNldERldlN0YXRpY1RoZW1lcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9TVEFUSUNfVEhFTUVTfSk7XG4gICAgfVxuXG4gICAgc3RhcnRBY3RpdmF0aW9uKGVtYWlsOiBzdHJpbmcsIGtleTogc3RyaW5nKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5TVEFSVF9BQ1RJVkFUSU9OLCBkYXRhOiB7ZW1haWwsIGtleX19KTtcbiAgICB9XG5cbiAgICByZXNldEFjdGl2YXRpb24oKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9BQ1RJVkFUSU9OfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgaGlkZUhpZ2hsaWdodHMoaWRzOiBzdHJpbmdbXSk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuSElERV9ISUdITElHSFRTLCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBkaXNjb25uZWN0KCk6IHZvaWQge1xuICAgICAgICBpZiAodGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5zaXplID4gMCkge1xuICAgICAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5jbGVhcigpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLnJlbW92ZUxpc3RlbmVyKHRoaXMub25DaGFuZ2VzUmVjZWl2ZWQpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlVOU1VCU0NSSUJFX0ZST01fQ0hBTkdFU30pO1xuICAgICAgICB9XG4gICAgfVxufVxuIiwiaW1wb3J0IHtpc01vYmlsZX0gZnJvbSAnLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFzc2VzKC4uLmFyZ3M6IEFycmF5PHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBib29sZWFufT4pOiBzdHJpbmcge1xuICAgIGNvbnN0IGNsYXNzZXM6IHN0cmluZ1tdID0gW107XG4gICAgYXJncy5maWx0ZXIoKGMpID0+IEJvb2xlYW4oYykpLmZvckVhY2goKGMpID0+IHtcbiAgICAgICAgaWYgKHR5cGVvZiBjID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKGMpO1xuICAgICAgICB9IGVsc2UgaWYgKHR5cGVvZiBjID09PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKC4uLk9iamVjdC5rZXlzKGMpLmZpbHRlcigoa2V5KSA9PiBCb29sZWFuKGNba2V5XSkpKTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiBjbGFzc2VzLmpvaW4oJyAnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXBvc2U8VCBleHRlbmRzIE1hbGV2aWMuQ29tcG9uZW50Pih0eXBlOiBULCAuLi53cmFwcGVyczogQXJyYXk8KHQ6IFQpID0+IFQ+KTogVCB7XG4gICAgcmV0dXJuIHdyYXBwZXJzLnJlZHVjZSgodCwgdykgPT4gdyh0KSwgdHlwZSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBvcGVuRmlsZShvcHRpb25zOiB7ZXh0ZW5zaW9uczogc3RyaW5nW119LCBjYWxsYmFjazogKGNvbnRlbnQ6IHN0cmluZykgPT4gdm9pZCk6IHZvaWQge1xuICAgIGNvbnN0IGlucHV0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaW5wdXQnKTtcbiAgICBpbnB1dC50eXBlID0gJ2ZpbGUnO1xuICAgIGlucHV0LnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgaWYgKG9wdGlvbnMuZXh0ZW5zaW9ucyAmJiBvcHRpb25zLmV4dGVuc2lvbnMubGVuZ3RoID4gMCkge1xuICAgICAgICBpbnB1dC5hY2NlcHQgPSBvcHRpb25zLmV4dGVuc2lvbnMubWFwKChleHQpID0+IGAuJHtleHR9YCkuam9pbignLCcpO1xuICAgIH1cbiAgICBjb25zdCByZWFkZXIgPSBuZXcgRmlsZVJlYWRlcigpO1xuICAgIHJlYWRlci5vbmxvYWRlbmQgPSAoKSA9PiBjYWxsYmFjayhyZWFkZXIucmVzdWx0IGFzIHN0cmluZyk7XG4gICAgaW5wdXQub25jaGFuZ2UgPSAoKSA9PiB7XG4gICAgICAgIGlmIChpbnB1dC5maWxlcyFbMF0pIHtcbiAgICAgICAgICAgIHJlYWRlci5yZWFkQXNUZXh0KGlucHV0LmZpbGVzIVswXSk7XG4gICAgICAgICAgICBkb2N1bWVudC5ib2R5LnJlbW92ZUNoaWxkKGlucHV0KTtcbiAgICAgICAgfVxuICAgIH07XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChpbnB1dCk7XG4gICAgaW5wdXQuY2xpY2soKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNhdmVGaWxlKG5hbWU6IHN0cmluZywgY29udGVudDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcbiAgICBhLmhyZWYgPSBVUkwuY3JlYXRlT2JqZWN0VVJMKG5ldyBCbG9iKFtjb250ZW50XSkpO1xuICAgIGEuZG93bmxvYWQgPSBuYW1lO1xuICAgIGEuY2xpY2soKTtcbn1cblxudHlwZSBBbnlWb2lkRnVuY3Rpb24gPSAoLi4uYXJnczogYW55W10pID0+IHZvaWQ7XG5cbmV4cG9ydCBmdW5jdGlvbiB0aHJvdHRsZTxGIGV4dGVuZHMgQW55Vm9pZEZ1bmN0aW9uPihjYWxsYmFjazogRik6IEYge1xuICAgIGxldCBmcmFtZUlkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgICByZXR1cm4gKCguLi5hcmdzOiBhbnlbXSkgPT4ge1xuICAgICAgICBpZiAoIWZyYW1lSWQpIHtcbiAgICAgICAgICAgIGNhbGxiYWNrKC4uLmFyZ3MpO1xuICAgICAgICAgICAgZnJhbWVJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiAoZnJhbWVJZCA9IG51bGwpKTtcbiAgICAgICAgfVxuICAgIH0pIGFzIEY7XG59XG5cbmludGVyZmFjZSBTd2lwZUV2ZW50T2JqZWN0IHtcbiAgICBjbGllbnRYOiBudW1iZXI7XG4gICAgY2xpZW50WTogbnVtYmVyO1xufVxuXG50eXBlIFN3aXBlRXZlbnRIYW5kbGVyPFQgPSB2b2lkPiA9IChlOiBTd2lwZUV2ZW50T2JqZWN0LCBuYXRpdmVFdmVudDogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpID0+IFQ7XG50eXBlIFN0YXJ0U3dpcGVIYW5kbGVyID0gU3dpcGVFdmVudEhhbmRsZXI8e21vdmU6IFN3aXBlRXZlbnRIYW5kbGVyOyB1cDogU3dpcGVFdmVudEhhbmRsZXJ9PjtcblxuZnVuY3Rpb24gb25Td2lwZVN0YXJ0KFxuICAgIHN0YXJ0RXZlbnRPYmo6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50LFxuICAgIHN0YXJ0SGFuZGxlcjogU3RhcnRTd2lwZUhhbmRsZXIsXG4pOiB2b2lkIHtcbiAgICBjb25zdCBpc1RvdWNoRXZlbnQgPVxuICAgICAgICB0eXBlb2YgVG91Y2hFdmVudCAhPT0gJ3VuZGVmaW5lZCcgJiZcbiAgICAgICAgc3RhcnRFdmVudE9iaiBpbnN0YW5jZW9mIFRvdWNoRXZlbnQ7XG4gICAgY29uc3QgdG91Y2hJZCA9IGlzVG91Y2hFdmVudFxuICAgICAgICA/IChzdGFydEV2ZW50T2JqKS5jaGFuZ2VkVG91Y2hlc1swXS5pZGVudGlmaWVyXG4gICAgICAgIDogbnVsbDtcbiAgICBjb25zdCBwb2ludGVyTW92ZUV2ZW50ID0gaXNUb3VjaEV2ZW50ID8gJ3RvdWNobW92ZScgOiAnbW91c2Vtb3ZlJztcbiAgICBjb25zdCBwb2ludGVyVXBFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaGVuZCcgOiAnbW91c2V1cCc7XG5cbiAgICBpZiAoIWlzVG91Y2hFdmVudCkge1xuICAgICAgICBzdGFydEV2ZW50T2JqLnByZXZlbnREZWZhdWx0KCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZ2V0U3dpcGVFdmVudE9iamVjdChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkge1xuICAgICAgICBjb25zdCB7Y2xpZW50WCwgY2xpZW50WX0gPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgICAgID8gZ2V0VG91Y2goZSBhcyBUb3VjaEV2ZW50KVxuICAgICAgICAgICAgOiBlIGFzIE1vdXNlRXZlbnQ7XG4gICAgICAgIHJldHVybiB7Y2xpZW50WCwgY2xpZW50WX07XG4gICAgfVxuXG4gICAgY29uc3Qgc3RhcnRTRSA9IGdldFN3aXBlRXZlbnRPYmplY3Qoc3RhcnRFdmVudE9iaik7XG4gICAgY29uc3Qge21vdmU6IG1vdmVIYW5kbGVyLCB1cDogdXBIYW5kbGVyfSA9IHN0YXJ0SGFuZGxlcihzdGFydFNFLCBzdGFydEV2ZW50T2JqKTtcblxuICAgIGZ1bmN0aW9uIGdldFRvdWNoKGU6IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgcmV0dXJuIEFycmF5LmZyb20oZS5jaGFuZ2VkVG91Y2hlcykuZmluZChcbiAgICAgICAgICAgICh7aWRlbnRpZmllcjogaWR9KSA9PiBpZCA9PT0gdG91Y2hJZCxcbiAgICAgICAgKSE7XG4gICAgfVxuXG4gICAgY29uc3Qgb25Qb2ludGVyTW92ZSA9IHRocm90dGxlKChlKSA9PiB7XG4gICAgICAgIGNvbnN0IHNlID0gZ2V0U3dpcGVFdmVudE9iamVjdChlKTtcbiAgICAgICAgbW92ZUhhbmRsZXIoc2UsIGUpO1xuICAgIH0pO1xuXG4gICAgZnVuY3Rpb24gb25Qb2ludGVyVXAoZTogTW91c2VFdmVudCkge1xuICAgICAgICB1bnN1YnNjcmliZSgpO1xuICAgICAgICBjb25zdCBzZSA9IGdldFN3aXBlRXZlbnRPYmplY3QoZSk7XG4gICAgICAgIHVwSGFuZGxlcihzZSwgZSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdW5zdWJzY3JpYmUoKSB7XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKHBvaW50ZXJNb3ZlRXZlbnQsIG9uUG9pbnRlck1vdmUpO1xuICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcihwb2ludGVyVXBFdmVudCwgb25Qb2ludGVyVXApO1xuICAgIH1cblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKHBvaW50ZXJNb3ZlRXZlbnQsIG9uUG9pbnRlck1vdmUsIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwLCB7cGFzc2l2ZTogdHJ1ZX0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlU3dpcGVIYW5kbGVyKHN0YXJ0SGFuZGxlcjogU3RhcnRTd2lwZUhhbmRsZXIpOiAoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpID0+IHZvaWQge1xuICAgIHJldHVybiAoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpID0+IG9uU3dpcGVTdGFydChlLCBzdGFydEhhbmRsZXIpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZ2V0Rm9udExpc3QoKTogUHJvbWlzZTxzdHJpbmdbXT4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTxzdHJpbmdbXT4oKHJlc29sdmUpID0+IHtcbiAgICAgICAgaWYgKCFjaHJvbWUuZm9udFNldHRpbmdzKSB7XG4gICAgICAgICAgICAvLyBUb2RvOiBSZW1vdmUgaXQgYXMgc29vbiBhcyBGaXJlZm94IGFuZCBFZGdlIGdldCBzdXBwb3J0LlxuICAgICAgICAgICAgcmVzb2x2ZShbXG4gICAgICAgICAgICAgICAgJ3NlcmlmJyxcbiAgICAgICAgICAgICAgICAnc2Fucy1zZXJpZicsXG4gICAgICAgICAgICAgICAgJ21vbm9zcGFjZScsXG4gICAgICAgICAgICAgICAgJ2N1cnNpdmUnLFxuICAgICAgICAgICAgICAgICdmYW50YXN5JyxcbiAgICAgICAgICAgICAgICAnc3lzdGVtLXVpJyxcbiAgICAgICAgICAgIF0pO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS5mb250U2V0dGluZ3MuZ2V0Rm9udExpc3QoKGxpc3QpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGZvbnRzID0gbGlzdC5tYXAoKGYpID0+IGYuZm9udElkKTtcbiAgICAgICAgICAgIHJlc29sdmUoZm9udHMpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxudHlwZSBFeHRlbnNpb25QYWdlID0gJ2RldnRvb2xzJyB8ICdvcHRpb25zJyB8ICdzdHlsZXNoZWV0LWVkaXRvcic7XG5cbi8vIFRPRE8oQW50b24pOiBUaGVyZSBtdXN0IGJlIGEgYmV0dGVyIHdheSB0byBkbyB0aGlzXG4vLyBUaGlzIGZ1bmN0aW9uIHBpbmctcG9uZ3MgYSBtZXNzYWdlIHRvIHBvc3NpYmxlIERldlRvb2xzIHBvcHVwcy5cbi8vIFRoaXMgZnVuY3Rpb24gc2hvdWxkIGhhdmUgcmVhc29uYWJsZSBwZXJmb3JtYW5jZSBzaW5jZSBpdCBzZW5kc1xuLy8gbWVzc2FnZXMgb25seSB0byBwb3B1cHMgYW5kIG5vdCByZWd1bGFyIHdpbmRvd3MuXG5hc3luYyBmdW5jdGlvbiBnZXRFeHRlbnNpb25QYWdlVGFiTVYzKCk6IFByb21pc2U8Y2hyb21lLnRhYnMuVGFiIHwgbnVsbD4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUud2luZG93cy5nZXRBbGwoe1xuICAgICAgICAgICAgcG9wdWxhdGU6IHRydWUsXG4gICAgICAgICAgICB3aW5kb3dUeXBlczogWydwb3B1cCddLFxuICAgICAgICB9LCAodykgPT4ge1xuICAgICAgICAgICAgY29uc3QgcmVzcG9uc2VzOiBBcnJheTxQcm9taXNlPHN0cmluZz4+ID0gW107XG4gICAgICAgICAgICBsZXQgZm91bmQgPSBmYWxzZTtcbiAgICAgICAgICAgIGZvciAoY29uc3Qgd2luZG93IG9mIHcpIHtcbiAgICAgICAgICAgICAgICBjb25zdCByZXNwb25zZSA9IGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPHN0cmluZywgJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZyc+KHdpbmRvdy50YWJzIVswXSEuaWQhLCAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19waW5nJywge2ZyYW1lSWQ6IDB9KTtcbiAgICAgICAgICAgICAgICByZXNwb25zZS50aGVuKChyZXNwb25zZSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBpZiAocmVzcG9uc2UgPT09ICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BvbmcnKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBmb3VuZCA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXNvbHZlKHdpbmRvdy50YWJzIVswXSk7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICByZXNwb25zZXMucHVzaChyZXNwb25zZSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBQcm9taXNlLmFsbChyZXNwb25zZXMpLnRoZW4oKCkgPT4gIWZvdW5kICYmIHJlc29sdmUobnVsbCkpO1xuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZ2V0RXh0ZW5zaW9uUGFnZVRhYih1cmw6IHN0cmluZyk6IFByb21pc2U8Y2hyb21lLnRhYnMuVGFiIHwgbnVsbD4ge1xuICAgIGlmIChfX0NIUk9NSVVNX01WM19fKSB7XG4gICAgICAgIHJldHVybiBnZXRFeHRlbnNpb25QYWdlVGFiTVYzKCk7XG4gICAgfVxuICAgIHJldHVybiBuZXcgUHJvbWlzZTxjaHJvbWUudGFicy5UYWI+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGNocm9tZS50YWJzLnF1ZXJ5KHtcbiAgICAgICAgICAgIHVybCxcbiAgICAgICAgfSwgKFt0YWJdKSA9PiByZXNvbHZlKHRhYiB8fCBudWxsKSk7XG4gICAgfSk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuRXh0ZW5zaW9uUGFnZShwYWdlOiBFeHRlbnNpb25QYWdlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdXJsID0gY2hyb21lLnJ1bnRpbWUuZ2V0VVJMKGAvdWkvJHtwYWdlfS9pbmRleC5odG1sYCk7XG4gICAgaWYgKGlzTW9iaWxlIHx8IHBhZ2UgPT09ICdvcHRpb25zJykge1xuICAgICAgICBjb25zdCBleHRlbnNpb25QYWdlVGFiID0gYXdhaXQgZ2V0RXh0ZW5zaW9uUGFnZVRhYih1cmwpO1xuICAgICAgICBpZiAoZXh0ZW5zaW9uUGFnZVRhYiAhPT0gbnVsbCkge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMudXBkYXRlKGV4dGVuc2lvblBhZ2VUYWIuaWQhLCB7YWN0aXZlOiB0cnVlfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7dXJsfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGV4dGVuc2lvblBhZ2VUYWIgPSBhd2FpdCBnZXRFeHRlbnNpb25QYWdlVGFiKHVybCk7XG4gICAgICAgIGlmIChleHRlbnNpb25QYWdlVGFiICE9PSBudWxsKSB7XG4gICAgICAgICAgICBjaHJvbWUud2luZG93cy51cGRhdGUoZXh0ZW5zaW9uUGFnZVRhYi53aW5kb3dJZCwge2ZvY3VzZWQ6IHRydWV9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY2hyb21lLndpbmRvd3MuY3JlYXRlKHtcbiAgICAgICAgICAgICAgICB0eXBlOiAncG9wdXAnLFxuICAgICAgICAgICAgICAgIHVybCxcbiAgICAgICAgICAgICAgICB3aWR0aDogODAwLFxuICAgICAgICAgICAgICAgIGhlaWdodDogNjAwLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiIsIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5pbXBvcnQgeyBwbHVnaW5zIH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5mdW5jdGlvbiB3aXRoRm9ybXModHlwZSkge1xuICAgIHBsdWdpbnMuc2V0QXR0cmlidXRlLmFkZCh0eXBlLCAoeyBlbGVtZW50LCBhdHRyLCB2YWx1ZSB9KSA9PiB7XG4gICAgICAgIGlmIChhdHRyID09PSAndmFsdWUnICYmIGVsZW1lbnQgaW5zdGFuY2VvZiBIVE1MSW5wdXRFbGVtZW50KSB7XG4gICAgICAgICAgICBjb25zdCB0ZXh0ID0gKGVsZW1lbnQudmFsdWUgPSB2YWx1ZSA9PSBudWxsID8gJycgOiB2YWx1ZSk7XG4gICAgICAgICAgICBlbGVtZW50LnZhbHVlID0gdGV4dDtcbiAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH0pO1xuICAgIHJldHVybiB0eXBlO1xufVxuXG5leHBvcnQgeyB3aXRoRm9ybXMgfTtcbiIsIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5pbXBvcnQgeyBnZXRDb250ZXh0IH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5sZXQgY3VycmVudFVzZVN0YXRlRm4gPSBudWxsO1xuZnVuY3Rpb24gdXNlU3RhdGUoaW5pdGlhbFN0YXRlKSB7XG4gICAgaWYgKCFjdXJyZW50VXNlU3RhdGVGbikge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ2B1c2VTdGF0ZSgpYCBzaG91bGQgYmUgY2FsbGVkIGluc2lkZSBhIGNvbXBvbmVudCcpO1xuICAgIH1cbiAgICByZXR1cm4gY3VycmVudFVzZVN0YXRlRm4oaW5pdGlhbFN0YXRlKTtcbn1cbmZ1bmN0aW9uIHdpdGhTdGF0ZSh0eXBlKSB7XG4gICAgY29uc3QgU3RhdGVmdWwgPSAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgICAgIGNvbnN0IHVzZVN0YXRlID0gKGluaXRpYWwpID0+IHtcbiAgICAgICAgICAgIGlmICghY29udGV4dCkge1xuICAgICAgICAgICAgICAgIHJldHVybiB7IHN0YXRlOiBpbml0aWFsLCBzZXRTdGF0ZTogbnVsbCB9O1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3QgeyBzdG9yZSwgcmVmcmVzaCB9ID0gY29udGV4dDtcbiAgICAgICAgICAgIHN0b3JlLnN0YXRlID0gc3RvcmUuc3RhdGUgfHwgaW5pdGlhbDtcbiAgICAgICAgICAgIGNvbnN0IHNldFN0YXRlID0gKG5ld1N0YXRlKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGxvY2spIHtcbiAgICAgICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdTZXR0aW5nIHN0YXRlIGR1cmluZyB1bmJveGluZyBjYXVzZXMgaW5maW5pdGUgbG9vcCcpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBzdG9yZS5zdGF0ZSA9IE9iamVjdC5hc3NpZ24oT2JqZWN0LmFzc2lnbih7fSwgc3RvcmUuc3RhdGUpLCBuZXdTdGF0ZSk7XG4gICAgICAgICAgICAgICAgcmVmcmVzaCgpO1xuICAgICAgICAgICAgfTtcbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgc3RhdGU6IHN0b3JlLnN0YXRlLFxuICAgICAgICAgICAgICAgIHNldFN0YXRlLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfTtcbiAgICAgICAgbGV0IGxvY2sgPSB0cnVlO1xuICAgICAgICBjb25zdCBwcmV2VXNlU3RhdGVGbiA9IGN1cnJlbnRVc2VTdGF0ZUZuO1xuICAgICAgICBjdXJyZW50VXNlU3RhdGVGbiA9IHVzZVN0YXRlO1xuICAgICAgICBsZXQgcmVzdWx0O1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgcmVzdWx0ID0gdHlwZShwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgICAgICB9XG4gICAgICAgIGZpbmFsbHkge1xuICAgICAgICAgICAgY3VycmVudFVzZVN0YXRlRm4gPSBwcmV2VXNlU3RhdGVGbjtcbiAgICAgICAgICAgIGxvY2sgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH07XG4gICAgcmV0dXJuIFN0YXRlZnVsO1xufVxuXG5leHBvcnQgeyB1c2VTdGF0ZSwgd2l0aFN0YXRlIH07XG4iLCJleHBvcnQgZnVuY3Rpb24gZ2V0TG9jYWxNZXNzYWdlKG1lc3NhZ2VOYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBjaHJvbWUuaTE4bi5nZXRNZXNzYWdlKG1lc3NhZ2VOYW1lKSB8fCBtZXNzYWdlTmFtZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFVJTGFuZ3VhZ2UoKTogc3RyaW5nIHtcbiAgICBsZXQgY29kZTogc3RyaW5nO1xuICAgIGlmICgnaTE4bicgaW4gY2hyb21lICYmICdnZXRVSUxhbmd1YWdlJyBpbiBjaHJvbWUuaTE4biAmJiB0eXBlb2YgY2hyb21lLmkxOG4uZ2V0VUlMYW5ndWFnZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb2RlID0gY2hyb21lLmkxOG4uZ2V0VUlMYW5ndWFnZSgpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIEJhY2tncm91bmQgc2VydmljZSB3b3JrZXJzIGRvIG5vdCBoYXZlIGFjY2VzcyB0byBcImZvcmVncm91bmRcIiBBUElzIGxpa2UgY2hyb21lLmkxOG5cbiAgICAgICAgY29kZSA9IG5hdmlnYXRvci5sYW5ndWFnZS5zcGxpdCgnLScpWzBdO1xuICAgIH1cbiAgICBpZiAoY29kZS5lbmRzV2l0aCgnLW1hYycpKSB7XG4gICAgICAgIHJldHVybiBjb2RlLnN1YnN0cmluZygwLCBjb2RlLmxlbmd0aCAtIDQpO1xuICAgIH1cbiAgICByZXR1cm4gY29kZTtcbn1cbiIsImltcG9ydCB7Y2xhc3Nlc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5mdW5jdGlvbiB0b0FycmF5PFQ+KHg6IFQgfCBUW10pOiBUW10ge1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KHgpID8geCA6IFt4XTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlQ2xhc3MoXG4gICAgY2xzOiBzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fSB8IEFycmF5PHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9PixcbiAgICBwcm9wc0Nsczogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0gfCBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fT4gfCB1bmRlZmluZWRcbik6IHN0cmluZyB7XG4gICAgY29uc3Qgbm9ybWFsaXplZCA9IHRvQXJyYXkoY2xzKS5jb25jYXQodG9BcnJheShwcm9wc0NscykpO1xuICAgIHJldHVybiBjbGFzc2VzKC4uLm5vcm1hbGl6ZWQpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb21pdEF0dHJzKG9taXQ6IHN0cmluZ1tdLCBhdHRyczogTWFsZXZpYy5Ob2RlQXR0cnMpOiBNYWxldmljLk5vZGVBdHRyczxFbGVtZW50LCBFbGVtZW50PiB7XG4gICAgY29uc3QgcmVzdWx0OiBNYWxldmljLk5vZGVBdHRycyA9IHt9O1xuICAgIE9iamVjdC5rZXlzKGF0dHJzKS5mb3JFYWNoKChrZXkpID0+IHtcbiAgICAgICAgaWYgKG9taXQuaW5kZXhPZihrZXkpIDwgMCkge1xuICAgICAgICAgICAgcmVzdWx0W2tleV0gPSBhdHRyc1trZXldO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIHJlc3VsdDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRWxlbWVudEhpZGRlbihlbGVtZW50OiBIVE1MRWxlbWVudCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBlbGVtZW50Lm9mZnNldFBhcmVudCA9PT0gbnVsbDtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7bWVyZ2VDbGFzcywgb21pdEF0dHJzfSBmcm9tICcuLi91dGlscyc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEJ1dHRvbihwcm9wczogTWFsZXZpYy5Ob2RlQXR0cnMsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICBjb25zdCBjbHMgPSBtZXJnZUNsYXNzKCdidXR0b24nLCBwcm9wcy5jbGFzcyk7XG4gICAgY29uc3QgYXR0cnMgPSBvbWl0QXR0cnMoWydjbGFzcyddLCBwcm9wcyk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8YnV0dG9uIGNsYXNzPXtjbHN9IHsuLi5hdHRyc30+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ1dHRvbl9fd3JhcHBlclwiPlxuICAgICAgICAgICAgICAgIHsuLi5jaGlsZHJlbn1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9idXR0b24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7bWVyZ2VDbGFzcywgb21pdEF0dHJzfSBmcm9tICcuLi91dGlscyc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIENoZWNrQm94KHByb3BzOiBNYWxldmljLk5vZGVBdHRycywgLi4uY2hpbGRyZW46IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ2NoZWNrYm94JywgcHJvcHMuY2xhc3MpO1xuICAgIGNvbnN0IGF0dHJzID0gb21pdEF0dHJzKFsnY2xhc3MnLCAnY2hlY2tlZCcsICdvbmNoYW5nZSddLCBwcm9wcyk7XG4gICAgY29uc3QgY2hlY2sgPSAoZG9tTm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4gZG9tTm9kZS5jaGVja2VkID0gQm9vbGVhbihwcm9wcy5jaGVja2VkKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxsYWJlbCBjbGFzcz17Y2xzfSB7Li4uYXR0cnN9PlxuICAgICAgICAgICAgPGlucHV0XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJjaGVja2JveF9faW5wdXRcIlxuICAgICAgICAgICAgICAgIHR5cGU9XCJjaGVja2JveFwiXG4gICAgICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuY2hlY2tlZH1cbiAgICAgICAgICAgICAgICBvbmNoYW5nZT17cHJvcHMub25jaGFuZ2V9XG4gICAgICAgICAgICAgICAgb25yZW5kZXI9e2NoZWNrfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2hlY2tib3hfX2NoZWNrbWFya1wiPjwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2hlY2tib3hfX2NvbnRlbnRcIj57Y2hpbGRyZW59PC9zcGFuPlxuICAgICAgICA8L2xhYmVsPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5mdW5jdGlvbiBDb250cm9sR3JvdXAoXG4gICAgcHJvcHM6IHtjbGFzcz86IHN0cmluZ30sXG4gICAgY29udHJvbDogTWFsZXZpYy5TcGVjLFxuICAgIGRlc2NyaXB0aW9uOiBNYWxldmljLlNwZWMsXG4pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb250cm9sLWdyb3VwJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIHtjb250cm9sfVxuICAgICAgICAgICAge2Rlc2NyaXB0aW9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gQ29udHJvbChwcm9wczoge2NsYXNzPzogc3RyaW5nfSwgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cF9fY29udHJvbCcsIHByb3BzLmNsYXNzXX0gPlxuICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBEZXNjcmlwdGlvbihwcm9wczoge2NsYXNzPzogc3RyaW5nfSwgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cF9fZGVzY3JpcHRpb24nLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbnRyb2xHcm91cCwge0NvbnRyb2wsIERlc2NyaXB0aW9ufSk7XG4iLCIvLyBldmFsTWF0aCBpcyBhIGZ1bmN0aW9uIHRoYXQncyBhYmxlIHRvIGV2YWx1YXRlcyBhIG1hdGhlbWF0aWNhbCBleHByZXNzaW9uIGFuZCByZXR1cm4gaXQncyBvdXRwdXQuXG4vL1xuLy8gSW50ZXJuYWxseSBpdCB1c2VzIHRoZSBTaHVudGluZyBZYXJkIGFsZ29yaXRobS4gRmlyc3QgaXQgcHJvZHVjZXMgYSByZXZlcnNlIHBvbGlzaCBub3RhdGlvbihSUE4pIHN0YWNrLlxuLy8gRXhhbXBsZTogMSArIDIgKiAzIC0+IFsxLCAyLCAzLCAqLCArXSB3aGljaCB3aXRoIHBhcmVudGhlc2VzIG1lYW5zIDEgKDIgMyAqKSArXG4vL1xuLy8gVGhlbiBpdCBldmFsdWF0ZXMgdGhlIFJQTiBzdGFjayBhbmQgcmV0dXJucyB0aGUgb3V0cHV0LlxuZXhwb3J0IGZ1bmN0aW9uIGV2YWxNYXRoKGV4cHJlc3Npb246IHN0cmluZyk6IG51bWJlciB7XG4gICAgLy8gU3RhY2sgd2hlcmUgb3BlcmF0b3JzICYgbnVtYmVycyBhcmUgc3RvcmVkIGluIFJQTi5cbiAgICBjb25zdCBycG5TdGFjazogc3RyaW5nW10gPSBbXTtcbiAgICAvLyBUaGUgd29ya2luZyBzdGFjayB3aGVyZSBuZXcgdG9rZW5zIGFyZSBwdXNoZWQuXG4gICAgY29uc3Qgd29ya2luZ1N0YWNrOiBzdHJpbmdbXSA9IFtdO1xuXG4gICAgbGV0IGxhc3RUb2tlbjogc3RyaW5nIHwgdW5kZWZpbmVkO1xuICAgIC8vIEl0ZXJhdGUgb3ZlciB0aGUgZXhwcmVzc2lvbi5cbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gZXhwcmVzc2lvbi5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCB0b2tlbiA9IGV4cHJlc3Npb25baV07XG5cbiAgICAgICAgLy8gU2tpcCBpZiB0aGUgdG9rZW4gaXMgZW1wdHkgb3IgYSB3aGl0ZXNwYWNlLlxuICAgICAgICBpZiAoIXRva2VuIHx8IHRva2VuID09PSAnICcpIHtcbiAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSXMgdGhlIHRva2VuIGEgb3BlcmF0b3I/XG4gICAgICAgIGlmIChvcGVyYXRvcnMuaGFzKHRva2VuKSkge1xuICAgICAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHRva2VuKTtcblxuICAgICAgICAgICAgLy8gR28gdHJvdWdoIHRoZSB3b3JraW5nc3RhY2sgYW5kIGRldGVybWluZSBpdCdzIHBsYWNlIGluIHRoZSB3b3JraW5nU3RhY2tcbiAgICAgICAgICAgIHdoaWxlICh3b3JraW5nU3RhY2subGVuZ3RoKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgY3VycmVudE9wID0gb3BlcmF0b3JzLmdldCh3b3JraW5nU3RhY2tbMF0pO1xuICAgICAgICAgICAgICAgIGlmICghY3VycmVudE9wKSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIC8vIElzIHRoZSBjdXJyZW50IG9wZXJhdGlvbiBlcXVhbCBvciBsZXNzIHRoYW4gdGhlIGN1cnJlbnQgb3BlcmF0aW9uP1xuICAgICAgICAgICAgICAgIC8vIFRoZW4gbW92ZSB0aGF0IG9wZXJhdGlvbiB0byB0aGUgcnBuU3RhY2suXG4gICAgICAgICAgICAgICAgaWYgKG9wIS5sZXNzT3JFcXVhbFRoYW4oY3VycmVudE9wKSkge1xuICAgICAgICAgICAgICAgICAgICBycG5TdGFjay5wdXNoKHdvcmtpbmdTdGFjay5zaGlmdCgpISk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gQWRkIHRoZSBvcGVyYXRpb24gdG8gdGhlIHdvcmtpbmdTdGFjay5cbiAgICAgICAgICAgIHdvcmtpbmdTdGFjay51bnNoaWZ0KHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIHdhcyB0aGUgbGFzdCB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICB9IGVsc2UgaWYgKCFsYXN0VG9rZW4gfHwgb3BlcmF0b3JzLmhhcyhsYXN0VG9rZW4pKSB7XG4gICAgICAgICAgICBycG5TdGFjay5wdXNoKHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIGp1c3QgYXBwZW5kIHRoZSByZXN1bHQgdG8gdGhlIGxhc3QgdG9rZW4oZS5nLiBtdWx0aXBsZSBkaWdpdHMgbnVtYmVycykuXG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBycG5TdGFja1tycG5TdGFjay5sZW5ndGggLSAxXSArPSB0b2tlbjtcbiAgICAgICAgfVxuICAgICAgICAvLyBTZXQgdGhlIGxhc3QgdG9rZW4uXG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2VuO1xuICAgIH1cblxuICAgIC8vIFB1c2ggdGhlIHdvcmtpbmcgc3RhY2sgb24gdG9wIG9mIHRoZSBycG5TdGFjay5cbiAgICBycG5TdGFjay5wdXNoKC4uLndvcmtpbmdTdGFjayk7XG5cbiAgICAvLyBOb3cgZXZhbHVhdGUgdGhlIHJwblN0YWNrLlxuICAgIGNvbnN0IHN0YWNrOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBycG5TdGFjay5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBvcCA9IG9wZXJhdG9ycy5nZXQocnBuU3RhY2tbaV0pO1xuICAgICAgICBpZiAob3ApIHtcbiAgICAgICAgICAgIC8vIEdldCB0aGUgYXJndW1lbnRzIG9mIGZvciB0aGUgb3BlcmF0aW9uKGZpcnN0IHR3byBpbiB0aGUgc3RhY2spLlxuICAgICAgICAgICAgY29uc3QgYXJncyA9IHN0YWNrLnNwbGljZSgwLCAyKTtcbiAgICAgICAgICAgIC8vIEV4Y3V0ZSBpdCwgYmVjYXVzZSBvZiByZXZlcnNlIG5vdGF0aW9uIHdlIGZpcnN0IHBhc3Mgc2Vjb25kIGl0ZW0gdGhlbiB0aGUgZmlyc3QgaXRlbS5cbiAgICAgICAgICAgIHN0YWNrLnB1c2gob3AuZXhlYyhhcmdzWzFdLCBhcmdzWzBdKSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBBZGQgdGhlIG51bWJlciB0byB0aGUgc3RhY2suXG4gICAgICAgICAgICBzdGFjay51bnNoaWZ0KHBhcnNlRmxvYXQocnBuU3RhY2tbaV0pKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBzdGFja1swXTtcbn1cblxuLy8gT3BlcmF0b3IgY2xhc3MgIGRlZmluZXMgYSBvcGVyYXRvciB0aGF0IGNhbiBiZSBwYXJzZWQgJiBldmFsdWF0ZWQgYnkgZXZhbE1hdGguXG5jbGFzcyBPcGVyYXRvciB7XG4gICAgcHJpdmF0ZSBwcmVjZW5kY2U6IG51bWJlcjtcbiAgICBwcml2YXRlIGV4ZWNNZXRob2Q6IChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpID0+IG51bWJlcjtcblxuICAgIGNvbnN0cnVjdG9yKHByZWNlZGVuY2U6IG51bWJlciwgbWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXIpIHtcbiAgICAgICAgdGhpcy5wcmVjZW5kY2UgPSBwcmVjZWRlbmNlO1xuICAgICAgICB0aGlzLmV4ZWNNZXRob2QgPSBtZXRob2Q7XG4gICAgfVxuXG4gICAgZXhlYyhsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIge1xuICAgICAgICByZXR1cm4gdGhpcy5leGVjTWV0aG9kKGxlZnQsIHJpZ2h0KTtcbiAgICB9XG5cbiAgICBsZXNzT3JFcXVhbFRoYW4ob3A6IE9wZXJhdG9yKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZWNlbmRjZSA8PSBvcC5wcmVjZW5kY2U7XG4gICAgfVxufVxuXG5jb25zdCBvcGVyYXRvcnM6IFJlYWRvbmx5PE1hcDxzdHJpbmcsIE9wZXJhdG9yPj4gPSBuZXcgTWFwKFtcbiAgICBbJysnLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICsgcmlnaHQpXSxcbiAgICBbJy0nLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC0gcmlnaHQpXSxcbiAgICBbJyonLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICogcmlnaHQpXSxcbiAgICBbJy8nLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC8gcmlnaHQpXSxcbl0pO1xuIiwiaW1wb3J0IHtpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkfSBmcm9tICcuL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcbmxldCBvdmVycmlkZTogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuXG5sZXQgcXVlcnk6IE1lZGlhUXVlcnlMaXN0IHwgbnVsbCA9IG51bGw7XG5jb25zdCBvbkNoYW5nZTogKHttYXRjaGVzfToge21hdGNoZXM6IGJvb2xlYW59KSA9PiB2b2lkID0gKHttYXRjaGVzfSkgPT4gbGlzdGVuZXJzLmZvckVhY2goKGxpc3RlbmVyKSA9PiBsaXN0ZW5lcihtYXRjaGVzKSk7XG5jb25zdCBsaXN0ZW5lcnMgPSBuZXcgU2V0PChpc0Rhcms6IGJvb2xlYW4pID0+IHZvaWQ+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBydW5Db2xvclNjaGVtZUNoYW5nZURldGVjdG9yKGNhbGxiYWNrOiAoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgbGlzdGVuZXJzLmFkZChjYWxsYmFjayk7XG4gICAgaWYgKHF1ZXJ5KSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgcXVlcnkgPSBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJyk7XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgLy8gTWVkaWFRdWVyeUxpc3QgY2hhbmdlIGV2ZW50IGlzIG5vdCBjYW5jZWxsYWJsZSBhbmQgZG9lcyBub3QgYnViYmxlXG4gICAgICAgIHF1ZXJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIG9uQ2hhbmdlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBxdWVyeS5hZGRMaXN0ZW5lcihvbkNoYW5nZSk7XG4gICAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RvcENvbG9yU2NoZW1lQ2hhbmdlRGV0ZWN0b3IoKTogdm9pZCB7XG4gICAgaWYgKCFxdWVyeSB8fCAhb25DaGFuZ2UpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoaXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZCkge1xuICAgICAgICBxdWVyeS5yZW1vdmVFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbiAgICBsaXN0ZW5lcnMuY2xlYXIoKTtcbiAgICBxdWVyeSA9IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlbXVsYXRlQ29sb3JTY2hlbWUoY29sb3JTY2hlbWU6ICdsaWdodCcgfCAnZGFyaycpOiB2b2lkIHtcbiAgICBpZiAoX19URVNUX18pIHtcbiAgICAgICAgY29uc3QgaXNEYXJrID0gY29sb3JTY2hlbWUgPT09ICdkYXJrJztcbiAgICAgICAgb3ZlcnJpZGUgPSBpc0Rhcms7XG4gICAgICAgIGxpc3RlbmVycy5mb3JFYWNoKChsKSA9PiBsKGlzRGFyaykpO1xuICAgIH1cbn1cblxuZXhwb3J0IGNvbnN0IGlzU3lzdGVtRGFya01vZGVFbmFibGVkID0gKCk6IGJvb2xlYW4gPT4gKF9fVEVTVF9fICYmIHR5cGVvZiBvdmVycmlkZSA9PT0gJ2Jvb2xlYW4nKSA/IG92ZXJyaWRlIDogKHF1ZXJ5IHx8IG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKSkubWF0Y2hlcztcbiIsImV4cG9ydCBpbnRlcmZhY2UgVGV4dFJhbmdlIHtcbiAgICBzdGFydDogbnVtYmVyO1xuICAgIGVuZDogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dFBvc2l0aW9uTWVzc2FnZSh0ZXh0OiBzdHJpbmcsIGluZGV4OiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGlmICghaXNGaW5pdGUoaW5kZXgpKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgV3JvbmcgY2hhciBpbmRleCAke2luZGV4fWApO1xuICAgIH1cbiAgICBsZXQgbWVzc2FnZSA9ICcnO1xuICAgIGxldCBsaW5lID0gMDtcbiAgICBsZXQgcHJldkxuOiBudW1iZXI7XG4gICAgbGV0IG5leHRMbiA9IDA7XG4gICAgZG8ge1xuICAgICAgICBsaW5lKys7XG4gICAgICAgIHByZXZMbiA9IG5leHRMbjtcbiAgICAgICAgbmV4dExuID0gdGV4dC5pbmRleE9mKCdcXG4nLCBwcmV2TG4gKyAxKTtcbiAgICB9IHdoaWxlIChuZXh0TG4gPj0gMCAmJiBuZXh0TG4gPD0gaW5kZXgpO1xuICAgIGNvbnN0IGNvbHVtbiA9IGluZGV4IC0gcHJldkxuO1xuICAgIG1lc3NhZ2UgKz0gYGxpbmUgJHtsaW5lfSwgY29sdW1uICR7Y29sdW1ufWA7XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBpZiAoaW5kZXggPCB0ZXh0Lmxlbmd0aCkge1xuICAgICAgICBtZXNzYWdlICs9IHRleHQuc3Vic3RyaW5nKHByZXZMbiArIDEsIG5leHRMbik7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyh0ZXh0Lmxhc3RJbmRleE9mKCdcXG4nKSArIDEpO1xuICAgIH1cbiAgICBtZXNzYWdlICs9ICdcXG4nO1xuICAgIG1lc3NhZ2UgKz0gYCR7bmV3IEFycmF5KGNvbHVtbikuam9pbignLScpfV5gO1xuICAgIHJldHVybiBtZXNzYWdlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dERpZmZJbmRleChhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gICAgY29uc3Qgc2hvcnQgPSBNYXRoLm1pbihhLmxlbmd0aCwgYi5sZW5ndGgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2hvcnQ7IGkrKykge1xuICAgICAgICBpZiAoYVtpXSAhPT0gYltpXSkge1xuICAgICAgICAgICAgcmV0dXJuIGk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgaWYgKGEubGVuZ3RoICE9PSBiLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gc2hvcnQ7XG4gICAgfVxuICAgIHJldHVybiAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQXJyYXkodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICAgIHJldHVybiB0ZXh0LnJlcGxhY2UoL1xcci9nLCAnJylcbiAgICAgICAgLnNwbGl0KCdcXG4nKVxuICAgICAgICAubWFwKChzKSA9PiBzLnRyaW0oKSlcbiAgICAgICAgLmZpbHRlcigocykgPT4gcyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRBcnJheShhcnI6IHJlYWRvbmx5IHN0cmluZ1tdKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYXJyLmNvbmNhdCgnJykuam9pbignXFxuJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBtYXRjaGVzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKG1bZ3JvdXBdKTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzV2l0aE9mZnNldHMocmVnZXg6IFJlZ0V4cCwgaW5wdXQ6IHN0cmluZywgZ3JvdXAgPSAwKTogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiB7XG4gICAgY29uc3QgbWF0Y2hlczogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKHt0ZXh0OiBtW2dyb3VwXSwgb2Zmc2V0OiBtLmluZGV4IX0pO1xuICAgIH1cbiAgICByZXR1cm4gbWF0Y2hlcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFN0cmluZ1NpemUodmFsdWU6IHN0cmluZyk6IG51bWJlciB7XG4gICAgcmV0dXJuIHZhbHVlLmxlbmd0aCAqIDI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRIYXNoQ29kZSh0ZXh0OiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IGxlbiA9IHRleHQubGVuZ3RoO1xuICAgIGxldCBoYXNoID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgICAgIGhhc2ggPSAoKGhhc2ggPDwgNSkgLSBoYXNoICsgYykgJiA0Mjk0OTY3Mjk1O1xuICAgIH1cbiAgICByZXR1cm4gaGFzaDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVzY2FwZVJlZ0V4cFNwZWNpYWxDaGFycyhpbnB1dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gaW5wdXQucmVwbGFjZUFsbCgvW1xcXiQuKis/XFwoXFwpXFxbXFxde318XFwtXFxcXF0vZywgJ1xcXFwkJicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0UGFyZW50aGVzZXNSYW5nZShpbnB1dDogc3RyaW5nLCBzZWFyY2hTdGFydEluZGV4ID0gMCk6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIHJldHVybiBnZXRPcGVuQ2xvc2VSYW5nZShpbnB1dCwgc2VhcmNoU3RhcnRJbmRleCwgJygnLCAnKScsIFtdKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldE9wZW5DbG9zZVJhbmdlKFxuICAgIGlucHV0OiBzdHJpbmcsXG4gICAgc2VhcmNoU3RhcnRJbmRleDogbnVtYmVyLFxuICAgIG9wZW5Ub2tlbjogc3RyaW5nLFxuICAgIGNsb3NlVG9rZW46IHN0cmluZyxcbiAgICBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSxcbik6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIGxldCBpbmRleE9mOiAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IG51bWJlcjtcbiAgICBpZiAoZXhjbHVkZVJhbmdlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5wdXQuaW5kZXhPZih0b2tlbiwgcG9zKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBpbmRleE9mID0gKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCB0b2tlbiwgcG9zLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG5cbiAgICBjb25zdCB7bGVuZ3RofSA9IGlucHV0O1xuICAgIGxldCBkZXB0aCA9IDA7XG4gICAgbGV0IGZpcnN0T3BlbkluZGV4ID0gLTE7XG4gICAgZm9yIChsZXQgaSA9IHNlYXJjaFN0YXJ0SW5kZXg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBmaXJzdE9wZW5JbmRleCA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc3QgY2xvc2VJbmRleCA9IGluZGV4T2YoY2xvc2VUb2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAoY2xvc2VJbmRleCA8IDApIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwIHx8IGNsb3NlSW5kZXggPD0gb3BlbkluZGV4KSB7XG4gICAgICAgICAgICAgICAgZGVwdGgtLTtcbiAgICAgICAgICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHtzdGFydDogZmlyc3RPcGVuSW5kZXgsIGVuZDogY2xvc2VJbmRleCArIDF9O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBpID0gY2xvc2VJbmRleDtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgZGVwdGgrKztcbiAgICAgICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBpbmRleE9mRXhjbHVkaW5nKGlucHV0OiBzdHJpbmcsIHNlYXJjaDogc3RyaW5nLCBwb3NpdGlvbjogbnVtYmVyLCBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSkge1xuICAgIGNvbnN0IGkgPSBpbnB1dC5pbmRleE9mKHNlYXJjaCwgcG9zaXRpb24pO1xuICAgIGNvbnN0IGV4Y2x1c2lvbiA9IGV4Y2x1ZGVSYW5nZXMuZmluZCgocikgPT4gaSA+PSByLnN0YXJ0ICYmIGkgPCByLmVuZCk7XG4gICAgaWYgKGV4Y2x1c2lvbikge1xuICAgICAgICByZXR1cm4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VhcmNoLCBleGNsdXNpb24uZW5kLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG4gICAgcmV0dXJuIGk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdEV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZXBhcmF0b3I6IHN0cmluZywgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgcGFydHM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IGNvbW1hSW5kZXggPSAtMTtcbiAgICBsZXQgY3VyckluZGV4ID0gMDtcbiAgICB3aGlsZSAoKGNvbW1hSW5kZXggPSBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCBzZXBhcmF0b3IsIGN1cnJJbmRleCwgZXhjbHVkZVJhbmdlcykpID49IDApIHtcbiAgICAgICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4LCBjb21tYUluZGV4KS50cmltKCkpO1xuICAgICAgICBjdXJySW5kZXggPSBjb21tYUluZGV4ICsgMTtcbiAgICB9XG4gICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4KS50cmltKCkpO1xuICAgIHJldHVybiBwYXJ0cztcbn1cbiIsImltcG9ydCB7ZXZhbE1hdGh9IGZyb20gJy4vbWF0aC1ldmFsJztcbmltcG9ydCB7aXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWR9IGZyb20gJy4vbWVkaWEtcXVlcnknO1xuaW1wb3J0IHtnZXRQYXJlbnRoZXNlc1JhbmdlfSBmcm9tICcuL3RleHQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJHQkEge1xuICAgIHI6IG51bWJlcjtcbiAgICBnOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSFNMQSB7XG4gICAgaDogbnVtYmVyO1xuICAgIHM6IG51bWJlcjtcbiAgICBsOiBudW1iZXI7XG4gICAgYT86IG51bWJlcjtcbn1cblxuY29uc3QgaHNsYVBhcnNlQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgSFNMQT4oKTtcbmNvbnN0IHJnYmFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFJHQkE+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbG9yV2l0aENhY2hlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgICRjb2xvciA9ICRjb2xvci50cmltKCk7XG4gICAgaWYgKHJnYmFQYXJzZUNhY2hlLmhhcygkY29sb3IpKSB7XG4gICAgICAgIHJldHVybiByZ2JhUGFyc2VDYWNoZS5nZXQoJGNvbG9yKSE7XG4gICAgfVxuICAgIC8vIFdlIGNhbm5vdCBfcmVhbGx5XyBwYXJzZSBhbnkgY29sb3Igd2hpY2ggaGFzIHRoZSBjYWxjKCkgZXhwcmVzc2lvbixcbiAgICAvLyBzbyB3ZSB0cnkgb3VyIGJlc3QgdG8gcmVtb3ZlIHRob3NlIGFuZCB0aGVuIHBhcnNlIHRoZSB2YWx1ZS5cbiAgICBpZiAoJGNvbG9yLmluY2x1ZGVzKCdjYWxjKCcpKSB7XG4gICAgICAgICRjb2xvciA9IGxvd2VyQ2FsY0V4cHJlc3Npb24oJGNvbG9yKTtcbiAgICB9XG4gICAgY29uc3QgY29sb3IgPSBwYXJzZSgkY29sb3IpO1xuICAgIGlmIChjb2xvcikge1xuICAgICAgICByZ2JhUGFyc2VDYWNoZS5zZXQoJGNvbG9yLCBjb2xvcik7XG4gICAgICAgIHJldHVybiBjb2xvcjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVRvSFNMV2l0aENhY2hlKGNvbG9yOiBzdHJpbmcpOiBIU0xBIHwgbnVsbCB7XG4gICAgaWYgKGhzbGFQYXJzZUNhY2hlLmhhcyhjb2xvcikpIHtcbiAgICAgICAgcmV0dXJuIGhzbGFQYXJzZUNhY2hlLmdldChjb2xvcikhO1xuICAgIH1cbiAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKGNvbG9yKTtcbiAgICBpZiAoIXJnYikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgaHNsID0gcmdiVG9IU0wocmdiKTtcbiAgICBoc2xhUGFyc2VDYWNoZS5zZXQoY29sb3IsIGhzbCk7XG4gICAgcmV0dXJuIGhzbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JDYWNoZSgpOiB2b2lkIHtcbiAgICBoc2xhUGFyc2VDYWNoZS5jbGVhcigpO1xuICAgIHJnYmFQYXJzZUNhY2hlLmNsZWFyKCk7XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9SR0Ioe2gsIHMsIGwsIGEgPSAxfTogSFNMQSk6IFJHQkEge1xuICAgIGlmIChzID09PSAwKSB7XG4gICAgICAgIGNvbnN0IFtyLCBiLCBnXSA9IFtsLCBsLCBsXS5tYXAoKHgpID0+IE1hdGgucm91bmQoeCAqIDI1NSkpO1xuICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgIH1cblxuICAgIGNvbnN0IGMgPSAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpICogcztcbiAgICBjb25zdCB4ID0gYyAqICgxIC0gTWF0aC5hYnMoKGggLyA2MCkgJSAyIC0gMSkpO1xuICAgIGNvbnN0IG0gPSBsIC0gYyAvIDI7XG4gICAgY29uc3QgW3IsIGcsIGJdID0gKFxuICAgICAgICBoIDwgNjAgPyBbYywgeCwgMF0gOlxuICAgICAgICAgICAgaCA8IDEyMCA/IFt4LCBjLCAwXSA6XG4gICAgICAgICAgICAgICAgaCA8IDE4MCA/IFswLCBjLCB4XSA6XG4gICAgICAgICAgICAgICAgICAgIGggPCAyNDAgPyBbMCwgeCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgaCA8IDMwMCA/IFt4LCAwLCBjXSA6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgW2MsIDAsIHhdXG4gICAgKS5tYXAoKG4pID0+IE1hdGgucm91bmQoKG4gKyBtKSAqIDI1NSkpO1xuXG4gICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbn1cblxuLy8gaHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvSFNMX2FuZF9IU1ZcbmV4cG9ydCBmdW5jdGlvbiByZ2JUb0hTTCh7cjogcjI1NSwgZzogZzI1NSwgYjogYjI1NSwgYSA9IDF9OiBSR0JBKTogSFNMQSB7XG4gICAgY29uc3QgciA9IHIyNTUgLyAyNTU7XG4gICAgY29uc3QgZyA9IGcyNTUgLyAyNTU7XG4gICAgY29uc3QgYiA9IGIyNTUgLyAyNTU7XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heChyLCBnLCBiKTtcbiAgICBjb25zdCBtaW4gPSBNYXRoLm1pbihyLCBnLCBiKTtcbiAgICBjb25zdCBjID0gbWF4IC0gbWluO1xuXG4gICAgY29uc3QgbCA9IChtYXggKyBtaW4pIC8gMjtcblxuICAgIGlmIChjID09PSAwKSB7XG4gICAgICAgIHJldHVybiB7aDogMCwgczogMCwgbCwgYX07XG4gICAgfVxuXG4gICAgbGV0IGggPSAoXG4gICAgICAgIG1heCA9PT0gciA/ICgoKGcgLSBiKSAvIGMpICUgNikgOlxuICAgICAgICAgICAgbWF4ID09PSBnID8gKChiIC0gcikgLyBjICsgMikgOlxuICAgICAgICAgICAgICAgICgociAtIGcpIC8gYyArIDQpXG4gICAgKSAqIDYwO1xuICAgIGlmIChoIDwgMCkge1xuICAgICAgICBoICs9IDM2MDtcbiAgICB9XG5cbiAgICBjb25zdCBzID0gYyAvICgxIC0gTWF0aC5hYnMoMiAqIGwgLSAxKSk7XG5cbiAgICByZXR1cm4ge2gsIHMsIGwsIGF9O1xufVxuXG5mdW5jdGlvbiB0b0ZpeGVkKG46IG51bWJlciwgZGlnaXRzID0gMCk6IHN0cmluZyB7XG4gICAgY29uc3QgZml4ZWQgPSBuLnRvRml4ZWQoZGlnaXRzKTtcbiAgICBpZiAoZGlnaXRzID09PSAwKSB7XG4gICAgICAgIHJldHVybiBmaXhlZDtcbiAgICB9XG4gICAgY29uc3QgZG90ID0gZml4ZWQuaW5kZXhPZignLicpO1xuICAgIGlmIChkb3QgPj0gMCkge1xuICAgICAgICBjb25zdCB6ZXJvc01hdGNoID0gZml4ZWQubWF0Y2goLzArJC8pO1xuICAgICAgICBpZiAoemVyb3NNYXRjaCkge1xuICAgICAgICAgICAgaWYgKHplcm9zTWF0Y2guaW5kZXggPT09IGRvdCArIDEpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIGRvdCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIHplcm9zTWF0Y2guaW5kZXgpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBmaXhlZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvU3RyaW5nKHJnYjogUkdCQSk6IHN0cmluZyB7XG4gICAgY29uc3Qge3IsIGcsIGIsIGF9ID0gcmdiO1xuICAgIGlmIChhICE9IG51bGwgJiYgYSA8IDEpIHtcbiAgICAgICAgcmV0dXJuIGByZ2JhKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0sICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGByZ2IoJHt0b0ZpeGVkKHIpfSwgJHt0b0ZpeGVkKGcpfSwgJHt0b0ZpeGVkKGIpfSlgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IZXhTdHJpbmcoe3IsIGcsIGIsIGF9OiBSR0JBKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCMkeyhhICE9IG51bGwgJiYgYSA8IDEgPyBbciwgZywgYiwgTWF0aC5yb3VuZChhICogMjU1KV0gOiBbciwgZywgYl0pLm1hcCgoeCkgPT4ge1xuICAgICAgICByZXR1cm4gYCR7eCA8IDE2ID8gJzAnIDogJyd9JHt4LnRvU3RyaW5nKDE2KX1gO1xuICAgIH0pLmpvaW4oJycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBoc2xUb1N0cmluZyhoc2w6IEhTTEEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtoLCBzLCBsLCBhfSA9IGhzbDtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgaHNsYSgke3RvRml4ZWQoaCl9LCAke3RvRml4ZWQocyAqIDEwMCl9JSwgJHt0b0ZpeGVkKGwgKiAxMDApfSUsICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGBoc2woJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lKWA7XG59XG5cbmNvbnN0IHJnYk1hdGNoID0gL15yZ2JhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhzbE1hdGNoID0gL15oc2xhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhleE1hdGNoID0gL14jWzAtOWEtZl0rJC9pO1xuXG5jb25zdCBzdXBwb3J0ZWRDb2xvckZ1bmNzID0gW1xuICAgICdjb2xvcicsXG4gICAgJ2NvbG9yLW1peCcsXG4gICAgJ2h3YicsXG4gICAgJ2xhYicsXG4gICAgJ2xjaCcsXG4gICAgJ29rbGFiJyxcbiAgICAnb2tsY2gnLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IGMgPSAkY29sb3IudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgaWYgKGMuaW5jbHVkZXMoJyhmcm9tICcpKSB7XG4gICAgICAgIGlmIChjLmluZGV4T2YoJyhmcm9tJykgIT09IGMubGFzdEluZGV4T2YoJyhmcm9tJykpIHtcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKHJnYk1hdGNoKSkge1xuICAgICAgICBpZiAoYy5zdGFydHNXaXRoKCdyZ2IoIycpIHx8IGMuc3RhcnRzV2l0aCgncmdiYSgjJykpIHtcbiAgICAgICAgICAgIGlmIChjLmxhc3RJbmRleE9mKCdyZ2InKSA+IDApIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBwYXJzZVJHQihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoc2xNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSFNMKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKGhleE1hdGNoKSkge1xuICAgICAgICByZXR1cm4gcGFyc2VIZXgoYyk7XG4gICAgfVxuXG4gICAgaWYgKGtub3duQ29sb3JzLmhhcyhjKSkge1xuICAgICAgICByZXR1cm4gZ2V0Q29sb3JCeU5hbWUoYyk7XG4gICAgfVxuXG4gICAgaWYgKHN5c3RlbUNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldFN5c3RlbUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjID09PSAndHJhbnNwYXJlbnQnKSB7XG4gICAgICAgIHJldHVybiB7cjogMCwgZzogMCwgYjogMCwgYTogMH07XG4gICAgfVxuXG4gICAgaWYgKFxuICAgICAgICBjLmVuZHNXaXRoKCcpJykgJiZcbiAgICAgICAgc3VwcG9ydGVkQ29sb3JGdW5jcy5zb21lKFxuICAgICAgICAgICAgKGZuKSA9PiBjLnN0YXJ0c1dpdGgoZm4pICYmIGNbZm4ubGVuZ3RoXSA9PT0gJygnICYmIGMubGFzdEluZGV4T2YoZm4pID09PSAwXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGRvbVBhcnNlQ29sb3IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMuc3RhcnRzV2l0aCgnbGlnaHQtZGFyaygnKSAmJiBjLmVuZHNXaXRoKCcpJykpIHtcbiAgICAgICAgLy8gbGlnaHQtZGFyayhbY29sb3IoKV0sIFtjb2xvcigpXSlcbiAgICAgICAgY29uc3QgbWF0Y2ggPSBjLm1hdGNoKC9ebGlnaHQtZGFya1xcKFxccyooW2Etel0rKFxcKC4qXFwpKT8pLFxccyooW2Etel0rKFxcKC4qXFwpKT8pXFxzKlxcKSQvKTtcbiAgICAgICAgaWYgKG1hdGNoKSB7XG4gICAgICAgICAgICBjb25zdCBzY2hlbWVDb2xvciA9IGlzU3lzdGVtRGFya01vZGVFbmFibGVkKCkgPyBtYXRjaFszXSA6IG1hdGNoWzFdO1xuICAgICAgICAgICAgcmV0dXJuIHBhcnNlKHNjaGVtZUNvbG9yKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgY29uc3QgbnVtYmVyczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgcHJldlBvcyA9IDA7XG4gICAgbGV0IGlzTWluaW5nID0gZmFsc2U7XG4gICAgLy8gR2V0IHRoZSBmaXJzdCBgKGAuXG4gICAgY29uc3Qgc3RhcnRJbmRleCA9ICRjb2xvci5pbmRleE9mKCcoJyk7XG4gICAgJGNvbG9yID0gJGNvbG9yLnN1YnN0cmluZyhzdGFydEluZGV4ICsgMSwgJGNvbG9yLmxlbmd0aCAtIDEpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgJGNvbG9yLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSAkY29sb3JbaV07XG4gICAgICAgIC8vIENoZWNrIGlmIGBjYCBpcyBhIGRpZ2l0LlxuICAgICAgICBpZiAoYyA+PSAnMCcgJiYgYyA8PSAnOScgfHwgYyA9PT0gJy4nIHx8IGMgPT09ICcrJyB8fCBjID09PSAnLScpIHtcbiAgICAgICAgICAgIC8vIEVuYWJsZSB0aGUgbWluaW5nIGZsYWcuXG4gICAgICAgICAgICBpc01pbmluZyA9IHRydWU7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNNaW5pbmcgJiYgKGMgPT09ICcgJyB8fCBjID09PSAnLCcgfHwgYyA9PT0gJy8nKSkge1xuICAgICAgICAgICAgLy8gaXNNaW5pbmcgaXMgdHJ1ZSBhbmQgd2UgZ290IGEgdGVybWluYXRpbmdcbiAgICAgICAgICAgIC8vIGNoYXJhY3Rlci4gU28gd2UgY2FuIHB1c2ggdGhlIGN1cnJlbnQgbnVtYmVyXG4gICAgICAgICAgICAvLyBpbnRvIHRoZSBhcnJheS5cbiAgICAgICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsIGkpKTtcbiAgICAgICAgICAgIC8vIERpc2FibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSBmYWxzZTtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9IGVsc2UgaWYgKCFpc01pbmluZykge1xuICAgICAgICAgICAgLy8gRW5zdXJlIHRoZSBwcmV2UG9zIGlzIGNvcnJlY3QuXG4gICAgICAgICAgICBwcmV2UG9zID0gaSArIDE7XG4gICAgICAgIH1cbiAgICB9XG4gICAgLy8gUHVzaCB0aGUgbGFzdCBudW1iZXIuXG4gICAgaWYgKGlzTWluaW5nKSB7XG4gICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsICRjb2xvci5sZW5ndGgpKTtcbiAgICB9XG4gICAgcmV0dXJuIG51bWJlcnM7XG59XG5cbmZ1bmN0aW9uIGdldE51bWJlcnNGcm9tU3RyaW5nKHN0cjogc3RyaW5nLCByYW5nZTogbnVtYmVyW10sIHVuaXRzOiB7W3VuaXQ6IHN0cmluZ106IG51bWJlcn0pIHtcbiAgICBjb25zdCByYXcgPSBnZXROdW1iZXJzKHN0cik7XG4gICAgY29uc3QgdW5pdHNMaXN0ID0gT2JqZWN0LmVudHJpZXModW5pdHMpO1xuICAgIGNvbnN0IG51bWJlcnMgPSByYXcubWFwKChyKSA9PiByLnRyaW0oKSkubWFwKChyLCBpKSA9PiB7XG4gICAgICAgIGxldCBuOiBudW1iZXI7XG4gICAgICAgIGNvbnN0IHVuaXQgPSB1bml0c0xpc3QuZmluZCgoW3VdKSA9PiByLmVuZHNXaXRoKHUpKTtcbiAgICAgICAgaWYgKHVuaXQpIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIuc3Vic3RyaW5nKDAsIHIubGVuZ3RoIC0gdW5pdFswXS5sZW5ndGgpKSAvIHVuaXRbMV0gKiByYW5nZVtpXTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyYW5nZVtpXSA+IDEpIHtcbiAgICAgICAgICAgIHJldHVybiBNYXRoLnJvdW5kKG4pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuO1xuICAgIH0pO1xuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5jb25zdCByZ2JSYW5nZSA9IFsyNTUsIDI1NSwgMjU1LCAxXTtcbmNvbnN0IHJnYlVuaXRzID0geyclJzogMTAwfTtcblxuZnVuY3Rpb24gcGFyc2VSR0IoJHJnYjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtyLCBnLCBiLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkcmdiLCByZ2JSYW5nZSwgcmdiVW5pdHMpO1xuICAgIGlmIChyID09IG51bGwgfHwgZyA9PSBudWxsIHx8IGIgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbmNvbnN0IGhzbFJhbmdlID0gWzM2MCwgMSwgMSwgMV07XG5jb25zdCBoc2xVbml0cyA9IHsnJSc6IDEwMCwgJ2RlZyc6IDM2MCwgJ3JhZCc6IDIgKiBNYXRoLlBJLCAndHVybic6IDF9O1xuXG5mdW5jdGlvbiBwYXJzZUhTTCgkaHNsOiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgW2gsIHMsIGwsIGEgPSAxXSA9IGdldE51bWJlcnNGcm9tU3RyaW5nKCRoc2wsIGhzbFJhbmdlLCBoc2xVbml0cyk7XG4gICAgaWYgKGggPT0gbnVsbCB8fCBzID09IG51bGwgfHwgbCA9PSBudWxsIHx8IGEgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcmV0dXJuIGhzbFRvUkdCKHtoLCBzLCBsLCBhfSk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlSGV4KCRoZXg6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBoID0gJGhleC5zdWJzdHJpbmcoMSk7XG4gICAgc3dpdGNoIChoLmxlbmd0aCkge1xuICAgICAgICBjYXNlIDM6XG4gICAgICAgIGNhc2UgNDoge1xuICAgICAgICAgICAgY29uc3QgW3IsIGcsIGJdID0gWzAsIDEsIDJdLm1hcCgoaSkgPT4gcGFyc2VJbnQoYCR7aFtpXX0ke2hbaV19YCwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gMyA/IDEgOiAocGFyc2VJbnQoYCR7aFszXX0ke2hbM119YCwgMTYpIC8gMjU1KTtcbiAgICAgICAgICAgIHJldHVybiB7ciwgZywgYiwgYX07XG4gICAgICAgIH1cbiAgICAgICAgY2FzZSA2OlxuICAgICAgICBjYXNlIDg6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAyLCA0XS5tYXAoKGkpID0+IHBhcnNlSW50KGguc3Vic3RyaW5nKGksIGkgKyAyKSwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gNiA/IDEgOiAocGFyc2VJbnQoaC5zdWJzdHJpbmcoNiwgOCksIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXRDb2xvckJ5TmFtZSgkY29sb3I6IHN0cmluZyk6IFJHQkEge1xuICAgIGNvbnN0IG4gPSBrbm93bkNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gZ2V0U3lzdGVtQ29sb3IoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0gc3lzdGVtQ29sb3JzLmdldCgkY29sb3IpITtcbiAgICByZXR1cm4ge1xuICAgICAgICByOiAobiA+PiAxNikgJiAyNTUsXG4gICAgICAgIGc6IChuID4+IDgpICYgMjU1LFxuICAgICAgICBiOiAobiA+PiAwKSAmIDI1NSxcbiAgICAgICAgYTogMSxcbiAgICB9O1xufVxuXG4vLyBsb3dlckNhbGNFeHByZXNzaW9uIGlzIGEgaGVscGVyIGZ1bmN0aW9uIHRoYXQgdHJpZXMgdG8gcmVtb3ZlIGBjYWxjKC4uLilgXG4vLyBleHByZXNzaW9ucyBmcm9tIHRoZSBnaXZlbiBzdHJpbmcuIEl0IGNhbiBvbmx5IGxvd2VyIGV4cHJlc3Npb25zIHRvIGEgY2VydGFpblxuLy8gZGVncmVlIHNvIHdlIGNhbiBrZWVwIHRoaXMgZnVuY3Rpb24gZWFzeSBhbmQgc2ltcGxlIHRvIHVuZGVyc3RhbmQuXG5leHBvcnQgZnVuY3Rpb24gbG93ZXJDYWxjRXhwcmVzc2lvbihjb2xvcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICAvLyBzZWFyY2hJbmRleCB3aWxsIGJlIHVzZWQgYXMgc2VhcmNoSW5kZXggYW5kIGFzIGEgXCJjdXJzb3JcIiB3aXRoaW5cbiAgICAvLyB0aGUgY2FsYyguLi4pIGV4cHJlc3Npb24uXG4gICAgbGV0IHNlYXJjaEluZGV4ID0gMDtcblxuICAgIC8vIFJlcGxhY2UgdGhlIGNvbnRlbnQgYmV0d2VlbiB0d28gaW5kaWNlcy5cbiAgICBjb25zdCByZXBsYWNlQmV0d2VlbkluZGljZXMgPSAoc3RhcnQ6IG51bWJlciwgZW5kOiBudW1iZXIsIHJlcGxhY2VtZW50OiBzdHJpbmcpID0+IHtcbiAgICAgICAgY29sb3IgPSBjb2xvci5zdWJzdHJpbmcoMCwgc3RhcnQpICsgcmVwbGFjZW1lbnQgKyBjb2xvci5zdWJzdHJpbmcoZW5kKTtcbiAgICB9O1xuXG4gICAgLy8gUnVuIHRoaXMgY29kZSB1bnRpbCBpdCBkb2Vzbid0IGZpbmQgYW55IGBjYWxjKC4uLilgLlxuICAgIHdoaWxlICgoc2VhcmNoSW5kZXggPSBjb2xvci5pbmRleE9mKCdjYWxjKCcpKSAhPT0gLTEpIHtcbiAgICAgICAgLy8gR2V0IHRoZSBwYXJlbnRoZXNlcyByYW5nZXMgb2YgYGNhbGMoLi4uKWAuXG4gICAgICAgIGNvbnN0IHJhbmdlID0gZ2V0UGFyZW50aGVzZXNSYW5nZShjb2xvciwgc2VhcmNoSW5kZXgpO1xuICAgICAgICBpZiAoIXJhbmdlKSB7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEdldCB0aGUgY29udGVudCBiZXR3ZWVuIHRoZSBwYXJlbnRoZXNlcy5cbiAgICAgICAgbGV0IHNsaWNlID0gY29sb3Iuc2xpY2UocmFuZ2Uuc3RhcnQgKyAxLCByYW5nZS5lbmQgLSAxKTtcbiAgICAgICAgLy8gRG9lcyB0aGUgY29udGVudCBpbmNsdWRlIGEgcGVyY2VudGFnZT9cbiAgICAgICAgY29uc3QgaW5jbHVkZXNQZXJjZW50YWdlID0gc2xpY2UuaW5jbHVkZXMoJyUnKTtcbiAgICAgICAgLy8gUmVtb3ZlIGFsbCBwZXJjZW50YWdlcy5cbiAgICAgICAgc2xpY2UgPSBzbGljZS5zcGxpdCgnJScpLmpvaW4oJycpO1xuXG4gICAgICAgIC8vIFBhc3MgdGhlIGNvbnRlbnQgdG8gdGhlIGV2YWxNYXRoIGxpYnJhcnkgYW5kIHJvdW5kIGl0cyBvdXRwdXQuXG4gICAgICAgIGNvbnN0IG91dHB1dCA9IE1hdGgucm91bmQoZXZhbE1hdGgoc2xpY2UpKTtcblxuICAgICAgICAvLyBSZXBsYWNlIGBjYWxjKC4uLilgIHdpdGggdGhlIHJlc3VsdC5cbiAgICAgICAgcmVwbGFjZUJldHdlZW5JbmRpY2VzKHJhbmdlLnN0YXJ0IC0gNCwgcmFuZ2UuZW5kLCBvdXRwdXQgKyAoaW5jbHVkZXNQZXJjZW50YWdlID8gJyUnIDogJycpKTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbG9yO1xufVxuXG5jb25zdCBrbm93bkNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIGFsaWNlYmx1ZTogMHhmMGY4ZmYsXG4gICAgYW50aXF1ZXdoaXRlOiAweGZhZWJkNyxcbiAgICBhcXVhOiAweDAwZmZmZixcbiAgICBhcXVhbWFyaW5lOiAweDdmZmZkNCxcbiAgICBhenVyZTogMHhmMGZmZmYsXG4gICAgYmVpZ2U6IDB4ZjVmNWRjLFxuICAgIGJpc3F1ZTogMHhmZmU0YzQsXG4gICAgYmxhY2s6IDB4MDAwMDAwLFxuICAgIGJsYW5jaGVkYWxtb25kOiAweGZmZWJjZCxcbiAgICBibHVlOiAweDAwMDBmZixcbiAgICBibHVldmlvbGV0OiAweDhhMmJlMixcbiAgICBicm93bjogMHhhNTJhMmEsXG4gICAgYnVybHl3b29kOiAweGRlYjg4NyxcbiAgICBjYWRldGJsdWU6IDB4NWY5ZWEwLFxuICAgIGNoYXJ0cmV1c2U6IDB4N2ZmZjAwLFxuICAgIGNob2NvbGF0ZTogMHhkMjY5MWUsXG4gICAgY29yYWw6IDB4ZmY3ZjUwLFxuICAgIGNvcm5mbG93ZXJibHVlOiAweDY0OTVlZCxcbiAgICBjb3Juc2lsazogMHhmZmY4ZGMsXG4gICAgY3JpbXNvbjogMHhkYzE0M2MsXG4gICAgY3lhbjogMHgwMGZmZmYsXG4gICAgZGFya2JsdWU6IDB4MDAwMDhiLFxuICAgIGRhcmtjeWFuOiAweDAwOGI4YixcbiAgICBkYXJrZ29sZGVucm9kOiAweGI4ODYwYixcbiAgICBkYXJrZ3JheTogMHhhOWE5YTksXG4gICAgZGFya2dyZXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmVlbjogMHgwMDY0MDAsXG4gICAgZGFya2toYWtpOiAweGJkYjc2YixcbiAgICBkYXJrbWFnZW50YTogMHg4YjAwOGIsXG4gICAgZGFya29saXZlZ3JlZW46IDB4NTU2YjJmLFxuICAgIGRhcmtvcmFuZ2U6IDB4ZmY4YzAwLFxuICAgIGRhcmtvcmNoaWQ6IDB4OTkzMmNjLFxuICAgIGRhcmtyZWQ6IDB4OGIwMDAwLFxuICAgIGRhcmtzYWxtb246IDB4ZTk5NjdhLFxuICAgIGRhcmtzZWFncmVlbjogMHg4ZmJjOGYsXG4gICAgZGFya3NsYXRlYmx1ZTogMHg0ODNkOGIsXG4gICAgZGFya3NsYXRlZ3JheTogMHgyZjRmNGYsXG4gICAgZGFya3NsYXRlZ3JleTogMHgyZjRmNGYsXG4gICAgZGFya3R1cnF1b2lzZTogMHgwMGNlZDEsXG4gICAgZGFya3Zpb2xldDogMHg5NDAwZDMsXG4gICAgZGVlcHBpbms6IDB4ZmYxNDkzLFxuICAgIGRlZXBza3libHVlOiAweDAwYmZmZixcbiAgICBkaW1ncmF5OiAweDY5Njk2OSxcbiAgICBkaW1ncmV5OiAweDY5Njk2OSxcbiAgICBkb2RnZXJibHVlOiAweDFlOTBmZixcbiAgICBmaXJlYnJpY2s6IDB4YjIyMjIyLFxuICAgIGZsb3JhbHdoaXRlOiAweGZmZmFmMCxcbiAgICBmb3Jlc3RncmVlbjogMHgyMjhiMjIsXG4gICAgZnVjaHNpYTogMHhmZjAwZmYsXG4gICAgZ2FpbnNib3JvOiAweGRjZGNkYyxcbiAgICBnaG9zdHdoaXRlOiAweGY4ZjhmZixcbiAgICBnb2xkOiAweGZmZDcwMCxcbiAgICBnb2xkZW5yb2Q6IDB4ZGFhNTIwLFxuICAgIGdyYXk6IDB4ODA4MDgwLFxuICAgIGdyZXk6IDB4ODA4MDgwLFxuICAgIGdyZWVuOiAweDAwODAwMCxcbiAgICBncmVlbnllbGxvdzogMHhhZGZmMmYsXG4gICAgaG9uZXlkZXc6IDB4ZjBmZmYwLFxuICAgIGhvdHBpbms6IDB4ZmY2OWI0LFxuICAgIGluZGlhbnJlZDogMHhjZDVjNWMsXG4gICAgaW5kaWdvOiAweDRiMDA4MixcbiAgICBpdm9yeTogMHhmZmZmZjAsXG4gICAga2hha2k6IDB4ZjBlNjhjLFxuICAgIGxhdmVuZGVyOiAweGU2ZTZmYSxcbiAgICBsYXZlbmRlcmJsdXNoOiAweGZmZjBmNSxcbiAgICBsYXduZ3JlZW46IDB4N2NmYzAwLFxuICAgIGxlbW9uY2hpZmZvbjogMHhmZmZhY2QsXG4gICAgbGlnaHRibHVlOiAweGFkZDhlNixcbiAgICBsaWdodGNvcmFsOiAweGYwODA4MCxcbiAgICBsaWdodGN5YW46IDB4ZTBmZmZmLFxuICAgIGxpZ2h0Z29sZGVucm9keWVsbG93OiAweGZhZmFkMixcbiAgICBsaWdodGdyYXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JleTogMHhkM2QzZDMsXG4gICAgbGlnaHRncmVlbjogMHg5MGVlOTAsXG4gICAgbGlnaHRwaW5rOiAweGZmYjZjMSxcbiAgICBsaWdodHNhbG1vbjogMHhmZmEwN2EsXG4gICAgbGlnaHRzZWFncmVlbjogMHgyMGIyYWEsXG4gICAgbGlnaHRza3libHVlOiAweDg3Y2VmYSxcbiAgICBsaWdodHNsYXRlZ3JheTogMHg3Nzg4OTksXG4gICAgbGlnaHRzbGF0ZWdyZXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c3RlZWxibHVlOiAweGIwYzRkZSxcbiAgICBsaWdodHllbGxvdzogMHhmZmZmZTAsXG4gICAgbGltZTogMHgwMGZmMDAsXG4gICAgbGltZWdyZWVuOiAweDMyY2QzMixcbiAgICBsaW5lbjogMHhmYWYwZTYsXG4gICAgbWFnZW50YTogMHhmZjAwZmYsXG4gICAgbWFyb29uOiAweDgwMDAwMCxcbiAgICBtZWRpdW1hcXVhbWFyaW5lOiAweDY2Y2RhYSxcbiAgICBtZWRpdW1ibHVlOiAweDAwMDBjZCxcbiAgICBtZWRpdW1vcmNoaWQ6IDB4YmE1NWQzLFxuICAgIG1lZGl1bXB1cnBsZTogMHg5MzcwZGIsXG4gICAgbWVkaXVtc2VhZ3JlZW46IDB4M2NiMzcxLFxuICAgIG1lZGl1bXNsYXRlYmx1ZTogMHg3YjY4ZWUsXG4gICAgbWVkaXVtc3ByaW5nZ3JlZW46IDB4MDBmYTlhLFxuICAgIG1lZGl1bXR1cnF1b2lzZTogMHg0OGQxY2MsXG4gICAgbWVkaXVtdmlvbGV0cmVkOiAweGM3MTU4NSxcbiAgICBtaWRuaWdodGJsdWU6IDB4MTkxOTcwLFxuICAgIG1pbnRjcmVhbTogMHhmNWZmZmEsXG4gICAgbWlzdHlyb3NlOiAweGZmZTRlMSxcbiAgICBtb2NjYXNpbjogMHhmZmU0YjUsXG4gICAgbmF2YWpvd2hpdGU6IDB4ZmZkZWFkLFxuICAgIG5hdnk6IDB4MDAwMDgwLFxuICAgIG9sZGxhY2U6IDB4ZmRmNWU2LFxuICAgIG9saXZlOiAweDgwODAwMCxcbiAgICBvbGl2ZWRyYWI6IDB4NmI4ZTIzLFxuICAgIG9yYW5nZTogMHhmZmE1MDAsXG4gICAgb3JhbmdlcmVkOiAweGZmNDUwMCxcbiAgICBvcmNoaWQ6IDB4ZGE3MGQ2LFxuICAgIHBhbGVnb2xkZW5yb2Q6IDB4ZWVlOGFhLFxuICAgIHBhbGVncmVlbjogMHg5OGZiOTgsXG4gICAgcGFsZXR1cnF1b2lzZTogMHhhZmVlZWUsXG4gICAgcGFsZXZpb2xldHJlZDogMHhkYjcwOTMsXG4gICAgcGFwYXlhd2hpcDogMHhmZmVmZDUsXG4gICAgcGVhY2hwdWZmOiAweGZmZGFiOSxcbiAgICBwZXJ1OiAweGNkODUzZixcbiAgICBwaW5rOiAweGZmYzBjYixcbiAgICBwbHVtOiAweGRkYTBkZCxcbiAgICBwb3dkZXJibHVlOiAweGIwZTBlNixcbiAgICBwdXJwbGU6IDB4ODAwMDgwLFxuICAgIHJlYmVjY2FwdXJwbGU6IDB4NjYzMzk5LFxuICAgIHJlZDogMHhmZjAwMDAsXG4gICAgcm9zeWJyb3duOiAweGJjOGY4ZixcbiAgICByb3lhbGJsdWU6IDB4NDE2OWUxLFxuICAgIHNhZGRsZWJyb3duOiAweDhiNDUxMyxcbiAgICBzYWxtb246IDB4ZmE4MDcyLFxuICAgIHNhbmR5YnJvd246IDB4ZjRhNDYwLFxuICAgIHNlYWdyZWVuOiAweDJlOGI1NyxcbiAgICBzZWFzaGVsbDogMHhmZmY1ZWUsXG4gICAgc2llbm5hOiAweGEwNTIyZCxcbiAgICBzaWx2ZXI6IDB4YzBjMGMwLFxuICAgIHNreWJsdWU6IDB4ODdjZWViLFxuICAgIHNsYXRlYmx1ZTogMHg2YTVhY2QsXG4gICAgc2xhdGVncmF5OiAweDcwODA5MCxcbiAgICBzbGF0ZWdyZXk6IDB4NzA4MDkwLFxuICAgIHNub3c6IDB4ZmZmYWZhLFxuICAgIHNwcmluZ2dyZWVuOiAweDAwZmY3ZixcbiAgICBzdGVlbGJsdWU6IDB4NDY4MmI0LFxuICAgIHRhbjogMHhkMmI0OGMsXG4gICAgdGVhbDogMHgwMDgwODAsXG4gICAgdGhpc3RsZTogMHhkOGJmZDgsXG4gICAgdG9tYXRvOiAweGZmNjM0NyxcbiAgICB0dXJxdW9pc2U6IDB4NDBlMGQwLFxuICAgIHZpb2xldDogMHhlZTgyZWUsXG4gICAgd2hlYXQ6IDB4ZjVkZWIzLFxuICAgIHdoaXRlOiAweGZmZmZmZixcbiAgICB3aGl0ZXNtb2tlOiAweGY1ZjVmNSxcbiAgICB5ZWxsb3c6IDB4ZmZmZjAwLFxuICAgIHllbGxvd2dyZWVuOiAweDlhY2QzMixcbn0pKTtcblxuY29uc3Qgc3lzdGVtQ29sb3JzOiBNYXA8c3RyaW5nLCBudW1iZXI+ID0gbmV3IE1hcChPYmplY3QuZW50cmllcyh7XG4gICAgQWN0aXZlQm9yZGVyOiAweDNiOTlmYyxcbiAgICBBY3RpdmVDYXB0aW9uOiAweDAwMDAwMCxcbiAgICBBcHBXb3Jrc3BhY2U6IDB4YWFhYWFhLFxuICAgIEJhY2tncm91bmQ6IDB4NjM2M2NlLFxuICAgIEJ1dHRvbkZhY2U6IDB4ZmZmZmZmLFxuICAgIEJ1dHRvbkhpZ2hsaWdodDogMHhlOWU5ZTksXG4gICAgQnV0dG9uU2hhZG93OiAweDlmYTA5ZixcbiAgICBCdXR0b25UZXh0OiAweDAwMDAwMCxcbiAgICBDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgR3JheVRleHQ6IDB4N2Y3ZjdmLFxuICAgIEhpZ2hsaWdodDogMHhiMmQ3ZmYsXG4gICAgSGlnaGxpZ2h0VGV4dDogMHgwMDAwMDAsXG4gICAgSW5hY3RpdmVCb3JkZXI6IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvbjogMHhmZmZmZmYsXG4gICAgSW5hY3RpdmVDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgSW5mb0JhY2tncm91bmQ6IDB4ZmJmY2M1LFxuICAgIEluZm9UZXh0OiAweDAwMDAwMCxcbiAgICBNZW51OiAweGY2ZjZmNixcbiAgICBNZW51VGV4dDogMHhmZmZmZmYsXG4gICAgU2Nyb2xsYmFyOiAweGFhYWFhYSxcbiAgICBUaHJlZUREYXJrU2hhZG93OiAweDAwMDAwMCxcbiAgICBUaHJlZURGYWNlOiAweGMwYzBjMCxcbiAgICBUaHJlZURIaWdobGlnaHQ6IDB4ZmZmZmZmLFxuICAgIFRocmVlRExpZ2h0U2hhZG93OiAweGZmZmZmZixcbiAgICBUaHJlZURTaGFkb3c6IDB4MDAwMDAwLFxuICAgIFdpbmRvdzogMHhlY2VjZWMsXG4gICAgV2luZG93RnJhbWU6IDB4YWFhYWFhLFxuICAgIFdpbmRvd1RleHQ6IDB4MDAwMDAwLFxuICAgICctd2Via2l0LWZvY3VzLXJpbmctY29sb3InOiAweGU1OTcwMCxcbn0pLm1hcCgoW2tleSwgdmFsdWVdKSA9PiBba2V5LnRvTG93ZXJDYXNlKCksIHZhbHVlXSBhcyBbc3RyaW5nLCBudW1iZXJdKSk7XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL1JlbGF0aXZlX2x1bWluYW5jZVxuZXhwb3J0IGZ1bmN0aW9uIGdldFNSR0JMaWdodG5lc3MocjogbnVtYmVyLCBnOiBudW1iZXIsIGI6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICgwLjIxMjYgKiByICsgMC43MTUyICogZyArIDAuMDcyMiAqIGIpIC8gMjU1O1xufVxuXG5sZXQgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbmxldCBjb250ZXh0OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG5cbmZ1bmN0aW9uIGRvbVBhcnNlQ29sb3IoJGNvbG9yOiBzdHJpbmcpIHtcbiAgICBpZiAoIWNvbnRleHQpIHtcbiAgICAgICAgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgICAgIGNhbnZhcy53aWR0aCA9IDE7XG4gICAgICAgIGNhbnZhcy5oZWlnaHQgPSAxO1xuICAgICAgICBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJywge3dpbGxSZWFkRnJlcXVlbnRseTogdHJ1ZX0pITtcbiAgICB9XG4gICAgY29udGV4dC5maWxsU3R5bGUgPSAkY29sb3I7XG4gICAgY29udGV4dC5maWxsUmVjdCgwLCAwLCAxLCAxKTtcbiAgICBjb25zdCBkID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgMSwgMSkuZGF0YTtcbiAgICBjb25zdCBjb2xvciA9IGByZ2JhKCR7ZFswXX0sICR7ZFsxXX0sICR7ZFsyXX0sICR7KGRbM10gLyAyNTUpLnRvRml4ZWQoMil9KWA7XG4gICAgcmV0dXJuIHBhcnNlUkdCKGNvbG9yKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7bWVyZ2VDbGFzcywgb21pdEF0dHJzfSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBUZXh0Qm94UHJvcHMgZXh0ZW5kcyBNYWxldmljLk5vZGVBdHRycyB7XG4gICAgdHlwZT86ICd0ZXh0JyB8ICd0aW1lJztcbiAgICBvbmlucHV0PzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG4gICAgb25jaGFuZ2U/OiAoZTogRXZlbnQgJiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dEJveChwcm9wczogVGV4dEJveFByb3BzKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygndGV4dGJveCcsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJywgJ3R5cGUnXSwgcHJvcHMpO1xuICAgIGNvbnN0IHR5cGUgPSBwcm9wcy50eXBlIHx8ICd0ZXh0JztcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxpbnB1dCBjbGFzcz17Y2xzfSB0eXBlPXt0eXBlfSBzcGVsbGNoZWNrPVwiZmFsc2VcIiB7Li4uYXR0cnN9IC8+XG4gICAgKTtcbn1cbiIsImV4cG9ydCB0eXBlIE1hdHJpeDV4NSA9IFtcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeDV4MSA9IFtcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXVxuXTtcblxuZXhwb3J0IHR5cGUgTWF0cml4ID0gTWF0cml4NXg1IHwgTWF0cml4NXgxO1xuXG5leHBvcnQgZnVuY3Rpb24gc2NhbGUoeDogbnVtYmVyLCBpbkxvdzogbnVtYmVyLCBpbkhpZ2g6IG51bWJlciwgb3V0TG93OiBudW1iZXIsIG91dEhpZ2g6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICh4IC0gaW5Mb3cpICogKG91dEhpZ2ggLSBvdXRMb3cpIC8gKGluSGlnaCAtIGluTG93KSArIG91dExvdztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsYW1wKHg6IG51bWJlciwgbWluOiBudW1iZXIsIG1heDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5taW4obWF4LCBNYXRoLm1heChtaW4sIHgpKTtcbn1cblxuLy8gTm90ZTogdGhlIGNhbGxlciBpcyByZXNwb25zaWJsZSBmb3IgZW5zdXJpbmcgdGhhdCBtYXRyaXggZGltZW5zaW9ucyBtYWtlIHNlbnNlXG5leHBvcnQgZnVuY3Rpb24gbXVsdGlwbHlNYXRyaWNlczxNIGV4dGVuZHMgTWF0cml4PihtMTogTWF0cml4NXg1LCBtMjogTWF0cml4NXg1IHwgTWF0cml4NXgxKTogTSB7XG4gICAgY29uc3QgcmVzdWx0OiBudW1iZXJbXVtdID0gW107XG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IG0xLmxlbmd0aDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIHJlc3VsdFtpXSA9IFtdO1xuICAgICAgICBmb3IgKGxldCBqID0gMCwgbGVuMiA9IG0yWzBdLmxlbmd0aDsgaiA8IGxlbjI7IGorKykge1xuICAgICAgICAgICAgbGV0IHN1bSA9IDA7XG4gICAgICAgICAgICBmb3IgKGxldCBrID0gMCwgbGVuMyA9IG0xWzBdLmxlbmd0aDsgayA8IGxlbjM7IGsrKykge1xuICAgICAgICAgICAgICAgIHN1bSArPSBtMVtpXVtrXSAqIG0yW2tdW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmVzdWx0W2ldW2pdID0gc3VtO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiByZXN1bHQgYXMgTTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1JHQkF9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZSwgcmdiVG9IU0wsIGhzbFRvU3RyaW5nLCByZ2JUb0hleFN0cmluZ30gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtjbGFtcCwgc2NhbGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL21hdGgnO1xuaW1wb3J0IHtjcmVhdGVTd2lwZUhhbmRsZXJ9IGZyb20gJy4uLy4uL3V0aWxzJztcbmltcG9ydCB7aXNFbGVtZW50SGlkZGVufSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBIU0Ige1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgSFNCUGlja2VyUHJvcHMge1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIG9uQ29sb3JQcmV2aWV3OiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclN0YXRlIHtcbiAgICB3YXNQcmV2SGlkZGVuOiBib29sZWFuO1xuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBib29sZWFuO1xuICAgIGFjdGl2ZUhTQjogSFNCIHwgbnVsbDtcbiAgICBhY3RpdmVDaGFuZ2VIYW5kbGVyOiAoKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQpIHwgbnVsbDtcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG59XG5cbmNvbnN0IGhzYlBpY2tlckRlZmF1bHRzOiBIU0JQaWNrZXJTdGF0ZSA9IHtcbiAgICB3YXNQcmV2SGlkZGVuOiB0cnVlLFxuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBmYWxzZSxcbiAgICBhY3RpdmVIU0I6IG51bGwsXG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogbnVsbCxcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbiAgICBzYlRvdWNoU3RhcnRIYW5kbGVyOiBudWxsLFxufTtcblxuZnVuY3Rpb24gcmdiVG9IU0Ioe3IsIGcsIGJ9OiBSR0JBKSB7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgaDogcmdiVG9IU0woe3IsIGcsIGJ9KS5oLFxuICAgICAgICBzOiBtYXggPT09IDAgPyAwIDogKDEgLSAobWluIC8gbWF4KSksXG4gICAgICAgIGI6IG1heCAvIDI1NSxcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfTogSFNCKTogUkdCQSB7XG4gICAgbGV0IGM6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXTtcbiAgICBpZiAoaHVlIDwgNjApIHtcbiAgICAgICAgYyA9IFsxLCBodWUgLyA2MCwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxMjApIHtcbiAgICAgICAgYyA9IFsoMTIwIC0gaHVlKSAvIDYwLCAxLCAwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDE4MCkge1xuICAgICAgICBjID0gWzAsIDEsIChodWUgLSAxMjApIC8gNjBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMjQwKSB7XG4gICAgICAgIGMgPSBbMCwgKDI0MCAtIGh1ZSkgLyA2MCwgMV07XG4gICAgfSBlbHNlIGlmIChodWUgPCAzMDApIHtcbiAgICAgICAgYyA9IFsoaHVlIC0gMjQwKSAvIDYwLCAwLCAxXTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBjID0gWzEsIDAsICgzNjAgLSBodWUpIC8gNjBdO1xuICAgIH1cblxuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KC4uLmMpO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IGNcbiAgICAgICAgLm1hcCgodikgPT4gdiArIChtYXggLSB2KSAqICgxIC0gc2F0KSlcbiAgICAgICAgLm1hcCgodikgPT4gdiAqIGJyKVxuICAgICAgICAubWFwKCh2KSA9PiBNYXRoLnJvdW5kKHYgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYTogMX07XG59XG5cbmZ1bmN0aW9uIGhzYlRvU3RyaW5nKGhzYjogSFNCKSB7XG4gICAgY29uc3QgcmdiID0gaHNiVG9SR0IoaHNiKTtcbiAgICByZXR1cm4gcmdiVG9IZXhTdHJpbmcocmdiKTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIGdldFBpeGVsOiAoeDogbnVtYmVyLCB5OiBudW1iZXIpID0+IFVpbnQ4Q2xhbXBlZEFycmF5KSB7XG4gICAgY29uc3Qge3dpZHRoLCBoZWlnaHR9ID0gY2FudmFzO1xuICAgIGNvbnN0IGNvbnRleHQgPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY29uc3QgaW1hZ2VEYXRhID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG4gICAgY29uc3QgZCA9IGltYWdlRGF0YS5kYXRhO1xuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgaGVpZ2h0OyB5KyspIHtcbiAgICAgICAgZm9yIChsZXQgeCA9IDA7IHggPCB3aWR0aDsgeCsrKSB7XG4gICAgICAgICAgICBjb25zdCBpID0gNCAqICh5ICogd2lkdGggKyB4KTtcbiAgICAgICAgICAgIGNvbnN0IGMgPSBnZXRQaXhlbCh4LCB5KTtcbiAgICAgICAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgNDsgaisrKSB7XG4gICAgICAgICAgICAgICAgZFtpICsgal0gPSBjW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIGNvbnRleHQucHV0SW1hZ2VEYXRhKGltYWdlRGF0YSwgMCwgMCk7XG59XG5cbmZ1bmN0aW9uIHJlbmRlckh1ZShjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgY29uc3Qge2hlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKF8sIHkpID0+IHtcbiAgICAgICAgY29uc3QgaHVlID0gc2NhbGUoeSwgMCwgaGVpZ2h0LCAwLCAzNjApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiAxLCBiOiAxfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5mdW5jdGlvbiByZW5kZXJTQihodWU6IG51bWJlciwgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICByZW5kZXIoY2FudmFzLCAoeCwgeSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBzY2FsZSh4LCAwLCB3aWR0aCAtIDEsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IHNjYWxlKHksIDAsIGhlaWdodCAtIDEsIDEsIDApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBIU0JQaWNrZXIocHJvcHM6IEhTQlBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoaHNiUGlja2VyRGVmYXVsdHMpO1xuICAgIHN0b3JlLmFjdGl2ZUNoYW5nZUhhbmRsZXIgPSBwcm9wcy5vbkNoYW5nZTtcblxuICAgIGNvbnN0IHByZXZDb2xvciA9IGNvbnRleHQucHJldiAmJiBjb250ZXh0LnByZXYucHJvcHMuY29sb3I7XG4gICAgY29uc3QgcHJldkFjdGl2ZUNvbG9yID0gc3RvcmUuYWN0aXZlSFNCID8gaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSA6IG51bGw7XG4gICAgY29uc3QgZGlkQ29sb3JDaGFuZ2UgPSBwcm9wcy5jb2xvciAhPT0gcHJldkNvbG9yICYmIHByb3BzLmNvbG9yICE9PSBwcmV2QWN0aXZlQ29sb3I7XG4gICAgbGV0IGFjdGl2ZUhTQjogSFNCO1xuICAgIGlmIChkaWRDb2xvckNoYW5nZSkge1xuICAgICAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKHByb3BzLmNvbG9yKSE7XG4gICAgICAgIGFjdGl2ZUhTQiA9IHJnYlRvSFNCKHJnYik7XG4gICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGFjdGl2ZUhTQjtcbiAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmVIU0IgPSBzdG9yZS5hY3RpdmVIU0IhO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU0JDYW52YXNSZW5kZXIoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgICAgICBpZiAoaXNFbGVtZW50SGlkZGVuKGNhbnZhcykpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBodWUgPSBhY3RpdmVIU0IhLmg7XG4gICAgICAgIGNvbnN0IHByZXZIdWUgPSBwcmV2Q29sb3IgJiYgcmdiVG9IU0IocGFyc2VDb2xvcldpdGhDYWNoZShwcmV2Q29sb3IpISkuaDtcbiAgICAgICAgaWYgKHN0b3JlLndhc1ByZXZIaWRkZW4gfHwgaHVlICE9PSBwcmV2SHVlKSB7XG4gICAgICAgICAgICByZW5kZXJTQihodWUsIGNhbnZhcyk7XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUud2FzUHJldkhpZGRlbiA9IGZhbHNlO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uSHVlQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkIHx8IGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUuaHVlQ2FudmFzUmVuZGVyZWQgPSB0cnVlO1xuICAgICAgICByZW5kZXJIdWUoY2FudmFzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoZ2V0RXZlbnRIU0I6IChlOiB7Y2xpZW50WDogbnVtYmVyOyBjbGllbnRZOiBudW1iZXI7IHJlY3Q6IENsaWVudFJlY3R9KSA9PiBIU0IpIHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZVN3aXBlSGFuZGxlcigoc3RhcnRFdnQsIHN0YXJ0TmF0aXZlRXZ0KSA9PiB7XG4gICAgICAgICAgICB0eXBlIFN3aXBlRXZlbnQgPSB0eXBlb2Ygc3RhcnRFdnQ7XG5cbiAgICAgICAgICAgIGNvbnN0IHJlY3QgPSAoc3RhcnROYXRpdmVFdnQuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlck1vdmUoZTogU3dpcGVFdmVudCkge1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5lLCByZWN0fSk7XG4gICAgICAgICAgICAgICAgcHJvcHMub25Db2xvclByZXZpZXcoaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSk7XG4gICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBoc2IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGhzYjtcbiAgICAgICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShoc2JUb1N0cmluZyhoc2IpKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgc3RvcmUuYWN0aXZlSFNCID0gZ2V0RXZlbnRIU0Ioey4uLnN0YXJ0RXZ0LCByZWN0fSk7XG4gICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcblxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBtb3ZlOiBvblBvaW50ZXJNb3ZlLFxuICAgICAgICAgICAgICAgIHVwOiBvblBvaW50ZXJVcCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGNvbnN0IG9uU0JQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFgsIGNsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IHNhdCA9IGNsYW1wKChjbGllbnRYIC0gcmVjdC5sZWZ0KSAvIHJlY3Qud2lkdGgsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IGNsYW1wKDEgLSAoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKTtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIHM6IHNhdCwgYjogYnJ9O1xuICAgIH0pO1xuXG4gICAgY29uc3Qgb25IdWVQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IGNsYW1wKChjbGllbnRZIC0gcmVjdC50b3ApIC8gcmVjdC5oZWlnaHQsIDAsIDEpICogMzYwO1xuICAgICAgICByZXR1cm4gey4uLmFjdGl2ZUhTQiwgaDogaHVlfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IGh1ZUN1cnNvclN0eWxlID0ge1xuICAgICAgICAnYmFja2dyb3VuZC1jb2xvcic6IGhzbFRvU3RyaW5nKHtoOiBhY3RpdmVIU0IuaCwgczogMSwgbDogMC41LCBhOiAxfSksXG4gICAgICAgICdsZWZ0JzogJzAlJyxcbiAgICAgICAgJ3RvcCc6IGAke2FjdGl2ZUhTQi5oIC8gMzYwICogMTAwfSVgLFxuICAgIH07XG4gICAgY29uc3Qgc2JDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiByZ2JUb0hleFN0cmluZyhoc2JUb1JHQihhY3RpdmVIU0IpKSxcbiAgICAgICAgJ2xlZnQnOiBgJHthY3RpdmVIU0IucyAqIDEwMH0lYCxcbiAgICAgICAgJ3RvcCc6IGAkeygxIC0gYWN0aXZlSFNCLmIpICogMTAwfSVgLFxuICAgIH07XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJcIj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jb250YWluZXJcIlxuICAgICAgICAgICAgICAgIG9ubW91c2Vkb3duPXtvblNCUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLnNiVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgb25TQlBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyID0gb25TQlBvaW50ZXJEb3duO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgPGNhbnZhcyBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWNhbnZhc1wiIG9ucmVuZGVyPXtvblNCQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY3Vyc29yXCIgc3R5bGU9e3NiQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25IdWVQb2ludGVyRG93bn1cbiAgICAgICAgICAgICAgICBvbnVwZGF0ZT17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBpZiAoc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uSHVlUG9pbnRlckRvd24sIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyID0gb25IdWVQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY2FudmFzXCIgb25yZW5kZXI9e29uSHVlQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWN1cnNvclwiIHN0eWxlPXtodWVDdXJzb3JTdHlsZX0+PC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtwYXJzZUNvbG9yV2l0aENhY2hlfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcblxuaW1wb3J0IEhTQlBpY2tlciBmcm9tICcuL2hzYi1waWNrZXInO1xuXG5pbnRlcmZhY2UgQ29sb3JQaWNrZXJQcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgY29sb3I6IHN0cmluZztcbiAgICBvbkNoYW5nZTogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG4gICAgY2FuUmVzZXQ6IGJvb2xlYW47XG4gICAgb25SZXNldDogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIENvbG9yUGlja2VyU3RvcmUge1xuICAgIGlzRm9jdXNlZDogYm9vbGVhbjtcbiAgICB0ZXh0Qm94Tm9kZTogSFRNTElucHV0RWxlbWVudDtcbiAgICBwcmV2aWV3Tm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmZ1bmN0aW9uIGlzVmFsaWRDb2xvcihjb2xvcjogc3RyaW5nKSB7XG4gICAgcmV0dXJuIEJvb2xlYW4ocGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcikpO1xufVxuXG5jb25zdCBjb2xvclBpY2tlckZvY3VzZXMgPSBuZXcgV2Vha01hcDxOb2RlLCAoKSA9PiB2b2lkPigpO1xuXG5mdW5jdGlvbiBmb2N1c0NvbG9yUGlja2VyKG5vZGU6IE5vZGUpIHtcbiAgICBjb25zdCBmb2N1cyA9IGNvbG9yUGlja2VyRm9jdXNlcy5nZXQobm9kZSkhO1xuICAgIGZvY3VzKCk7XG59XG5cbmZ1bmN0aW9uIENvbG9yUGlja2VyKHByb3BzOiBDb2xvclBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb250ZXh0Lm9uUmVuZGVyKChub2RlKSA9PiBjb2xvclBpY2tlckZvY3VzZXMuc2V0KG5vZGUsIGZvY3VzKSk7XG4gICAgY29uc3Qgc3RvcmU6IENvbG9yUGlja2VyU3RvcmUgPSBjb250ZXh0LnN0b3JlO1xuXG4gICAgY29uc3QgaXNDb2xvclZhbGlkID0gaXNWYWxpZENvbG9yKHByb3BzLmNvbG9yKTtcblxuICAgIGZ1bmN0aW9uIG9uQ29sb3JQcmV2aWV3KHByZXZpZXdDb2xvcjogc3RyaW5nKSB7XG4gICAgICAgIHN0b3JlLnByZXZpZXdOb2RlLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IHByZXZpZXdDb2xvcjtcbiAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLmJsdXIoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yQ2hhbmdlKHJhd1ZhbHVlOiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgdmFsdWUgPSByYXdWYWx1ZS50cmltKCk7XG4gICAgICAgIGlmIChpc1ZhbGlkQ29sb3IodmFsdWUpKSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShwcm9wcy5jb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGJsdXIoKSB7XG4gICAgICAgIGlmICghc3RvcmUuaXNGb2N1c2VkKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljayk7XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB0b2dnbGVGb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZm9jdXMoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uT3V0ZXJDbGljayhlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGlmICghZS5jb21wb3NlZFBhdGgoKS5zb21lKChlbCkgPT4gZWwgPT09IGNvbnRleHQubm9kZSkpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHRleHRCb3ggPSAoXG4gICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9faW5wdXRcIlxuICAgICAgICAgICAgb25yZW5kZXI9eyhlbCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnRleHRCb3hOb2RlID0gZWwgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS52YWx1ZSA9IGlzQ29sb3JWYWxpZCA/IHByb3BzLmNvbG9yIDogJyc7XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHt2YWx1ZX0gPSBpbnB1dDtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvckNoYW5nZSh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXcodmFsdWUpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmZvY3VzPXtmb2N1c31cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgY29uc3QgcHJldmlld0VsZW1lbnQgPSAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcHJldmlld1wiXG4gICAgICAgICAgICBvbmNsaWNrPXt0b2dnbGVGb2N1c31cbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgc3RvcmUucHJldmlld05vZGUgPSBlbDtcbiAgICAgICAgICAgICAgICBlbC5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICd0cmFuc3BhcmVudCc7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCByZXNldEJ1dHRvbiA9IHByb3BzLmNhblJlc2V0ID8gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgcm9sZT1cImJ1dHRvblwiXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcmVzZXRcIlxuICAgICAgICAgICAgb25jbGljaz17KCkgPT4ge1xuICAgICAgICAgICAgICAgIHByb3BzLm9uUmVzZXQoKTtcbiAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgY29uc3QgdGV4dEJveExpbmUgPSAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX190ZXh0Ym94LWxpbmVcIj5cbiAgICAgICAgICAgIHt0ZXh0Qm94fVxuICAgICAgICAgICAge3ByZXZpZXdFbGVtZW50fVxuICAgICAgICAgICAge3Jlc2V0QnV0dG9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcblxuICAgIGNvbnN0IGhzYkxpbmUgPSBpc0NvbG9yVmFsaWQgPyAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX19oc2ItbGluZVwiPlxuICAgICAgICAgICAgPEhTQlBpY2tlclxuICAgICAgICAgICAgICAgIGNvbG9yPXtwcm9wcy5jb2xvcn1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25Db2xvckNoYW5nZX1cbiAgICAgICAgICAgICAgICBvbkNvbG9yUHJldmlldz17b25Db2xvclByZXZpZXd9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKSA6IG51bGw7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb2xvci1waWNrZXInLCBzdG9yZS5pc0ZvY3VzZWQgJiYgJ2NvbG9yLXBpY2tlci0tZm9jdXNlZCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fd3JhcHBlclwiPlxuICAgICAgICAgICAgICAgIHt0ZXh0Qm94TGluZX1cbiAgICAgICAgICAgICAgICB7aHNiTGluZX1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oQ29sb3JQaWNrZXIsIHtmb2N1czogZm9jdXNDb2xvclBpY2tlcn0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5leHBvcnQgdHlwZSBEcm9wRG93bk9wdGlvbjxUPiA9IHtpZDogVDsgY29udGVudDogTWFsZXZpYy5DaGlsZH07XG5cbmludGVyZmFjZSBEcm9wRG93blByb3BzPFQ+IHtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBzZWxlY3RlZDogVDtcbiAgICBvcHRpb25zOiBBcnJheTxEcm9wRG93bk9wdGlvbjxUPj47XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogVCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIERyb3BEb3duU3RvcmUge1xuICAgIGlzT3BlbjogYm9vbGVhbjtcbiAgICBsaXN0Tm9kZTogSFRNTEVsZW1lbnQ7XG4gICAgc2VsZWN0ZWROb2RlOiBIVE1MRWxlbWVudDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gRHJvcERvd248VD4ocHJvcHM6IERyb3BEb3duUHJvcHM8VD4pIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBEcm9wRG93blN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGlmIChjb250ZXh0LnByZXYpIHtcbiAgICAgICAgY29uc3QgY3Vyck9wdGlvbnMgPSBwcm9wcy5vcHRpb25zLm1hcCgobykgPT4gby5pZCk7XG4gICAgICAgIGNvbnN0IHByZXZPcHRpb25zID0gKGNvbnRleHQucHJldi5wcm9wcy5vcHRpb25zIGFzIEFycmF5PERyb3BEb3duT3B0aW9uPFQ+PikubWFwKChvKSA9PiBvLmlkKTtcbiAgICAgICAgaWYgKGN1cnJPcHRpb25zLmxlbmd0aCAhPT0gcHJldk9wdGlvbnMubGVuZ3RoIHx8IGN1cnJPcHRpb25zLnNvbWUoKG8sIGkpID0+IG8gIT09IHByZXZPcHRpb25zW2ldKSkge1xuICAgICAgICAgICAgc3RvcmUuaXNPcGVuID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzYXZlTGlzdE5vZGUoZWw6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHN0b3JlLmxpc3ROb2RlID0gZWw7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZVNlbGVjdGVkTm9kZShlbDogSFRNTEVsZW1lbnQpIHtcbiAgICAgICAgc3RvcmUuc2VsZWN0ZWROb2RlID0gZWw7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25TZWxlY3RlZENsaWNrKCkge1xuICAgICAgICBzdG9yZS5pc09wZW4gPSAhc3RvcmUuaXNPcGVuO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcblxuICAgICAgICBpZiAoc3RvcmUuaXNPcGVuKSB7XG4gICAgICAgICAgICBjb25zdCBvbk91dGVyQ2xpY2sgPSAoZTogTW91c2VFdmVudCkgPT4ge1xuICAgICAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBvbk91dGVyQ2xpY2spO1xuXG4gICAgICAgICAgICAgICAgY29uc3QgbGlzdFJlY3QgPSBzdG9yZS5saXN0Tm9kZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgICAgICAgICAgICBjb25zdCBleCA9IGUuY2xpZW50WDtcbiAgICAgICAgICAgICAgICBjb25zdCBleSA9IGUuY2xpZW50WTtcbiAgICAgICAgICAgICAgICBpZiAoXG4gICAgICAgICAgICAgICAgICAgIGV4IDwgbGlzdFJlY3QubGVmdCB8fFxuICAgICAgICAgICAgICAgICAgICBleCA+IGxpc3RSZWN0LnJpZ2h0IHx8XG4gICAgICAgICAgICAgICAgICAgIGV5IDwgbGlzdFJlY3QudG9wIHx8XG4gICAgICAgICAgICAgICAgICAgIGV5ID4gbGlzdFJlY3QuYm90dG9tXG4gICAgICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY3JlYXRlTGlzdEl0ZW0odmFsdWU6IERyb3BEb3duT3B0aW9uPFQ+KSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICdkcm9wZG93bl9fbGlzdF9faXRlbSc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICdkcm9wZG93bl9fbGlzdF9faXRlbS0tc2VsZWN0ZWQnOiB2YWx1ZS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQsXG4gICAgICAgICAgICAgICAgICAgIFtwcm9wcy5jbGFzcyFdOiBCb29sZWFuKHByb3BzLmNsYXNzKSxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuaXNPcGVuID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZS5pZCk7XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICB7dmFsdWUuY29udGVudH1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBzZWxlY3RlZENvbnRlbnQgPSBwcm9wcy5vcHRpb25zLmZpbmQoKHZhbHVlKSA9PiB2YWx1ZS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQpIS5jb250ZW50O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2Ryb3Bkb3duJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnZHJvcGRvd24tLW9wZW4nOiBzdG9yZS5pc09wZW4sXG4gICAgICAgICAgICAgICAgW3Byb3BzLmNsYXNzIV06IEJvb2xlYW4ocHJvcHMuY2xhc3MpLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz1cImRyb3Bkb3duX19saXN0XCJcbiAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZUxpc3ROb2RlfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5vcHRpb25zXG4gICAgICAgICAgICAgICAgICAgIC5zbGljZSgpXG4gICAgICAgICAgICAgICAgICAgIC5zb3J0KChhLCBiKSA9PiBhLmlkID09PSBwcm9wcy5zZWxlY3RlZCA/IC0xIDogYi5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQgPyAxIDogMClcbiAgICAgICAgICAgICAgICAgICAgLm1hcChjcmVhdGVMaXN0SXRlbSl9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiZHJvcGRvd25fX3NlbGVjdGVkXCJcbiAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZVNlbGVjdGVkTm9kZX1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXtvblNlbGVjdGVkQ2xpY2t9XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJkcm9wZG93bl9fc2VsZWN0ZWRfX3RleHRcIj5cbiAgICAgICAgICAgICAgICAgICAge3NlbGVjdGVkQ29udGVudH1cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3BhbiA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtwYXJzZUNvbG9yV2l0aENhY2hlfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQgQ29sb3JQaWNrZXIgZnJvbSAnLi4vY29sb3ItcGlja2VyJztcbmltcG9ydCBEcm9wRG93biBmcm9tICcuLi9kcm9wZG93bic7XG5cbmludGVyZmFjZSBDb2xvckRyb3BEb3duUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nO1xuICAgIHZhbHVlOiBzdHJpbmc7XG4gICAgY29sb3JTdWdnZXN0aW9uOiBzdHJpbmc7XG4gICAgaGFzRGVmYXVsdE9wdGlvbj86IGJvb2xlYW47XG4gICAgaGFzQXV0b09wdGlvbj86IGJvb2xlYW47XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogc3RyaW5nKSA9PiB2b2lkO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBDb2xvckRyb3BEb3duU3RvcmUge1xuICAgIGlzT3BlbjogYm9vbGVhbjtcbiAgICBsaXN0Tm9kZTogSFRNTEVsZW1lbnQ7XG4gICAgc2VsZWN0ZWROb2RlOiBIVE1MRWxlbWVudDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQ29sb3JEcm9wRG93bihwcm9wczogQ29sb3JEcm9wRG93blByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZTogQ29sb3JEcm9wRG93blN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGNvbnN0IGxhYmVscyA9IHtcbiAgICAgICAgREVGQVVMVDogJ0RlZmF1bHQnLFxuICAgICAgICBBVVRPOiAnQXV0bycsXG4gICAgICAgIENVU1RPTTogJ0N1c3RvbScsXG4gICAgfTtcblxuICAgIGNvbnN0IGRyb3BEb3duT3B0aW9ucyA9IFtcbiAgICAgICAgcHJvcHMuaGFzRGVmYXVsdE9wdGlvbiA/IHtpZDogJ2RlZmF1bHQnLCBjb250ZW50OiBsYWJlbHMuREVGQVVMVH0gOiBudWxsLFxuICAgICAgICBwcm9wcy5oYXNBdXRvT3B0aW9uID8ge2lkOiAnYXV0bycsIGNvbnRlbnQ6IGxhYmVscy5BVVRPfSA6IG51bGwsXG4gICAgICAgIHtpZDogJ2N1c3RvbScsIGNvbnRlbnQ6IGxhYmVscy5DVVNUT019LFxuICAgIF0uZmlsdGVyKCh2KSA9PiB2KSBhcyBBcnJheTx7aWQ6IHN0cmluZzsgY29udGVudDogc3RyaW5nfT47XG5cbiAgICBjb25zdCBzZWxlY3RlZERyb3BEb3duVmFsdWUgPSAoXG4gICAgICAgIHByb3BzLnZhbHVlID09PSAnJyA/ICdkZWZhdWx0JyA6XG4gICAgICAgICAgICBwcm9wcy52YWx1ZSA9PT0gJ2F1dG8nID8gJ2F1dG8nIDpcbiAgICAgICAgICAgICAgICAnY3VzdG9tJ1xuICAgICk7XG5cbiAgICBmdW5jdGlvbiBvbkRyb3BEb3duQ2hhbmdlKHZhbHVlOiAnZGVmYXVsdCcgfCAnYXV0bycgfCAnY3VzdG9tJykge1xuICAgICAgICBjb25zdCByZXN1bHQgPSB7XG4gICAgICAgICAgICBkZWZhdWx0OiAnJyxcbiAgICAgICAgICAgIGF1dG86ICdhdXRvJyxcbiAgICAgICAgICAgIGN1c3RvbTogcHJvcHMuY29sb3JTdWdnZXN0aW9uLFxuICAgICAgICB9W3ZhbHVlXTtcbiAgICAgICAgcHJvcHMub25DaGFuZ2UocmVzdWx0KTtcbiAgICB9XG5cbiAgICBjb25zdCBpc1BpY2tlclZpc2libGUgPSBCb29sZWFuKHBhcnNlQ29sb3JXaXRoQ2FjaGUocHJvcHMudmFsdWUpKTtcblxuICAgIGNvbnN0IHByZXZWYWx1ZSA9IGNvbnRleHQucHJldiA/IGNvbnRleHQucHJldi5wcm9wcy52YWx1ZSA6IG51bGw7XG4gICAgY29uc3Qgc2hvdWxkRm9jdXNPblBpY2tlciA9IChcbiAgICAgICAgKHByb3BzLnZhbHVlICE9PSAnJyAmJiBwcm9wcy52YWx1ZSAhPT0gJ2F1dG8nKSAmJlxuICAgICAgICBwcmV2VmFsdWUgIT0gbnVsbCAmJlxuICAgICAgICAocHJldlZhbHVlID09PSAnJyB8fCBwcmV2VmFsdWUgPT09ICdhdXRvJylcbiAgICApO1xuXG4gICAgZnVuY3Rpb24gb25Sb290UmVuZGVyKHJvb3Q6IEVsZW1lbnQpIHtcbiAgICAgICAgaWYgKHNob3VsZEZvY3VzT25QaWNrZXIpIHtcbiAgICAgICAgICAgIGNvbnN0IHBpY2tlck5vZGUgPSByb290LnF1ZXJ5U2VsZWN0b3IoJy5jb2xvci1kcm9wZG93bl9fcGlja2VyJykhO1xuICAgICAgICAgICAgQ29sb3JQaWNrZXIuZm9jdXMocGlja2VyTm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnY29sb3ItZHJvcGRvd24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICdjb2xvci1kcm9wZG93bi0tb3Blbic6IHN0b3JlLmlzT3BlbixcbiAgICAgICAgICAgICAgICBbcHJvcHMuY2xhc3MhXTogQm9vbGVhbihwcm9wcy5jbGFzcyksXG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25yZW5kZXI9e29uUm9vdFJlbmRlcn1cbiAgICAgICAgPlxuICAgICAgICAgICAgPERyb3BEb3duIGNsYXNzPVwiY29sb3ItZHJvcGRvd25fX29wdGlvbnNcIlxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e2Ryb3BEb3duT3B0aW9uc31cbiAgICAgICAgICAgICAgICBzZWxlY3RlZD17c2VsZWN0ZWREcm9wRG93blZhbHVlfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtvbkRyb3BEb3duQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxDb2xvclBpY2tlclxuICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICdjb2xvci1kcm9wZG93bl9fcGlja2VyJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgJ2NvbG9yLWRyb3Bkb3duX19waWNrZXItLWhpZGRlbic6ICFpc1BpY2tlclZpc2libGUsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIGNhblJlc2V0PXt0cnVlfVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9e3Byb3BzLm9uUmVzZXR9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7Z2V0Q29udGV4dCwgcmVuZGVyfSBmcm9tICdtYWxldmljL2RvbSc7XG5pbXBvcnQge2lzU3RyaW5naWZ5aW5nfSBmcm9tICdtYWxldmljL3N0cmluZyc7XG5cbmNvbnN0IERFRkFVTFRfT1ZFUkxBWV9LRVkgPSBTeW1ib2woKTtcbmNvbnN0IG92ZXJsYXlOb2RlcyA9IG5ldyBNYXA8YW55LCBIVE1MRWxlbWVudD4oKTtcbmNvbnN0IGNsaWNrTGlzdGVuZXJzID0gbmV3IFdlYWtNYXA8SFRNTEVsZW1lbnQsICgpID0+IHZvaWQ+KCk7XG5cbmZ1bmN0aW9uIGdldE92ZXJsYXlET01Ob2RlKGtleTogYW55KSB7XG4gICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgIGtleSA9IERFRkFVTFRfT1ZFUkxBWV9LRVk7XG4gICAgfVxuXG4gICAgaWYgKCFvdmVybGF5Tm9kZXMuaGFzKGtleSkpIHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBub2RlLmNsYXNzTGlzdC5hZGQoJ292ZXJsYXknKTtcbiAgICAgICAgbm9kZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgICAgICBpZiAoY2xpY2tMaXN0ZW5lcnMuaGFzKG5vZGUpICYmIGUuY3VycmVudFRhcmdldCA9PT0gbm9kZSkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpc3RlbmVyID0gY2xpY2tMaXN0ZW5lcnMuZ2V0KG5vZGUpITtcbiAgICAgICAgICAgICAgICBsaXN0ZW5lcigpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9LCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICBvdmVybGF5Tm9kZXMuc2V0KGtleSwgbm9kZSk7XG4gICAgfVxuICAgIHJldHVybiBvdmVybGF5Tm9kZXMuZ2V0KGtleSk7XG59XG5cbmludGVyZmFjZSBPdmVybGF5UHJvcHMge1xuICAgIGtleT86IGFueTtcbn1cblxuZnVuY3Rpb24gT3ZlcmxheShwcm9wczogT3ZlcmxheVByb3BzKSB7XG4gICAgaWYgKGlzU3RyaW5naWZ5aW5nKCkpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpO1xufVxuXG5pbnRlcmZhY2UgT3ZlcmxheVBvcnRhbFByb3BzIHtcbiAgICBrZXk/OiBhbnk7XG4gICAgb25PdXRlckNsaWNrPzogKCkgPT4gdm9pZDtcbn1cblxuZnVuY3Rpb24gUG9ydGFsKHByb3BzOiBPdmVybGF5UG9ydGFsUHJvcHMsIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSk6IHZvaWQge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKCgpID0+IHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSkhO1xuICAgICAgICBpZiAocHJvcHMub25PdXRlckNsaWNrKSB7XG4gICAgICAgICAgICBjbGlja0xpc3RlbmVycy5zZXQobm9kZSwgcHJvcHMub25PdXRlckNsaWNrKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNsaWNrTGlzdGVuZXJzLmRlbGV0ZShub2RlKTtcbiAgICAgICAgfVxuICAgICAgICByZW5kZXIobm9kZSwgY29udGVudCk7XG4gICAgfSk7XG5cbiAgICBjb250ZXh0Lm9uUmVtb3ZlKCgpID0+IHtcbiAgICAgICAgY29uc3QgY29udGFpbmVyID0gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KSE7XG4gICAgICAgIHJlbmRlcihjb250YWluZXIsIG51bGwpO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIGNvbnRleHQubGVhdmUoKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihPdmVybGF5LCB7UG9ydGFsfSk7XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5pbXBvcnQgT3ZlcmxheSBmcm9tICcuLi9vdmVybGF5JztcblxuaW50ZXJmYWNlIE1lc3NhZ2VCb3hQcm9wcyB7XG4gICAgY2FwdGlvbjogc3RyaW5nO1xuICAgIG9uT0s/OiAoKSA9PiB2b2lkO1xuICAgIG9uQ2FuY2VsPzogKCkgPT4gdm9pZDtcbiAgICBoaWRlQ2FuY2VsPzogYm9vbGVhbjtcbiAgICBwb3J0YWxLZXk/OiBhbnk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1lc3NhZ2VCb3gocHJvcHM6IE1lc3NhZ2VCb3hQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxPdmVybGF5LlBvcnRhbCBrZXk9e3Byb3BzLnBvcnRhbEtleX0gb25PdXRlckNsaWNrPXtwcm9wcy5vbkNhbmNlbH0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibWVzc2FnZS1ib3hcIj5cbiAgICAgICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJtZXNzYWdlLWJveF9fY2FwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICB7cHJvcHMuY2FwdGlvbn1cbiAgICAgICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uc1wiPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbiBtZXNzYWdlLWJveF9fYnV0dG9uLW9rXCIgb25jbGljaz17cHJvcHMub25PS30+XG4gICAgICAgICAgICAgICAgICAgICAgICBPS1xuICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAge3Byb3BzLmhpZGVDYW5jZWwgPyBudWxsIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uIG1lc3NhZ2UtYm94X19idXR0b24tY2FuY2VsXCIgb25jbGljaz17cHJvcHMub25DYW5jZWx9PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIENhbmNlbFxuICAgICAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L092ZXJsYXkuUG9ydGFsPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgTXVsdGlTd2l0Y2hQcm9wcyB7XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgb3B0aW9uczogc3RyaW5nW107XG4gICAgdmFsdWU6IHN0cmluZztcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE11bHRpU3dpdGNoKHByb3BzOiBNdWx0aVN3aXRjaFByb3BzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snbXVsdGktc3dpdGNoJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJtdWx0aS1zd2l0Y2hfX2hpZ2hsaWdodFwiXG4gICAgICAgICAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICAgICAgICAgICAgJ2xlZnQnOiBgJHtwcm9wcy5vcHRpb25zLmluZGV4T2YocHJvcHMudmFsdWUpIC8gcHJvcHMub3B0aW9ucy5sZW5ndGggKiAxMDB9JWAsXG4gICAgICAgICAgICAgICAgICAgICd3aWR0aCc6IGAkezEgLyBwcm9wcy5vcHRpb25zLmxlbmd0aCAqIDEwMH0lYCxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIHtwcm9wcy5vcHRpb25zLm1hcCgob3B0aW9uKSA9PiAoXG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICdtdWx0aS1zd2l0Y2hfX29wdGlvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnbXVsdGktc3dpdGNoX19vcHRpb24tLXNlbGVjdGVkJzogb3B0aW9uID09PSBwcm9wcy52YWx1ZSxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17KCkgPT4gb3B0aW9uICE9PSBwcm9wcy52YWx1ZSAmJiBwcm9wcy5vbkNoYW5nZShvcHRpb24pfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAge29wdGlvbn1cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICApKX1cbiAgICAgICAgICAgIHsuLi5jaGlsZHJlbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmludGVyZmFjZSBOYXZCdXR0b25Qcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgb25DbGljazogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUmVzZXRCdXR0b24ocHJvcHM6IE5hdkJ1dHRvblByb3BzLCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICBjbGFzcz17WyduYXYtYnV0dG9uJywgcHJvcHMuY2xhc3NdfVxuICAgICAgICAgICAgb25jbGljaz17cHJvcHMub25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJuYXYtYnV0dG9uX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmludGVyZmFjZSBSZXNldEJ1dHRvblByb3BzIHtcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBSZXNldEJ1dHRvbihwcm9wczogUmVzZXRCdXR0b25Qcm9wcywgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9XCJyZXNldC1idXR0b25cIlxuICAgICAgICAgICAgb25jbGljaz17cHJvcHMub25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJyZXNldC1idXR0b25fX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInJlc2V0LWJ1dHRvbl9faWNvblwiPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICB7Li4uY29udGVudH1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9CdXR0b24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge3JlbmRlciwgZ2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbnRlcmZhY2UgVmlydHVhbFNjcm9sbFByb3BzIHtcbiAgICByb290OiBNYWxldmljLlNwZWM7XG4gICAgaXRlbXM6IE1hbGV2aWMuU3BlY1tdO1xuICAgIHNjcm9sbFRvSW5kZXg/OiBudW1iZXIgfCBudWxsIHwgdW5kZWZpbmVkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBWaXJ0dWFsU2Nyb2xsKHByb3BzOiBWaXJ0dWFsU2Nyb2xsUHJvcHMpIHtcbiAgICBpZiAocHJvcHMuaXRlbXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybiBwcm9wcy5yb290O1xuICAgIH1cblxuICAgIGNvbnN0IHtzdG9yZX0gPSBnZXRDb250ZXh0KCk7XG5cbiAgICBmdW5jdGlvbiByZW5kZXJDb250ZW50KHJvb3Q6IEVsZW1lbnQsIHNjcm9sbFRvSW5kZXg6IG51bWJlcikge1xuICAgICAgICBpZiAocm9vdC5jbGllbnRXaWR0aCA9PT0gMCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKHN0b3JlLml0ZW1IZWlnaHQgPT0gbnVsbCkge1xuICAgICAgICAgICAgY29uc3QgdGVtcEl0ZW0gPSB7XG4gICAgICAgICAgICAgICAgLi4ucHJvcHMuaXRlbXNbMF0sXG4gICAgICAgICAgICAgICAgcHJvcHM6IHtcbiAgICAgICAgICAgICAgICAgICAgLi4ucHJvcHMuaXRlbXNbMF0ucHJvcHMsXG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlOiBudWxsLFxuICAgICAgICAgICAgICAgICAgICBvbnVwZGF0ZTogbnVsbCxcbiAgICAgICAgICAgICAgICAgICAgb25yZW5kZXI6IG51bGwsXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBjb25zdCB0ZW1wTm9kZSA9IHJlbmRlcihyb290LCB0ZW1wSXRlbSkuZmlyc3RFbGVtZW50Q2hpbGQhO1xuICAgICAgICAgICAgc3RvcmUuaXRlbUhlaWdodCA9IHRlbXBOb2RlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmhlaWdodDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB7aXRlbUhlaWdodH0gPSBzdG9yZTtcblxuICAgICAgICBjb25zdCB3cmFwcGVyID0gcmVuZGVyKHJvb3QsIChcbiAgICAgICAgICAgIDxkaXZcbiAgICAgICAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgICAgICAgICAnZmxleCc6ICdub25lJyxcbiAgICAgICAgICAgICAgICAgICAgJ2hlaWdodCc6IGAke3Byb3BzLml0ZW1zLmxlbmd0aCAqIGl0ZW1IZWlnaHR9cHhgLFxuICAgICAgICAgICAgICAgICAgICAnb3ZlcmZsb3cnOiAnaGlkZGVuJyxcbiAgICAgICAgICAgICAgICAgICAgJ3Bvc2l0aW9uJzogJ3JlbGF0aXZlJyxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgKSkuZmlyc3RFbGVtZW50Q2hpbGQ7XG5cbiAgICAgICAgaWYgKHNjcm9sbFRvSW5kZXggPj0gMCkge1xuICAgICAgICAgICAgcm9vdC5zY3JvbGxUb3AgPSBzY3JvbGxUb0luZGV4ICogaXRlbUhlaWdodDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBjb250YWluZXJIZWlnaHQgPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xpZW50SGVpZ2h0IC0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3A7IC8vIFVzZSB0aGlzIGhlaWdodCBhcyBhIGZpeCBmb3IgYW5pbWF0ZWQgaGVpZ2h0XG5cbiAgICAgICAgLy8gUHJldmVudCByZW1vdmluZyBmb2N1c2VkIGVsZW1lbnRcbiAgICAgICAgbGV0IGZvY3VzZWRJbmRleCA9IC0xO1xuICAgICAgICBpZiAoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCkge1xuICAgICAgICAgICAgbGV0IGN1cnJlbnQgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50O1xuICAgICAgICAgICAgd2hpbGUgKGN1cnJlbnQgJiYgY3VycmVudC5wYXJlbnRFbGVtZW50ICE9PSB3cmFwcGVyKSB7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucGFyZW50RWxlbWVudCE7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3VycmVudCkge1xuICAgICAgICAgICAgICAgIGZvY3VzZWRJbmRleCA9IHN0b3JlLm5vZGVzSW5kaWNlcy5nZXQoY3VycmVudCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBzdG9yZS5ub2Rlc0luZGljZXMgPSBzdG9yZS5ub2Rlc0luZGljZXMgfHwgbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgY29uc3Qgc2F2ZU5vZGVJbmRleCA9IChub2RlOiBFbGVtZW50LCBpbmRleDogbnVtYmVyKSA9PiBzdG9yZS5ub2Rlc0luZGljZXMuc2V0KG5vZGUsIGluZGV4KTtcblxuICAgICAgICBjb25zdCBpdGVtcyA9IHByb3BzLml0ZW1zXG4gICAgICAgICAgICAubWFwKChpdGVtLCBpbmRleCkgPT4ge1xuICAgICAgICAgICAgICAgIHJldHVybiB7aXRlbSwgaW5kZXh9O1xuICAgICAgICAgICAgfSlcbiAgICAgICAgICAgIC5maWx0ZXIoKHtpbmRleH0pID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBlVG9wID0gaW5kZXggKiBpdGVtSGVpZ2h0O1xuICAgICAgICAgICAgICAgIGNvbnN0IGVCb3R0b20gPSAoaW5kZXggKyAxKSAqIGl0ZW1IZWlnaHQ7XG4gICAgICAgICAgICAgICAgY29uc3QgclRvcCA9IHJvb3Quc2Nyb2xsVG9wO1xuICAgICAgICAgICAgICAgIGNvbnN0IHJCb3R0b20gPSByb290LnNjcm9sbFRvcCArIGNvbnRhaW5lckhlaWdodDtcbiAgICAgICAgICAgICAgICBjb25zdCBpc1RvcEJvdW5kVmlzaWJsZSA9IGVUb3AgPj0gclRvcCAmJiBlVG9wIDw9IHJCb3R0b207XG4gICAgICAgICAgICAgICAgY29uc3QgaXNCb3R0b21Cb3VuZFZpc2libGUgPSBlQm90dG9tID49IHJUb3AgJiYgZUJvdHRvbSA8PSByQm90dG9tO1xuICAgICAgICAgICAgICAgIHJldHVybiBpc1RvcEJvdW5kVmlzaWJsZSB8fCBpc0JvdHRvbUJvdW5kVmlzaWJsZSB8fCBmb2N1c2VkSW5kZXggPT09IGluZGV4O1xuICAgICAgICAgICAgfSlcbiAgICAgICAgICAgIC5tYXAoKHtpdGVtLCBpbmRleH0pID0+IChcbiAgICAgICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgICAgIGtleT17aW5kZXh9XG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyPXsobm9kZSkgPT4gc2F2ZU5vZGVJbmRleChub2RlLCBpbmRleCl9XG4gICAgICAgICAgICAgICAgICAgIHN0eWxlPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnbGVmdCc6ICcwJyxcbiAgICAgICAgICAgICAgICAgICAgICAgICdwb3NpdGlvbic6ICdhYnNvbHV0ZScsXG4gICAgICAgICAgICAgICAgICAgICAgICAndG9wJzogYCR7aW5kZXggKiBpdGVtSGVpZ2h0fXB4YCxcbiAgICAgICAgICAgICAgICAgICAgICAgICd3aWR0aCc6ICcxMDAlJyxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIHtpdGVtfVxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgKSk7XG5cbiAgICAgICAgcmVuZGVyKHdyYXBwZXIhLCBpdGVtcyk7XG4gICAgfVxuXG4gICAgbGV0IHJvb3ROb2RlOiBFbGVtZW50O1xuICAgIGxldCBwcmV2U2Nyb2xsVG9wOiBudW1iZXI7XG4gICAgY29uc3Qgcm9vdERpZE1vdW50ID0gcHJvcHMucm9vdC5wcm9wcy5vbmNyZWF0ZTtcbiAgICBjb25zdCByb290RGlkVXBkYXRlID0gcHJvcHMucm9vdC5wcm9wcy5vbnVwZGF0ZTtcbiAgICBjb25zdCByb290RGlkUmVuZGVyID0gcHJvcHMucm9vdC5wcm9wcy5vbnJlbmRlcjtcblxuICAgIHJldHVybiB7XG4gICAgICAgIC4uLnByb3BzLnJvb3QsXG4gICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAuLi5wcm9wcy5yb290LnByb3BzLFxuICAgICAgICAgICAgb25jcmVhdGU6IHJvb3REaWRNb3VudCxcbiAgICAgICAgICAgIG9udXBkYXRlOiByb290RGlkVXBkYXRlLFxuICAgICAgICAgICAgb25yZW5kZXI6IChub2RlKSA9PiB7XG4gICAgICAgICAgICAgICAgcm9vdE5vZGUgPSBub2RlO1xuICAgICAgICAgICAgICAgIHJvb3REaWRSZW5kZXIgJiYgcm9vdERpZFJlbmRlcihyb290Tm9kZSk7XG4gICAgICAgICAgICAgICAgLy8gVE9ETzogcmVtb3ZlIHR5cGUgY2FzdCBhZnRlciBkZXBlbmRlbmN5IHVwZGF0ZVxuICAgICAgICAgICAgICAgIHJlbmRlckNvbnRlbnQocm9vdE5vZGUsIGlzTmFOKHByb3BzLnNjcm9sbFRvSW5kZXghKSA/IC0xIDogcHJvcHMuc2Nyb2xsVG9JbmRleCEpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIG9uc2Nyb2xsOiAoKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKHJvb3ROb2RlLnNjcm9sbFRvcCA9PT0gcHJldlNjcm9sbFRvcCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHByZXZTY3JvbGxUb3AgPSByb290Tm9kZS5zY3JvbGxUb3A7XG4gICAgICAgICAgICAgICAgcmVuZGVyQ29udGVudChyb290Tm9kZSwgLTEpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgICAgY2hpbGRyZW46IFtdLFxuICAgIH0gYXMgTWFsZXZpYy5TcGVjO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuaW1wb3J0IHt3aXRoU3RhdGUsIHVzZVN0YXRlfSBmcm9tICdtYWxldmljL3N0YXRlJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuaW1wb3J0IFRleHRCb3ggZnJvbSAnLi4vdGV4dGJveCc7XG5pbXBvcnQgVmlydHVhbFNjcm9sbCBmcm9tICcuLi92aXJ0dWFsLXNjcm9sbCc7XG5cbmludGVyZmFjZSBTZWxlY3RQcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgdmFsdWU6IHN0cmluZztcbiAgICBvcHRpb25zOiB7XG4gICAgICAgIFt2YWx1ZTogc3RyaW5nXTogTWFsZXZpYy5DaGlsZDtcbiAgICB9O1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFNlbGVjdFN0YXRlIHtcbiAgICBpc0V4cGFuZGVkOiBib29sZWFuO1xuICAgIGZvY3VzZWRJbmRleDogbnVtYmVyIHwgbnVsbDtcbn1cblxuZnVuY3Rpb24gU2VsZWN0KHByb3BzOiBTZWxlY3RQcm9wcykge1xuICAgIGNvbnN0IHtzdGF0ZSwgc2V0U3RhdGV9ID0gdXNlU3RhdGU8U2VsZWN0U3RhdGU+KHtpc0V4cGFuZGVkOiBmYWxzZSwgZm9jdXNlZEluZGV4OiBudWxsfSk7XG4gICAgY29uc3QgdmFsdWVzID0gT2JqZWN0LmtleXMocHJvcHMub3B0aW9ucyk7XG5cbiAgICBjb25zdCB7c3RvcmV9ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHZhbHVlTm9kZXM6IE1hcDxzdHJpbmcsIEVsZW1lbnQ+ID0gc3RvcmUudmFsdWVOb2RlcyB8fCAoc3RvcmUudmFsdWVOb2RlcyA9IG5ldyBNYXAoKSk7XG4gICAgY29uc3Qgbm9kZXNWYWx1ZXM6IFdlYWtNYXA8RWxlbWVudCwgc3RyaW5nPiA9IHN0b3JlLm5vZGVzVmFsdWVzIHx8IChzdG9yZS5ub2Rlc1ZhbHVlcyA9IG5ldyBXZWFrTWFwKCkpO1xuXG4gICAgZnVuY3Rpb24gb25SZW5kZXIobm9kZTogRWxlbWVudCkge1xuICAgICAgICBzdG9yZS5yb290Tm9kZSA9IG5vZGU7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25PdXRlckNsaWNrKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgY29uc3QgciA9IChzdG9yZS5yb290Tm9kZSBhcyBFbGVtZW50KS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgICAgaWYgKGUuY2xpZW50WCA8IHIubGVmdCB8fCBlLmNsaWVudFggPiByLnJpZ2h0IHx8IGUuY2xpZW50WSA8IHIudG9wIHx8IGUuY2xpZW50WSA+IHIuYm90dG9tKSB7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2xpY2snLCBvbk91dGVyQ2xpY2spO1xuICAgICAgICAgICAgY29sbGFwc2VMaXN0KCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblRleHRJbnB1dChlOiBFdmVudCkge1xuICAgICAgICBjb25zdCB0ZXh0ID0gKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpXG4gICAgICAgICAgICAudmFsdWVcbiAgICAgICAgICAgIC50b0xvd2VyQ2FzZSgpXG4gICAgICAgICAgICAudHJpbSgpO1xuXG4gICAgICAgIGV4cGFuZExpc3QoKTtcblxuICAgICAgICB2YWx1ZXMuc29tZSgodmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmICh2YWx1ZS50b0xvd2VyQ2FzZSgpLmluZGV4T2YodGV4dCkgPT09IDApIHtcbiAgICAgICAgICAgICAgICBzY3JvbGxUb1ZhbHVlKHZhbHVlKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25LZXlQcmVzcyhlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgIGNvbnN0IGlucHV0ID0gZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IGlucHV0LnZhbHVlO1xuICAgICAgICAgICAgaW5wdXQuYmx1cigpO1xuICAgICAgICAgICAgY29sbGFwc2VMaXN0KCk7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzY3JvbGxUb1ZhbHVlKHZhbHVlOiBzdHJpbmcpIHtcbiAgICAgICAgc2V0U3RhdGUoe2ZvY3VzZWRJbmRleDogdmFsdWVzLmluZGV4T2YodmFsdWUpfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25FeHBhbmRDbGljaygpIHtcbiAgICAgICAgaWYgKHN0YXRlLmlzRXhwYW5kZWQpIHtcbiAgICAgICAgICAgIGNvbGxhcHNlTGlzdCgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZXhwYW5kTGlzdCgpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZXhwYW5kTGlzdCgpIHtcbiAgICAgICAgc2V0U3RhdGUoe2lzRXhwYW5kZWQ6IHRydWV9KTtcbiAgICAgICAgc2Nyb2xsVG9WYWx1ZShwcm9wcy52YWx1ZSk7XG4gICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjb2xsYXBzZUxpc3QoKSB7XG4gICAgICAgIHNldFN0YXRlKHtpc0V4cGFuZGVkOiBmYWxzZX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU2VsZWN0T3B0aW9uKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgbGV0IGN1cnJlbnQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICAgICAgd2hpbGUgKGN1cnJlbnQgJiYgIW5vZGVzVmFsdWVzLmhhcyhjdXJyZW50KSkge1xuICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucGFyZW50RWxlbWVudCE7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoY3VycmVudCkge1xuICAgICAgICAgICAgY29uc3QgdmFsdWUgPSBub2Rlc1ZhbHVlcy5nZXQoY3VycmVudCkhO1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29sbGFwc2VMaXN0KCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZVZhbHVlTm9kZSh2YWx1ZTogc3RyaW5nLCBkb21Ob2RlOiBFbGVtZW50KSB7XG4gICAgICAgIHZhbHVlTm9kZXMuc2V0KHZhbHVlLCBkb21Ob2RlKTtcbiAgICAgICAgbm9kZXNWYWx1ZXMuc2V0KGRvbU5vZGUsIHZhbHVlKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZW1vdmVWYWx1ZU5vZGUodmFsdWU6IHN0cmluZykge1xuICAgICAgICBjb25zdCBlbCA9IHZhbHVlTm9kZXMuZ2V0KHZhbHVlKTtcbiAgICAgICAgdmFsdWVOb2Rlcy5kZWxldGUodmFsdWUpO1xuICAgICAgICBub2Rlc1ZhbHVlcy5kZWxldGUoZWwhKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9e1tcbiAgICAgICAgICAgICAgICAnc2VsZWN0JyxcbiAgICAgICAgICAgICAgICBzdGF0ZS5pc0V4cGFuZGVkICYmICdzZWxlY3QtLWV4cGFuZGVkJyxcbiAgICAgICAgICAgICAgICBwcm9wcy5jbGFzcyxcbiAgICAgICAgICAgIF19XG4gICAgICAgICAgICBvbnJlbmRlcj17b25SZW5kZXJ9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic2VsZWN0X19saW5lXCI+XG4gICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJzZWxlY3RfX3RleHRib3hcIlxuICAgICAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgICAgIG9uaW5wdXQ9e29uVGV4dElucHV0fVxuICAgICAgICAgICAgICAgICAgICBvbmtleXByZXNzPXtvbktleVByZXNzfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNlbGVjdF9fZXhwYW5kXCJcbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17b25FeHBhbmRDbGlja31cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic2VsZWN0X19leHBhbmRfX2ljb25cIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8VmlydHVhbFNjcm9sbFxuICAgICAgICAgICAgICAgIHJvb3Q9ezxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnc2VsZWN0X19saXN0JzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICdzZWxlY3RfX2xpc3QtLWV4cGFuZGVkJzogc3RhdGUuaXNFeHBhbmRlZCxcbiAgICAgICAgICAgICAgICAgICAgICAgICdzZWxlY3RfX2xpc3QtLXNob3J0JzogT2JqZWN0LmtleXMocHJvcHMub3B0aW9ucykubGVuZ3RoIDw9IDcsXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e29uU2VsZWN0T3B0aW9ufVxuICAgICAgICAgICAgICAgIC8+fVxuICAgICAgICAgICAgICAgIGl0ZW1zPXtPYmplY3QuZW50cmllcyhwcm9wcy5vcHRpb25zKS5tYXAoKFt2YWx1ZSwgY29udGVudF0pID0+IChcbiAgICAgICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPVwic2VsZWN0X19vcHRpb25cIlxuICAgICAgICAgICAgICAgICAgICAgICAgZGF0YT17dmFsdWV9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbnJlbmRlcj17KGRvbU5vZGUpID0+IHNhdmVWYWx1ZU5vZGUodmFsdWUsIGRvbU5vZGUpfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25yZW1vdmU9eygpID0+IHJlbW92ZVZhbHVlTm9kZSh2YWx1ZSl9XG4gICAgICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtjb250ZW50fVxuICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgKSl9XG4gICAgICAgICAgICAgICAgc2Nyb2xsVG9JbmRleD17c3RhdGUuZm9jdXNlZEluZGV4fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IHdpdGhTdGF0ZShTZWxlY3QpO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1Nob3J0Y3V0c30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc0ZpcmVmb3gsIGlzRWRnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHttZXJnZUNsYXNzfSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBTaG9ydGN1dExpbmtQcm9wcyB7XG4gICAgY2xhc3M/OiBzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fTtcbiAgICBjb21tYW5kTmFtZTogc3RyaW5nO1xuICAgIHNob3J0Y3V0czogU2hvcnRjdXRzO1xuICAgIHRleHRUZW1wbGF0ZTogKHNob3J0Y3V0OiBzdHJpbmcgfCBudWxsKSA9PiBzdHJpbmc7XG4gICAgb25TZXRTaG9ydGN1dDogKHNob3J0Y3V0OiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG59XG5cbi8qKlxuICogRGlzcGxheXMgYSBzaG9ydGN1dCBhbmQgbmF2aWdhdGVzXG4gKiB0byBDaHJvbWUgQ29tbWFuZHMgcGFnZSBvbiBjbGljay5cbiAqL1xuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2hvcnRjdXRMaW5rKHByb3BzOiBTaG9ydGN1dExpbmtQcm9wcykge1xuICAgIGNvbnN0IHNob3J0Y3V0ID0gcHJvcHMuc2hvcnRjdXRzW3Byb3BzLmNvbW1hbmROYW1lXTtcbiAgICBjb25zdCBzaG9ydGN1dE1lc3NhZ2UgPSBwcm9wcy50ZXh0VGVtcGxhdGUoc2hvcnRjdXQpO1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ3Nob3J0Y3V0JywgW3Nob3J0Y3V0ID8gJ3Nob3J0Y3V0LS1zZXQnIDogbnVsbCwgcHJvcHMuY2xhc3NdKTtcblxuICAgIGxldCBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IGZhbHNlO1xuXG4gICAgZnVuY3Rpb24gc3RhcnRFbnRlcmluZ1Nob3J0Y3V0KG5vZGU6IEhUTUxBbmNob3JFbGVtZW50KSB7XG4gICAgICAgIGlmIChlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcykge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gdHJ1ZTtcblxuICAgICAgICBjb25zdCBpbml0aWFsVGV4dCA9IG5vZGUudGV4dENvbnRlbnQ7XG4gICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSAnLi4u4oyoJztcblxuICAgICAgICAvLyBOb3RlOiB0aGVzZSB2YXJpYWJsZXMgYXJlIGZ1bmN0aW9uLWdsb2JhbCB0byBiZSBhYmxlIHRvIHVwZGF0ZSBzaG9ydGN1dCBkaXNwbGF5LFxuICAgICAgICAvLyBidXQgdGhleSBhcmUgb3ZlcndyaXR0ZW4gcmlnaHQgYmVmb3JlIHNob3J0Y3V0IGlzIHNldC5cbiAgICAgICAgbGV0IGN0cmwgPSBmYWxzZSwgYWx0ID0gZmFsc2UsIGNvbW1hbmQgPSBmYWxzZSwgc2hpZnQgPSBmYWxzZSwga2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblxuICAgICAgICBmdW5jdGlvbiB1cGRhdGVTaG9ydGN1dCgpIHtcbiAgICAgICAgICAgIGlmICghZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCBzaG9ydGN1dCA9IGAke2N0cmwgPyAnQ3RybCsnIDogJyd9JHthbHQgPyAnQWx0KycgOiBjb21tYW5kID8gJ0NvbW1hbmQrJyA6ICcnfSR7c2hpZnQgPyAnU2hpZnQrJyA6ICcnfSR7a2V5ID8ga2V5IDogJyd9YDtcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSBzaG9ydGN1dDtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIG9uS2V5RG93bihlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgICBjdHJsID0gZS5jdHJsS2V5O1xuICAgICAgICAgICAgYWx0ID0gZS5hbHRLZXk7XG4gICAgICAgICAgICBjb21tYW5kID0gZS5tZXRhS2V5O1xuICAgICAgICAgICAgc2hpZnQgPSBlLnNoaWZ0S2V5O1xuXG4gICAgICAgICAgICBrZXkgPSBudWxsO1xuICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnLicpIHtcbiAgICAgICAgICAgICAgICBrZXkgPSAnUGVyaW9kJztcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICcsJykge1xuICAgICAgICAgICAgICAgIGtleSA9ICdDb21tYSc7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKC9eRGlnaXRbMC05XSQvLnRlc3QoZS5jb2RlKSkge1xuICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBkaWdpdCBrZXlcbiAgICAgICAgICAgICAgICAvLyBlLmtleSBjYW4gYmUgaW5hY2N1cmF0ZSBpZiBTaGlmdCBpcyBhbHNvIHByZXNzZWRcbiAgICAgICAgICAgICAgICBrZXkgPSBlLmNvZGUuc3Vic3RyaW5nKDUsIDYpO1xuICAgICAgICAgICAgfSBlbHNlIGlmICgvXktleVtBLVpdJC8udGVzdChlLmNvZGUpKSB7XG4gICAgICAgICAgICAgICAgLy8gVGhpcyBpcyBhIGxldHRlciBrZXlcbiAgICAgICAgICAgICAgICBpZiAoL15bQS1aYS16XSQvLnRlc3QoZS5rZXkpKSB7XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBsZXR0ZXIga2V5LCBvbiBhIExhdGluLWxpa2UgbGF5b3V0LCBhbmQgaGFzIG5vIGFjY2VudHNcbiAgICAgICAgICAgICAgICAgICAgLy8gSXQgY2FuIGJlIHVzZWQgYXMgYSBzaG9ydGN1dCwgYnV0IGUuY29kZSBkb2VzIG5vdCBoYXZlIHRvIG1hdGNoIGUua2V5XG4gICAgICAgICAgICAgICAgICAgIC8vIGUua2V5IG1hdGNoZXMgd2hhdCBGaXJlZm94IGRpc3BsYXlzIG9uIGFib3V0OmFkZG9ucyBhbmQgaXQgcmVwcmVzZW50cyB0aGUgc29mdHdhcmVcbiAgICAgICAgICAgICAgICAgICAgLy8gaW50ZXJwcmV0YXRpb24gb2YgdGhlIGtleSBjb25zaWRlcmluZyB0aGUgYWN0aXZlIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgICAgICAgICAvLyBlLmNvZGUgcmVwcmVzZW50cyB0aGUgcGh5c2ljYWwgbG9jYXRpb24gb2YgdGhlIGtleSwgaWdub3JpbmcgdGhlIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgICAgICAgICAvLyBUaGVyZWZvcmUgd2UgdXNlIHRoZSBlLmtleSBjb252ZXJ0ZWQgdG8gdXBwZXIgY2FzZS5cbiAgICAgICAgICAgICAgICAgICAga2V5ID0gZS5rZXkudG9VcHBlckNhc2UoKTtcbiAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5Q29kZSAhPT0gMCkge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgbGV0dGVyIGtleSBvbiBhIG5vbi1sYXRpbiBsYXlvdXQgb3Igb24gTGF0aW4gbGF5b3V0IHdpdGggYWNjZW50cyxcbiAgICAgICAgICAgICAgICAgICAgLy8gYnV0IGl0IGlzIGludGVybmFsbHkgcmVwcm9kdWNpYmxlIGJ5IEZpcmVmb3hcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhpcyBjaGVjayByZWxpZXMgb24gZGVwcmVjYXRlZCBlLmtleUNvZGUgYmVjYXVzZSBpdCBhY3R1YWxseSByZXByZXNlbnRzIHRoZSBpbnRlcm5hbFxuICAgICAgICAgICAgICAgICAgICAvLyBpbXBsZW1lbnRhdGlvbi1kZXBlbmRlbnQgdmFsdWUuIFRoZSBhY3R1YWwga2V5IGNvbWVzIGZyb20gbm9uLWRlcHJlY2F0ZWQgZS5jb2RlXG4gICAgICAgICAgICAgICAgICAgIC8vIEZvciBkZXRhaWxzIHNlZSBodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy9kb2NzL1dlYi9BUEkvS2V5Ym9hcmRFdmVudC9rZXlDb2RlXG4gICAgICAgICAgICAgICAgICAgIGtleSA9IGUuY29kZS5zdWJzdHJpbmcoMyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIC8vIFRoaXMgbGV0dGVyIGlzIG5vdCB3ZWxsLXJlcHJlc2VudGVkIGJ5IEZpcmVmb3gsIHByb2JhYmx5IGJlY2F1c2UgaXQgaXMgYSBMYXRpbi1saWtlXG4gICAgICAgICAgICAgICAgLy8ga2V5IHdpdGggYWNjZW50LiBUaGlzIGtleSB3aWxsIG5vdCB3b3JrLCBldmVuIGlmIHNldCB2aWEgYWJvdXQ6YWRkb25zXG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHVwZGF0ZVNob3J0Y3V0KCk7XG5cbiAgICAgICAgICAgIGlmICgoY3RybCB8fCBhbHQgfHwgY29tbWFuZCB8fCBzaGlmdCkgJiYga2V5KSB7XG4gICAgICAgICAgICAgICAgcmVtb3ZlTGlzdGVuZXJzKCk7XG4gICAgICAgICAgICAgICAgbm9kZS5ibHVyKCk7XG4gICAgICAgICAgICAgICAgY29uc3Qgc2hvcnRjdXQgPSBgJHtjdHJsID8gJ0N0cmwrJyA6ICcnfSR7YWx0ID8gJ0FsdCsnIDogY29tbWFuZCA/ICdDb21tYW5kKycgOiAnJ30ke3NoaWZ0ID8gJ1NoaWZ0KycgOiAnJ30ke2tleSA/IGtleSA6ICcnfWA7XG4gICAgICAgICAgICAgICAgcHJvcHMub25TZXRTaG9ydGN1dChzaG9ydGN1dCkudGhlbigoc2hvcnRjdXQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgbm9kZS5jbGFzc0xpc3QucmVtb3ZlKCdzaG9ydGN1dC0tZWRpdCcpO1xuICAgICAgICAgICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gcHJvcHMudGV4dFRlbXBsYXRlKHNob3J0Y3V0KTtcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIC8vIE5vdGU6IHRlY2huaWNhbGx5LCB0aGVyZSBhcmUgbGVmdCBhbmQgcmlnaHQga2V5cyBmb3IgYWxsIG9mIHRoZXNlLFxuICAgICAgICAvLyBidXQgbW9zdCBwZW9wbGUgd29uJ3QgY2xpY2sgdHdvIGlkZW50aWNhbCBrZXlzIGF0IG9uY2VcbiAgICAgICAgZnVuY3Rpb24gb25LZXlVcChlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdDb250cm9sJykge1xuICAgICAgICAgICAgICAgIGN0cmwgPSBmYWxzZTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdBbHQnKSB7XG4gICAgICAgICAgICAgICAgYWx0ID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQ29tbWFuZCcpIHtcbiAgICAgICAgICAgICAgICBjb21tYW5kID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnU2hpZnQnKSB7XG4gICAgICAgICAgICAgICAgc2hpZnQgPSBmYWxzZTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAga2V5ID0gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHVwZGF0ZVNob3J0Y3V0KCk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbkJsdXIoKSB7XG4gICAgICAgICAgICByZW1vdmVMaXN0ZW5lcnMoKTtcbiAgICAgICAgICAgIG5vZGUuY2xhc3NMaXN0LnJlbW92ZSgnc2hvcnRjdXQtLWVkaXQnKTtcbiAgICAgICAgICAgIGlmIChlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcykge1xuICAgICAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSBpbml0aWFsVGV4dDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gZmFsc2U7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiByZW1vdmVMaXN0ZW5lcnMoKSB7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uS2V5RG93biwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleXVwJywgb25LZXlVcCwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2JsdXInLCBvbkJsdXIsIHtjYXB0dXJlOiB0cnVlLCBvbmNlOiB0cnVlfSBhcyBFdmVudExpc3RlbmVyT3B0aW9ucyk7XG4gICAgICAgIH1cblxuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uS2V5RG93biwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0pO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5dXAnLCBvbktleVVwLCB7Y2FwdHVyZTogdHJ1ZSwgcGFzc2l2ZTogZmFsc2UsIG9uY2U6IGZhbHNlfSk7XG4gICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgb25CbHVyLCB7Y2FwdHVyZTogdHJ1ZSwgb25jZTogdHJ1ZX0pO1xuICAgICAgICBub2RlLmNsYXNzTGlzdC5hZGQoJ3Nob3J0Y3V0LS1lZGl0Jyk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25DbGljayhlOiBFdmVudCkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHN0YXJ0RW50ZXJpbmdTaG9ydGN1dChlLnRhcmdldCBhcyBIVE1MQW5jaG9yRWxlbWVudCk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGlzRWRnZSkge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuY3JlYXRlKHtcbiAgICAgICAgICAgICAgICB1cmw6IGBlZGdlOi8vZXh0ZW5zaW9ucy9zaG9ydGN1dHNgLFxuICAgICAgICAgICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7XG4gICAgICAgICAgICB1cmw6IGBjaHJvbWU6Ly9leHRlbnNpb25zL2NvbmZpZ3VyZUNvbW1hbmRzI2NvbW1hbmQtJHtjaHJvbWUucnVudGltZS5pZH0tJHtwcm9wcy5jb21tYW5kTmFtZX1gLFxuICAgICAgICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblJlbmRlcihub2RlOiBIVE1MQW5jaG9yRWxlbWVudCkge1xuICAgICAgICBub2RlLnRleHRDb250ZW50ID0gc2hvcnRjdXRNZXNzYWdlO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxhXG4gICAgICAgICAgICBjbGFzcz17Y2xzfVxuICAgICAgICAgICAgaHJlZj1cIiNcIlxuICAgICAgICAgICAgb25jbGljaz17b25DbGlja31cbiAgICAgICAgICAgIG9uY3JlYXRlPXtvblJlbmRlcn1cbiAgICAgICAgPjwvYT5cbiAgICApO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIHRocm90dGxlPFQgZXh0ZW5kcyguLi5hcmdzOiBhbnlbXSkgPT4gYW55PihjYWxsYmFjazogVCk6IFQgJiB7Y2FuY2VsOiAoKSA9PiB2b2lkfSB7XG4gICAgbGV0IHBlbmRpbmcgPSBmYWxzZTtcbiAgICBsZXQgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGxhc3RBcmdzOiBhbnlbXTtcblxuICAgIGNvbnN0IHRocm90dGxlZDogVCA9ICgoLi4uYXJnczogYW55W10pID0+IHtcbiAgICAgICAgbGFzdEFyZ3MgPSBhcmdzO1xuICAgICAgICBpZiAoZnJhbWVJZCkge1xuICAgICAgICAgICAgcGVuZGluZyA9IHRydWU7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjYWxsYmFjayguLi5sYXN0QXJncyk7XG4gICAgICAgICAgICBmcmFtZUlkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHtcbiAgICAgICAgICAgICAgICBmcmFtZUlkID0gbnVsbDtcbiAgICAgICAgICAgICAgICBpZiAocGVuZGluZykge1xuICAgICAgICAgICAgICAgICAgICBjYWxsYmFjayguLi5sYXN0QXJncyk7XG4gICAgICAgICAgICAgICAgICAgIHBlbmRpbmcgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH0pIGFzIGFueTtcblxuICAgIGNvbnN0IGNhbmNlbCA9ICgpID0+IHtcbiAgICAgICAgLy8gVE9ETzogcmVzb2x2ZSBjYXN0IG9uY2UgdHlwZXMgYXJlIHVwZGF0ZWRcbiAgICAgICAgY2FuY2VsQW5pbWF0aW9uRnJhbWUoZnJhbWVJZCEpO1xuICAgICAgICBwZW5kaW5nID0gZmFsc2U7XG4gICAgICAgIGZyYW1lSWQgPSBudWxsO1xuICAgIH07XG5cbiAgICByZXR1cm4gT2JqZWN0LmFzc2lnbih0aHJvdHRsZWQsIHtjYW5jZWx9KTtcbn1cblxudHlwZSBUYXNrID0gKCkgPT4gdm9pZDtcblxuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcblxuaW50ZXJmYWNlIEFzeW5jVGFza1F1ZXVlIHtcbiAgICBhZGQ6ICh0YXNrOiBUYXNrKSA9PiB2b2lkO1xuICAgIGNhbmNlbDogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUFzeW5jVGFza3NRdWV1ZSgpOiBBc3luY1Rhc2tRdWV1ZSB7XG4gICAgY29uc3QgdGFza3M6IFRhc2tbXSA9IFtdO1xuICAgIGxldCBmcmFtZUlkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcblxuICAgIGZ1bmN0aW9uIHJ1blRhc2tzKCkge1xuICAgICAgICBsZXQgdGFzazogVGFzayB8IHVuZGVmaW5lZDtcbiAgICAgICAgd2hpbGUgKCh0YXNrID0gdGFza3Muc2hpZnQoKSkpIHtcbiAgICAgICAgICAgIHRhc2soKTtcbiAgICAgICAgfVxuICAgICAgICBmcmFtZUlkID0gbnVsbDtcbiAgICAgICAgaWYgKF9fVEVTVF9fKSB7XG4gICAgICAgICAgICBkb2N1bWVudC5kaXNwYXRjaEV2ZW50KG5ldyBDdXN0b21FdmVudCgnX19kYXJrcmVhZGVyX190ZXN0X19hc3luY1F1ZXVlQ29tcGxldGUnKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBhZGQodGFzazogVGFzaykge1xuICAgICAgICB0YXNrcy5wdXNoKHRhc2spO1xuICAgICAgICBpZiAoIWZyYW1lSWQpIHtcbiAgICAgICAgICAgIGZyYW1lSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUocnVuVGFza3MpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY2FuY2VsKCkge1xuICAgICAgICB0YXNrcy5zcGxpY2UoMCk7XG4gICAgICAgIC8vIFRPRE86IHJlc29sdmUgY2FzdCBvbmNlIHR5cGVzIGFyZSB1cGRhdGVkXG4gICAgICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKGZyYW1lSWQhKTtcbiAgICAgICAgZnJhbWVJZCA9IG51bGw7XG4gICAgfVxuXG4gICAgcmV0dXJuIHthZGQsIGNhbmNlbH07XG59XG5cbmNvbnN0IGRlbGF5VG9rZW5zID0gbmV3IFNldDxzeW1ib2w+O1xuXG5leHBvcnQgZnVuY3Rpb24gcmVxdWVzdEFuaW1hdGlvbkZyYW1lT25jZSh0b2tlbjogc3ltYm9sLCBjYWxsYmFjazogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIGlmIChkZWxheVRva2Vucy5oYXModG9rZW4pKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZGVsYXlUb2tlbnMuYWRkKHRva2VuKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4ge1xuICAgICAgICBkZWxheVRva2Vucy5kZWxldGUodG9rZW4pO1xuICAgICAgICBjYWxsYmFjaygpO1xuICAgIH0pO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQge3NjYWxlLCBjbGFtcH0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbWF0aCc7XG5pbXBvcnQge3Rocm90dGxlfSBmcm9tICcuLi8uLi8uLi91dGlscy90aHJvdHRsZSc7XG5cbmludGVyZmFjZSBTbGlkZXJQcm9wcyB7XG4gICAgdmFsdWU6IG51bWJlcjtcbiAgICBtaW46IG51bWJlcjtcbiAgICBtYXg6IG51bWJlcjtcbiAgICBzdGVwOiBudW1iZXI7XG4gICAgZm9ybWF0VmFsdWU6ICh2YWx1ZTogbnVtYmVyKSA9PiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogbnVtYmVyKSA9PiB2b2lkO1xuICAgIG9uUHJldmlldz86ICh2YWx1ZTogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgU2xpZGVyU3RvcmUge1xuICAgIGlzQWN0aXZlOiBib29sZWFuO1xuICAgIGFjdGl2ZVZhbHVlOiBudW1iZXIgfCBudWxsO1xuICAgIGFjdGl2ZVByb3BzOiBTbGlkZXJQcm9wcztcbiAgICB0cmFja05vZGU6IEhUTUxFbGVtZW50O1xuICAgIHRodW1iTm9kZTogSFRNTEVsZW1lbnQ7XG4gICAgd2hlZWxUaW1lb3V0SWQ6IG51bWJlcjtcbiAgICB3aGVlbFZhbHVlOiBudW1iZXIgfCBudWxsO1xufVxuXG5mdW5jdGlvbiBzdGlja1RvU3RlcCh4OiBudW1iZXIsIHN0ZXA6IG51bWJlcikge1xuICAgIGNvbnN0IHMgPSBNYXRoLnJvdW5kKHggLyBzdGVwKSAqIHN0ZXA7XG4gICAgY29uc3QgZXhwID0gTWF0aC5mbG9vcihNYXRoLmxvZzEwKHN0ZXApKTtcbiAgICBpZiAoZXhwID49IDApIHtcbiAgICAgICAgY29uc3QgbSA9IDEwICoqIGV4cDtcbiAgICAgICAgcmV0dXJuIE1hdGgucm91bmQocyAvIG0pICogbTtcbiAgICB9XG4gICAgY29uc3QgbSA9IDEwICoqIC1leHA7XG4gICAgcmV0dXJuIE1hdGgucm91bmQocyAqIG0pIC8gbTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2xpZGVyKHByb3BzOiBTbGlkZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmU6IFNsaWRlclN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIHN0b3JlLmFjdGl2ZVByb3BzID0gcHJvcHM7XG5cbiAgICBmdW5jdGlvbiBvblJvb3RDcmVhdGUocm9vdE5vZGU6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHJvb3ROb2RlLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBvblBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICByb290Tm9kZS5hZGRFdmVudExpc3RlbmVyKCd3aGVlbCcsIG9uV2hlZWwsIHtwYXNzaXZlOiBmYWxzZX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNhdmVUcmFja05vZGUoZWw6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHN0b3JlLnRyYWNrTm9kZSA9IGVsO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGdldFRyYWNrTm9kZSgpIHtcbiAgICAgICAgcmV0dXJuIHN0b3JlLnRyYWNrTm9kZSBhcyBIVE1MRWxlbWVudDtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzYXZlVGh1bWJOb2RlKGVsOiBIVE1MRWxlbWVudCkge1xuICAgICAgICBzdG9yZS50aHVtYk5vZGUgPSBlbDtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnZXRUaHVtYk5vZGUoKSB7XG4gICAgICAgIHJldHVybiBzdG9yZS50aHVtYk5vZGUgYXMgSFRNTEVsZW1lbnQ7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25Qb2ludGVyRG93bihzdGFydEV2dDogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzQWN0aXZlKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCB7XG4gICAgICAgICAgICBnZXRDbGllbnRYLFxuICAgICAgICAgICAgcG9pbnRlck1vdmVFdmVudCxcbiAgICAgICAgICAgIHBvaW50ZXJVcEV2ZW50LFxuICAgICAgICB9ID0gKCgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGlzVG91Y2hFdmVudCA9XG4gICAgICAgICAgICAgICAgdHlwZW9mIFRvdWNoRXZlbnQgIT09ICd1bmRlZmluZWQnICYmXG4gICAgICAgICAgICAgICAgc3RhcnRFdnQgaW5zdGFuY2VvZiBUb3VjaEV2ZW50O1xuICAgICAgICAgICAgY29uc3QgdG91Y2hJZCA9IGlzVG91Y2hFdmVudFxuICAgICAgICAgICAgICAgID8gKHN0YXJ0RXZ0IGFzIFRvdWNoRXZlbnQpLmNoYW5nZWRUb3VjaGVzWzBdLmlkZW50aWZpZXJcbiAgICAgICAgICAgICAgICA6IG51bGw7XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIGdldFRvdWNoKGU6IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBmaW5kID0gKHRvdWNoZXM6IFRvdWNoTGlzdCkgPT4gQXJyYXkuZnJvbSh0b3VjaGVzKS5maW5kKCh0KSA9PiB0LmlkZW50aWZpZXIgPT09IHRvdWNoSWQpITtcbiAgICAgICAgICAgICAgICByZXR1cm4gZmluZChlLmNoYW5nZWRUb3VjaGVzKSB8fCBmaW5kKGUudG91Y2hlcyk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIGdldENsaWVudFgoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBjb25zdCB7Y2xpZW50WH0gPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgICAgICAgICAgICAgPyBnZXRUb3VjaChlIGFzIFRvdWNoRXZlbnQpXG4gICAgICAgICAgICAgICAgICAgIDogZSBhcyBNb3VzZUV2ZW50O1xuICAgICAgICAgICAgICAgIHJldHVybiBjbGllbnRYO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBjb25zdCBwb2ludGVyTW92ZUV2ZW50ID0gaXNUb3VjaEV2ZW50ID8gJ3RvdWNobW92ZScgOiAnbW91c2Vtb3ZlJztcbiAgICAgICAgICAgIGNvbnN0IHBvaW50ZXJVcEV2ZW50ID0gaXNUb3VjaEV2ZW50ID8gJ3RvdWNoZW5kJyA6ICdtb3VzZXVwJztcblxuICAgICAgICAgICAgcmV0dXJuIHtnZXRDbGllbnRYLCBwb2ludGVyTW92ZUV2ZW50LCBwb2ludGVyVXBFdmVudH07XG4gICAgICAgIH0pKCk7XG5cbiAgICAgICAgY29uc3QgZHggPSAoKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgdGh1bWJSZWN0ID0gZ2V0VGh1bWJOb2RlKCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgICAgICBjb25zdCBzdGFydENsaWVudFggPSBnZXRDbGllbnRYKHN0YXJ0RXZ0KTtcbiAgICAgICAgICAgIGNvbnN0IGlzVGh1bWJQcmVzc2VkID0gc3RhcnRDbGllbnRYID49IHRodW1iUmVjdC5sZWZ0ICYmIHN0YXJ0Q2xpZW50WCA8PSB0aHVtYlJlY3QucmlnaHQ7XG4gICAgICAgICAgICByZXR1cm4gaXNUaHVtYlByZXNzZWQgPyAodGh1bWJSZWN0LmxlZnQgKyB0aHVtYlJlY3Qud2lkdGggLyAyIC0gc3RhcnRDbGllbnRYKSA6IDA7XG4gICAgICAgIH0pKCk7XG5cbiAgICAgICAgZnVuY3Rpb24gZ2V0RXZlbnRWYWx1ZShlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkge1xuICAgICAgICAgICAgY29uc3Qge21pbiwgbWF4fSA9IHN0b3JlLmFjdGl2ZVByb3BzO1xuICAgICAgICAgICAgY29uc3QgY2xpZW50WCA9IGdldENsaWVudFgoZSk7XG4gICAgICAgICAgICBjb25zdCByZWN0ID0gZ2V0VHJhY2tOb2RlKCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgICAgICBjb25zdCBzY2FsZWQgPSBzY2FsZShjbGllbnRYICsgZHgsIHJlY3QubGVmdCwgcmVjdC5yaWdodCwgbWluLCBtYXgpO1xuICAgICAgICAgICAgY29uc3QgY2xhbXBlZCA9IGNsYW1wKHNjYWxlZCwgbWluLCBtYXgpO1xuICAgICAgICAgICAgcmV0dXJuIGNsYW1wZWQ7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJNb3ZlKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSB7XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IGdldEV2ZW50VmFsdWUoZSk7XG4gICAgICAgICAgICBzdG9yZS5hY3RpdmVWYWx1ZSA9IHZhbHVlO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgICAgIGNvbnN0IHtvblByZXZpZXd9ID0gc3RvcmUuYWN0aXZlUHJvcHM7XG4gICAgICAgICAgICBvblByZXZpZXc/Lih2YWx1ZSk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkge1xuICAgICAgICAgICAgdW5zdWJzY3JpYmUoKTtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlID0gZ2V0RXZlbnRWYWx1ZShlKTtcbiAgICAgICAgICAgIHN0b3JlLmlzQWN0aXZlID0gZmFsc2U7XG4gICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZVZhbHVlID0gbnVsbDtcblxuICAgICAgICAgICAgY29uc3Qge29uQ2hhbmdlLCBzdGVwfSA9IHN0b3JlLmFjdGl2ZVByb3BzO1xuICAgICAgICAgICAgb25DaGFuZ2Uoc3RpY2tUb1N0ZXAodmFsdWUsIHN0ZXApKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIG9uS2V5UHJlc3MoZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRXNjYXBlJykge1xuICAgICAgICAgICAgICAgIHVuc3Vic2NyaWJlKCk7XG4gICAgICAgICAgICAgICAgc3RvcmUuaXNBY3RpdmUgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVWYWx1ZSA9IG51bGw7XG4gICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBzdWJzY3JpYmUoKSB7XG4gICAgICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXByZXNzJywgb25LZXlQcmVzcywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIHVuc3Vic2NyaWJlKCkge1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSk7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcihwb2ludGVyVXBFdmVudCwgb25Qb2ludGVyVXApO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleXByZXNzJywgb25LZXlQcmVzcyk7XG4gICAgICAgIH1cblxuICAgICAgICBzdWJzY3JpYmUoKTtcbiAgICAgICAgc3RvcmUuaXNBY3RpdmUgPSB0cnVlO1xuICAgICAgICBzdG9yZS5hY3RpdmVWYWx1ZSA9IGdldEV2ZW50VmFsdWUoc3RhcnRFdnQpO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnZXRWYWx1ZSgpIHtcbiAgICAgICAgcmV0dXJuIHN0b3JlLmFjdGl2ZVZhbHVlID09IG51bGwgPyBwcm9wcy52YWx1ZSA6IHN0b3JlLmFjdGl2ZVZhbHVlO1xuICAgIH1cblxuICAgIGNvbnN0IHBlcmNlbnQgPSBzY2FsZShnZXRWYWx1ZSgpLCBwcm9wcy5taW4sIHByb3BzLm1heCwgMCwgMTAwKTtcbiAgICBjb25zdCB0aHVtYlBvc2l0aW9uU3R5bGVWYWx1ZSA9IGAke3BlcmNlbnR9JWA7XG4gICAgY29uc3Qgc2hvdWxkRmxpcFRleHQgPSBwZXJjZW50ID4gNzU7XG4gICAgY29uc3QgZm9ybWF0dGVkVmFsdWUgPSBwcm9wcy5mb3JtYXRWYWx1ZShcbiAgICAgICAgc3RpY2tUb1N0ZXAoZ2V0VmFsdWUoKSwgcHJvcHMuc3RlcClcbiAgICApO1xuXG4gICAgZnVuY3Rpb24gc2NhbGVXaGVlbERlbHRhKGRlbHRhOiBudW1iZXIpIHtcbiAgICAgICAgcmV0dXJuIHNjYWxlKGRlbHRhLCAwLCAtMTAwMCwgMCwgcHJvcHMubWF4IC0gcHJvcHMubWluKTtcbiAgICB9XG5cbiAgICBjb25zdCByZWZyZXNoT25XaGVlbCA9IHRocm90dGxlKCgpID0+IHtcbiAgICAgICAgc3RvcmUuYWN0aXZlVmFsdWUgPSBzdGlja1RvU3RlcChzdG9yZS53aGVlbFZhbHVlISwgcHJvcHMuc3RlcCk7XG4gICAgICAgIHN0b3JlLndoZWVsVGltZW91dElkID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgICBpZiAoc3RvcmUuYWN0aXZlVmFsdWUgIT0gbnVsbCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IHtvbkNoYW5nZX0gPSBzdG9yZS5hY3RpdmVQcm9wcztcbiAgICAgICAgICAgICAgICBvbkNoYW5nZShzdG9yZS5hY3RpdmVWYWx1ZSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBzdG9yZS5pc0FjdGl2ZSA9IGZhbHNlO1xuICAgICAgICAgICAgc3RvcmUuYWN0aXZlVmFsdWUgPSBudWxsO1xuICAgICAgICAgICAgc3RvcmUud2hlZWxWYWx1ZSA9IG51bGw7XG4gICAgICAgIH0sIDQwMCk7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH0pO1xuXG4gICAgZnVuY3Rpb24gb25XaGVlbChldmVudDogV2hlZWxFdmVudCkge1xuICAgICAgICBpZiAoc3RvcmUud2hlZWxWYWx1ZSA9PSBudWxsKSB7XG4gICAgICAgICAgICBzdG9yZS53aGVlbFZhbHVlID0gZ2V0VmFsdWUoKTtcbiAgICAgICAgfVxuICAgICAgICBzdG9yZS5pc0FjdGl2ZSA9IHRydWU7XG4gICAgICAgIGNsZWFyVGltZW91dChzdG9yZS53aGVlbFRpbWVvdXRJZCk7XG4gICAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIGNvbnN0IGFjY3VtdWxhdGVkVmFsdWUgPSBzdG9yZS53aGVlbFZhbHVlICsgc2NhbGVXaGVlbERlbHRhKGV2ZW50LmRlbHRhWSk7XG4gICAgICAgIHN0b3JlLndoZWVsVmFsdWUgPSBjbGFtcChhY2N1bXVsYXRlZFZhbHVlLCBwcm9wcy5taW4sIHByb3BzLm1heCk7XG4gICAgICAgIHJlZnJlc2hPbldoZWVsKCk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7J3NsaWRlcic6IHRydWUsICdzbGlkZXItLWFjdGl2ZSc6IHN0b3JlLmlzQWN0aXZlfX1cbiAgICAgICAgICAgIG9uY3JlYXRlPXtvblJvb3RDcmVhdGV9XG4gICAgICAgICAgICBvbm1vdXNlZG93bj17b25Qb2ludGVyRG93bn1cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz1cInNsaWRlcl9fdHJhY2tcIlxuICAgICAgICAgICAgICAgIG9uY3JlYXRlPXtzYXZlVHJhY2tOb2RlfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwic2xpZGVyX190cmFja19fZmlsbFwiXG4gICAgICAgICAgICAgICAgICAgIHN0eWxlPXt7d2lkdGg6IHRodW1iUG9zaXRpb25TdHlsZVZhbHVlfX1cbiAgICAgICAgICAgICAgICA+PC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJzbGlkZXJfX3RodW1iLXdyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNsaWRlcl9fdGh1bWJcIlxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZVRodW1iTm9kZX1cbiAgICAgICAgICAgICAgICAgICAgc3R5bGU9e3tsZWZ0OiB0aHVtYlBvc2l0aW9uU3R5bGVWYWx1ZX19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnc2xpZGVyX190aHVtYl9fdmFsdWUnOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdzbGlkZXJfX3RodW1iX192YWx1ZS0tZmxpcCc6IHNob3VsZEZsaXBUZXh0LFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICAgICAge2Zvcm1hdHRlZFZhbHVlfVxuICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJzbGlkZXJfX3ZhbHVlXCI+XG4gICAgICAgICAgICAgICAge2Zvcm1hdHRlZFZhbHVlfVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBUYWJQcm9wcyB7XG4gICAgaXNBY3RpdmU6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRhYih7aXNBY3RpdmV9OiBUYWJQcm9wcywgLi4uY2hpbGRyZW46IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIGNvbnN0IHRhYkNscyA9IHtcbiAgICAgICAgJ3RhYi1wYW5lbF9fdGFiJzogdHJ1ZSxcbiAgICAgICAgJ3RhYi1wYW5lbF9fdGFiLS1hY3RpdmUnOiBpc0FjdGl2ZSxcbiAgICB9O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz17dGFiQ2xzfT5cbiAgICAgICAgICAgIHtjaGlsZHJlbn1cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCBCdXR0b24gZnJvbSAnLi4vYnV0dG9uJztcblxuaW1wb3J0IFRhYiBmcm9tICcuL3RhYic7XG5cbmludGVyZmFjZSBUYWJQYW5lbFByb3BzIHtcbiAgICB0YWJzOiB7XG4gICAgICAgIFtuYW1lOiBzdHJpbmddOiBNYWxldmljLkNoaWxkO1xuICAgIH07XG4gICAgdGFiTGFiZWxzOiB7XG4gICAgICAgIFtuYW1lOiBzdHJpbmddOiBzdHJpbmc7XG4gICAgfTtcbiAgICBhY3RpdmVUYWI6IHN0cmluZztcbiAgICBvblN3aXRjaFRhYjogKG5hbWU6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGFiUGFuZWwocHJvcHM6IFRhYlBhbmVsUHJvcHMpIHtcbiAgICBjb25zdCB0YWJzTmFtZXMgPSBPYmplY3Qua2V5cyhwcm9wcy50YWJzKTtcblxuICAgIGZ1bmN0aW9uIGlzQWN0aXZlVGFiKG5hbWU6IHN0cmluZywgaW5kZXg6IG51bWJlcikge1xuICAgICAgICByZXR1cm4gKG5hbWUgPT0gbnVsbFxuICAgICAgICAgICAgPyBpbmRleCA9PT0gMFxuICAgICAgICAgICAgOiBuYW1lID09PSBwcm9wcy5hY3RpdmVUYWJcbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBidXR0b25zID0gdGFic05hbWVzLm1hcCgobmFtZSwgaSkgPT4ge1xuICAgICAgICBjb25zdCBidG5DbHMgPSB7XG4gICAgICAgICAgICAndGFiLXBhbmVsX19idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgJ3RhYi1wYW5lbF9fYnV0dG9uLS1hY3RpdmUnOiBpc0FjdGl2ZVRhYihuYW1lLCBpKSxcbiAgICAgICAgfTtcbiAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICBjbGFzcz17YnRuQ2xzfVxuICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHByb3BzLm9uU3dpdGNoVGFiKG5hbWUpfVxuICAgICAgICAgICAgPntwcm9wcy50YWJMYWJlbHNbbmFtZV19PC9CdXR0b24+XG4gICAgICAgICk7XG4gICAgfSk7XG5cbiAgICBjb25zdCB0YWJzID0gdGFic05hbWVzLm1hcCgobmFtZSwgaSkgPT4gKFxuICAgICAgICA8VGFiIGlzQWN0aXZlPXtpc0FjdGl2ZVRhYihuYW1lLCBpKX0+XG4gICAgICAgICAgICB7cHJvcHMudGFic1tuYW1lXX1cbiAgICAgICAgPC9UYWI+XG4gICAgKSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwidGFiLXBhbmVsXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwidGFiLXBhbmVsX19idXR0b25zXCI+XG4gICAgICAgICAgICAgICAge2J1dHRvbnN9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJ0YWItcGFuZWxfX3RhYnNcIj5cbiAgICAgICAgICAgICAgICB7dGFic31cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcbmltcG9ydCBWaXJ0dWFsU2Nyb2xsIGZyb20gJy4uL3ZpcnR1YWwtc2Nyb2xsJztcblxuaW50ZXJmYWNlIFRleHRMaXN0UHJvcHMge1xuICAgIHZhbHVlczogc3RyaW5nW107XG4gICAgcGxhY2Vob2xkZXI6IHN0cmluZztcbiAgICBpc0ZvY3VzZWQ/OiBib29sZWFuO1xuICAgIGNsYXNzPzogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAodmFsdWVzOiBzdHJpbmdbXSkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dExpc3QocHJvcHM6IFRleHRMaXN0UHJvcHMpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnRleHQuc3RvcmUuaW5kaWNlcyA9IGNvbnRleHQuc3RvcmUuaW5kaWNlcyB8fCBuZXcgV2Vha01hcCgpO1xuXG4gICAgZnVuY3Rpb24gb25UZXh0Q2hhbmdlKGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSB7XG4gICAgICAgIGNvbnN0IGluZGV4ID0gY29udGV4dC5zdG9yZS5pbmRpY2VzLmdldChlLnRhcmdldCk7XG4gICAgICAgIGNvbnN0IHZhbHVlcyA9IHByb3BzLnZhbHVlcy5zbGljZSgpO1xuICAgICAgICBjb25zdCB2YWx1ZSA9IGUudGFyZ2V0LnZhbHVlLnRyaW0oKTtcbiAgICAgICAgaWYgKHZhbHVlcy5pbmNsdWRlcyh2YWx1ZSkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmICghdmFsdWUpIHtcbiAgICAgICAgICAgIHZhbHVlcy5zcGxpY2UoaW5kZXgsIDEpO1xuICAgICAgICB9IGVsc2UgaWYgKGluZGV4ID09PSB2YWx1ZXMubGVuZ3RoKSB7XG4gICAgICAgICAgICB2YWx1ZXMucHVzaCh2YWx1ZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICB2YWx1ZXMuc3BsaWNlKGluZGV4LCAxLCB2YWx1ZSk7XG4gICAgICAgIH1cblxuICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZXMpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNyZWF0ZVRleHRCb3godGV4dDogc3RyaW5nLCBpbmRleDogbnVtYmVyKSB7XG4gICAgICAgIGNvbnN0IHNhdmVJbmRleCA9IChub2RlOiBFbGVtZW50KSA9PiBjb250ZXh0LnN0b3JlLmluZGljZXMuc2V0KG5vZGUsIGluZGV4KTtcbiAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJ0ZXh0LWxpc3RfX3RleHRib3hcIlxuICAgICAgICAgICAgICAgIHZhbHVlPXt0ZXh0fVxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtzYXZlSW5kZXh9XG4gICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9e3Byb3BzLnBsYWNlaG9sZGVyfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBsZXQgc2hvdWxkRm9jdXMgPSBmYWxzZTtcblxuICAgIGNvbnN0IG5vZGUgPSBjb250ZXh0Lm5vZGU7XG4gICAgY29uc3QgcHJldlByb3BzOiBUZXh0TGlzdFByb3BzIHwgbnVsbCA9IGNvbnRleHQucHJldiA/IGNvbnRleHQucHJldi5wcm9wcyA6IG51bGw7XG4gICAgaWYgKG5vZGUgJiYgcHJvcHMuaXNGb2N1c2VkICYmIChcbiAgICAgICAgIXByZXZQcm9wcyB8fFxuICAgICAgICAhcHJldlByb3BzLmlzRm9jdXNlZCB8fFxuICAgICAgICBwcmV2UHJvcHMudmFsdWVzLmxlbmd0aCA8IHByb3BzLnZhbHVlcy5sZW5ndGhcbiAgICApKSB7XG4gICAgICAgIGZvY3VzTGFzdE5vZGUoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBkaWRNb3VudChub2RlOiBFbGVtZW50KSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUubm9kZSA9IG5vZGU7XG4gICAgICAgIGlmIChwcm9wcy5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIGZvY3VzTGFzdE5vZGUoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGZvY3VzTGFzdE5vZGUoKSB7XG4gICAgICAgIGNvbnN0IG5vZGUgPSBjb250ZXh0LnN0b3JlLm5vZGUgYXMgRWxlbWVudDtcbiAgICAgICAgc2hvdWxkRm9jdXMgPSB0cnVlO1xuICAgICAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgaW5wdXRzID0gbm9kZS5xdWVyeVNlbGVjdG9yQWxsKCcudGV4dC1saXN0X190ZXh0Ym94Jyk7XG4gICAgICAgICAgICBjb25zdCBsYXN0ID0gaW5wdXRzLml0ZW0oaW5wdXRzLmxlbmd0aCAtIDEpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICBsYXN0LmZvY3VzKCk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxWaXJ0dWFsU2Nyb2xsXG4gICAgICAgICAgICByb290PXsoXG4gICAgICAgICAgICAgICAgPGRpdlxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17Wyd0ZXh0LWxpc3QnLCBwcm9wcy5jbGFzc119XG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXtvblRleHRDaGFuZ2V9XG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXtkaWRNb3VudH1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgKX1cbiAgICAgICAgICAgIGl0ZW1zPXtwcm9wcy52YWx1ZXNcbiAgICAgICAgICAgICAgICAubWFwKGNyZWF0ZVRleHRCb3gpXG4gICAgICAgICAgICAgICAgLmNvbmNhdChjcmVhdGVUZXh0Qm94KCcnLCBwcm9wcy52YWx1ZXMubGVuZ3RoKSl9XG4gICAgICAgICAgICBzY3JvbGxUb0luZGV4PXtzaG91bGRGb2N1cyA/IHByb3BzLnZhbHVlcy5sZW5ndGggOiAtMX1cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIHBhcnNlVGltZSgkdGltZTogc3RyaW5nKTogW251bWJlciwgbnVtYmVyXSB7XG4gICAgY29uc3QgcGFydHMgPSAkdGltZS5zcGxpdCgnOicpLnNsaWNlKDAsIDIpO1xuICAgIGNvbnN0IGxvd2VyY2FzZWQgPSAkdGltZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBpc0FNID0gbG93ZXJjYXNlZC5lbmRzV2l0aCgnYW0nKSB8fCBsb3dlcmNhc2VkLmVuZHNXaXRoKCdhLm0uJyk7XG4gICAgY29uc3QgaXNQTSA9IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ3BtJykgfHwgbG93ZXJjYXNlZC5lbmRzV2l0aCgncC5tLicpO1xuXG4gICAgbGV0IGhvdXJzID0gcGFydHMubGVuZ3RoID4gMCA/IHBhcnNlSW50KHBhcnRzWzBdKSA6IDA7XG4gICAgaWYgKGlzTmFOKGhvdXJzKSB8fCBob3VycyA+IDIzKSB7XG4gICAgICAgIGhvdXJzID0gMDtcbiAgICB9XG4gICAgaWYgKGlzQU0gJiYgaG91cnMgPT09IDEyKSB7XG4gICAgICAgIGhvdXJzID0gMDtcbiAgICB9XG4gICAgaWYgKGlzUE0gJiYgaG91cnMgPCAxMikge1xuICAgICAgICBob3VycyArPSAxMjtcbiAgICB9XG5cbiAgICBsZXQgbWludXRlcyA9IHBhcnRzLmxlbmd0aCA+IDEgPyBwYXJzZUludChwYXJ0c1sxXSkgOiAwO1xuICAgIGlmIChpc05hTihtaW51dGVzKSB8fCBtaW51dGVzID4gNTkpIHtcbiAgICAgICAgbWludXRlcyA9IDA7XG4gICAgfVxuXG4gICAgcmV0dXJuIFtob3VycywgbWludXRlc107XG59XG5cbmZ1bmN0aW9uIHBhcnNlMjRIVGltZSh0aW1lOiBzdHJpbmcpOiBudW1iZXJbXSB7XG4gICAgcmV0dXJuIHRpbWUuc3BsaXQoJzonKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbn1cblxuZnVuY3Rpb24gY29tcGFyZVRpbWUodGltZTE6IG51bWJlcltdLCB0aW1lMjogbnVtYmVyW10pOiAtMSB8IDAgfCAxIHtcbiAgICBpZiAodGltZTFbMF0gPT09IHRpbWUyWzBdICYmIHRpbWUxWzFdID09PSB0aW1lMlsxXSkge1xuICAgICAgICByZXR1cm4gMDtcbiAgICB9XG4gICAgaWYgKHRpbWUxWzBdIDwgdGltZTJbMF0gfHwgKHRpbWUxWzBdID09PSB0aW1lMlswXSAmJiB0aW1lMVsxXSA8IHRpbWUyWzFdKSkge1xuICAgICAgICByZXR1cm4gLTE7XG4gICAgfVxuICAgIHJldHVybiAxO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbmV4dFRpbWVJbnRlcnZhbCh0aW1lMDogc3RyaW5nLCB0aW1lMTogc3RyaW5nLCBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSk6IG51bWJlciB8IG51bGwge1xuICAgIGNvbnN0IGEgPSBwYXJzZTI0SFRpbWUodGltZTApO1xuICAgIGNvbnN0IGIgPSBwYXJzZTI0SFRpbWUodGltZTEpO1xuICAgIGNvbnN0IHQgPSBbZGF0ZS5nZXRIb3VycygpLCBkYXRlLmdldE1pbnV0ZXMoKV07XG5cbiAgICAvLyBFbnN1cmUgYSA8PSBiXG4gICAgaWYgKGNvbXBhcmVUaW1lKGEsIGIpID4gMCkge1xuICAgICAgICByZXR1cm4gbmV4dFRpbWVJbnRlcnZhbCh0aW1lMSwgdGltZTAsIGRhdGUpO1xuICAgIH1cblxuICAgIGlmIChjb21wYXJlVGltZShhLCBiKSA9PT0gMCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBpZiAoY29tcGFyZVRpbWUodCwgYSkgPCAwKSB7XG4gICAgICAgIC8vIHQgPCBhIDw9IGJcbiAgICAgICAgLy8gU2NoZWR1bGUgZm9yIHRvZGF0ZSBhdCB0aW1lIGFcbiAgICAgICAgZGF0ZS5zZXRIb3VycyhhWzBdKTtcbiAgICAgICAgZGF0ZS5zZXRNaW51dGVzKGFbMV0pO1xuICAgICAgICBkYXRlLnNldFNlY29uZHMoMCk7XG4gICAgICAgIGRhdGUuc2V0TWlsbGlzZWNvbmRzKDApO1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCk7XG4gICAgfVxuXG4gICAgaWYgKGNvbXBhcmVUaW1lKHQsIGIpIDwgMCkge1xuICAgICAgICAvLyBhIDw9IHQgPCBiXG4gICAgICAgIC8vIFNjaGVkdWxlIGZvciB0b2RheSBhdCB0aW1lIGJcbiAgICAgICAgZGF0ZS5zZXRIb3VycyhiWzBdKTtcbiAgICAgICAgZGF0ZS5zZXRNaW51dGVzKGJbMV0pO1xuICAgICAgICBkYXRlLnNldFNlY29uZHMoMCk7XG4gICAgICAgIGRhdGUuc2V0TWlsbGlzZWNvbmRzKDApO1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCk7XG4gICAgfVxuXG4gICAgLy8gYSA8PSBiIDw9IHRcbiAgICAvLyBTY2hlZHVsZSBmb3IgdG9tb3Jyb3cgYXQgdGltZSBhXG4gICAgcmV0dXJuIChuZXcgRGF0ZShkYXRlLmdldEZ1bGxZZWFyKCksIGRhdGUuZ2V0TW9udGgoKSwgZGF0ZS5nZXREYXRlKCkgKyAxLCBhWzBdLCBhWzFdKSkuZ2V0VGltZSgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNJblRpbWVJbnRlcnZhbExvY2FsKHRpbWUwOiBzdHJpbmcsIHRpbWUxOiBzdHJpbmcsIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpKTogYm9vbGVhbiB7XG4gICAgY29uc3QgYSA9IHBhcnNlMjRIVGltZSh0aW1lMCk7XG4gICAgY29uc3QgYiA9IHBhcnNlMjRIVGltZSh0aW1lMSk7XG4gICAgY29uc3QgdCA9IFtkYXRlLmdldEhvdXJzKCksIGRhdGUuZ2V0TWludXRlcygpXTtcbiAgICBpZiAoY29tcGFyZVRpbWUoYSwgYikgPiAwKSB7XG4gICAgICAgIHJldHVybiBjb21wYXJlVGltZShhLCB0KSA8PSAwIHx8IGNvbXBhcmVUaW1lKHQsIGIpIDwgMDtcbiAgICB9XG4gICAgcmV0dXJuIGNvbXBhcmVUaW1lKGEsIHQpIDw9IDAgJiYgY29tcGFyZVRpbWUodCwgYikgPCAwO1xufVxuXG5mdW5jdGlvbiBpc0luVGltZUludGVydmFsVVRDKHRpbWUwOiBudW1iZXIsIHRpbWUxOiBudW1iZXIsIHRpbWVzdGFtcDogbnVtYmVyKTogYm9vbGVhbiB7XG4gICAgaWYgKHRpbWUxIDwgdGltZTApIHtcbiAgICAgICAgcmV0dXJuIHRpbWVzdGFtcCA8PSB0aW1lMSB8fCB0aW1lMCA8PSB0aW1lc3RhbXA7XG4gICAgfVxuICAgIHJldHVybiB0aW1lMCA8IHRpbWVzdGFtcCAmJiB0aW1lc3RhbXAgPCB0aW1lMTtcbn1cblxuaW50ZXJmYWNlIER1cmF0aW9uIHtcbiAgICBkYXlzPzogbnVtYmVyO1xuICAgIGhvdXJzPzogbnVtYmVyO1xuICAgIG1pbnV0ZXM/OiBudW1iZXI7XG4gICAgc2Vjb25kcz86IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldER1cmF0aW9uKHRpbWU6IER1cmF0aW9uKTogbnVtYmVyIHtcbiAgICBsZXQgZHVyYXRpb24gPSAwO1xuICAgIGlmICh0aW1lLnNlY29uZHMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5zZWNvbmRzICogMTAwMDtcbiAgICB9XG4gICAgaWYgKHRpbWUubWludXRlcykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLm1pbnV0ZXMgKiA2MCAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLmhvdXJzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUuaG91cnMgKiA2MCAqIDYwICogMTAwMDtcbiAgICB9XG4gICAgaWYgKHRpbWUuZGF5cykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLmRheXMgKiAyNCAqIDYwICogNjAgKiAxMDAwO1xuICAgIH1cbiAgICByZXR1cm4gZHVyYXRpb247XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXREdXJhdGlvbkluTWludXRlcyh0aW1lOiBEdXJhdGlvbik6IG51bWJlciB7XG4gICAgcmV0dXJuIGdldER1cmF0aW9uKHRpbWUpIC8gMTAwMCAvIDYwO1xufVxuXG5mdW5jdGlvbiBnZXRTdW5zZXRTdW5yaXNlVVRDVGltZShcbiAgICBsYXRpdHVkZTogbnVtYmVyLFxuICAgIGxvbmdpdHVkZTogbnVtYmVyLFxuICAgIGRhdGU6IERhdGUsXG4pIHtcbiAgICBjb25zdCBkZWMzMSA9IERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgMCwgMCwgMCwgMCwgMCwgMCk7XG4gICAgY29uc3Qgb25lRGF5ID0gZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICBjb25zdCBkYXlPZlllYXIgPSBNYXRoLmZsb29yKChkYXRlLmdldFRpbWUoKSAtIGRlYzMxKSAvIG9uZURheSk7XG5cbiAgICBjb25zdCB6ZW5pdGggPSA5MC44MzMzMzMzMzMzMzMzMztcbiAgICBjb25zdCBEMlIgPSBNYXRoLlBJIC8gMTgwO1xuICAgIGNvbnN0IFIyRCA9IDE4MCAvIE1hdGguUEk7XG5cbiAgICAvLyBjb252ZXJ0IHRoZSBsb25naXR1ZGUgdG8gaG91ciB2YWx1ZSBhbmQgY2FsY3VsYXRlIGFuIGFwcHJveGltYXRlIHRpbWVcbiAgICBjb25zdCBsbkhvdXIgPSBsb25naXR1ZGUgLyAxNTtcblxuICAgIGZ1bmN0aW9uIGdldFRpbWUoaXNTdW5yaXNlOiBib29sZWFuKSB7XG4gICAgICAgIGNvbnN0IHQgPSBkYXlPZlllYXIgKyAoKChpc1N1bnJpc2UgPyA2IDogMTgpIC0gbG5Ib3VyKSAvIDI0KTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIG1lYW4gYW5vbWFseVxuICAgICAgICBjb25zdCBNID0gKDAuOTg1NiAqIHQpIC0gMy4yODk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyB0cnVlIGxvbmdpdHVkZVxuICAgICAgICBsZXQgTCA9IE0gKyAoMS45MTYgKiBNYXRoLnNpbihNICogRDJSKSkgKyAoMC4wMjAgKiBNYXRoLnNpbigyICogTSAqIEQyUikpICsgMjgyLjYzNDtcbiAgICAgICAgaWYgKEwgPiAzNjApIHtcbiAgICAgICAgICAgIEwgLT0gMzYwO1xuICAgICAgICB9IGVsc2UgaWYgKEwgPCAwKSB7XG4gICAgICAgICAgICBMICs9IDM2MDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgcmlnaHQgYXNjZW5zaW9uXG4gICAgICAgIGxldCBSQSA9IFIyRCAqIE1hdGguYXRhbigwLjkxNzY0ICogTWF0aC50YW4oTCAqIEQyUikpO1xuICAgICAgICBpZiAoUkEgPiAzNjApIHtcbiAgICAgICAgICAgIFJBIC09IDM2MDtcbiAgICAgICAgfSBlbHNlIGlmIChSQSA8IDApIHtcbiAgICAgICAgICAgIFJBICs9IDM2MDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIHJpZ2h0IGFzY2Vuc2lvbiB2YWx1ZSBuZWVkcyB0byBiZSBpbiB0aGUgc2FtZSBxdWFcbiAgICAgICAgY29uc3QgTHF1YWRyYW50ID0gKE1hdGguZmxvb3IoTCAvICg5MCkpKSAqIDkwO1xuICAgICAgICBjb25zdCBSQXF1YWRyYW50ID0gKE1hdGguZmxvb3IoUkEgLyA5MCkpICogOTA7XG4gICAgICAgIFJBICs9IChMcXVhZHJhbnQgLSBSQXF1YWRyYW50KTtcblxuICAgICAgICAvLyByaWdodCBhc2NlbnNpb24gdmFsdWUgbmVlZHMgdG8gYmUgY29udmVydGVkIGludG8gaG91cnNcbiAgICAgICAgUkEgLz0gMTU7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBkZWNsaW5hdGlvblxuICAgICAgICBjb25zdCBzaW5EZWMgPSAwLjM5NzgyICogTWF0aC5zaW4oTCAqIEQyUik7XG4gICAgICAgIGNvbnN0IGNvc0RlYyA9IE1hdGguY29zKE1hdGguYXNpbihzaW5EZWMpKTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIGxvY2FsIGhvdXIgYW5nbGVcbiAgICAgICAgY29uc3QgY29zSCA9IChNYXRoLmNvcyh6ZW5pdGggKiBEMlIpIC0gKHNpbkRlYyAqIE1hdGguc2luKGxhdGl0dWRlICogRDJSKSkpIC8gKGNvc0RlYyAqIE1hdGguY29zKGxhdGl0dWRlICogRDJSKSk7XG4gICAgICAgIGlmIChjb3NIID4gMSkge1xuICAgICAgICAgICAgLy8gYWx3YXlzIG5pZ2h0XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IHRydWUsXG4gICAgICAgICAgICAgICAgdGltZTogMCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH0gZWxzZSBpZiAoY29zSCA8IC0xKSB7XG4gICAgICAgICAgICAvLyBhbHdheXMgZGF5XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIGFsd2F5c0RheTogdHJ1ZSxcbiAgICAgICAgICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgICAgICAgICAgdGltZTogMCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBIID0gKGlzU3VucmlzZSA/ICgzNjAgLSBSMkQgKiBNYXRoLmFjb3MoY29zSCkpIDogKFIyRCAqIE1hdGguYWNvcyhjb3NIKSkpIC8gMTU7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIGxvY2FsIG1lYW4gdGltZSBvZiByaXNpbmcvc2V0dGluZ1xuICAgICAgICBjb25zdCBUID0gSCArIFJBIC0gKDAuMDY1NzEgKiB0KSAtIDYuNjIyO1xuXG4gICAgICAgIC8vIGFkanVzdCBiYWNrIHRvIFVUQ1xuICAgICAgICBsZXQgVVQgPSBUIC0gbG5Ib3VyO1xuICAgICAgICBpZiAoVVQgPiAyNCkge1xuICAgICAgICAgICAgVVQgLT0gMjQ7XG4gICAgICAgIH0gZWxzZSBpZiAoVVQgPCAwKSB7XG4gICAgICAgICAgICBVVCArPSAyNDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGNvbnZlcnQgdG8gbWlsbGlzZWNvbmRzXG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgdGltZTogTWF0aC5yb3VuZChVVCAqIGdldER1cmF0aW9uKHtob3VyczogMX0pKSxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBjb25zdCBzdW5yaXNlVGltZSA9IGdldFRpbWUodHJ1ZSk7XG4gICAgY29uc3Qgc3Vuc2V0VGltZSA9IGdldFRpbWUoZmFsc2UpO1xuXG4gICAgaWYgKHN1bnJpc2VUaW1lLmFsd2F5c0RheSB8fCBzdW5zZXRUaW1lLmFsd2F5c0RheSkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiB0cnVlLFxuICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgc3VucmlzZVRpbWU6IDAsXG4gICAgICAgICAgICBzdW5zZXRUaW1lOiAwLFxuICAgICAgICB9O1xuICAgIH0gZWxzZSBpZiAoc3VucmlzZVRpbWUuYWx3YXlzTmlnaHQgfHwgc3Vuc2V0VGltZS5hbHdheXNOaWdodCkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiB0cnVlLFxuICAgICAgICAgICAgc3VucmlzZVRpbWU6IDAsXG4gICAgICAgICAgICBzdW5zZXRUaW1lOiAwLFxuICAgICAgICB9O1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgc3VucmlzZVRpbWU6IHN1bnJpc2VUaW1lLnRpbWUsXG4gICAgICAgIHN1bnNldFRpbWU6IHN1bnNldFRpbWUudGltZSxcbiAgICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNOaWdodEF0TG9jYXRpb24oXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSxcbik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHRpbWUgPSBnZXRTdW5zZXRTdW5yaXNlVVRDVGltZShsYXRpdHVkZSwgbG9uZ2l0dWRlLCBkYXRlKTtcblxuICAgIGlmICh0aW1lLmFsd2F5c0RheSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBlbHNlIGlmICh0aW1lLmFsd2F5c05pZ2h0KSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGNvbnN0IHN1bnJpc2VUaW1lID0gdGltZS5zdW5yaXNlVGltZTtcbiAgICBjb25zdCBzdW5zZXRUaW1lID0gdGltZS5zdW5zZXRUaW1lO1xuICAgIGNvbnN0IGN1cnJlbnRUaW1lID0gKFxuICAgICAgICBkYXRlLmdldFVUQ0hvdXJzKCkgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWludXRlcygpICogZ2V0RHVyYXRpb24oe21pbnV0ZXM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDU2Vjb25kcygpICogZ2V0RHVyYXRpb24oe3NlY29uZHM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWlsbGlzZWNvbmRzKClcbiAgICApO1xuXG4gICAgcmV0dXJuIGlzSW5UaW1lSW50ZXJ2YWxVVEMoc3Vuc2V0VGltZSwgc3VucmlzZVRpbWUsIGN1cnJlbnRUaW1lKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5leHRUaW1lQ2hhbmdlQXRMb2NhdGlvbihcbiAgICBsYXRpdHVkZTogbnVtYmVyLFxuICAgIGxvbmdpdHVkZTogbnVtYmVyLFxuICAgIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpLFxuKTogbnVtYmVyIHtcbiAgICBjb25zdCB0aW1lID0gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUobGF0aXR1ZGUsIGxvbmdpdHVkZSwgZGF0ZSk7XG5cbiAgICBpZiAodGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpICsgZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICB9IGVsc2UgaWYgKHRpbWUuYWx3YXlzTmlnaHQpIHtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpICsgZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICB9XG5cbiAgICBjb25zdCBbZmlyc3RUaW1lT25EYXksIGxhc3RUaW1lT25EYXldID0gdGltZS5zdW5yaXNlVGltZSA8IHRpbWUuc3Vuc2V0VGltZSA/IFt0aW1lLnN1bnJpc2VUaW1lLCB0aW1lLnN1bnNldFRpbWVdIDogW3RpbWUuc3Vuc2V0VGltZSwgdGltZS5zdW5yaXNlVGltZV07XG4gICAgY29uc3QgY3VycmVudFRpbWUgPSAoXG4gICAgICAgIGRhdGUuZ2V0VVRDSG91cnMoKSAqIGdldER1cmF0aW9uKHtob3VyczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaW51dGVzKCkgKiBnZXREdXJhdGlvbih7bWludXRlczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENTZWNvbmRzKCkgKiBnZXREdXJhdGlvbih7c2Vjb25kczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaWxsaXNlY29uZHMoKVxuICAgICk7XG5cbiAgICBpZiAoY3VycmVudFRpbWUgPD0gZmlyc3RUaW1lT25EYXkhKSB7XG4gICAgICAgIC8vIFRpbWVsaW5lOlxuICAgICAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAgICAgLy8gIF5cbiAgICAgICAgLy8gQ3VycmVudCB0aW1lXG4gICAgICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCksIDAsIDAsIDAsIGZpcnN0VGltZU9uRGF5KTtcbiAgICB9XG4gICAgaWYgKGN1cnJlbnRUaW1lIDw9IGxhc3RUaW1lT25EYXkhKSB7XG4gICAgICAgIC8vIFRpbWVsaW5lOlxuICAgICAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAgICAgLy8gICAgICAgICAgICAgICAgICAgICAgXlxuICAgICAgICAvLyAgICAgICAgICAgICAgICAgQ3VycmVudCB0aW1lXG4gICAgICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCksIDAsIDAsIDAsIGxhc3RUaW1lT25EYXkpO1xuICAgIH1cbiAgICAvLyBUaW1lbGluZTpcbiAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAvLyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgXlxuICAgIC8vICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgQ3VycmVudCB0aW1lXG4gICAgcmV0dXJuIERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgZGF0ZS5nZXRVVENNb250aCgpLCBkYXRlLmdldFVUQ0RhdGUoKSArIDEsIDAsIDAsIDAsIGZpcnN0VGltZU9uRGF5KTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7cGFyc2VUaW1lfSBmcm9tICcuLi8uLi8uLi91dGlscy90aW1lJztcbmltcG9ydCBUZXh0Qm94IGZyb20gJy4uL3RleHRib3gnO1xuXG5pbnRlcmZhY2UgVGltZVBpY2tlclByb3BzIHtcbiAgICBzdGFydFRpbWU6IHN0cmluZztcbiAgICBlbmRUaW1lOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChbc3RhcnQsIGVuZF06IFtzdHJpbmcsIHN0cmluZ10pID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIHRvTG9uZzI0SFRpbWUoJHRpbWU6IHN0cmluZykge1xuICAgIGNvbnN0IFtob3VycywgbWludXRlc10gPSBwYXJzZVRpbWUoJHRpbWUpO1xuICAgIGNvbnN0IGhoID0gYCR7aG91cnMgPCAxMCA/ICcwJyA6ICcnfSR7aG91cnN9YDtcbiAgICBjb25zdCBtbSA9IGAke21pbnV0ZXMgPCAxMCA/ICcwJyA6ICcnfSR7bWludXRlc31gO1xuICAgIHJldHVybiBgJHtoaH06JHttbX1gO1xufVxuXG5mdW5jdGlvbiB0bzI0SFRpbWUoJHRpbWU6IHN0cmluZykge1xuICAgIGNvbnN0IFtob3VycywgbWludXRlc10gPSBwYXJzZVRpbWUoJHRpbWUpO1xuICAgIGNvbnN0IG1tID0gYCR7bWludXRlcyA8IDEwID8gJzAnIDogJyd9JHttaW51dGVzfWA7XG4gICAgcmV0dXJuIGAke2hvdXJzfToke21tfWA7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRpbWVSYW5nZVBpY2tlcihwcm9wczogVGltZVBpY2tlclByb3BzKSB7XG4gICAgZnVuY3Rpb24gb25TdGFydFRpbWVDaGFuZ2UoJHN0YXJ0VGltZTogc3RyaW5nKSB7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKFt0bzI0SFRpbWUoJHN0YXJ0VGltZSksIHByb3BzLmVuZFRpbWVdKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkVuZFRpbWVDaGFuZ2UoJGVuZFRpbWU6IHN0cmluZykge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShbcHJvcHMuc3RhcnRUaW1lLCB0bzI0SFRpbWUoJGVuZFRpbWUpXSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0U3RhcnRUaW1lKG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS52YWx1ZSA9IHRvTG9uZzI0SFRpbWUocHJvcHMuc3RhcnRUaW1lKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzZXRFbmRUaW1lKG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS52YWx1ZSA9IHRvTG9uZzI0SFRpbWUocHJvcHMuZW5kVGltZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlclwiPlxuICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICBjbGFzcz1cInRpbWUtcmFuZ2UtcGlja2VyX19pbnB1dCB0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQtLXN0YXJ0XCJcbiAgICAgICAgICAgICAgICB0eXBlPVwidGltZVwiXG4gICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCIxODowMFwiXG4gICAgICAgICAgICAgICAgb25yZW5kZXI9e3NldFN0YXJ0VGltZX1cbiAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGUpID0+IG9uU3RhcnRUaW1lQ2hhbmdlKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSl9XG4gICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICBpbnB1dC5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBvblN0YXJ0VGltZUNoYW5nZShpbnB1dC52YWx1ZSk7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9fVxuXG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICBjbGFzcz1cInRpbWUtcmFuZ2UtcGlja2VyX19pbnB1dCB0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQtLWVuZFwiXG4gICAgICAgICAgICAgICAgdHlwZT1cInRpbWVcIlxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiMDk6MDBcIlxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtzZXRFbmRUaW1lfVxuICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZSkgPT4gb25FbmRUaW1lQ2hhbmdlKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSl9XG4gICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICBpbnB1dC5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBvbkVuZFRpbWVDaGFuZ2UoaW5wdXQudmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHR5cGUge0NoaWxkfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBUb2dnbGVQcm9wcyB7XG4gICAgY2hlY2tlZDogYm9vbGVhbjtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBsYWJlbE9uOiBDaGlsZDtcbiAgICBsYWJlbE9mZjogQ2hpbGQ7XG4gICAgb25DaGFuZ2U6IChjaGVja2VkOiBib29sZWFuKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUb2dnbGUocHJvcHM6IFRvZ2dsZVByb3BzKSB7XG4gICAgY29uc3Qge2NoZWNrZWQsIG9uQ2hhbmdlfSA9IHByb3BzO1xuXG4gICAgY29uc3QgY2xzID0gW1xuICAgICAgICAndG9nZ2xlJyxcbiAgICAgICAgY2hlY2tlZCA/ICd0b2dnbGUtLWNoZWNrZWQnIDogbnVsbCxcbiAgICAgICAgcHJvcHMuY2xhc3MsXG4gICAgXTtcblxuICAgIGNvbnN0IGNsc09uID0ge1xuICAgICAgICAndG9nZ2xlX19idG4nOiB0cnVlLFxuICAgICAgICAndG9nZ2xlX19vbic6IHRydWUsXG4gICAgICAgICd0b2dnbGVfX2J0bi0tYWN0aXZlJzogY2hlY2tlZCxcbiAgICB9O1xuXG4gICAgY29uc3QgY2xzT2ZmID0ge1xuICAgICAgICAndG9nZ2xlX19idG4nOiB0cnVlLFxuICAgICAgICAndG9nZ2xlX19vZmYnOiB0cnVlLFxuICAgICAgICAndG9nZ2xlX19idG4tLWFjdGl2ZSc6ICFjaGVja2VkLFxuICAgIH07XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Y2xzfT5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9e2Nsc09ufVxuICAgICAgICAgICAgICAgIG9uY2xpY2s9e29uQ2hhbmdlID8gKCkgPT4gIWNoZWNrZWQgJiYgb25DaGFuZ2UodHJ1ZSkgOiB1bmRlZmluZWR9XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAge3Byb3BzLmxhYmVsT259XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPXtjbHNPZmZ9XG4gICAgICAgICAgICAgICAgb25jbGljaz17b25DaGFuZ2UgPyAoKSA9PiBjaGVja2VkICYmIG9uQ2hhbmdlKGZhbHNlKSA6IHVuZGVmaW5lZH1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICB7cHJvcHMubGFiZWxPZmZ9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW50ZXJmYWNlIFRyYWNrUHJvcHMge1xuICAgIHZhbHVlOiBudW1iZXI7XG4gICAgbGFiZWw6IHN0cmluZztcbiAgICBvbkNoYW5nZT86ICh2YWx1ZTogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUcmFjayhwcm9wczogVHJhY2tQcm9wcykge1xuICAgIGNvbnN0IHZhbHVlU3R5bGUgPSB7J3dpZHRoJzogYCR7cHJvcHMudmFsdWUgKiAxMDB9JWB9O1xuICAgIGNvbnN0IGlzQ2xpY2thYmxlID0gQm9vbGVhbihwcm9wcy5vbkNoYW5nZSk7XG5cbiAgICBmdW5jdGlvbiBvbk1vdXNlRG93bihlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGNvbnN0IHRhcmdldE5vZGUgPSBlLmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICAgIGNvbnN0IHZhbHVlTm9kZSA9IHRhcmdldE5vZGUuZmlyc3RFbGVtZW50Q2hpbGQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICAgIHRhcmdldE5vZGUuY2xhc3NMaXN0LmFkZCgndHJhY2stLWFjdGl2ZScpO1xuXG4gICAgICAgIGZ1bmN0aW9uIGdldFZhbHVlKGNsaWVudFg6IG51bWJlcikge1xuICAgICAgICAgICAgY29uc3QgcmVjdCA9IHRhcmdldE5vZGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgICAgICByZXR1cm4gKGNsaWVudFggLSByZWN0LmxlZnQpIC8gcmVjdC53aWR0aDtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIHNldFdpZHRoKHZhbHVlOiBudW1iZXIpIHtcbiAgICAgICAgICAgIHZhbHVlTm9kZS5zdHlsZS53aWR0aCA9IGAke3ZhbHVlICogMTAwfSVgO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25Nb3VzZU1vdmUoZTogTW91c2VFdmVudCkge1xuICAgICAgICAgICAgY29uc3QgdmFsdWUgPSBnZXRWYWx1ZShlLmNsaWVudFgpO1xuICAgICAgICAgICAgc2V0V2lkdGgodmFsdWUpO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25Nb3VzZVVwKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlID0gZ2V0VmFsdWUoZS5jbGllbnRYKTtcbiAgICAgICAgICAgIHByb3BzLm9uQ2hhbmdlISh2YWx1ZSk7XG4gICAgICAgICAgICBjbGVhbnVwKCk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbktleVByZXNzKGU6IEtleWJvYXJkRXZlbnQpIHtcbiAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcbiAgICAgICAgICAgICAgICBzZXRXaWR0aChwcm9wcy52YWx1ZSk7XG4gICAgICAgICAgICAgICAgY2xlYW51cCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gY2xlYW51cCgpIHtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZW1vdmUnLCBvbk1vdXNlTW92ZSk7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2V1cCcsIG9uTW91c2VVcCk7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5cHJlc3MnLCBvbktleVByZXNzKTtcbiAgICAgICAgICAgIHRhcmdldE5vZGUuY2xhc3NMaXN0LnJlbW92ZSgndHJhY2stLWFjdGl2ZScpO1xuICAgICAgICB9XG5cbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbW92ZScsIG9uTW91c2VNb3ZlLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2V1cCcsIG9uTW91c2VVcCwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXByZXNzJywgb25LZXlQcmVzcywge3Bhc3NpdmU6IHRydWV9KTtcblxuICAgICAgICBjb25zdCB2YWx1ZSA9IGdldFZhbHVlKGUuY2xpZW50WCk7XG4gICAgICAgIHNldFdpZHRoKHZhbHVlKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAndHJhY2snOiB0cnVlLFxuICAgICAgICAgICAgICAgICd0cmFjay0tY2xpY2thYmxlJzogQm9vbGVhbihwcm9wcy5vbkNoYW5nZSksXG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25tb3VzZWRvd249e2lzQ2xpY2thYmxlID8gb25Nb3VzZURvd24gOiB1bmRlZmluZWR9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidHJhY2tfX3ZhbHVlXCIgc3R5bGU9e3ZhbHVlU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cInRyYWNrX19sYWJlbFwiPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5sYWJlbH1cbiAgICAgICAgICAgIDwvbGFiZWw+XG4gICAgICAgIDwvc3BhbiA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCBCdXR0b24gZnJvbSAnLi4vYnV0dG9uJztcblxuaW1wb3J0IFRyYWNrIGZyb20gJy4vdHJhY2snO1xuXG5pbnRlcmZhY2UgVXBEb3duUHJvcHMge1xuICAgIHZhbHVlOiBudW1iZXI7XG4gICAgbWluOiBudW1iZXI7XG4gICAgbWF4OiBudW1iZXI7XG4gICAgc3RlcDogbnVtYmVyO1xuICAgIGRlZmF1bHQ6IG51bWJlcjtcbiAgICBuYW1lOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBVcERvd24ocHJvcHM6IFVwRG93blByb3BzKSB7XG4gICAgY29uc3QgYnV0dG9uRG93bkNscyA9IHtcbiAgICAgICAgJ3VwZG93bl9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgJ3VwZG93bl9fYnV0dG9uLS1kaXNhYmxlZCc6IHByb3BzLnZhbHVlID09PSBwcm9wcy5taW4sXG4gICAgfTtcblxuICAgIGNvbnN0IGJ1dHRvblVwQ2xzID0ge1xuICAgICAgICAndXBkb3duX19idXR0b24nOiB0cnVlLFxuICAgICAgICAndXBkb3duX19idXR0b24tLWRpc2FibGVkJzogcHJvcHMudmFsdWUgPT09IHByb3BzLm1heCxcbiAgICB9O1xuXG4gICAgZnVuY3Rpb24gbm9ybWFsaXplKHg6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzID0gTWF0aC5yb3VuZCh4IC8gcHJvcHMuc3RlcCkgKiBwcm9wcy5zdGVwO1xuICAgICAgICBjb25zdCBleHAgPSBNYXRoLmZsb29yKE1hdGgubG9nMTAocHJvcHMuc3RlcCkpO1xuICAgICAgICBpZiAoZXhwID49IDApIHtcbiAgICAgICAgICAgIGNvbnN0IG0gPSAxMCAqKiBleHA7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5yb3VuZChzIC8gbSkgKiBtO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IG0gPSAxMCAqKiAtZXhwO1xuICAgICAgICByZXR1cm4gTWF0aC5yb3VuZChzICogbSkgLyBtO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNsYW1wKHg6IG51bWJlcikge1xuICAgICAgICByZXR1cm4gTWF0aC5tYXgocHJvcHMubWluLCBNYXRoLm1pbihwcm9wcy5tYXgsIHgpKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkJ1dHRvbkRvd25DbGljaygpIHtcbiAgICAgICAgcHJvcHMub25DaGFuZ2UoY2xhbXAobm9ybWFsaXplKHByb3BzLnZhbHVlIC0gcHJvcHMuc3RlcCkpKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkJ1dHRvblVwQ2xpY2soKSB7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKGNsYW1wKG5vcm1hbGl6ZShwcm9wcy52YWx1ZSArIHByb3BzLnN0ZXApKSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25UcmFja1ZhbHVlQ2hhbmdlKHRyYWNrVmFsdWU6IG51bWJlcikge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShjbGFtcChub3JtYWxpemUodHJhY2tWYWx1ZSAqIChwcm9wcy5tYXggLSBwcm9wcy5taW4pICsgcHJvcHMubWluKSkpO1xuICAgIH1cblxuICAgIGNvbnN0IHRyYWNrVmFsdWUgPSAocHJvcHMudmFsdWUgLSBwcm9wcy5taW4pIC8gKHByb3BzLm1heCAtIHByb3BzLm1pbik7XG4gICAgY29uc3QgdmFsdWVUZXh0ID0gKHByb3BzLnZhbHVlID09PSBwcm9wcy5kZWZhdWx0XG4gICAgICAgID8gZ2V0TG9jYWxNZXNzYWdlKCdvZmYnKS50b0xvY2FsZUxvd2VyQ2FzZSgpXG4gICAgICAgIDogcHJvcHMudmFsdWUgPiBwcm9wcy5kZWZhdWx0XG4gICAgICAgICAgICA/IGArJHtub3JtYWxpemUocHJvcHMudmFsdWUgLSBwcm9wcy5kZWZhdWx0KX1gXG4gICAgICAgICAgICA6IGAtJHtub3JtYWxpemUocHJvcHMuZGVmYXVsdCAtIHByb3BzLnZhbHVlKX1gXG4gICAgKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJ1cGRvd25cIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJ1cGRvd25fX2xpbmVcIj5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPXtidXR0b25Eb3duQ2xzfSBvbmNsaWNrPXtvbkJ1dHRvbkRvd25DbGlja30gPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInVwZG93bl9faWNvbiB1cGRvd25fX2ljb24tZG93blwiPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8VHJhY2tcbiAgICAgICAgICAgICAgICAgICAgdmFsdWU9e3RyYWNrVmFsdWV9XG4gICAgICAgICAgICAgICAgICAgIGxhYmVsPXtwcm9wcy5uYW1lfVxuICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25UcmFja1ZhbHVlQ2hhbmdlfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz17YnV0dG9uVXBDbHN9IG9uY2xpY2s9e29uQnV0dG9uVXBDbGlja30gPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInVwZG93bl9faWNvbiB1cGRvd25fX2ljb24tdXBcIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cInVwZG93bl9fdmFsdWUtdGV4dFwiPlxuICAgICAgICAgICAgICAgIHt2YWx1ZVRleHR9XG4gICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiZXhwb3J0IGVudW0gQXV0b21hdGlvbk1vZGUge1xuICAgIE5PTkUgPSAnJyxcbiAgICBUSU1FID0gJ3RpbWUnLFxuICAgIFNZU1RFTSA9ICdzeXN0ZW0nLFxuICAgIExPQ0FUSU9OID0gJ2xvY2F0aW9uJ1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGZ1bmN0aW9uIEtleWJvYXJkSWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxyZWN0IGZpbGw9XCJub25lXCIgc3Ryb2tlPVwidmFyKC0taWNvbi1jb2xvciwgY3VycmVudENvbG9yKVwiIHN0cm9rZS13aWR0aD1cIjFcIiB4PVwiMlwiIHk9XCI0XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjhcIiAvPlxuICAgICAgICAgICAgPGcgc3Ryb2tlPVwidmFyKC0taWNvbi1jb2xvciwgY3VycmVudENvbG9yKVwiIHN0cm9rZS13aWR0aD1cIjFcIj5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjRcIiB5MT1cIjEwXCIgeDI9XCIxMlwiIHkyPVwiMTBcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiNFwiIHkxPVwiNlwiIHgyPVwiNlwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI3XCIgeTE9XCI2XCIgeDI9XCI5XCIgeTI9XCI2XCIgLz5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjEwXCIgeTE9XCI2XCIgeDI9XCIxMlwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI1LjVcIiB5MT1cIjhcIiB4Mj1cIjcuNVwiIHkyPVwiOFwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI4LjVcIiB5MT1cIjhcIiB4Mj1cIjEwLjVcIiB5Mj1cIjhcIiAvPlxuICAgICAgICAgICAgPC9nPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW50ZXJmYWNlIFNldHRpbmdzSWNvblByb3BzIHtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBjb2xvcj86IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIFNldHRpbmdzSWNvbihwcm9wczogU2V0dGluZ3NJY29uUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIiBjbGFzcz17cHJvcHMuY2xhc3N9PlxuICAgICAgICAgICAgPGRlZnM+XG4gICAgICAgICAgICAgICAgPHBhdGggaWQ9XCJjb2dcIiBkPVwiTS0xLjI1LC02LjUgaDIuNSBsMSwzIGgtNC41IHpcIiAvPlxuICAgICAgICAgICAgPC9kZWZzPlxuICAgICAgICAgICAgPGcgdHJhbnNmb3JtPVwidHJhbnNsYXRlKDggOClcIiBmaWxsPXtwcm9wcy5jb2xvciA/PyAnY3VycmVudENvbG9yJ30+XG4gICAgICAgICAgICAgICAgPHBhdGggZD1cIk0wLC01IGE1LDUgMCAwIDEgMCwxMCBhNSw1IDAgMCAxIDAsLTEwIHogTTAsLTMgYTMsMyAwIDAgMCAwLDYgYTMsMyAwIDAgMCAwLC02IHpcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoNjApXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDEyMClcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoMTgwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgyNDApXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDMwMClcIiAvPlxuICAgICAgICAgICAgPC9nPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtpc05pZ2h0QXRMb2NhdGlvbn0gZnJvbSAnLi4vLi4vdXRpbHMvdGltZSc7XG5cbmludGVyZmFjZSBTdW5Nb29uSWNvblByb3BzIHtcbiAgICBkYXRlOiBEYXRlO1xuICAgIGxhdGl0dWRlOiBudW1iZXI7XG4gICAgbG9uZ2l0dWRlOiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBTdW5Nb29uSWNvbih7ZGF0ZSwgbGF0aXR1ZGUsIGxvbmdpdHVkZX06IFN1bk1vb25JY29uUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBpZiAobGF0aXR1ZGUgPT0gbnVsbCB8fCBsb25naXR1ZGUgPT0gbnVsbCkge1xuICAgICAgICAvLyBxdWVzdGlvbiBtYXJrIGljb25cbiAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgICAgIDx0ZXh0XG4gICAgICAgICAgICAgICAgICAgIGZpbGw9XCJ3aGl0ZVwiXG4gICAgICAgICAgICAgICAgICAgIGZvbnQtc2l6ZT1cIjE2XCJcbiAgICAgICAgICAgICAgICAgICAgZm9udC13ZWlnaHQ9XCJib2xkXCJcbiAgICAgICAgICAgICAgICAgICAgdGV4dC1hbmNob3I9XCJtaWRkbGVcIlxuICAgICAgICAgICAgICAgICAgICB4PVwiOFwiXG4gICAgICAgICAgICAgICAgICAgIHk9XCIxNFwiXG4gICAgICAgICAgICAgICAgPj88L3RleHQ+XG4gICAgICAgICAgICA8L3N2Zz5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBpZiAoaXNOaWdodEF0TG9jYXRpb24obGF0aXR1ZGUsIGxvbmdpdHVkZSwgZGF0ZSkpIHtcbiAgICAgICAgLy8gbW9vbiBpY29uXG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgICAgICA8cGF0aCBmaWxsPVwid2hpdGVcIiBzdHJva2U9XCJub25lXCIgZD1cIk0gNiAzIFEgMTAgOCA2IDEzIFEgMTIgMTMgMTIgOCBRIDEyIDMgNiAzXCIgLz5cbiAgICAgICAgICAgIDwvc3ZnPlxuICAgICAgICApO1xuICAgIH1cblxuICAgIC8vIHN1biBpY29uXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8Y2lyY2xlIGZpbGw9XCJ3aGl0ZVwiIHN0cm9rZT1cIm5vbmVcIiBjeD1cIjhcIiBjeT1cIjhcIiByPVwiM1wiIC8+XG4gICAgICAgICAgICA8ZyBmaWxsPVwibm9uZVwiIHN0cm9rZT1cIndoaXRlXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIHN0cm9rZS13aWR0aD1cIjEuNVwiPlxuICAgICAgICAgICAgICAgIHsuLi4oQXJyYXkuZnJvbSh7bGVuZ3RoOiA4fSkubWFwKChfLCBpKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGN4ID0gODtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgY3kgPSA4O1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBhbmdsZSA9IGkgKiBNYXRoLlBJIC8gNCArIE1hdGguUEkgLyA4O1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBwdCA9IFs1LCA2XS5tYXAoKGwpID0+IFtcbiAgICAgICAgICAgICAgICAgICAgICAgIGN4ICsgbCAqIE1hdGguY29zKGFuZ2xlKSxcbiAgICAgICAgICAgICAgICAgICAgICAgIGN5ICsgbCAqIE1hdGguc2luKGFuZ2xlKSxcbiAgICAgICAgICAgICAgICAgICAgXSk7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgICAgICAgICAgICA8bGluZVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHgxPXtwdFswXVswXX1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB5MT17cHRbMF1bMV19XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgeDI9e3B0WzFdWzBdfVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHkyPXtwdFsxXVsxXX1cbiAgICAgICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgICAgfSkpfVxuICAgICAgICAgICAgPC9nPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGZ1bmN0aW9uIFN5c3RlbUljb24oKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8cGF0aFxuICAgICAgICAgICAgICAgIGZpbGw9XCJ3aGl0ZVwiXG4gICAgICAgICAgICAgICAgc3Ryb2tlPVwibm9uZVwiXG4gICAgICAgICAgICAgICAgZD1cIk0zLDMgaDEwIHY3IGgtMyB2MiBoMSB2MSBoLTYgdi0xIGgxIHYtMiBoLTMgeiBNNC41LDQuNSB2NCBoNyB2LTQgelwiXG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW50ZXJmYWNlIFdhdGNoSWNvblByb3BzIHtcbiAgICBjb2xvcj86IHN0cmluZztcbiAgICBob3VyczogbnVtYmVyO1xuICAgIG1pbnV0ZXM6IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIFdhdGNoSWNvbihwcm9wczogV2F0Y2hJY29uUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCB7aG91cnMsIG1pbnV0ZXMsIGNvbG9yID0gJ3doaXRlJ30gPSBwcm9wcztcbiAgICBjb25zdCBjeCA9IDg7XG4gICAgY29uc3QgY3kgPSA4LjU7XG4gICAgY29uc3QgbGVuSG91ciA9IDM7XG4gICAgY29uc3QgbGVuTWludXRlID0gNDtcbiAgICBjb25zdCBjbG9ja1IgPSA1LjU7XG4gICAgY29uc3QgYnRuU2l6ZSA9IDI7XG4gICAgY29uc3QgYnRuUGFkID0gMS41O1xuICAgIGNvbnN0IGFoID0gKChob3VycyA+IDExID8gaG91cnMgLSAxMiA6IGhvdXJzKSArIG1pbnV0ZXMgLyA2MCkgLyAxMiAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IGFtID0gbWludXRlcyAvIDYwICogTWF0aC5QSSAqIDI7XG4gICAgY29uc3QgaHggPSBjeCArIGxlbkhvdXIgKiBNYXRoLnNpbihhaCk7XG4gICAgY29uc3QgaHkgPSBjeSAtIGxlbkhvdXIgKiBNYXRoLmNvcyhhaCk7XG4gICAgY29uc3QgbXggPSBjeCArIGxlbk1pbnV0ZSAqIE1hdGguc2luKGFtKTtcbiAgICBjb25zdCBteSA9IGN5IC0gbGVuTWludXRlICogTWF0aC5jb3MoYW0pO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8Y2lyY2xlIGZpbGw9XCJub25lXCIgc3Ryb2tlPXtjb2xvcn0gc3Ryb2tlLXdpZHRoPVwiMS41XCIgY3g9e2N4fSBjeT17Y3l9IHI9e2Nsb2NrUn0gLz5cbiAgICAgICAgICAgIDxsaW5lIHN0cm9rZT17Y29sb3J9IHN0cm9rZS13aWR0aD1cIjEuNVwiIHgxPXtjeH0geTE9e2N5fSB4Mj17aHh9IHkyPXtoeX0gLz5cbiAgICAgICAgICAgIDxsaW5lIHN0cm9rZT17Y29sb3J9IHN0cm9rZS13aWR0aD1cIjEuNVwiIG9wYWNpdHk9XCIwLjY3XCIgeDE9e2N4fSB5MT17Y3l9IHgyPXtteH0geTI9e215fSAvPlxuICAgICAgICAgICAge1szMCwgLTMwXS5tYXAoKGFuZ2xlKSA9PiB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgICAgICAgICAgPHBhdGhcbiAgICAgICAgICAgICAgICAgICAgICAgIGZpbGw9e2NvbG9yfVxuICAgICAgICAgICAgICAgICAgICAgICAgdHJhbnNmb3JtPXtgcm90YXRlKCR7YW5nbGV9KWB9XG4gICAgICAgICAgICAgICAgICAgICAgICB0cmFuc2Zvcm0tb3JpZ2luPXtgJHtjeH0gJHtjeX1gfVxuICAgICAgICAgICAgICAgICAgICAgICAgZD17YE0ke2N4IC0gYnRuU2l6ZX0sJHtjeSAtIGNsb2NrUiAtIGJ0blBhZH0gYSR7YnRuU2l6ZX0sJHtidG5TaXplfSAwIDAgMSAkezIgKiBidG5TaXplfSwwIHpgfSAvPlxuICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICB9KX1cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtDb250cm9sR3JvdXAsIE11bHRpU3dpdGNofSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge1N1bk1vb25JY29uLCBTeXN0ZW1JY29uLCBXYXRjaEljb259IGZyb20gJy4uLy4uL2ljb25zJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQXBwU3dpdGNoKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCBpc09uID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVkID09PSB0cnVlICYmICFwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBpc09mZiA9IHByb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlZCA9PT0gZmFsc2UgJiYgIXByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkO1xuICAgIGNvbnN0IGlzQXV0b21hdGlvbiA9IHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkO1xuICAgIGNvbnN0IGlzVGltZUF1dG9tYXRpb24gPSBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuVElNRTtcbiAgICBjb25zdCBpc0xvY2F0aW9uQXV0b21hdGlvbiA9IHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5tb2RlID09PSBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTjtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuXG4gICAgLy8gVE9ETzogUmVwbGFjZSBtZXNzYWdlcyB3aXRoIHNvbWUgSURzLlxuICAgIGNvbnN0IHZhbHVlcyA9IFtcbiAgICAgICAgZ2V0TG9jYWxNZXNzYWdlKCdvbicpLFxuICAgICAgICAnQXV0bycsXG4gICAgICAgIGdldExvY2FsTWVzc2FnZSgnb2ZmJyksXG4gICAgXTtcbiAgICBjb25zdCB2YWx1ZSA9IGlzT24gPyB2YWx1ZXNbMF0gOiBpc09mZiA/IHZhbHVlc1syXSA6IHZhbHVlc1sxXTtcblxuICAgIGZ1bmN0aW9uIG9uU3dpdGNoQ2hhbmdlKHY6IHN0cmluZykge1xuICAgICAgICBjb25zdCBpbmRleCA9IHZhbHVlcy5pbmRleE9mKHYpO1xuICAgICAgICBpZiAoaW5kZXggPT09IDApIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGVuYWJsZWQ6IHRydWUsXG4gICAgICAgICAgICAgICAgYXV0b21hdGlvbjogey4uLiBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLntlbmFibGVkOiBmYWxzZX19LFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSBpZiAoaW5kZXggPT09IDIpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGVuYWJsZWQ6IGZhbHNlLFxuICAgICAgICAgICAgICAgIGF1dG9tYXRpb246ICB7Li4uIHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbiwgLi4ue2VuYWJsZWQ6IGZhbHNlfX0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIGlmIChpbmRleCA9PT0gMSkge1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgYXV0b21hdGlvbjogey4uLiBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLnttb2RlOiBBdXRvbWF0aW9uTW9kZS5TWVNURU0sIGVuYWJsZWQ6IHRydWV9fSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgZGVzY3JpcHRpb25UZXh0ID0gaXNPbiA/XG4gICAgICAgICdFeHRlbnNpb24gaXMgZW5hYmxlZCcgOlxuICAgICAgICBpc09mZiA/XG4gICAgICAgICAgICAnRXh0ZW5zaW9uIGlzIGRpc2FibGVkJyA6XG4gICAgICAgICAgICBpc1RpbWVBdXRvbWF0aW9uID9cbiAgICAgICAgICAgICAgICAnU3dpdGNoZXMgYWNjb3JkaW5nIHRvIHNwZWNpZmllZCB0aW1lJyA6XG4gICAgICAgICAgICAgICAgaXNMb2NhdGlvbkF1dG9tYXRpb24gP1xuICAgICAgICAgICAgICAgICAgICAnU3dpdGNoZWQgYWNjb3JkaW5nIHRvIGxvY2F0aW9uJyA6XG4gICAgICAgICAgICAgICAgICAgICdTd2l0Y2hlcyBhY2NvcmRpbmcgdG8gc3lzdGVtIGRhcmsgbW9kZSc7XG4gICAgY29uc3QgZGVzY3JpcHRpb24gPSAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdhcHAtc3dpdGNoX19kZXNjcmlwdGlvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2FwcC1zd2l0Y2hfX2Rlc2NyaXB0aW9uLS1vbic6IHByb3BzLmRhdGEuaXNFbmFibGVkLFxuICAgICAgICAgICAgICAgICdhcHAtc3dpdGNoX19kZXNjcmlwdGlvbi0tb2ZmJzogIXByb3BzLmRhdGEuaXNFbmFibGVkLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgICAge2Rlc2NyaXB0aW9uVGV4dH1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q29udHJvbEdyb3VwIGNsYXNzPVwiYXBwLXN3aXRjaFwiPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgICAgIDxNdWx0aVN3aXRjaFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImFwcC1zd2l0Y2hfX2NvbnRyb2xcIlxuICAgICAgICAgICAgICAgICAgICBvcHRpb25zPXt2YWx1ZXN9XG4gICAgICAgICAgICAgICAgICAgIHZhbHVlPXt2YWx1ZX1cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9e29uU3dpdGNoQ2hhbmdlfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2FwcC1zd2l0Y2hfX3RpbWUnOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdhcHAtc3dpdGNoX190aW1lLS1hY3RpdmUnOiBpc0F1dG9tYXRpb24sXG4gICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgICAgICB7KGlzVGltZUF1dG9tYXRpb25cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA/IDxXYXRjaEljb24gaG91cnM9e25vdy5nZXRIb3VycygpfSBtaW51dGVzPXtub3cuZ2V0TWludXRlcygpfSAvPlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogKGlzTG9jYXRpb25BdXRvbWF0aW9uXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgID8gKDxTdW5Nb29uSWNvbiBkYXRlPXtub3d9IGxhdGl0dWRlPXtwcm9wcy5kYXRhLnNldHRpbmdzLmxvY2F0aW9uLmxhdGl0dWRlIX0gbG9uZ2l0dWRlPXtwcm9wcy5kYXRhLnNldHRpbmdzLmxvY2F0aW9uLmxvbmdpdHVkZSF9IC8+KVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA6IDxTeXN0ZW1JY29uIC8+KSl9XG4gICAgICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8L011bHRpU3dpdGNoPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAge2Rlc2NyaXB0aW9ufVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge0NvbnRyb2xHcm91cH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBIZWxwR3JvdXAoKSB7XG4gICAgcmV0dXJuIG51bGw7XG59XG4iLCJleHBvcnQgZnVuY3Rpb24gY2FjaGVkRmFjdG9yeTxLLCBWPihmYWN0b3J5OiAoa2V5OiBLKSA9PiBWLCBzaXplOiBudW1iZXIpOiAoa2V5OiBLKSA9PiBWIHtcbiAgICBjb25zdCBjYWNoZSA9IG5ldyBNYXA8SywgVj4oKTtcblxuICAgIHJldHVybiAoa2V5OiBLKSA9PiB7XG4gICAgICAgIGlmIChjYWNoZS5oYXMoa2V5KSkge1xuICAgICAgICAgICAgcmV0dXJuIGNhY2hlLmdldChrZXkpITtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB2YWx1ZSA9IGZhY3Rvcnkoa2V5KTtcbiAgICAgICAgY2FjaGUuc2V0KGtleSwgdmFsdWUpO1xuICAgICAgICBpZiAoY2FjaGUuc2l6ZSA+IHNpemUpIHtcbiAgICAgICAgICAgIGNvbnN0IGZpcnN0ID0gY2FjaGUua2V5cygpLm5leHQoKS52YWx1ZTtcbiAgICAgICAgICAgIGNhY2hlLmRlbGV0ZShmaXJzdCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHZhbHVlO1xuICAgIH07XG59XG4iLCJpbXBvcnQgdHlwZSB7VXNlclNldHRpbmdzLCBUYWJJbmZvfSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7Y2FjaGVkRmFjdG9yeX0gZnJvbSAnLi9jYWNoZSc7XG5cbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5sZXQgYW5jaG9yOiBIVE1MQW5jaG9yRWxlbWVudDtcblxuZXhwb3J0IGNvbnN0IHBhcnNlZFVSTENhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFVSTD4oKTtcblxuZnVuY3Rpb24gZml4QmFzZVVSTCgkdXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGlmICghYW5jaG9yKSB7XG4gICAgICAgIGFuY2hvciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcbiAgICB9XG4gICAgYW5jaG9yLmhyZWYgPSAkdXJsO1xuICAgIHJldHVybiBhbmNob3IuaHJlZjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlVVJMKCR1cmw6IHN0cmluZywgJGJhc2U6IHN0cmluZyB8IG51bGwgPSBudWxsKTogVVJMIHtcbiAgICBjb25zdCBrZXkgPSBgJHskdXJsfSR7JGJhc2UgPyBgOyR7JGJhc2V9YCA6ICcnfWA7XG4gICAgaWYgKHBhcnNlZFVSTENhY2hlLmhhcyhrZXkpKSB7XG4gICAgICAgIHJldHVybiBwYXJzZWRVUkxDYWNoZS5nZXQoa2V5KSE7XG4gICAgfVxuICAgIGlmICgkYmFzZSkge1xuICAgICAgICBjb25zdCBwYXJzZWRVUkwgPSBuZXcgVVJMKCR1cmwsIGZpeEJhc2VVUkwoJGJhc2UpKTtcbiAgICAgICAgcGFyc2VkVVJMQ2FjaGUuc2V0KGtleSwgcGFyc2VkVVJMKTtcbiAgICAgICAgcmV0dXJuIHBhcnNlZFVSTDtcbiAgICB9XG4gICAgY29uc3QgcGFyc2VkVVJMID0gbmV3IFVSTChmaXhCYXNlVVJMKCR1cmwpKTtcbiAgICBwYXJzZWRVUkxDYWNoZS5zZXQoJHVybCwgcGFyc2VkVVJMKTtcbiAgICByZXR1cm4gcGFyc2VkVVJMO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QWJzb2x1dGVVUkwoJGJhc2U6IHN0cmluZywgJHJlbGF0aXZlOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGlmICgkcmVsYXRpdmUubWF0Y2goL15kYXRhXFxcXD9cXDovKSkge1xuICAgICAgICByZXR1cm4gJHJlbGF0aXZlO1xuICAgIH1cbiAgICAvLyBDaGVjayBpZiByZWxhdGl2ZSBzdGFydHMgd2l0aCBgLy9ob3N0bmFtZS4uLmAuXG4gICAgLy8gV2UgaGF2ZSB0byBhZGQgYSBwcm90b2NvbCB0byBtYWtlIGl0IGFic29sdXRlLlxuICAgIGlmICgvXlxcL1xcLy8udGVzdCgkcmVsYXRpdmUpKSB7XG4gICAgICAgIHJldHVybiBgJHtsb2NhdGlvbi5wcm90b2NvbH0keyRyZWxhdGl2ZX1gO1xuICAgIH1cbiAgICBjb25zdCBiID0gcGFyc2VVUkwoJGJhc2UpO1xuICAgIGNvbnN0IGEgPSBwYXJzZVVSTCgkcmVsYXRpdmUsIGIuaHJlZik7XG4gICAgcmV0dXJuIGEuaHJlZjtcbn1cblxuLy8gQ2hlY2sgaWYgYW55IHJlbGF0aXZlIFVSTCBpcyBvbiB0aGUgd2luZG93LmxvY2F0aW9uO1xuLy8gU28gdGhhdCBodHRwczovL2R1Y2suY29tL2V4dC5jc3Mgd291bGQgcmV0dXJuIHRydWUgb24gaHR0cHM6Ly9kdWNrLmNvbS9cbi8vIEJ1dCBodHRwczovL2R1Y2suY29tL3N0eWxlcy9leHQuY3NzIHdvdWxkIHJldHVybiBmYWxzZSBvbiBodHRwczovL2R1Y2suY29tL1xuLy8gVmlzYSB2ZXJzYSBodHRwczovL2R1Y2suY29tL2V4dC5jc3Mgc2hvdWxkIHJldHVybiBmYXNsZSBvbiBodHRwczovL2R1Y2suY29tL3NlYXJjaC9cbi8vIFdlJ3JlIGNoZWNraW5nIGlmIGFueSByZWxhdGl2ZSB2YWx1ZSB3aXRoaW4gZXh0LmNzcyBjb3VsZCBwb3RlbnRpYWxseSBub3QgYmUgb24gdGhlIHNhbWUgcGF0aC5cbmV4cG9ydCBmdW5jdGlvbiBpc1JlbGF0aXZlSHJlZk9uQWJzb2x1dGVQYXRoKGhyZWY6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmIChocmVmLnN0YXJ0c1dpdGgoJ2RhdGE6JykpIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIGNvbnN0IHVybCA9IHBhcnNlVVJMKGhyZWYpO1xuXG4gICAgaWYgKHVybC5wcm90b2NvbCAhPT0gbG9jYXRpb24ucHJvdG9jb2wpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAodXJsLmhvc3RuYW1lICE9PSBsb2NhdGlvbi5ob3N0bmFtZSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmICh1cmwucG9ydCAhPT0gbG9jYXRpb24ucG9ydCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIC8vIE5vdyBjaGVjayBpZiB0aGUgcGF0aCBpcyBvbiB0aGUgc2FtZSBwYXRoIGFzIHRoZSBiYXNlXG4gICAgLy8gV2UgZG8gdGhpcyBieSBnZXR0aW5nIHRoZSBwYXRobmFtZSB1cCB1bnRpbCB0aGUgbGFzdCBzbGFzaC5cbiAgICByZXR1cm4gdXJsLnBhdGhuYW1lID09PSBsb2NhdGlvbi5wYXRobmFtZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFVSTEhvc3RPclByb3RvY29sKCR1cmw6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgY29uc3QgdXJsID0gbmV3IFVSTCgkdXJsKTtcbiAgICBpZiAodXJsLmhvc3QpIHtcbiAgICAgICAgcmV0dXJuIHVybC5ob3N0O1xuICAgIH0gZWxzZSBpZiAodXJsLnByb3RvY29sID09PSAnZmlsZTonKSB7XG4gICAgICAgIHJldHVybiB1cmwucGF0aG5hbWU7XG4gICAgfVxuICAgIHJldHVybiB1cmwucHJvdG9jb2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYXJlVVJMUGF0dGVybnMoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIHJldHVybiBhLmxvY2FsZUNvbXBhcmUoYik7XG59XG5cbi8qKlxuICogRGV0ZXJtaW5lcyB3aGV0aGVyIFVSTCBoYXMgYSBtYXRjaCBpbiBVUkwgdGVtcGxhdGUgbGlzdC5cbiAqIEBwYXJhbSB1cmwgU2l0ZSBVUkwuXG4gKiBAcGFyYW1saXN0IExpc3QgdG8gc2VhcmNoIGludG8uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTEluTGlzdCh1cmw6IHN0cmluZywgbGlzdDogc3RyaW5nW10pOiBib29sZWFuIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxpc3QubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGlzVVJMTWF0Y2hlZCh1cmwsIGxpc3RbaV0pKSB7XG4gICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKlxuICogRGV0ZXJtaW5lcyB3aGV0aGVyIFVSTCBtYXRjaGVzIHRoZSB0ZW1wbGF0ZS5cbiAqIEBwYXJhbSB1cmwgVVJMLlxuICogQHBhcmFtIHVybFRlbXBsYXRlIFVSTCB0ZW1wbGF0ZSAoXCJnb29nbGUuKlwiLCBcInlvdXR1YmUuY29tXCIgZXRjKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzVVJMTWF0Y2hlZCh1cmw6IHN0cmluZywgdXJsVGVtcGxhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmIChpc1JlZ0V4cCh1cmxUZW1wbGF0ZSkpIHtcbiAgICAgICAgY29uc3QgcmVnZXhwID0gY3JlYXRlUmVnRXhwKHVybFRlbXBsYXRlKTtcbiAgICAgICAgcmV0dXJuIHJlZ2V4cCA/IHJlZ2V4cC50ZXN0KHVybCkgOiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoVVJMUGF0dGVybih1cmwsIHVybFRlbXBsYXRlKTtcbn1cblxuY29uc3QgVVJMX0NBQ0hFX1NJWkUgPSAzMjtcbmNvbnN0IHByZXBhcmVVUkwgPSBjYWNoZWRGYWN0b3J5KCh1cmw6IHN0cmluZykgPT4ge1xuICAgIGxldCBwYXJzZWQ6IFVSTDtcbiAgICB0cnkge1xuICAgICAgICBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBjb25zdCB7aG9zdG5hbWUsIHBhdGhuYW1lLCBwcm90b2NvbCwgcG9ydH0gPSBwYXJzZWQ7XG4gICAgY29uc3QgaG9zdFBhcnRzID0gaG9zdG5hbWUuc3BsaXQoJy4nKS5yZXZlcnNlKCk7XG4gICAgY29uc3QgcGF0aFBhcnRzID0gcGF0aG5hbWUuc3BsaXQoJy8nKS5zbGljZSgxKTtcbiAgICBpZiAoIXBhdGhQYXJ0c1twYXRoUGFydHMubGVuZ3RoIC0gMV0pIHtcbiAgICAgICAgcGF0aFBhcnRzLnNwbGljZShwYXRoUGFydHMubGVuZ3RoIC0gMSwgMSk7XG4gICAgfVxuICAgIHJldHVybiB7XG4gICAgICAgIGhvc3RQYXJ0cyxcbiAgICAgICAgcGF0aFBhcnRzLFxuICAgICAgICBwb3J0LFxuICAgICAgICBwcm90b2NvbCxcbiAgICB9O1xufSwgVVJMX0NBQ0hFX1NJWkUpO1xuXG5jb25zdCBVUkxfTUFUQ0hfQ0FDSEVfU0laRSA9IDMyICogMTAyNDtcbmNvbnN0IHByZXBhcmVQYXR0ZXJuID0gY2FjaGVkRmFjdG9yeSgocGF0dGVybjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKCFwYXR0ZXJuKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IGV4YWN0U3RhcnQgPSBwYXR0ZXJuLnN0YXJ0c1dpdGgoJ14nKTtcbiAgICBjb25zdCBleGFjdEVuZCA9IHBhdHRlcm4uZW5kc1dpdGgoJyQnKTtcbiAgICBpZiAoZXhhY3RTdGFydCkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMSk7XG4gICAgfVxuICAgIGlmIChleGFjdEVuZCkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMCwgcGF0dGVybi5sZW5ndGggLSAxKTtcbiAgICB9XG5cbiAgICBsZXQgcHJvdG9jb2wgPSAnJztcbiAgICBjb25zdCBwcm90b2NvbEluZGV4ID0gcGF0dGVybi5pbmRleE9mKCc6Ly8nKTtcbiAgICBpZiAocHJvdG9jb2xJbmRleCA+IDApIHtcbiAgICAgICAgcHJvdG9jb2wgPSBwYXR0ZXJuLnN1YnN0cmluZygwLCBwcm90b2NvbEluZGV4ICsgMSk7XG4gICAgICAgIHBhdHRlcm4gPSBwYXR0ZXJuLnN1YnN0cmluZyhwcm90b2NvbEluZGV4ICsgMyk7XG4gICAgfVxuXG4gICAgY29uc3Qgc2xhc2hJbmRleCA9IHBhdHRlcm4uaW5kZXhPZignLycpO1xuICAgIGNvbnN0IGhvc3QgPSBzbGFzaEluZGV4IDwgMCA/IHBhdHRlcm4gOiBwYXR0ZXJuLnN1YnN0cmluZygwLCBzbGFzaEluZGV4KTtcblxuICAgIGxldCBob3N0TmFtZSA9IGhvc3Q7XG5cbiAgICBsZXQgaXNJUHY2ID0gZmFsc2U7XG4gICAgbGV0IGlwVjZFbmQgPSAtMTtcbiAgICBpZiAoaG9zdC5zdGFydHNXaXRoKCdbJykpIHtcbiAgICAgICAgaXBWNkVuZCA9IGhvc3QuaW5kZXhPZignXScpO1xuICAgICAgICBpZiAoaXBWNkVuZCA+IDApIHtcbiAgICAgICAgICAgIGlzSVB2NiA9IHRydWU7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBsZXQgcG9ydCA9ICcqJztcbiAgICBjb25zdCBwb3J0SW5kZXggPSBob3N0Lmxhc3RJbmRleE9mKCc6Jyk7XG4gICAgaWYgKHBvcnRJbmRleCA+PSAwICYmICghaXNJUHY2IHx8IGlwVjZFbmQgPCBwb3J0SW5kZXgpKSB7XG4gICAgICAgIGhvc3ROYW1lID0gaG9zdC5zdWJzdHJpbmcoMCwgcG9ydEluZGV4KTtcbiAgICAgICAgcG9ydCA9IGhvc3Quc3Vic3RyaW5nKHBvcnRJbmRleCArIDEpO1xuICAgIH1cblxuICAgIGlmIChpc0lQdjYpIHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IGlwVjZVUkwgPSBuZXcgVVJMKGBodHRwOi8vJHtob3N0TmFtZX1gKTtcbiAgICAgICAgICAgIGhvc3ROYW1lID0gaXBWNlVSTC5ob3N0bmFtZTtcbiAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBob3N0UGFydHMgPSBob3N0TmFtZS5zcGxpdCgnLicpLnJldmVyc2UoKTtcblxuICAgIGNvbnN0IHBhdGggPSBzbGFzaEluZGV4IDwgMCA/ICcnIDogcGF0dGVybi5zdWJzdHJpbmcoc2xhc2hJbmRleCArIDEpO1xuICAgIGNvbnN0IHBhdGhQYXJ0cyA9IHBhdGguc3BsaXQoJy8nKTtcbiAgICBpZiAoIXBhdGhQYXJ0c1twYXRoUGFydHMubGVuZ3RoIC0gMV0pIHtcbiAgICAgICAgcGF0aFBhcnRzLnNwbGljZShwYXRoUGFydHMubGVuZ3RoIC0gMSwgMSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgICAgaG9zdFBhcnRzLFxuICAgICAgICBwYXRoUGFydHMsXG4gICAgICAgIHBvcnQsXG4gICAgICAgIGV4YWN0U3RhcnQsXG4gICAgICAgIGV4YWN0RW5kLFxuICAgICAgICBwcm90b2NvbCxcbiAgICB9O1xufSwgVVJMX01BVENIX0NBQ0hFX1NJWkUpO1xuXG5mdW5jdGlvbiBtYXRjaFVSTFBhdHRlcm4odXJsOiBzdHJpbmcsIHBhdHRlcm46IHN0cmluZykge1xuICAgIGNvbnN0IHUgPSBwcmVwYXJlVVJMKHVybCk7XG4gICAgY29uc3QgcCA9IHByZXBhcmVQYXR0ZXJuKHBhdHRlcm4pO1xuXG4gICAgaWYgKFxuICAgICAgICAhKHUgJiYgcClcbiAgICAgICAgfHwgKHAuaG9zdFBhcnRzLmxlbmd0aCA+IHUuaG9zdFBhcnRzLmxlbmd0aClcbiAgICAgICAgfHwgKHAuZXhhY3RTdGFydCAmJiBwLmhvc3RQYXJ0cy5sZW5ndGggIT09IHUuaG9zdFBhcnRzLmxlbmd0aClcbiAgICAgICAgfHwgKHAuZXhhY3RFbmQgJiYgcC5wYXRoUGFydHMubGVuZ3RoICE9PSB1LnBhdGhQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLnBvcnQgIT09ICcqJyAmJiBwLnBvcnQgIT09IHUucG9ydClcbiAgICAgICAgfHwgKHAucHJvdG9jb2wgJiYgcC5wcm90b2NvbCAhPT0gdS5wcm90b2NvbClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcC5ob3N0UGFydHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgcEhvc3RQYXJ0ID0gcC5ob3N0UGFydHNbaV07XG4gICAgICAgIGNvbnN0IHVIb3N0UGFydCA9IHUuaG9zdFBhcnRzW2ldO1xuICAgICAgICBpZiAocEhvc3RQYXJ0ICE9PSAnKicgJiYgcEhvc3RQYXJ0ICE9PSB1SG9zdFBhcnQpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGlmIChcbiAgICAgICAgcC5ob3N0UGFydHMubGVuZ3RoID49IDJcbiAgICAgICAgJiYgcC5ob3N0UGFydHMuYXQoLTEpICE9PSAnKidcbiAgICAgICAgJiYgKFxuICAgICAgICAgICAgcC5ob3N0UGFydHMubGVuZ3RoIDwgdS5ob3N0UGFydHMubGVuZ3RoIC0gMVxuICAgICAgICAgICAgfHwgKFxuICAgICAgICAgICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA9PT0gdS5ob3N0UGFydHMubGVuZ3RoIC0gMVxuICAgICAgICAgICAgICAgICYmIHUuaG9zdFBhcnRzLmF0KC0xKSAhPT0gJ3d3dydcbiAgICAgICAgICAgIClcbiAgICAgICAgKVxuICAgICkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgaWYgKHAucGF0aFBhcnRzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAocC5wYXRoUGFydHMubGVuZ3RoID4gdS5wYXRoUGFydHMubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAucGF0aFBhcnRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHBQYXRoUGFydCA9IHAucGF0aFBhcnRzW2ldO1xuICAgICAgICBjb25zdCB1UGF0aFBhcnQgPSB1LnBhdGhQYXJ0c1tpXTtcbiAgICAgICAgaWYgKHBQYXRoUGFydCAhPT0gJyonICYmIHBQYXRoUGFydCAhPT0gdVBhdGhQYXJ0KSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gdHJ1ZTtcbn1cblxuZnVuY3Rpb24gaXNSZWdFeHAocGF0dGVybjogc3RyaW5nKSB7XG4gICAgcmV0dXJuIHBhdHRlcm4uc3RhcnRzV2l0aCgnLycpICYmIHBhdHRlcm4uZW5kc1dpdGgoJy8nKSAmJiBwYXR0ZXJuLmxlbmd0aCA+IDI7XG59XG5cbmNvbnN0IFJFR0VYUF9DQUNIRV9TSVpFID0gMTAyNDtcbmNvbnN0IGNyZWF0ZVJlZ0V4cCA9IGNhY2hlZEZhY3RvcnkoKHBhdHRlcm46IHN0cmluZykgPT4ge1xuICAgIGlmIChwYXR0ZXJuLnN0YXJ0c1dpdGgoJy8nKSkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMSk7XG4gICAgfVxuICAgIGlmIChwYXR0ZXJuLmVuZHNXaXRoKCcvJykpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDAsIHBhdHRlcm4ubGVuZ3RoIC0gMSk7XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICAgIHJldHVybiBuZXcgUmVnRXhwKHBhdHRlcm4pO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG59LCBSRUdFWFBfQ0FDSEVfU0laRSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpc1BERih1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHtob3N0bmFtZSwgcGF0aG5hbWV9ID0gbmV3IFVSTCh1cmwpO1xuICAgICAgICBpZiAocGF0aG5hbWUuaW5jbHVkZXMoJy5wZGYnKSkge1xuICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgIChob3N0bmFtZS5tYXRjaCgvKHdpa2lwZWRpYXx3aWtpbWVkaWEpXFwub3JnJC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXlxcLy4qXFwvW2Etel0rXFw6W15cXDpcXC9dK1xcLnBkZi9pKSkgfHxcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goL3RpbWV0cmF2ZWxcXC5tZW1lbnRvd2ViXFwub3JnJC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXlxcL3JlY29uc3RydWN0L2kpICYmIHBhdGhuYW1lLm1hdGNoKC9cXC5wZGYkL2kpKSB8fFxuICAgICAgICAgICAgICAgIChob3N0bmFtZS5tYXRjaCgvZHJvcGJveFxcLmNvbSQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC9zXFwvL2kpICYmIHBhdGhuYW1lLm1hdGNoKC9cXC5wZGYkL2kpKVxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKHBhdGhuYW1lLmVuZHNXaXRoKCcucGRmJykpIHtcbiAgICAgICAgICAgICAgICBmb3IgKGxldCBpID0gcGF0aG5hbWUubGVuZ3RoOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgICAgICBpZiAocGF0aG5hbWVbaV0gPT09ICc9Jykge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKHBhdGhuYW1lW2ldID09PSAnLycpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIC8vIERvIG5vdGhpbmdcbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxFbmFibGVkKHVybDogc3RyaW5nLCB1c2VyU2V0dGluZ3M6IFVzZXJTZXR0aW5ncywge2lzUHJvdGVjdGVkLCBpc0luRGFya0xpc3QsIGlzRGFya1RoZW1lRGV0ZWN0ZWR9OiBQYXJ0aWFsPFRhYkluZm8+LCBpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzID0gdHJ1ZSk6IGJvb2xlYW4ge1xuICAgIGlmIChpc0xvY2FsRmlsZSh1cmwpICYmICFpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKGlzUHJvdGVjdGVkICYmICF1c2VyU2V0dGluZ3MuZW5hYmxlRm9yUHJvdGVjdGVkUGFnZXMpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvLyBPbmx5IFVSTCdzIHdpdGggZW1haWxzIGFyZSBnZXR0aW5nIGhlcmUgb24gdGh1bmRlcmJpcmRcbiAgICAvLyBTbyB3ZSBjYW4gc2tpcCB0aGUgY2hlY2tzIGFuZCBqdXN0IHJldHVybiB0cnVlLlxuICAgIGlmIChfX1RIVU5ERVJCSVJEX18pIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIGlmIChpc1BERih1cmwpKSB7XG4gICAgICAgIHJldHVybiB1c2VyU2V0dGluZ3MuZW5hYmxlRm9yUERGO1xuICAgIH1cbiAgICBjb25zdCBpc1VSTEluRGlzYWJsZWRMaXN0ID0gaXNVUkxJbkxpc3QodXJsLCB1c2VyU2V0dGluZ3MuZGlzYWJsZWRGb3IpO1xuICAgIGNvbnN0IGlzVVJMSW5FbmFibGVkTGlzdCA9IGlzVVJMSW5MaXN0KHVybCwgdXNlclNldHRpbmdzLmVuYWJsZWRGb3IpO1xuXG4gICAgaWYgKCF1c2VyU2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCkge1xuICAgICAgICByZXR1cm4gaXNVUkxJbkVuYWJsZWRMaXN0O1xuICAgIH1cbiAgICBpZiAoaXNVUkxJbkVuYWJsZWRMaXN0KSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBpZiAoaXNJbkRhcmtMaXN0IHx8ICh1c2VyU2V0dGluZ3MuZGV0ZWN0RGFya1RoZW1lICYmIGlzRGFya1RoZW1lRGV0ZWN0ZWQpKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuICFpc1VSTEluRGlzYWJsZWRMaXN0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNGdWxseVF1YWxpZmllZERvbWFpbihjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAvXlthLXowLTlcXC5cXC1dKyQvaS50ZXN0KGNhbmRpZGF0ZSkgJiYgY2FuZGlkYXRlLmluZGV4T2YoJy4uJykgPT09IC0xO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNGdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkKGNhbmRpZGF0ZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKCFjYW5kaWRhdGUuaW5jbHVkZXMoJyonKSB8fCAhL15bYS16MC05XFwuXFwtXFwqXSskL2kudGVzdChjYW5kaWRhdGUpKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgbGFiZWxzID0gY2FuZGlkYXRlLnNwbGl0KCcuJyk7XG4gICAgZm9yIChjb25zdCBsYWJlbCBvZiBsYWJlbHMpIHtcbiAgICAgICAgaWYgKGxhYmVsICE9PSAnKicgJiYgIS9eW2EtejAtOVxcLV0rJC9pLnRlc3QobGFiZWwpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmdWxseVF1YWxpZmllZERvbWFpbk1hdGNoZXNXaWxkY2FyZCh3aWxkY2FyZDogc3RyaW5nLCBjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHdpbGRjYXJkTGFiZWxzID0gd2lsZGNhcmQudG9Mb3dlckNhc2UoKS5zcGxpdCgnLicpO1xuICAgIGNvbnN0IGNhbmRpZGF0ZUxhYmVscyA9IGNhbmRpZGF0ZS50b0xvd2VyQ2FzZSgpLnNwbGl0KCcuJyk7XG4gICAgaWYgKGNhbmRpZGF0ZUxhYmVscy5sZW5ndGggPCB3aWxkY2FyZExhYmVscy5sZW5ndGgpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICB3aGlsZSAod2lsZGNhcmRMYWJlbHMubGVuZ3RoKSB7XG4gICAgICAgIGNvbnN0IHdpbGRjYXJkTGFiZWwgPSB3aWxkY2FyZExhYmVscy5wb3AoKTtcbiAgICAgICAgY29uc3QgY2FuZGlkYXRlTGFiZWwgPSBjYW5kaWRhdGVMYWJlbHMucG9wKCk7XG4gICAgICAgIGlmICh3aWxkY2FyZExhYmVsICE9PSAnKicgJiYgd2lsZGNhcmRMYWJlbCAhPT0gY2FuZGlkYXRlTGFiZWwpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTG9jYWxGaWxlKHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIEJvb2xlYW4odXJsKSAmJiB1cmwuc3RhcnRzV2l0aCgnZmlsZTovLy8nKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIENoZWNrbWFya0ljb24oe2lzQ2hlY2tlZH06IHtpc0NoZWNrZWQ6IGJvb2xlYW59KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDggOFwiPlxuICAgICAgICAgICAgPHBhdGhcbiAgICAgICAgICAgICAgICBkPXsoaXNDaGVja2VkID9cbiAgICAgICAgICAgICAgICAgICAgJ00xLDQgbDIsMiBsNCwtNCB2MSBsLTQsNCBsLTIsLTIgWicgOlxuICAgICAgICAgICAgICAgICAgICAnTTIsMiBsNCw0IHYxIGwtNCwtNCBaIE0yLDYgbDQsLTQgdjEgbC00LDQgWidcbiAgICAgICAgICAgICAgICApfSAvPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0V4dFdyYXBwZXJ9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0VVJMSG9zdE9yUHJvdG9jb2wsIGlzVVJMRW5hYmxlZCwgaXNQREZ9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge0J1dHRvbn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgQ2hlY2ttYXJrSWNvbiBmcm9tICcuL2NoZWNrbWFyay1pY29uJztcblxuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRTaXRlVG9nZ2xlRGF0YShwcm9wczogRXh0V3JhcHBlcikge1xuICAgIGNvbnN0IHtkYXRhLCBhY3Rpb25zfSA9IHByb3BzO1xuICAgIGNvbnN0IHRhYiA9IGRhdGEuYWN0aXZlVGFiO1xuXG4gICAgZnVuY3Rpb24gb25TaXRlVG9nZ2xlQ2xpY2soKSB7XG4gICAgICAgIGlmIChwZGYpIHtcbiAgICAgICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZUZvclBERjogIWRhdGEuc2V0dGluZ3MuZW5hYmxlRm9yUERGfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBhY3Rpb25zLnRvZ2dsZUFjdGl2ZVRhYigpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgcGRmID0gaXNQREYodGFiLnVybCk7XG4gICAgY29uc3QgdG9nZ2xlSGFzRWZmZWN0ID0gKFxuICAgICAgICBkYXRhLnNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzIHx8XG4gICAgICAgICghdGFiLmlzUHJvdGVjdGVkICYmICFwZGYpIHx8XG4gICAgICAgIHRhYi5pc0luamVjdGVkXG4gICAgKTtcbiAgICBjb25zdCBpc1NpdGVFbmFibGVkOiBib29sZWFuID0gaXNVUkxFbmFibGVkKHRhYi51cmwsIGRhdGEuc2V0dGluZ3MsIHRhYiwgZGF0YS5pc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKSAmJiBCb29sZWFuKHRhYi5pc0luamVjdGVkKTtcbiAgICBjb25zdCBob3N0ID0gZ2V0VVJMSG9zdE9yUHJvdG9jb2wodGFiLnVybCk7XG4gICAgY29uc3QgZGlzcGxheUhvc3QgPSBob3N0LnN0YXJ0c1dpdGgoJ3d3dy4nKSA/IGhvc3Quc3Vic3RyaW5nKDQpIDogaG9zdDtcblxuICAgIGNvbnN0IHVybFRleHQgPSBwZGYgPyAnUERGJyA6IGRpc3BsYXlIb3N0XG4gICAgICAgIC5zcGxpdCgnLicpXG4gICAgICAgIC5yZWR1Y2U8c3RyaW5nW10+KChlbGVtZW50cywgcGFydCwgaSkgPT4gZWxlbWVudHMuY29uY2F0KFxuICAgICAgICAgICAgaSA+IDAgPyA8d2JyIC8+IDogbnVsbCxcbiAgICAgICAgICAgIGAke2kgPiAwID8gJy4nIDogJyd9JHtwYXJ0fWBcbiAgICAgICAgKSwgW10pO1xuXG4gICAgcmV0dXJuIHt1cmxUZXh0LCBvblNpdGVUb2dnbGVDbGljaywgdG9nZ2xlSGFzRWZmZWN0LCBpc1NpdGVFbmFibGVkfTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2l0ZVRvZ2dsZUJ1dHRvbihwcm9wczogRXh0V3JhcHBlcikge1xuICAgIGNvbnN0IHt1cmxUZXh0LCBvblNpdGVUb2dnbGVDbGljaywgdG9nZ2xlSGFzRWZmZWN0LCBpc1NpdGVFbmFibGVkfSA9IGdldFNpdGVUb2dnbGVEYXRhKHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ3NpdGUtdG9nZ2xlJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnc2l0ZS10b2dnbGUtLWFjdGl2ZSc6IGlzU2l0ZUVuYWJsZWQsXG4gICAgICAgICAgICAgICAgJ3NpdGUtdG9nZ2xlLS1kaXNhYmxlZCc6IF9fVEhVTkRFUkJJUkRfXyB8fCAhdG9nZ2xlSGFzRWZmZWN0LFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9uY2xpY2s9e29uU2l0ZVRvZ2dsZUNsaWNrfVxuICAgICAgICA+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNpdGUtdG9nZ2xlX19tYXJrXCI+PENoZWNrbWFya0ljb24gaXNDaGVja2VkPXtpc1NpdGVFbmFibGVkfSAvPjwvc3Bhbj5cbiAgICAgICAgICAgIHsnICd9XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNpdGUtdG9nZ2xlX191cmxcIiA+e3VybFRleHR9PC9zcGFuPlxuICAgICAgICA8L0J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtpc0Nocm9taXVtfSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge2lzVVJMRW5hYmxlZCwgaXNQREYsIGlzTG9jYWxGaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtDb250cm9sR3JvdXB9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCBTaXRlVG9nZ2xlIGZyb20gJy4uL2NvbXBvbmVudHMvc2l0ZS10b2dnbGUnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBTaXRlVG9nZ2xlR3JvdXAocHJvcHM6IFZpZXdQcm9wcykge1xuICAgIGNvbnN0IHRhYiA9IHByb3BzLmRhdGEuYWN0aXZlVGFiO1xuICAgIGNvbnN0IGlzUGFnZUVuYWJsZWQgPSBpc1VSTEVuYWJsZWQodGFiLnVybCwgcHJvcHMuZGF0YS5zZXR0aW5ncywgdGFiLCBwcm9wcy5kYXRhLmlzQWxsb3dlZEZpbGVTY2hlbWVBY2Nlc3MpO1xuICAgIGNvbnN0IGlzRmlsZSA9IGlzQ2hyb21pdW0gJiYgaXNMb2NhbEZpbGUodGFiLnVybCk7XG4gICAgY29uc3Qge2lzRGFya1RoZW1lRGV0ZWN0ZWQsIGlzUHJvdGVjdGVkLCBpc0luRGFya0xpc3R9ID0gdGFiO1xuICAgIGxldCBkZXNjcmlwdGlvblRleHQgPSAnJztcblxuICAgIGlmIChpc0ZpbGUgJiYgIXByb3BzLmRhdGEuaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzcykge1xuICAgICAgICBkZXNjcmlwdGlvblRleHQgPSBnZXRMb2NhbE1lc3NhZ2UoJ2xvY2FsX2ZpbGVzX2ZvcmJpZGRlbicpO1xuICAgIH0gZWxzZSBpZiAoaXNQREYodGFiLnVybCkpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gaXNQYWdlRW5hYmxlZCA/ICdFbmFibGVkIGZvciBQREYgZmlsZXMnIDogJ0Rpc2FibGVkIGZvciBQREYgZmlsZXMnO1xuICAgIH0gZWxzZSBpZiAoaXNEYXJrVGhlbWVEZXRlY3RlZCkge1xuICAgICAgICBkZXNjcmlwdGlvblRleHQgPSAnRGFyayB0aGVtZSBkZXRlY3RlZCBvbiBwYWdlJztcbiAgICB9IGVsc2UgaWYgKGlzUGFnZUVuYWJsZWQpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gJ0VuYWJsZWQgZm9yIGN1cnJlbnQgd2Vic2l0ZSc7XG4gICAgfSBlbHNlIGlmIChpc1Byb3RlY3RlZCkge1xuICAgICAgICBkZXNjcmlwdGlvblRleHQgPSBnZXRMb2NhbE1lc3NhZ2UoJ3BhZ2VfcHJvdGVjdGVkJyk7XG4gICAgfSBlbHNlIGlmIChpc0luRGFya0xpc3QpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gZ2V0TG9jYWxNZXNzYWdlKCdwYWdlX2luX2RhcmtfbGlzdCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIGRlc2NyaXB0aW9uVGV4dCA9ICdEaXNhYmxlZCBmb3IgY3VycmVudCB3ZWJzaXRlJztcbiAgICB9XG5cbiAgICBjb25zdCBkZXNjcmlwdGlvbiA9IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ3NpdGUtdG9nZ2xlLWdyb3VwX19kZXNjcmlwdGlvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgJ3NpdGUtdG9nZ2xlLWdyb3VwX19kZXNjcmlwdGlvbi0tb24nOiBpc1BhZ2VFbmFibGVkLFxuICAgICAgICAgICAgICAgICdzaXRlLXRvZ2dsZS1ncm91cF9fZGVzY3JpcHRpb24tLW9mZic6ICFpc1BhZ2VFbmFibGVkLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgPntkZXNjcmlwdGlvblRleHR9PC9zcGFuPlxuICAgICk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q29udHJvbEdyb3VwIGNsYXNzPVwic2l0ZS10b2dnbGUtZ3JvdXBcIj5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cInNpdGUtdG9nZ2xlLWdyb3VwX19jb250cm9sXCI+XG4gICAgICAgICAgICAgICAgPFNpdGVUb2dnbGUgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAge2Rlc2NyaXB0aW9ufVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUaGVtZUNvbnRyb2wocHJvcHM6IHtsYWJlbDogTWFsZXZpYy5DaGlsZH0sIGNvbnRyb2xzOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cInRoZW1lLWNvbnRyb2xcIj5cbiAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cInRoZW1lLWNvbnRyb2xfX2xhYmVsXCI+XG4gICAgICAgICAgICAgICAge3Byb3BzLmxhYmVsfVxuICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgICAgIHtjb250cm9sc31cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0NvbG9yUGlja2VyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxudHlwZSBCZ0NvbG9yVmFsdWUgPSAnYXV0bycgfCBzdHJpbmc7XG5cbmludGVyZmFjZSBCZ0NvbG9yRWRpdG9yUHJvcHMge1xuICAgIHZhbHVlOiBCZ0NvbG9yVmFsdWU7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogQmdDb2xvclZhbHVlKSA9PiB2b2lkO1xuICAgIGNhblJlc2V0OiBib29sZWFuO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEJhY2tncm91bmRDb2xvckVkaXRvcihwcm9wczogQmdDb2xvckVkaXRvclByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIkJhY2tncm91bmRcIj5cbiAgICAgICAgICAgIDxDb2xvclBpY2tlclxuICAgICAgICAgICAgICAgIGNvbG9yPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgY2FuUmVzZXQ9e3Byb3BzLmNhblJlc2V0fVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9e3Byb3BzLm9uUmVzZXR9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFBlcmNlbnQodjogbnVtYmVyKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCR7dn0lYDtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7U2xpZGVyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCB7Zm9ybWF0UGVyY2VudH0gZnJvbSAnLi9mb3JtYXQnO1xuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCcmlnaHRuZXNzKHByb3BzOiB7dmFsdWU6IG51bWJlcjsgb25DaGFuZ2U6ICh2OiBudW1iZXIpID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD17Z2V0TG9jYWxNZXNzYWdlKCdicmlnaHRuZXNzJyl9PlxuICAgICAgICAgICAgPFNsaWRlclxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBtaW49ezUwfVxuICAgICAgICAgICAgICAgIG1heD17MTUwfVxuICAgICAgICAgICAgICAgIHN0ZXA9ezF9XG4gICAgICAgICAgICAgICAgZm9ybWF0VmFsdWU9e2Zvcm1hdFBlcmNlbnR9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7RHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5pbnRlcmZhY2UgQ29sb3JTY2hlbWVEcm9wRG93blByb3BzIHtcbiAgICBzZWxlY3RlZDogc3RyaW5nO1xuICAgIHZhbHVlczogQXJyYXk8e2lkOiBzdHJpbmc7IGNvbnRlbnQ6IHN0cmluZ30+O1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQ29sb3JTY2hlbWVEcm9wRG93bihwcm9wczogQ29sb3JTY2hlbWVEcm9wRG93blByb3BzKSB7XG4gICAgZnVuY3Rpb24gb25Db2xvclNjaGVtZUNoYW5nZSh2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKHZhbHVlKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiQ29sb3IgU2NoZW1lXCI+XG4gICAgICAgICAgICA8RHJvcERvd25cbiAgICAgICAgICAgICAgICBzZWxlY3RlZD17cHJvcHMuc2VsZWN0ZWR9XG4gICAgICAgICAgICAgICAgb3B0aW9ucz17cHJvcHMudmFsdWVzfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtvbkNvbG9yU2NoZW1lQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7U2xpZGVyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCB7Zm9ybWF0UGVyY2VudH0gZnJvbSAnLi9mb3JtYXQnO1xuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBDb250cmFzdChwcm9wczoge3ZhbHVlOiBudW1iZXI7IG9uQ2hhbmdlOiAodjogbnVtYmVyKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9e2dldExvY2FsTWVzc2FnZSgnY29udHJhc3QnKX0+XG4gICAgICAgICAgICA8U2xpZGVyXG4gICAgICAgICAgICAgICAgdmFsdWU9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgIG1pbj17NTB9XG4gICAgICAgICAgICAgICAgbWF4PXsxNTB9XG4gICAgICAgICAgICAgICAgc3RlcD17MX1cbiAgICAgICAgICAgICAgICBmb3JtYXRWYWx1ZT17Zm9ybWF0UGVyY2VudH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wcywgTWVzc2FnZUNTdG9VSSwgTWVzc2FnZVVJdG9DU30gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtNZXNzYWdlVHlwZUNTdG9VSSwgTWVzc2FnZVR5cGVVSXRvQ1N9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL21lc3NhZ2UnO1xuaW1wb3J0IHtnZXRVUkxIb3N0T3JQcm90b2NvbH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7QnV0dG9ufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQge3NhdmVGaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscyc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19GSVJFRk9YX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5cbmV4cG9ydCBmdW5jdGlvbiBFeHBvcnRUaGVtZSh7ZGF0YX06IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGNvbnN0IGRvY3VtZW50SWQgPSBkYXRhLmFjdGl2ZVRhYi5kb2N1bWVudElkITtcbiAgICBjb25zdCB0YWJJZCA9IGRhdGEuYWN0aXZlVGFiLmlkO1xuICAgIGNvbnN0IGxpc3RlbmVyID0gKHt0eXBlLCBkYXRhfTogTWVzc2FnZUNTdG9VSSwgc2VuZGVyOiBjaHJvbWUucnVudGltZS5NZXNzYWdlU2VuZGVyKSA9PiB7XG4gICAgICAgIGlmICh0eXBlID09PSBNZXNzYWdlVHlwZUNTdG9VSS5FWFBPUlRfQ1NTX1JFU1BPTlNFICYmIHNlbmRlci50YWIgJiYgc2VuZGVyLnRhYi5pZCA9PT0gdGFiSWQgJiYgKFxuICAgICAgICAgICAgX19DSFJPTUlVTV9NVjNfXyA/IHNlbmRlci5kb2N1bWVudElkID09PSBkb2N1bWVudElkIDpcbiAgICAgICAgICAgICAgICAoX19DSFJPTUlVTV9NVjJfXyA/ICghc2VuZGVyLmRvY3VtZW50SWQgfHwgc2VuZGVyLmRvY3VtZW50SWQgPT09IGRvY3VtZW50SWQpIDpcbiAgICAgICAgICAgICAgICAgICAgKChfX0ZJUkVGT1hfTVYyX18gfHwgX19USFVOREVSQklSRF9fKSA/ICghKHNlbmRlciBhcyBhbnkpLmNvbnRleHRJZCB8fCAoc2VuZGVyIGFzIGFueSkuY29udGV4dElkID09PSBkb2N1bWVudElkKSA6IHRydWUpKVxuICAgICAgICApKSB7XG4gICAgICAgICAgICBjb25zdCB1cmwgPSBnZXRVUkxIb3N0T3JQcm90b2NvbChzZW5kZXIudGFiIS51cmwhKS5yZXBsYWNlKC9bXmEtejAtMVxcLV0vZywgJy0nKTtcbiAgICAgICAgICAgIHNhdmVGaWxlKGBEYXJreXktJHt1cmx9LmNzc2AsIGRhdGEpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLnJlbW92ZUxpc3RlbmVyKGxpc3RlbmVyKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBhc3luYyBmdW5jdGlvbiBleHBvcnRDU1MoKSB7XG4gICAgICAgIGlmICghZGF0YS5hY3RpdmVUYWIgfHwgIWRhdGEuYWN0aXZlVGFiLmlkKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKGxpc3RlbmVyKTtcbiAgICAgICAgLy8gSGVyZSB3ZSB1c2UgYm90aCBmcmFtZUlkIGFuZCBkb2N1bWVudElkIGp1c3QgaW4gY2FzZSBwYWdlIGhhZCBhbHJlYWR5IHN0YXJ0ZWQgbmF2aWdhdGlvbiBhd2F5XG4gICAgICAgIGNocm9tZS50YWJzLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQ1M+KGRhdGEuYWN0aXZlVGFiLmlkLCB7dHlwZTogTWVzc2FnZVR5cGVVSXRvQ1MuRVhQT1JUX0NTU30sIChfX0NIUk9NSVVNX01WM19fIHx8IF9fQ0hST01JVU1fTVYyX18gJiYgZG9jdW1lbnRJZCkgPyB7ZnJhbWVJZDogMCwgZG9jdW1lbnRJZH0gOiB7ZnJhbWVJZDogMH0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgIG9uY2xpY2s9e2V4cG9ydENTU31cbiAgICAgICAgICAgIGNsYXNzPVwiZXhwb3J0LXRoZW1lLWJ1dHRvblwiXG4gICAgICAgID5cbiAgICAgICAgICAgIEV4cG9ydCBEeW5hbWljIFRoZW1lXG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7VGhlbWV9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7U2VsZWN0fSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuaW50ZXJmYWNlIEZvbnRQaWNrZXJQcm9wcyB7XG4gICAgdGhlbWU6IFRoZW1lO1xuICAgIGZvbnRzOiBzdHJpbmdbXTtcbiAgICBvbkNoYW5nZTogKGZvbnQ6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gRm9udFBpY2tlcihwcm9wczogRm9udFBpY2tlclByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIkZvbnQgbmFtZVwiPlxuICAgICAgICAgICAgPFNlbGVjdFxuICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICdmb250LXBpY2tlcic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICdmb250LXBpY2tlci0tZGlzYWJsZWQnOiAhcHJvcHMudGhlbWUudXNlRm9udCxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy50aGVtZS5mb250RmFtaWx5fVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgICAgICBvcHRpb25zPXtwcm9wcy5mb250cy5yZWR1Y2UoKG1hcCwgZm9udCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBtYXBbZm9udF0gPSAoXG4gICAgICAgICAgICAgICAgICAgICAgICA8ZGl2IHN0eWxlPXt7J2ZvbnQtZmFtaWx5JzogZm9udH19PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHtmb250fVxuICAgICAgICAgICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBtYXA7XG4gICAgICAgICAgICAgICAgfSwge30gYXMge1tmb250OiBzdHJpbmddOiBNYWxldmljLlNwZWN9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge1NsaWRlcn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQge2Zvcm1hdFBlcmNlbnR9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gR3JheXNjYWxlKHByb3BzOiB7dmFsdWU6IG51bWJlcjsgb25DaGFuZ2U6ICh2OiBudW1iZXIpID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD17Z2V0TG9jYWxNZXNzYWdlKCdncmF5c2NhbGUnKX0+XG4gICAgICAgICAgICA8U2xpZGVyXG4gICAgICAgICAgICAgICAgdmFsdWU9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgIG1pbj17MH1cbiAgICAgICAgICAgICAgICBtYXg9ezEwMH1cbiAgICAgICAgICAgICAgICBzdGVwPXsxfVxuICAgICAgICAgICAgICAgIGZvcm1hdFZhbHVlPXtmb3JtYXRQZXJjZW50fVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0Ryb3BEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gSW1tZWRpYXRlTW9kaWZ5KHByb3BzOiB7dmFsdWU6IGJvb2xlYW47IG9uQ2hhbmdlOiAodmFsdWU6IGJvb2xlYW4pID0+IHZvaWR9KSB7XG4gICAgY29uc3Qgb3B0aW9ucyA9IFt7aWQ6IHRydWUsIGNvbnRlbnQ6ICdZZXMnfSwge2lkOiBmYWxzZSwgY29udGVudDogJ05vJ31dO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJJbW1lZGlhdGUgbW9kaWZ5XCI+XG4gICAgICAgICAgICA8RHJvcERvd25cbiAgICAgICAgICAgICAgICBvcHRpb25zPXtvcHRpb25zfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgICAgICBzZWxlY3RlZD17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiZXhwb3J0IGVudW0gVGhlbWVFbmdpbmUge1xuICAgIGNzc0ZpbHRlciA9ICdjc3NGaWx0ZXInLFxuICAgIHN2Z0ZpbHRlciA9ICdzdmdGaWx0ZXInLFxuICAgIHN0YXRpY1RoZW1lID0gJ3N0YXRpY1RoZW1lJyxcbiAgICBkeW5hbWljVGhlbWUgPSAnZHluYW1pY1RoZW1lJ1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi4vLi4vLi4vLi4vZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7RHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7b3BlbkV4dGVuc2lvblBhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNb2RlKHByb3BzOiB7bW9kZTogVGhlbWVFbmdpbmU7IG9uQ2hhbmdlOiAobW9kZTogVGhlbWVFbmdpbmUpID0+IHZvaWR9KSB7XG4gICAgYXN5bmMgZnVuY3Rpb24gb3BlbkNTU0VkaXRvcigpIHtcbiAgICAgICAgYXdhaXQgb3BlbkV4dGVuc2lvblBhZ2UoJ3N0eWxlc2hlZXQtZWRpdG9yJyk7XG4gICAgfVxuXG4gICAgY29uc3QgbW9kZXMgPSBbXG4gICAgICAgIHtpZDogVGhlbWVFbmdpbmUuZHluYW1pY1RoZW1lLCBjb250ZW50OiBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9keW5hbWljJyl9LFxuICAgICAgICB7aWQ6IFRoZW1lRW5naW5lLmNzc0ZpbHRlciwgY29udGVudDogZ2V0TG9jYWxNZXNzYWdlKCdlbmdpbmVfZmlsdGVyJyl9LFxuICAgICAgICB7aWQ6IFRoZW1lRW5naW5lLnN2Z0ZpbHRlciwgY29udGVudDogZ2V0TG9jYWxNZXNzYWdlKCdlbmdpbmVfZmlsdGVyX3BsdXMnKX0sXG4gICAgICAgIHtpZDogVGhlbWVFbmdpbmUuc3RhdGljVGhlbWUsIGNvbnRlbnQ6IGdldExvY2FsTWVzc2FnZSgnZW5naW5lX3N0YXRpYycpfSxcbiAgICBdO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJNb2RlXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kZS1jb250cm9sLWNvbnRhaW5lclwiPlxuICAgICAgICAgICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgICAgICAgICBzZWxlY3RlZD17bW9kZXMuZmluZCgobSkgPT4gbS5pZCA9PT0gcHJvcHMubW9kZSkhLmlkfVxuICAgICAgICAgICAgICAgICAgICBvcHRpb25zPXttb2Rlc31cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICdzdGF0aWMtZWRpdC1idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ3N0YXRpYy1lZGl0LWJ1dHRvbi0taGlkZGVuJzogcHJvcHMubW9kZSAhPT0gVGhlbWVFbmdpbmUuc3RhdGljVGhlbWUsXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e29wZW5DU1NFZGl0b3J9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHtleHRlbmRUaGVtZURlZmF1bHRzfSBmcm9tICdAcGx1cy9kZWZhdWx0cyc7XG5pbXBvcnQgdHlwZSB7VGhlbWUsIFVzZXJTZXR0aW5nc30gZnJvbSAnLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge1RoZW1lRW5naW5lfSBmcm9tICcuL2dlbmVyYXRvcnMvdGhlbWUtZW5naW5lcyc7XG5pbXBvcnQge0F1dG9tYXRpb25Nb2RlfSBmcm9tICcuL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHR5cGUge1BhcnNlZENvbG9yU2NoZW1lQ29uZmlnfSBmcm9tICcuL3V0aWxzL2NvbG9yc2NoZW1lLXBhcnNlcic7XG5pbXBvcnQge2lzTWFjT1MsIGlzV2luZG93cywgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQsIGlzRWRnZSwgaXNNb2JpbGV9IGZyb20gJy4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fUExVU19fOiBib29sZWFuO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9DT0xPUlMgPSB7XG4gICAgZGFya1NjaGVtZToge1xuICAgICAgICBiYWNrZ3JvdW5kOiAnIzE4MWExYicsXG4gICAgICAgIHRleHQ6ICcjZThlNmUzJyxcbiAgICB9LFxuICAgIGxpZ2h0U2NoZW1lOiB7XG4gICAgICAgIGJhY2tncm91bmQ6ICcjZGNkYWQ3JyxcbiAgICAgICAgdGV4dDogJyMxODFhMWInLFxuICAgIH0sXG59O1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9USEVNRTogVGhlbWUgPSB7XG4gICAgbW9kZTogMSxcbiAgICBicmlnaHRuZXNzOiAxMDAsXG4gICAgY29udHJhc3Q6IDEwMCxcbiAgICBncmF5c2NhbGU6IDAsXG4gICAgc2VwaWE6IDAsXG4gICAgdXNlRm9udDogZmFsc2UsXG4gICAgZm9udEZhbWlseTogaXNNYWNPUyA/ICdIZWx2ZXRpY2EgTmV1ZScgOiBpc1dpbmRvd3MgPyAnU2Vnb2UgVUknIDogJ09wZW4gU2FucycsXG4gICAgdGV4dFN0cm9rZTogMCxcbiAgICBlbmdpbmU6IFRoZW1lRW5naW5lLmR5bmFtaWNUaGVtZSxcbiAgICBzdHlsZXNoZWV0OiAnJyxcbiAgICBkYXJrU2NoZW1lQmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLmJhY2tncm91bmQsXG4gICAgZGFya1NjaGVtZVRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS50ZXh0LFxuICAgIGxpZ2h0U2NoZW1lQmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS5iYWNrZ3JvdW5kLFxuICAgIGxpZ2h0U2NoZW1lVGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS50ZXh0LFxuICAgIHNjcm9sbGJhckNvbG9yOiAnJyxcbiAgICBzZWxlY3Rpb25Db2xvcjogJ2F1dG8nLFxuICAgIHN0eWxlU3lzdGVtQ29udHJvbHM6IF9fQ0hST01JVU1fTVYzX18gPyBmYWxzZSA6ICFpc0NTU0NvbG9yU2NoZW1lUHJvcFN1cHBvcnRlZCxcbiAgICBsaWdodENvbG9yU2NoZW1lOiAnRGVmYXVsdCcsXG4gICAgZGFya0NvbG9yU2NoZW1lOiAnRGVmYXVsdCcsXG4gICAgaW1tZWRpYXRlTW9kaWZ5OiBmYWxzZSxcbn07XG5cbmlmIChfX1BMVVNfXykge1xuICAgIGV4dGVuZFRoZW1lRGVmYXVsdHMoREVGQVVMVF9USEVNRSk7XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX0NPTE9SU0NIRU1FOiBQYXJzZWRDb2xvclNjaGVtZUNvbmZpZyA9IHtcbiAgICBsaWdodDoge1xuICAgICAgICBEZWZhdWx0OiB7XG4gICAgICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLmJhY2tncm91bmQsXG4gICAgICAgICAgICB0ZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLnRleHQsXG4gICAgICAgIH0sXG4gICAgfSxcbiAgICBkYXJrOiB7XG4gICAgICAgIERlZmF1bHQ6IHtcbiAgICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS5iYWNrZ3JvdW5kLFxuICAgICAgICAgICAgdGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLnRleHQsXG4gICAgICAgIH0sXG4gICAgfSxcbn07XG5cbmNvbnN0IGZpbHRlck1vZGVTaXRlcyA9IFtcbiAgICAnKi5vZmZpY2VhcHBzLmxpdmUuY29tJyxcbiAgICAnKi5zaGFyZXBvaW50LmNvbScsXG4gICAgJ2RvY3MuZ29vZ2xlLmNvbScsXG4gICAgJ29uZWRyaXZlLmxpdmUuY29tJyxcbl07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NFVFRJTkdTOiBVc2VyU2V0dGluZ3MgPSB7XG4gICAgc2NoZW1lVmVyc2lvbjogMCxcbiAgICBlbmFibGVkOiB0cnVlLFxuICAgIGZldGNoTmV3czogdHJ1ZSxcbiAgICB0aGVtZTogREVGQVVMVF9USEVNRSxcbiAgICBwcmVzZXRzOiBbXSxcbiAgICBjdXN0b21UaGVtZXM6IGZpbHRlck1vZGVTaXRlcy5tYXAoKHVybCkgPT4ge1xuICAgICAgICBjb25zdCBlbmdpbmU6IFRoZW1lRW5naW5lID0gVGhlbWVFbmdpbmUuY3NzRmlsdGVyO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgdXJsOiBbdXJsXSxcbiAgICAgICAgICAgIHRoZW1lOiB7Li4uREVGQVVMVF9USEVNRSwgZW5naW5lfSxcbiAgICAgICAgICAgIGJ1aWx0SW46IHRydWUsXG4gICAgICAgIH07XG4gICAgfSksXG4gICAgZW5hYmxlZEJ5RGVmYXVsdDogdHJ1ZSxcbiAgICBlbmFibGVkRm9yOiBbXSxcbiAgICBkaXNhYmxlZEZvcjogW10sXG4gICAgY2hhbmdlQnJvd3NlclRoZW1lOiBmYWxzZSxcbiAgICBzeW5jU2V0dGluZ3M6IHRydWUsXG4gICAgc3luY1NpdGVzRml4ZXM6IGZhbHNlLFxuICAgIGF1dG9tYXRpb246IHtcbiAgICAgICAgZW5hYmxlZDogaXNFZGdlICYmIGlzTW9iaWxlID8gdHJ1ZSA6IGZhbHNlLFxuICAgICAgICBtb2RlOiBpc0VkZ2UgJiYgaXNNb2JpbGUgPyBBdXRvbWF0aW9uTW9kZS5TWVNURU0gOiBBdXRvbWF0aW9uTW9kZS5OT05FLFxuICAgICAgICBiZWhhdmlvcjogJ09uT2ZmJyxcbiAgICB9LFxuICAgIHRpbWU6IHtcbiAgICAgICAgYWN0aXZhdGlvbjogJzE4OjAwJyxcbiAgICAgICAgZGVhY3RpdmF0aW9uOiAnOTowMCcsXG4gICAgfSxcbiAgICBsb2NhdGlvbjoge1xuICAgICAgICBsYXRpdHVkZTogbnVsbCxcbiAgICAgICAgbG9uZ2l0dWRlOiBudWxsLFxuICAgIH0sXG4gICAgcHJldmlld05ld0Rlc2lnbjogZmFsc2UsXG4gICAgcHJldmlld05ld2VzdERlc2lnbjogZmFsc2UsXG4gICAgZW5hYmxlRm9yUERGOiB0cnVlLFxuICAgIGVuYWJsZUZvclByb3RlY3RlZFBhZ2VzOiBmYWxzZSxcbiAgICBlbmFibGVDb250ZXh0TWVudXM6IGZhbHNlLFxuICAgIGRldGVjdERhcmtUaGVtZTogdHJ1ZSxcbn07XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0RFRkFVTFRfU0VUVElOR1N9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBSZXNldEJ1dHRvbn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBSZXNldEJ1dHRvbkdyb3VwKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBmdW5jdGlvbiByZXNldCgpIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5zZXRUaGVtZShERUZBVUxUX1NFVFRJTkdTLnRoZW1lKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgICAgIDxSZXNldEJ1dHRvbiBvbkNsaWNrPXtyZXNldH0+XG4gICAgICAgICAgICAgICAgICAgIFJlc2V0IHRvIGRlZmF1bHRzXG4gICAgICAgICAgICAgICAgPC9SZXNldEJ1dHRvbj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIFJlc3RvcmUgY3VycmVudCB0aGVtZSB2YWx1ZXMgdG8gZGVmYXVsdHNcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtEcm9wRG93bn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNjaGVtZShwcm9wczoge2lzRGFyazogYm9vbGVhbjsgb25DaGFuZ2U6IChkYXJrOiBib29sZWFuKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJTY2hlbWVcIj5cbiAgICAgICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgICAgIHNlbGVjdGVkPXtwcm9wcy5pc0Rhcmt9XG4gICAgICAgICAgICAgICAgb3B0aW9ucz17W1xuICAgICAgICAgICAgICAgICAgICB7aWQ6IHRydWUsIGNvbnRlbnQ6IGdldExvY2FsTWVzc2FnZSgnZGFyaycpfSxcbiAgICAgICAgICAgICAgICAgICAge2lkOiBmYWxzZSwgY29udGVudDogZ2V0TG9jYWxNZXNzYWdlKCdsaWdodCcpfSxcbiAgICAgICAgICAgICAgICBdfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0NvbG9yRHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG50eXBlIFNjcm9sbGJhckNvbG9yVmFsdWUgPSAnJyB8ICdhdXRvJyB8IHN0cmluZztcblxuaW50ZXJmYWNlIFNjcm9sbGJhckVkaXRvclByb3BzIHtcbiAgICB2YWx1ZTogU2Nyb2xsYmFyQ29sb3JWYWx1ZTtcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBTY3JvbGxiYXJDb2xvclZhbHVlKSA9PiB2b2lkO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNjcm9sbGJhckVkaXRvcihwcm9wczogU2Nyb2xsYmFyRWRpdG9yUHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiU2Nyb2xsYmFyXCI+XG4gICAgICAgICAgICA8Q29sb3JEcm9wRG93blxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBjb2xvclN1Z2dlc3Rpb249eycjOTU5Nzk5J31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgb25SZXNldD17cHJvcHMub25SZXNldH1cbiAgICAgICAgICAgICAgICBoYXNBdXRvT3B0aW9uXG4gICAgICAgICAgICAgICAgaGFzRGVmYXVsdE9wdGlvblxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Q29sb3JEcm9wRG93bn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbnR5cGUgU2VsZWN0aW9uQ29sb3JWYWx1ZSA9ICcnIHwgJ2F1dG8nIHwgc3RyaW5nO1xuXG5pbnRlcmZhY2UgU2VsZWN0aW9uRWRpdG9yUHJvcHMge1xuICAgIHZhbHVlOiBTZWxlY3Rpb25Db2xvclZhbHVlO1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IFNlbGVjdGlvbkNvbG9yVmFsdWUpID0+IHZvaWQ7XG4gICAgb25SZXNldDogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2VsZWN0aW9uQ29sb3JFZGl0b3IocHJvcHM6IFNlbGVjdGlvbkVkaXRvclByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIlNlbGVjdGlvblwiPlxuICAgICAgICAgICAgPENvbG9yRHJvcERvd25cbiAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgY29sb3JTdWdnZXN0aW9uPXsnIzAwNWNjYyd9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9e3Byb3BzLm9uUmVzZXR9XG4gICAgICAgICAgICAgICAgaGFzQXV0b09wdGlvblxuICAgICAgICAgICAgICAgIGhhc0RlZmF1bHRPcHRpb25cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge1NsaWRlcn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQge2Zvcm1hdFBlcmNlbnR9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2VwaWEocHJvcHM6IHt2YWx1ZTogbnVtYmVyOyBvbkNoYW5nZTogKHY6IG51bWJlcikgPT4gdm9pZH0pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPXtnZXRMb2NhbE1lc3NhZ2UoJ3NlcGlhJyl9PlxuICAgICAgICAgICAgPFNsaWRlclxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBtaW49ezB9XG4gICAgICAgICAgICAgICAgbWF4PXsxMDB9XG4gICAgICAgICAgICAgICAgc3RlcD17MX1cbiAgICAgICAgICAgICAgICBmb3JtYXRWYWx1ZT17Zm9ybWF0UGVyY2VudH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtEcm9wRG93bn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFN0eWxlU3lzdGVtQ29udHJvbHMocHJvcHM6IHt2YWx1ZTogYm9vbGVhbjsgb25DaGFuZ2U6ICh2YWx1ZTogYm9vbGVhbikgPT4gdm9pZH0pIHtcbiAgICBjb25zdCBvcHRpb25zID0gW3tpZDogdHJ1ZSwgY29udGVudDogJ1llcyd9LCB7aWQ6IGZhbHNlLCBjb250ZW50OiAnTm8nfV07XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIlN0eWxlIHN5c3RlbSBjb250cm9sc1wiPlxuICAgICAgICAgICAgPERyb3BEb3duXG4gICAgICAgICAgICAgICAgb3B0aW9ucz17b3B0aW9uc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Q29sb3JQaWNrZXJ9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG50eXBlIFRleHRDb2xvclZhbHVlID0gJ2F1dG8nIHwgc3RyaW5nO1xuXG5pbnRlcmZhY2UgVGV4dENvbG9yRWRpdG9yUHJvcHMge1xuICAgIHZhbHVlOiBUZXh0Q29sb3JWYWx1ZTtcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBUZXh0Q29sb3JWYWx1ZSkgPT4gdm9pZDtcbiAgICBjYW5SZXNldDogYm9vbGVhbjtcbiAgICBvblJlc2V0OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUZXh0Q29sb3JFZGl0b3IocHJvcHM6IFRleHRDb2xvckVkaXRvclByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIlRleHRcIj5cbiAgICAgICAgICAgIDxDb2xvclBpY2tlclxuICAgICAgICAgICAgICAgIGNvbG9yPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgY2FuUmVzZXQ9e3Byb3BzLmNhblJlc2V0fVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9e3Byb3BzLm9uUmVzZXR9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtTbGlkZXJ9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUZXh0U3Ryb2tlKHByb3BzOiB7dmFsdWU6IG51bWJlcjsgb25DaGFuZ2U6ICh2OiBudW1iZXIpID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIlRleHQgc3Ryb2tlXCI+XG4gICAgICAgICAgICA8U2xpZGVyXG4gICAgICAgICAgICAgICAgdmFsdWU9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgIG1pbj17MH1cbiAgICAgICAgICAgICAgICBtYXg9ezF9XG4gICAgICAgICAgICAgICAgc3RlcD17MC4xfVxuICAgICAgICAgICAgICAgIGZvcm1hdFZhbHVlPXtTdHJpbmd9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7RHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBVc2VGb250KHByb3BzOiB7dmFsdWU6IGJvb2xlYW47IG9uQ2hhbmdlOiAodmFsdWU6IGJvb2xlYW4pID0+IHZvaWR9KSB7XG4gICAgY29uc3Qgb3B0aW9ucyA9IFt7aWQ6IHRydWUsIGNvbnRlbnQ6ICdZZXMnfSwge2lkOiBmYWxzZSwgY29udGVudDogJ05vJ31dO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJDaGFuZ2UgZm9udFwiPlxuICAgICAgICAgICAgPERyb3BEb3duXG4gICAgICAgICAgICAgICAgb3B0aW9ucz17b3B0aW9uc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImZ1bmN0aW9uIGhleGlmeShudW1iZXI6IG51bWJlcik6IHN0cmluZyB7XG4gICAgcmV0dXJuICgobnVtYmVyIDwgMTYgPyAnMCcgOiAnJykgKyBudW1iZXIudG9TdHJpbmcoMTYpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdlbmVyYXRlVUlEKCk6IHN0cmluZyB7XG4gICAgaWYgKCdyYW5kb21VVUlEJyBpbiBjcnlwdG8pIHtcbiAgICAgICAgY29uc3QgdXVpZCA9IGNyeXB0by5yYW5kb21VVUlEKCk7XG4gICAgICAgIHJldHVybiB1dWlkLnN1YnN0cmluZygwLCA4KSArIHV1aWQuc3Vic3RyaW5nKDksIDEzKSArIHV1aWQuc3Vic3RyaW5nKDE0LCAxOCkgKyB1dWlkLnN1YnN0cmluZygxOSwgMjMpICsgdXVpZC5zdWJzdHJpbmcoMjQpO1xuICAgIH1cblxuICAgIGlmICgnZ2V0UmFuZG9tVmFsdWVzJyBpbiBjcnlwdG8pIHtcbiAgICAgICAgcmV0dXJuIEFycmF5LmZyb20oKGNyeXB0byBhcyBDcnlwdG8pLmdldFJhbmRvbVZhbHVlcyhuZXcgVWludDhBcnJheSgxNikpKS5tYXAoKHgpID0+IGhleGlmeSh4KSkuam9pbignJyk7XG4gICAgfVxuXG4gICAgcmV0dXJuIE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDIgKiogNTUpLnRvU3RyaW5nKDM2KTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1RoZW1lUHJlc2V0LCBWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2VuZXJhdGVVSUR9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VpZCc7XG5pbXBvcnQge2lzVVJMSW5MaXN0LCBpc1VSTE1hdGNoZWQsIGdldFVSTEhvc3RPclByb3RvY29sfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtEcm9wRG93biwgTWVzc2FnZUJveH0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHR5cGUge0Ryb3BEb3duT3B0aW9ufSBmcm9tICcuLi8uLi8uLi9jb250cm9scy9kcm9wZG93bic7XG5cbmludGVyZmFjZSBQcmVzZXRJdGVtU3RvcmUge1xuICAgIGlzQ29uZmlybWF0aW9uVmlzaWJsZTogYm9vbGVhbjtcbn1cblxuZnVuY3Rpb24gUHJlc2V0SXRlbShwcm9wczogVmlld1Byb3BzICYge3ByZXNldDogVGhlbWVQcmVzZXR9KSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZTogUHJlc2V0SXRlbVN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGZ1bmN0aW9uIG9uUmVtb3ZlQ2xpY2soZTogTW91c2VFdmVudCkge1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBzdG9yZS5pc0NvbmZpcm1hdGlvblZpc2libGUgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkNvbmZpcm1SZW1vdmVDbGljaygpIHtcbiAgICAgICAgY29uc3QgZmlsdGVyZWQgPSBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMuZmlsdGVyKChwKSA9PiBwLmlkICE9PSBwcm9wcy5wcmVzZXQuaWQpO1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtwcmVzZXRzOiBmaWx0ZXJlZH0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uQ2FuY2VsUmVtb3ZlQ2xpY2soKSB7XG4gICAgICAgIHN0b3JlLmlzQ29uZmlybWF0aW9uVmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBjb25zdCBjb25maXJtYXRpb24gPSBzdG9yZS5pc0NvbmZpcm1hdGlvblZpc2libGUgPyAoXG4gICAgICAgIDxNZXNzYWdlQm94XG4gICAgICAgICAgICBjYXB0aW9uPXtgQXJlIHlvdSBzdXJlIHlvdSB3YW50IHRvIHJlbW92ZSAke3Byb3BzLnByZXNldC5uYW1lfT9gfVxuICAgICAgICAgICAgb25PSz17b25Db25maXJtUmVtb3ZlQ2xpY2t9XG4gICAgICAgICAgICBvbkNhbmNlbD17b25DYW5jZWxSZW1vdmVDbGlja31cbiAgICAgICAgLz5cbiAgICApIDogbnVsbDtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwidGhlbWUtcHJlc2V0LXBpY2tlcl9fcHJlc2V0XCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRoZW1lLXByZXNldC1waWNrZXJfX3ByZXNldF9fbmFtZVwiPntwcm9wcy5wcmVzZXQubmFtZX08L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRoZW1lLXByZXNldC1waWNrZXJfX3ByZXNldF9fcmVtb3ZlLWJ1dHRvblwiIG9uY2xpY2s9e29uUmVtb3ZlQ2xpY2t9Pjwvc3Bhbj5cbiAgICAgICAgICAgIHtjb25maXJtYXRpb259XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5jb25zdCBNQVhfQUxMT1dFRF9QUkVTRVRTID0gMztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUHJlc2V0UGlja2VyKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCB0YWIgPSBwcm9wcy5kYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBob3N0ID0gZ2V0VVJMSG9zdE9yUHJvdG9jb2wodGFiLnVybCk7XG4gICAgY29uc3QgcHJlc2V0ID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLmZpbmQoXG4gICAgICAgICh7dXJsc30pID0+IGlzVVJMSW5MaXN0KHRhYi51cmwsIHVybHMpXG4gICAgKTtcbiAgICBjb25zdCBjdXN0b20gPSBwcm9wcy5kYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5maW5kKFxuICAgICAgICAoe3VybH0pID0+IGlzVVJMSW5MaXN0KHRhYi51cmwsIHVybClcbiAgICApO1xuXG4gICAgY29uc3Qgc2VsZWN0ZWRQcmVzZXRJZCA9IGN1c3RvbSA/ICdjdXN0b20nIDogcHJlc2V0ID8gcHJlc2V0LmlkIDogJ2RlZmF1bHQnO1xuXG4gICAgY29uc3QgZGVmYXVsdE9wdGlvbiA9IHtpZDogJ2RlZmF1bHQnLCBjb250ZW50OiAnVGhlbWUgZm9yIGFsbCB3ZWJzaXRlcyd9O1xuICAgIGNvbnN0IGFkZE5ld1ByZXNldE9wdGlvbiA9IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5sZW5ndGggPCBNQVhfQUxMT1dFRF9QUkVTRVRTID9cbiAgICAgICAge2lkOiAnYWRkLXByZXNldCcsIGNvbnRlbnQ6ICdcXHVmZjBiIENyZWF0ZSBuZXcgdGhlbWUnfSA6XG4gICAgICAgIG51bGw7XG4gICAgY29uc3QgdXNlclByZXNldHNPcHRpb25zID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLm1hcCgocHJlc2V0KSA9PiB7XG4gICAgICAgIGlmIChwcmVzZXQuaWQgPT09IHNlbGVjdGVkUHJlc2V0SWQpIHtcbiAgICAgICAgICAgIHJldHVybiB7aWQ6IHByZXNldC5pZCwgY29udGVudDogcHJlc2V0Lm5hbWV9O1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBpZDogcHJlc2V0LmlkLFxuICAgICAgICAgICAgY29udGVudDogPFByZXNldEl0ZW0gey4uLnByb3BzfSBwcmVzZXQ9e3ByZXNldH0gLz4sXG4gICAgICAgIH07XG4gICAgfSk7XG4gICAgY29uc3QgY3VzdG9tU2l0ZVByZXNldE9wdGlvbiA9IHtcbiAgICAgICAgaWQ6ICdjdXN0b20nLFxuICAgICAgICBjb250ZW50OiBgJHtzZWxlY3RlZFByZXNldElkID09PSAnY3VzdG9tJyA/ICdcXHUyNjA1JyA6ICdcXHUyNjA2J30gVGhlbWUgZm9yICR7aG9zdH1gLFxuICAgIH07XG5cbiAgICBjb25zdCBkcm9wZG93bk9wdGlvbnMgPSBbXG4gICAgICAgIGRlZmF1bHRPcHRpb24sXG4gICAgICAgIC4uLnVzZXJQcmVzZXRzT3B0aW9ucyxcbiAgICAgICAgYWRkTmV3UHJlc2V0T3B0aW9uLFxuICAgICAgICBjdXN0b21TaXRlUHJlc2V0T3B0aW9uLFxuICAgIF0uZmlsdGVyKEJvb2xlYW4pIGFzIEFycmF5PERyb3BEb3duT3B0aW9uPHN0cmluZz4+O1xuXG4gICAgZnVuY3Rpb24gb25QcmVzZXRDaGFuZ2UoaWQ6IHN0cmluZykge1xuICAgICAgICBjb25zdCBmaWx0ZXJlZEN1c3RvbVRoZW1lcyA9IHByb3BzLmRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzLmZpbHRlcigoe3VybH0pID0+ICFpc1VSTEluTGlzdCh0YWIudXJsLCB1cmwpKTtcbiAgICAgICAgY29uc3QgZmlsdGVyZWRQcmVzZXRzID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLm1hcCgocHJlc2V0KSA9PiB7XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIC4uLnByZXNldCxcbiAgICAgICAgICAgICAgICB1cmxzOiBwcmVzZXQudXJscy5maWx0ZXIoKHRlbXBsYXRlKSA9PiAhaXNVUkxNYXRjaGVkKHRhYi51cmwsIHRlbXBsYXRlKSksXG4gICAgICAgICAgICB9O1xuICAgICAgICB9KTtcbiAgICAgICAgaWYgKGlkID09PSAnZGVmYXVsdCcpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGN1c3RvbVRoZW1lczogZmlsdGVyZWRDdXN0b21UaGVtZXMsXG4gICAgICAgICAgICAgICAgcHJlc2V0czogZmlsdGVyZWRQcmVzZXRzLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSBpZiAoaWQgPT09ICdjdXN0b20nKSB7XG4gICAgICAgICAgICBjb25zdCBleHRlbmRlZCA9IGZpbHRlcmVkQ3VzdG9tVGhlbWVzLmNvbmNhdCh7XG4gICAgICAgICAgICAgICAgdXJsOiBbaG9zdF0sXG4gICAgICAgICAgICAgICAgdGhlbWU6IHsuLi5wcm9wcy5kYXRhLnNldHRpbmdzLnRoZW1lfSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgY3VzdG9tVGhlbWVzOiBleHRlbmRlZCxcbiAgICAgICAgICAgICAgICBwcmVzZXRzOiBmaWx0ZXJlZFByZXNldHMsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIGlmIChpZCA9PT0gJ2FkZC1wcmVzZXQnKSB7XG4gICAgICAgICAgICBsZXQgbmV3UHJlc2V0TmFtZTogc3RyaW5nO1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgICAgICAgbmV3UHJlc2V0TmFtZSA9IGBUaGVtZSAke2kgKyAxfWA7XG4gICAgICAgICAgICAgICAgaWYgKHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5ldmVyeSgocCkgPT4gcC5uYW1lICE9PSBuZXdQcmVzZXROYW1lKSkge1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IGV4dGVuZGVkID0gZmlsdGVyZWRQcmVzZXRzLmNvbmNhdCh7XG4gICAgICAgICAgICAgICAgaWQ6IGBwcmVzZXQtJHtnZW5lcmF0ZVVJRCgpfWAsXG4gICAgICAgICAgICAgICAgbmFtZTogbmV3UHJlc2V0TmFtZSEsXG4gICAgICAgICAgICAgICAgdXJsczogW2hvc3RdLFxuICAgICAgICAgICAgICAgIHRoZW1lOiB7Li4ucHJvcHMuZGF0YS5zZXR0aW5ncy50aGVtZX0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGN1c3RvbVRoZW1lczogZmlsdGVyZWRDdXN0b21UaGVtZXMsXG4gICAgICAgICAgICAgICAgcHJlc2V0czogZXh0ZW5kZWQsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGNob3NlblByZXNldElkID0gaWQ7XG4gICAgICAgICAgICBjb25zdCBleHRlbmRlZCA9IGZpbHRlcmVkUHJlc2V0cy5tYXAoKHByZXNldCkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChwcmVzZXQuaWQgPT09IGNob3NlblByZXNldElkKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAuLi5wcmVzZXQsXG4gICAgICAgICAgICAgICAgICAgICAgICB1cmxzOiBwcmVzZXQudXJscy5jb25jYXQoaG9zdCksXG4gICAgICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHJldHVybiBwcmVzZXQ7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGN1c3RvbVRoZW1lczogZmlsdGVyZWRDdXN0b21UaGVtZXMsXG4gICAgICAgICAgICAgICAgcHJlc2V0czogZXh0ZW5kZWQsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgY2xhc3M9XCJ0aGVtZS1wcmVzZXQtcGlja2VyXCJcbiAgICAgICAgICAgIHNlbGVjdGVkPXtzZWxlY3RlZFByZXNldElkfVxuICAgICAgICAgICAgb3B0aW9ucz17ZHJvcGRvd25PcHRpb25zfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uUHJlc2V0Q2hhbmdlfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQgdHlwZSB7VGhlbWUsIFZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc1VSTEluTGlzdH0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdXJsJztcblxuaW50ZXJmYWNlIFRoZW1lUHJlc2V0cyB7XG4gICAgdGhlbWU6IFRoZW1lO1xuICAgIGNoYW5nZTogKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDdXJyZW50VGhlbWVQcmVzZXQocHJvcHM6IFZpZXdQcm9wcyk6IFRoZW1lUHJlc2V0cyB7XG4gICAgY29uc3QgY3VzdG9tID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZChcbiAgICAgICAgKHt1cmx9KSA9PiBpc1VSTEluTGlzdChwcm9wcy5kYXRhLmFjdGl2ZVRhYi51cmwsIHVybClcbiAgICApO1xuICAgIGNvbnN0IHByZXNldCA9IGN1c3RvbSA/IG51bGwgOiBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMuZmluZChcbiAgICAgICAgKHt1cmxzfSkgPT4gaXNVUkxJbkxpc3QocHJvcHMuZGF0YS5hY3RpdmVUYWIudXJsLCB1cmxzKVxuICAgICk7XG4gICAgbGV0IHRoZW1lID0gY3VzdG9tID9cbiAgICAgICAgY3VzdG9tLnRoZW1lIDpcbiAgICAgICAgcHJlc2V0ID9cbiAgICAgICAgICAgIHByZXNldC50aGVtZSA6XG4gICAgICAgICAgICBwcm9wcy5kYXRhLnNldHRpbmdzLnRoZW1lO1xuICAgIGlmIChwcm9wcy5kYXRhLmZvcmNlZFNjaGVtZSkge1xuICAgICAgICBjb25zdCBtb2RlID0gcHJvcHMuZGF0YS5mb3JjZWRTY2hlbWUgPT09ICdkYXJrJyA/IDEgOiAwO1xuICAgICAgICB0aGVtZSA9IHsuLi50aGVtZSwgbW9kZX07XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0VGhlbWUoY29uZmlnOiBQYXJ0aWFsPFRoZW1lPikge1xuICAgICAgICBpZiAoY3VzdG9tKSB7XG4gICAgICAgICAgICBjdXN0b20udGhlbWUgPSB7Li4uY3VzdG9tLnRoZW1lLCAuLi5jb25maWd9O1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgY3VzdG9tVGhlbWVzOiBwcm9wcy5kYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2UgaWYgKHByZXNldCkge1xuICAgICAgICAgICAgcHJlc2V0LnRoZW1lID0gey4uLnByZXNldC50aGVtZSwgLi4uY29uZmlnfTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIHByZXNldHM6IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5zZXRUaGVtZShjb25maWcpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChcbiAgICAgICAgICAgIGNvbmZpZy5tb2RlICE9IG51bGwgJiZcbiAgICAgICAgICAgIHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5iZWhhdmlvciA9PT0gJ1NjaGVtZSdcbiAgICAgICAgKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBhdXRvbWF0aW9uOiB7Li4ucHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57ZW5hYmxlZDogZmFsc2V9fSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgICAgdGhlbWUsXG4gICAgICAgIGNoYW5nZTogc2V0VGhlbWUsXG4gICAgfTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtUaGVtZSwgVmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtCcmlnaHRuZXNzLCBDb250cmFzdCwgU2NoZW1lLCBNb2RlfSBmcm9tICcuLi90aGVtZS9jb250cm9scyc7XG5pbXBvcnQgVGhlbWVQcmVzZXRQaWNrZXIgZnJvbSAnLi4vdGhlbWUvcHJlc2V0LXBpY2tlcic7XG5pbXBvcnQge2dldEN1cnJlbnRUaGVtZVByZXNldH0gZnJvbSAnLi4vdGhlbWUvdXRpbHMnO1xuXG5mdW5jdGlvbiBUaGVtZUNvbnRyb2xzKHByb3BzOiB7dGhlbWU6IFRoZW1lOyBvbkNoYW5nZTogKHRoZW1lOiBQYXJ0aWFsPFRoZW1lPikgPT4gdm9pZH0pIHtcbiAgICBjb25zdCB7dGhlbWUsIG9uQ2hhbmdlfSA9IHByb3BzO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uIG0tdGhlbWUtY29udHJvbHNcIj5cbiAgICAgICAgICAgIDxCcmlnaHRuZXNzXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmJyaWdodG5lc3N9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBvbkNoYW5nZSh7YnJpZ2h0bmVzczogdn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxDb250cmFzdFxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5jb250cmFzdH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IG9uQ2hhbmdlKHtjb250cmFzdDogdn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxTY2hlbWVcbiAgICAgICAgICAgICAgICBpc0Rhcms9e3RoZW1lLm1vZGUgPT09IDF9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhpc0RhcmspID0+IG9uQ2hhbmdlKHttb2RlOiBpc0RhcmsgPyAxIDogMH0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxNb2RlXG4gICAgICAgICAgICAgICAgbW9kZT17dGhlbWUuZW5naW5lfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsobW9kZSkgPT4gb25DaGFuZ2Uoe2VuZ2luZTogbW9kZX0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRoZW1lR3JvdXAocHJvcHM6IFZpZXdQcm9wcyAmIHtvblRoZW1lTmF2Q2xpY2s6ICgpID0+IHZvaWR9KSB7XG4gICAgY29uc3QgcHJlc2V0ID0gZ2V0Q3VycmVudFRoZW1lUHJlc2V0KHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0aGVtZS1ncm91cFwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInRoZW1lLWdyb3VwX19wcmVzZXRzLXdyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICA8VGhlbWVQcmVzZXRQaWNrZXIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwidGhlbWUtZ3JvdXBfX2NvbnRyb2xzLXdyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICA8VGhlbWVDb250cm9sc1xuICAgICAgICAgICAgICAgICAgICB0aGVtZT17cHJlc2V0LnRoZW1lfVxuICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJlc2V0LmNoYW5nZX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJ0aGVtZS1ncm91cF9fbW9yZS1idXR0b25cIiBvbmNsaWNrPXtwcm9wcy5vblRoZW1lTmF2Q2xpY2t9PlxuICAgICAgICAgICAgICAgICAgICBTZWUgYWxsIG9wdGlvbnNcbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGxhYmVsIGNsYXNzPVwidGhlbWUtZ3JvdXBfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgQ29uZmlndXJlIHRoZW1lXG4gICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtOYXZCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IEFwcFN3aXRjaCBmcm9tICcuL2FwcC1zd2l0Y2gnO1xuaW1wb3J0IEhlbHBHcm91cCBmcm9tICcuL2hlbHAnO1xuaW1wb3J0IFNpdGVUb2dnbGVHcm91cCBmcm9tICcuL3NpdGUtdG9nZ2xlJztcbmltcG9ydCBUaGVtZUdyb3VwIGZyb20gJy4vdGhlbWUtZ3JvdXAnO1xuXG5mdW5jdGlvbiBTd2l0Y2hHcm91cChwcm9wczogVmlld1Byb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEFycmF5PlxuICAgICAgICAgICAgPEFwcFN3aXRjaCB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICA8U2l0ZVRvZ2dsZUdyb3VwIHsuLi5wcm9wc30gLz5cbiAgICAgICAgPC9BcnJheT5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBTZXR0aW5nc05hdkJ1dHRvbihwcm9wczoge29uQ2xpY2s6ICgpID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPE5hdkJ1dHRvbiBvbkNsaWNrPXtwcm9wcy5vbkNsaWNrfT5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic2V0dGluZ3MtYnV0dG9uLWljb25cIiAvPlxuICAgICAgICAgICAgU2V0dGluZ3NcbiAgICAgICAgPC9OYXZCdXR0b24+XG4gICAgKTtcbn1cblxudHlwZSBNYWluUGFnZVByb3BzID0gVmlld1Byb3BzICYge1xuICAgIG9uVGhlbWVOYXZDbGljazogKCkgPT4gdm9pZDtcbiAgICBvblNldHRpbmdzTmF2Q2xpY2s6ICgpID0+IHZvaWQ7XG59O1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNYWluUGFnZShwcm9wczogTWFpblBhZ2VQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxBcnJheT5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPFN3aXRjaEdyb3VwIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvc2VjdGlvbj5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPFRoZW1lR3JvdXAgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJtLXNlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8U2V0dGluZ3NOYXZCdXR0b24gb25DbGljaz17cHJvcHMub25TZXR0aW5nc05hdkNsaWNrfSAvPlxuICAgICAgICAgICAgICAgIDxIZWxwR3JvdXAgLz5cbiAgICAgICAgICAgIDwvc2VjdGlvbj5cbiAgICAgICAgPC9BcnJheT5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7TmV3cywgVmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldER1cmF0aW9ufSBmcm9tICcuLi8uLi8uLi91dGlscy90aW1lJztcblxuZnVuY3Rpb24gaXNGcmVzaChuOiBOZXdzKSB7XG4gICAgdHJ5IHtcbiAgICAgICAgY29uc3Qgbm93ID0gRGF0ZS5ub3coKTtcbiAgICAgICAgY29uc3QgZGF0ZSA9IChuZXcgRGF0ZShuLmRhdGUpKS5nZXRUaW1lKCk7XG4gICAgICAgIHJldHVybiAobm93IC0gZGF0ZSkgPCBnZXREdXJhdGlvbih7ZGF5czogMzB9KTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gTmV3c0xpbmsocHJvcHM6IHtuZXdzOiBOZXdzOyBpc1NtYWxsPzogYm9vbGVhbjsgb25DbGljaz86ICgpID0+IHZvaWR9KSB7XG4gICAgY29uc3Qge25ld3N9ID0gcHJvcHM7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdlxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnbmV3cy1zZWN0aW9uX19uZXdzJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnbmV3cy1zZWN0aW9uX19uZXdzLS1oaWdobGlnaHQnOiAhbmV3cy5yZWFkICYmIGlzRnJlc2gobmV3cyksXG4gICAgICAgICAgICAgICAgJ25ld3Mtc2VjdGlvbl9fbmV3cy0taGFzLWljb24nOiBuZXdzLmljb24sXG4gICAgICAgICAgICAgICAgJ25ld3Mtc2VjdGlvbl9fbmV3cy0tc21hbGwnOiBwcm9wcy5pc1NtYWxsLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9uY2xpY2s9e3Byb3BzLm9uQ2xpY2t9XG4gICAgICAgID5cbiAgICAgICAgICAgIHtuZXdzLmljb24gP1xuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwibmV3cy1zZWN0aW9uX19uZXdzX19pY29uXCJcbiAgICAgICAgICAgICAgICAgICAgc3R5bGU9e3snYmFja2dyb3VuZC1pbWFnZSc6IGB1cmwoJyR7bmV3cy5pY29ufScpYH19XG4gICAgICAgICAgICAgICAgPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICA6IG51bGx9XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm5ld3Mtc2VjdGlvbl9fbmV3c19fdGV4dFwiPntuZXdzLmhlYWRsaW5lfTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTmV3c1NlY3Rpb24ocHJvcHM6IFZpZXdQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmUgPSBjb250ZXh0LmdldFN0b3JlKHtcbiAgICAgICAgZXhwYW5kZWQ6IGZhbHNlLFxuICAgICAgICBkaWROZXdzU2xpZGVJbjogZmFsc2UsXG4gICAgfSk7XG4gICAgY29uc3Qge2V4cGFuZGVkLCBkaWROZXdzU2xpZGVJbn0gPSBzdG9yZTtcblxuICAgIGNvbnN0IG5ld3MgPSBwcm9wcy5kYXRhLm5ld3M7XG4gICAgY29uc3QgbGF0ZXN0ID0gbmV3cyAmJiBuZXdzLmxlbmd0aCA+IDAgPyBuZXdzWzBdIDogbnVsbDtcblxuICAgIGZ1bmN0aW9uIG1hcmtMYXRlc3RBc1JlYWQoKSB7XG4gICAgICAgIGlmIChsYXRlc3QpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMubWFya05ld3NBc1JlYWQoW2xhdGVzdC5pZF0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlTmV3cygpIHtcbiAgICAgICAgaWYgKGV4cGFuZGVkKSB7XG4gICAgICAgICAgICBtYXJrTGF0ZXN0QXNSZWFkKCk7XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUuZXhwYW5kZWQgPSAhZXhwYW5kZWQ7XG4gICAgICAgIHN0b3JlLmRpZE5ld3NTbGlkZUluID0gZGlkTmV3c1NsaWRlSW4gfHwgIXN0b3JlLmV4cGFuZGVkO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKCgpID0+IHtcbiAgICAgICAgaWYgKGxhdGVzdCAmJiAhbGF0ZXN0LnJlYWQgJiYgIXN0b3JlLmV4cGFuZGVkICYmICFzdG9yZS5kaWROZXdzU2xpZGVJbikge1xuICAgICAgICAgICAgc2V0VGltZW91dCh0b2dnbGVOZXdzLCA3NTApO1xuICAgICAgICB9XG4gICAgfSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPXt7J25ld3Mtc2VjdGlvbic6IHRydWUsICduZXdzLXNlY3Rpb24tLWV4cGFuZGVkJzogZXhwYW5kZWR9fT5cbiAgICAgICAgICAgIHtsYXRlc3QgPyA8TmV3c0xpbmsgaXNTbWFsbCBuZXdzPXtsYXRlc3R9IG9uQ2xpY2s9e21hcmtMYXRlc3RBc1JlYWR9IC8+IDogbnVsbH1cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJuZXdzLXNlY3Rpb25fX3BvcG92ZXJcIj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwibmV3cy1zZWN0aW9uX19wb3BvdmVyX190b3BcIj5cbiAgICAgICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm5ld3Mtc2VjdGlvbl9fdGl0bGVcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIFdoYXQncyBOZXdcbiAgICAgICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgICAgIDxzcGFuIHJvbGU9XCJidXR0b25cIiBjbGFzcz1cIm5ld3Mtc2VjdGlvbl9fY2xvc2VcIiBvbmNsaWNrPXt0b2dnbGVOZXdzfT7inJU8L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAge2xhdGVzdCA/IDxOZXdzTGluayBuZXdzPXtsYXRlc3R9IG9uQ2xpY2s9e21hcmtMYXRlc3RBc1JlYWR9IC8+IDogbnVsbH1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuaW50ZXJmYWNlIFBhZ2VQcm9wcyB7XG4gICAgaWQ6IHN0cmluZztcbiAgICBhY3RpdmU/OiBib29sZWFuO1xuICAgIGZpcnN0PzogYm9vbGVhbjtcbiAgICBvbkJhY2tCdXR0b25DbGljaz86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBQYWdlKHByb3BzOiBQYWdlUHJvcHMsIGNvbnRlbnQ6IE1hbGV2aWMuU3BlYykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9e3sncGFnZSc6IHRydWUsICdwYWdlLS1hY3RpdmUnOiBwcm9wcy5hY3RpdmV9fT5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJwYWdlX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAge2NvbnRlbnR9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIHtwcm9wcy5maXJzdCA/IG51bGwgOiAoXG4gICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz1cInBhZ2VfX2JhY2stYnV0dG9uXCIgb25jbGljaz17cHJvcHMub25CYWNrQnV0dG9uQ2xpY2t9PlxuICAgICAgICAgICAgICAgICAgICBCYWNrXG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICApfVxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuXG5pbnRlcmZhY2UgUGFnZVZpZXdlclByb3BzIHtcbiAgICBhY3RpdmVQYWdlOiBzdHJpbmc7XG4gICAgb25CYWNrQnV0dG9uQ2xpY2s6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBQYWdlVmlld2VyKFxuICAgIHByb3BzOiBQYWdlVmlld2VyUHJvcHMsXG4gICAgLi4ucGFnZXM6IEFycmF5PE1hbGV2aWMuQ29tcG9uZW50U3BlYzxQYWdlUHJvcHM+PlxuKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz1cInBhZ2Utdmlld2VyXCI+XG4gICAgICAgICAgICB7cGFnZXMubWFwKChwYWdlU3BlYywgaSkgPT4ge1xuICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgIC4uLnBhZ2VTcGVjLFxuICAgICAgICAgICAgICAgICAgICBwcm9wczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgLi4ucGFnZVNwZWMucHJvcHMsXG4gICAgICAgICAgICAgICAgICAgICAgICBhY3RpdmU6IHByb3BzLmFjdGl2ZVBhZ2UgPT09IHBhZ2VTcGVjLnByb3BzLmlkLFxuICAgICAgICAgICAgICAgICAgICAgICAgZmlyc3Q6IGkgPT09IDAsXG4gICAgICAgICAgICAgICAgICAgICAgICBvbkJhY2tCdXR0b25DbGljazogcHJvcHMub25CYWNrQnV0dG9uQ2xpY2ssXG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgfSBhcyBNYWxldmljLkNvbXBvbmVudFNwZWM8UGFnZVByb3BzPjtcbiAgICAgICAgICAgIH0pfVxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbnRlcmZhY2UgQ29sbGFwc2libGVQYW5lbFN0b3JlIHtcbiAgICBhY3RpdmVHcm91cDogc3RyaW5nO1xufVxuXG5mdW5jdGlvbiBDb2xsYXBzaWJsZVBhbmVsKHt9LCAuLi5ncm91cHM6IEFycmF5PE1hbGV2aWMuQ29tcG9uZW50U3BlYzxDb2xsYXBzaWJsZUdyb3VwUHJvcHM+Pikge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmU6IENvbGxhcHNpYmxlUGFuZWxTdG9yZSA9IGNvbnRleHQuc3RvcmU7XG4gICAgaWYgKHN0b3JlLmFjdGl2ZUdyb3VwID09IG51bGwpIHtcbiAgICAgICAgc3RvcmUuYWN0aXZlR3JvdXAgPSBncm91cHNbMF0ucHJvcHMuaWQ7XG4gICAgfVxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb2xsYXBzaWJsZS1wYW5lbFwiPlxuICAgICAgICAgICAgey4uLmdyb3Vwcy5tYXAoKHNwZWMsIGkpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBhY3RpdmVJbmRleCA9IGdyb3Vwcy5maW5kSW5kZXgoKGcpID0+IHN0b3JlLmFjdGl2ZUdyb3VwID09PSBnLnByb3BzLmlkKTtcbiAgICAgICAgICAgICAgICBjb25zdCBjb2xsYXBzZWQgPSBpICE9PSBhY3RpdmVJbmRleDtcbiAgICAgICAgICAgICAgICBjb25zdCBjb2xsYXBzZVRvcCA9IGkgPCBhY3RpdmVJbmRleDtcbiAgICAgICAgICAgICAgICBjb25zdCBjb2xsYXBzZUJvdHRvbSA9IGkgPiBhY3RpdmVJbmRleDtcbiAgICAgICAgICAgICAgICBjb25zdCBvbkV4cGFuZCA9ICgpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuYWN0aXZlR3JvdXAgPSBzcGVjLnByb3BzLmlkO1xuICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICAgICAgLi4uc3BlYyxcbiAgICAgICAgICAgICAgICAgICAgcHJvcHM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIC4uLnNwZWMucHJvcHMsXG4gICAgICAgICAgICAgICAgICAgICAgICBjb2xsYXBzZWQsXG4gICAgICAgICAgICAgICAgICAgICAgICBjb2xsYXBzZUJvdHRvbSxcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbGxhcHNlVG9wLFxuICAgICAgICAgICAgICAgICAgICAgICAgb25FeHBhbmQsXG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgIH0pfVxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuXG5pbnRlcmZhY2UgQ29sbGFwc2libGVHcm91cFByb3BzIHtcbiAgICBpZDogc3RyaW5nO1xuICAgIGxhYmVsOiBzdHJpbmc7XG4gICAgY29sbGFwc2VkPzogYm9vbGVhbjtcbiAgICBjb2xsYXBzZUJvdHRvbT86IGJvb2xlYW47XG4gICAgY29sbGFwc2VUb3A/OiBib29sZWFuO1xuICAgIG9uRXhwYW5kPzogKCkgPT4gdm9pZDtcbn1cblxuZnVuY3Rpb24gR3JvdXAocHJvcHM6IENvbGxhcHNpYmxlR3JvdXBQcm9wcywgY29udGVudDogTWFsZXZpYy5DaGlsZCkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXZcbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2NvbGxhcHNpYmxlLXBhbmVsX19ncm91cCc6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2NvbGxhcHNpYmxlLXBhbmVsX19ncm91cC0tY29sbGFwc2VkJzogcHJvcHMuY29sbGFwc2VkLFxuICAgICAgICAgICAgICAgICdjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXAtLWNvbGxhcHNlLXRvcCc6IHByb3BzLmNvbGxhcHNlVG9wLFxuICAgICAgICAgICAgICAgICdjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXAtLWNvbGxhcHNlLWJvdHRvbSc6IHByb3BzLmNvbGxhcHNlQm90dG9tLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNvbGxhcHNpYmxlLXBhbmVsX19ncm91cF9fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIHtjb250ZW50fVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8c3BhbiByb2xlPVwiYnV0dG9uXCIgY2xhc3M9XCJjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXBfX2V4cGFuZC1idXR0b25cIiBvbmNsaWNrPXtwcm9wcy5vbkV4cGFuZH0+XG4gICAgICAgICAgICAgICAge3Byb3BzLmxhYmVsfVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbGxhcHNpYmxlUGFuZWwsIHtHcm91cH0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtERUZBVUxUX1NFVFRJTkdTLCBERUZBVUxUX1RIRU1FLCBERUZBVUxUX0NPTE9SU30gZnJvbSAnLi4vLi4vLi4vLi4vZGVmYXVsdHMnO1xuaW1wb3J0IHR5cGUge1RoZW1lLCBWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7VGhlbWVFbmdpbmV9IGZyb20gJy4uLy4uLy4uLy4uL2dlbmVyYXRvcnMvdGhlbWUtZW5naW5lcyc7XG5pbXBvcnQgdHlwZSB7UGFyc2VkQ29sb3JTY2hlbWVDb25maWd9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2NvbG9yc2NoZW1lLXBhcnNlcic7XG5pbXBvcnQge2lzVVJMRW5hYmxlZCwgaXNVUkxJbkxpc3R9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge1xuICAgIEJhY2tncm91bmRDb2xvcixcbiAgICBCcmlnaHRuZXNzLFxuICAgIENvbG9yU2NoZW1lRHJvcERvd24sXG4gICAgQ29udHJhc3QsXG4gICAgRXhwb3J0VGhlbWUsXG4gICAgRm9udFBpY2tlcixcbiAgICBHcmF5c2NhbGUsXG4gICAgSW1tZWRpYXRlTW9kaWZ5LFxuICAgIE1vZGUsXG4gICAgUmVzZXRCdXR0b24sXG4gICAgU2NoZW1lLFxuICAgIFNjcm9sbGJhcixcbiAgICBTZWxlY3Rpb25Db2xvckVkaXRvcixcbiAgICBTZXBpYSxcbiAgICBTdHlsZVN5c3RlbUNvbnRyb2xzLFxuICAgIFRleHRDb2xvcixcbiAgICBUZXh0U3Ryb2tlLFxuICAgIFVzZUZvbnQsXG59IGZyb20gJy4uL2NvbnRyb2xzJztcbmltcG9ydCBUaGVtZVByZXNldFBpY2tlciBmcm9tICcuLi9wcmVzZXQtcGlja2VyJztcbmltcG9ydCB7Z2V0Q3VycmVudFRoZW1lUHJlc2V0fSBmcm9tICcuLi91dGlscyc7XG5cbmltcG9ydCBDb2xsYXBzaWJsZSBmcm9tICcuL2NvbGxhcHNpYmxlLXBhbmVsJztcblxuaW50ZXJmYWNlIFRoZW1lR3JvdXBQcm9wcyB7XG4gICAgdGhlbWU6IFRoZW1lO1xuICAgIGNoYW5nZTogKHRoZW1lOiBQYXJ0aWFsPFRoZW1lPikgPT4gdm9pZDtcbn1cblxuZnVuY3Rpb24gTWFpbkdyb3VwKHt0aGVtZSwgY2hhbmdlfTogVGhlbWVHcm91cFByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEFycmF5PlxuICAgICAgICAgICAgPEJyaWdodG5lc3NcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuYnJpZ2h0bmVzc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IGNoYW5nZSh7YnJpZ2h0bmVzczogdn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxDb250cmFzdFxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5jb250cmFzdH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IGNoYW5nZSh7Y29udHJhc3Q6IHZ9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2VwaWFcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuc2VwaWF9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe3NlcGlhOiB2fSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPEdyYXlzY2FsZVxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5ncmF5c2NhbGV9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe2dyYXlzY2FsZTogdn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxTY2hlbWVcbiAgICAgICAgICAgICAgICBpc0Rhcms9e3RoZW1lLm1vZGUgPT09IDF9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhpc0RhcmspID0+IGNoYW5nZSh7bW9kZTogaXNEYXJrID8gMSA6IDB9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8TW9kZVxuICAgICAgICAgICAgICAgIG1vZGU9e3RoZW1lLmVuZ2luZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KG1vZGUpID0+IGNoYW5nZSh7ZW5naW5lOiBtb2RlfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L0FycmF5PlxuICAgICk7XG59XG5cbmludGVyZmFjZSBDb2xvcnNHcm91cFByb3BzIGV4dGVuZHMgVGhlbWVHcm91cFByb3BzIHtcbiAgICBjb2xvclNjaGVtZXM6IFBhcnNlZENvbG9yU2NoZW1lQ29uZmlnO1xufVxuXG5mdW5jdGlvbiBDb2xvcnNHcm91cCh7dGhlbWUsIGNoYW5nZSwgY29sb3JTY2hlbWVzfTogQ29sb3JzR3JvdXBQcm9wcykge1xuICAgIGNvbnN0IGlzRGFya1NjaGVtZSA9IHRoZW1lLm1vZGUgPT09IDE7XG4gICAgY29uc3QgY3NQcm9wOiBrZXlvZiBUaGVtZSA9IGlzRGFya1NjaGVtZSA/ICdkYXJrQ29sb3JTY2hlbWUnIDogJ2xpZ2h0Q29sb3JTY2hlbWUnO1xuICAgIGNvbnN0IGJnUHJvcDoga2V5b2YgVGhlbWUgPSBpc0RhcmtTY2hlbWUgPyAnZGFya1NjaGVtZUJhY2tncm91bmRDb2xvcicgOiAnbGlnaHRTY2hlbWVCYWNrZ3JvdW5kQ29sb3InO1xuICAgIGNvbnN0IGZnUHJvcDoga2V5b2YgVGhlbWUgPSBpc0RhcmtTY2hlbWUgPyAnZGFya1NjaGVtZVRleHRDb2xvcicgOiAnbGlnaHRTY2hlbWVUZXh0Q29sb3InO1xuICAgIGNvbnN0IGRlZmF1bHRTY2hlbWVDb2xvcnMgPSBpc0RhcmtTY2hlbWUgPyBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lIDogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWU7XG4gICAgY29uc3QgZGVmYXVsdE1hdHJpeFZhbHVlczogUGFydGlhbDxUaGVtZT4gPSB7YnJpZ2h0bmVzczogREVGQVVMVF9USEVNRS5icmlnaHRuZXNzLCBjb250cmFzdDogREVGQVVMVF9USEVNRS5jb250cmFzdCwgc2VwaWE6IERFRkFVTFRfVEhFTUUuc2VwaWEsIGdyYXlzY2FsZTogREVGQVVMVF9USEVNRS5ncmF5c2NhbGV9O1xuICAgIGNvbnN0IGN1cnJlbnRDb2xvclNjaGVtZSA9IGlzRGFya1NjaGVtZSA/IHRoZW1lLmRhcmtDb2xvclNjaGVtZSA6IHRoZW1lLmxpZ2h0Q29sb3JTY2hlbWU7XG4gICAgY29uc3QgY3VycmVudFNjaGVtZUNvbG9ycyA9IGlzRGFya1NjaGVtZSA/IGNvbG9yU2NoZW1lcy5kYXJrIDogY29sb3JTY2hlbWVzLmxpZ2h0O1xuICAgIGNvbnN0IHNvcnRlZENvbG9yU2NoZW1lVmFsdWVzOiBBcnJheTx7aWQ6IHN0cmluZzsgY29udGVudDogc3RyaW5nfT4gPSBPYmplY3Qua2V5cyhjdXJyZW50U2NoZW1lQ29sb3JzKVxuICAgICAgICAuc29ydCgoYSwgYikgPT4gYS5sb2NhbGVDb21wYXJlKGIpKVxuICAgICAgICAubWFwKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgICAgcmV0dXJuIHtpZDogdmFsdWUsIGNvbnRlbnQ6IHZhbHVlfTtcbiAgICAgICAgfSk7XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yU2NoZW1lQ2hhbmdlKG5ld0NvbG9yOiBzdHJpbmcpIHtcbiAgICAgICAgY2hhbmdlKHtbY3NQcm9wXTogbmV3Q29sb3J9KTtcbiAgICAgICAgY2hhbmdlKHtbYmdQcm9wXTogY3VycmVudFNjaGVtZUNvbG9yc1tuZXdDb2xvcl0uYmFja2dyb3VuZENvbG9yfSk7XG4gICAgICAgIGNoYW5nZSh7W2ZnUHJvcF06IGN1cnJlbnRTY2hlbWVDb2xvcnNbbmV3Q29sb3JdLnRleHRDb2xvcn0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxBcnJheT5cbiAgICAgICAgICAgIDxCYWNrZ3JvdW5kQ29sb3JcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWVbYmdQcm9wXSA9PT0gJ2F1dG8nID8gZGVmYXVsdFNjaGVtZUNvbG9ycy5iYWNrZ3JvdW5kIDogdGhlbWVbYmdQcm9wXX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IGNoYW5nZSh7W2JnUHJvcF06IHYsIC4uLmRlZmF1bHRNYXRyaXhWYWx1ZXMsIFtjc1Byb3BdOiAnRGVmYXVsdCd9KX1cbiAgICAgICAgICAgICAgICBjYW5SZXNldD17dGhlbWVbYmdQcm9wXSAhPT0gZGVmYXVsdFNjaGVtZUNvbG9ycy5iYWNrZ3JvdW5kfVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9eygpID0+IGNoYW5nZSh7W2JnUHJvcF06IERFRkFVTFRfU0VUVElOR1MudGhlbWVbYmdQcm9wXSwgW2NzUHJvcF06ICdEZWZhdWx0J30pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxUZXh0Q29sb3JcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWVbZmdQcm9wXSA9PT0gJ2F1dG8nID8gZGVmYXVsdFNjaGVtZUNvbG9ycy50ZXh0IDogdGhlbWVbZmdQcm9wXX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IGNoYW5nZSh7W2ZnUHJvcF06IHYsIC4uLmRlZmF1bHRNYXRyaXhWYWx1ZXMsIFtjc1Byb3BdOiAnRGVmYXVsdCd9KX1cbiAgICAgICAgICAgICAgICBjYW5SZXNldD17dGhlbWVbZmdQcm9wXSAhPT0gZGVmYXVsdFNjaGVtZUNvbG9ycy50ZXh0fVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9eygpID0+IGNoYW5nZSh7W2ZnUHJvcF06IERFRkFVTFRfU0VUVElOR1MudGhlbWVbZmdQcm9wXSwgW2NzUHJvcF06ICdEZWZhdWx0J30pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxTY3JvbGxiYXJcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuc2Nyb2xsYmFyQ29sb3J9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe3Njcm9sbGJhckNvbG9yOiB2fSl9XG4gICAgICAgICAgICAgICAgb25SZXNldD17KCkgPT4gY2hhbmdlKHtzY3JvbGxiYXJDb2xvcjogREVGQVVMVF9TRVRUSU5HUy50aGVtZS5zY3JvbGxiYXJDb2xvcn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxTZWxlY3Rpb25Db2xvckVkaXRvclxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5zZWxlY3Rpb25Db2xvcn1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHYpID0+IGNoYW5nZSh7c2VsZWN0aW9uQ29sb3I6IHZ9KX1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXsoKSA9PiBjaGFuZ2Uoe3NlbGVjdGlvbkNvbG9yOiBERUZBVUxUX1NFVFRJTkdTLnRoZW1lLnNlbGVjdGlvbkNvbG9yfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPENvbG9yU2NoZW1lRHJvcERvd25cbiAgICAgICAgICAgICAgICBzZWxlY3RlZD17Y3VycmVudENvbG9yU2NoZW1lfVxuICAgICAgICAgICAgICAgIHZhbHVlcz17c29ydGVkQ29sb3JTY2hlbWVWYWx1ZXN9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBvbkNvbG9yU2NoZW1lQ2hhbmdlKHYpfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9BcnJheT5cbiAgICApO1xufVxuXG5pbnRlcmZhY2UgRm9udEdyb3Vwc1Byb3BzIGV4dGVuZHMgVGhlbWVHcm91cFByb3BzIHtcbiAgICBmb250czogc3RyaW5nW107XG4gICAgdmlld1Byb3BzOiBWaWV3UHJvcHM7XG59XG5cbmZ1bmN0aW9uIEZvbnRHcm91cCh7dGhlbWUsIGZvbnRzLCB2aWV3UHJvcHMsIGNoYW5nZX06IEZvbnRHcm91cHNQcm9wcykge1xuICAgIGNvbnN0IHtzZXR0aW5ncywgYWN0aXZlVGFiLCBpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzfSA9IHZpZXdQcm9wcy5kYXRhO1xuICAgIGNvbnN0IHtpc0RhcmtUaGVtZURldGVjdGVkLCBpc0luRGFya0xpc3QsIGlzSW5qZWN0ZWQsIGlzUHJvdGVjdGVkfSA9IGFjdGl2ZVRhYjtcblxuICAgIGNvbnN0IGN1c3RvbSA9IHNldHRpbmdzLmN1c3RvbVRoZW1lcy5maW5kKChjdXN0b20pID0+IGlzVVJMSW5MaXN0KGFjdGl2ZVRhYi51cmwsIGN1c3RvbS51cmwpKTtcbiAgICBjb25zdCBlbmdpbmUgPSBjdXN0b20gPyBjdXN0b20udGhlbWUuZW5naW5lIDogc2V0dGluZ3MudGhlbWUuZW5naW5lO1xuICAgIGNvbnN0IGNhbkV4cG9ydFRoZW1lID0gZW5naW5lID09PSBUaGVtZUVuZ2luZS5keW5hbWljVGhlbWUgJiYgYWN0aXZlVGFiLmlkXG4gICAgICAgICYmICFpc0RhcmtUaGVtZURldGVjdGVkICYmICFpc0luRGFya0xpc3QgJiYgIWlzUHJvdGVjdGVkICYmIGlzSW5qZWN0ZWQgIT09IGZhbHNlXG4gICAgICAgICYmIGlzVVJMRW5hYmxlZChhY3RpdmVUYWIudXJsLCBzZXR0aW5ncywgYWN0aXZlVGFiLCBpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxBcnJheT5cbiAgICAgICAgICAgIDxVc2VGb250XG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLnVzZUZvbnR9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh1c2VGb250KSA9PiBjaGFuZ2Uoe3VzZUZvbnR9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8Rm9udFBpY2tlclxuICAgICAgICAgICAgICAgIHRoZW1lPXt0aGVtZX1cbiAgICAgICAgICAgICAgICBmb250cz17Zm9udHN9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhmb250RmFtaWx5KSA9PiBjaGFuZ2Uoe2ZvbnRGYW1pbHl9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8VGV4dFN0cm9rZVxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS50ZXh0U3Ryb2tlfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodGV4dFN0cm9rZSkgPT4gY2hhbmdlKHt0ZXh0U3Ryb2tlfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFN0eWxlU3lzdGVtQ29udHJvbHNcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuc3R5bGVTeXN0ZW1Db250cm9sc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHN0eWxlU3lzdGVtQ29udHJvbHMpID0+IGNoYW5nZSh7c3R5bGVTeXN0ZW1Db250cm9sc30pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxJbW1lZGlhdGVNb2RpZnlcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuaW1tZWRpYXRlTW9kaWZ5fVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoaW1tZWRpYXRlTW9kaWZ5KSA9PiBjaGFuZ2Uoe2ltbWVkaWF0ZU1vZGlmeX0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIHtjYW5FeHBvcnRUaGVtZSA/IDxFeHBvcnRUaGVtZSB7Li4udmlld1Byb3BzfSAvPiA6IG51bGx9XG4gICAgICAgIDwvQXJyYXk+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGhlbWVQYWdlKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCB7dGhlbWUsIGNoYW5nZX0gPSBnZXRDdXJyZW50VGhlbWVQcmVzZXQocHJvcHMpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJtLXNlY3Rpb24gdGhlbWUtcGFnZVwiPlxuICAgICAgICAgICAgPFRoZW1lUHJlc2V0UGlja2VyIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDxDb2xsYXBzaWJsZT5cbiAgICAgICAgICAgICAgICA8Q29sbGFwc2libGUuR3JvdXAgaWQ9XCJtYWluXCIgbGFiZWw9XCJCcmlnaHRuZXNzLCBjb250cmFzdCwgbW9kZVwiPlxuICAgICAgICAgICAgICAgICAgICA8TWFpbkdyb3VwIHRoZW1lPXt0aGVtZX0gY2hhbmdlPXtjaGFuZ2V9IC8+XG4gICAgICAgICAgICAgICAgPC9Db2xsYXBzaWJsZS5Hcm91cD5cbiAgICAgICAgICAgICAgICA8Q29sbGFwc2libGUuR3JvdXAgaWQ9XCJjb2xvcnNcIiBsYWJlbD1cIkNvbG9yc1wiPlxuICAgICAgICAgICAgICAgICAgICA8Q29sb3JzR3JvdXAgdGhlbWU9e3RoZW1lfSBjaGFuZ2U9e2NoYW5nZX0gY29sb3JTY2hlbWVzPXtwcm9wcy5kYXRhLmNvbG9yU2NoZW1lfSAvPlxuICAgICAgICAgICAgICAgIDwvQ29sbGFwc2libGUuR3JvdXA+XG4gICAgICAgICAgICAgICAgPENvbGxhcHNpYmxlLkdyb3VwIGlkPVwiZm9udFwiIGxhYmVsPVwiRm9udCAmIG1vcmVcIj5cbiAgICAgICAgICAgICAgICAgICAgPEZvbnRHcm91cCB0aGVtZT17dGhlbWV9IGZvbnRzPXtwcm9wcy5mb250cyF9IHZpZXdQcm9wcz17cHJvcHN9IGNoYW5nZT17Y2hhbmdlfSAvPlxuICAgICAgICAgICAgICAgIDwvQ29sbGFwc2libGUuR3JvdXA+XG4gICAgICAgICAgICA8L0NvbGxhcHNpYmxlPlxuICAgICAgICAgICAgPFJlc2V0QnV0dG9uIHsuLi5wcm9wc30gLz5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7aXNNb2JpbGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7T3ZlcmxheX0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtvcGVuRXh0ZW5zaW9uUGFnZX0gZnJvbSAnLi4vLi4vdXRpbHMnO1xuaW1wb3J0IE1haW5QYWdlIGZyb20gJy4uL21haW4tcGFnZSc7XG5pbXBvcnQgTmV3c1NlY3Rpb24gZnJvbSAnLi4vbmV3cy1zZWN0aW9uJztcbmltcG9ydCB7UGFnZSwgUGFnZVZpZXdlcn0gZnJvbSAnLi4vcGFnZS12aWV3ZXInO1xuaW1wb3J0IFRoZW1lUGFnZSBmcm9tICcuLi90aGVtZS9wYWdlJztcblxuaW50ZXJmYWNlIEluZGV4U3RvcmUge1xuICAgIGFjdGl2ZVBhZ2U6IFBhZ2VJZDtcbn1cblxuZnVuY3Rpb24gTG9nbygpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cIm0tbG9nb1wiPlxuICAgICAgICAgICAgRGFya3l5XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG50eXBlIFBhZ2VJZCA9IChcbiAgICAnbWFpbidcbiAgICB8ICd0aGVtZSdcbiAgICB8ICdzZXR0aW5ncydcbiAgICB8ICdzaXRlLWxpc3QnXG4gICAgfCAnYXV0b21hdGlvbidcbiAgICB8ICdtYW5hZ2Utc2V0dGluZ3MnXG4pO1xuXG5sZXQgcG9wc3RhdGU6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuaXNNb2JpbGUgJiYgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvcHN0YXRlJywgKCkgPT4gcG9wc3RhdGUgJiYgcG9wc3RhdGUoKSwge3Bhc3NpdmU6IHRydWV9KTtcblxuZnVuY3Rpb24gUGFnZXMocHJvcHM6IFZpZXdQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmU6IEluZGV4U3RvcmUgPSBjb250ZXh0LnN0b3JlO1xuICAgIGlmIChzdG9yZS5hY3RpdmVQYWdlID09IG51bGwpIHtcbiAgICAgICAgc3RvcmUuYWN0aXZlUGFnZSA9ICdtYWluJztcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblRoZW1lTmF2Q2xpY2soKSB7XG4gICAgICAgIGlzTW9iaWxlICYmIGhpc3RvcnkucHVzaFN0YXRlKHVuZGVmaW5lZCwgJycpO1xuICAgICAgICBzdG9yZS5hY3RpdmVQYWdlID0gJ3RoZW1lJztcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25TZXR0aW5nc05hdkNsaWNrKCkge1xuICAgICAgICBvcGVuRXh0ZW5zaW9uUGFnZSgnb3B0aW9ucycpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGdvQmFjaygpIHtcbiAgICAgICAgY29uc3QgYWN0aXZlUGFnZSA9IHN0b3JlLmFjdGl2ZVBhZ2U7XG4gICAgICAgIGNvbnN0IHNldHRpbmdzUGFnZVN1YnBhZ2VzOiBQYWdlSWRbXSA9IFsnYXV0b21hdGlvbicsICdtYW5hZ2Utc2V0dGluZ3MnLCAnc2l0ZS1saXN0J107XG4gICAgICAgIGlmIChzZXR0aW5nc1BhZ2VTdWJwYWdlcy5pbmNsdWRlcyhhY3RpdmVQYWdlKSkge1xuICAgICAgICAgICAgc3RvcmUuYWN0aXZlUGFnZSA9ICdzZXR0aW5ncyc7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBzdG9yZS5hY3RpdmVQYWdlID0gJ21haW4nO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIHBvcHN0YXRlID0gZ29CYWNrO1xuXG4gICAgZnVuY3Rpb24gb25CYWNrQ2xpY2soKSB7XG4gICAgICAgIGlmIChpc01vYmlsZSkge1xuICAgICAgICAgICAgaGlzdG9yeS5iYWNrKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBnb0JhY2soKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxQYWdlVmlld2VyXG4gICAgICAgICAgICBhY3RpdmVQYWdlPXtzdG9yZS5hY3RpdmVQYWdlfVxuICAgICAgICAgICAgb25CYWNrQnV0dG9uQ2xpY2s9e29uQmFja0NsaWNrfVxuICAgICAgICA+XG4gICAgICAgICAgICA8UGFnZSBpZD1cIm1haW5cIj5cbiAgICAgICAgICAgICAgICA8TWFpblBhZ2VcbiAgICAgICAgICAgICAgICAgICAgey4uLnByb3BzfVxuICAgICAgICAgICAgICAgICAgICBvblRoZW1lTmF2Q2xpY2s9e29uVGhlbWVOYXZDbGlja31cbiAgICAgICAgICAgICAgICAgICAgb25TZXR0aW5nc05hdkNsaWNrPXtvblNldHRpbmdzTmF2Q2xpY2t9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvUGFnZT5cbiAgICAgICAgICAgIDxQYWdlIGlkPVwidGhlbWVcIj5cbiAgICAgICAgICAgICAgICA8VGhlbWVQYWdlIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvUGFnZT5cblxuICAgICAgICA8L1BhZ2VWaWV3ZXI+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gRG9uYXRlR3JvdXAoKSB7XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEJvZHkocHJvcHM6IFZpZXdQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29udGV4dC5vbkNyZWF0ZSgoKSA9PiB7XG4gICAgICAgIGlmIChpc01vYmlsZSkge1xuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2NvbnRleHRtZW51JywgKHtwcmV2ZW50RGVmYXVsdH0pID0+IHByZXZlbnREZWZhdWx0KCkpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgY29udGV4dC5vblJlbW92ZSgoKSA9PiB7XG4gICAgICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGFzc0xpc3QucmVtb3ZlKCdwcmV2aWV3Jyk7XG4gICAgfSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Ym9keT5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPExvZ28gLz5cbiAgICAgICAgICAgIDwvc2VjdGlvbj5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uIHBhZ2VzLXNlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8UGFnZXMgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgICAgICAgPE5ld3NTZWN0aW9uIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDxPdmVybGF5IC8+XG4gICAgICAgIDwvYm9keT5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0V4dFdyYXBwZXJ9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Z2V0VVJMSG9zdE9yUHJvdG9jb2wsIGlzVVJMSW5MaXN0fSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuZGVjbGFyZSBjb25zdCBfX1RIVU5ERVJCSVJEX186IGJvb2xlYW47XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEN1c3RvbVNldHRpbmdzVG9nZ2xlKHtkYXRhLCBhY3Rpb25zfTogRXh0V3JhcHBlcikge1xuICAgIGNvbnN0IHRhYiA9IGRhdGEuYWN0aXZlVGFiO1xuICAgIGNvbnN0IGhvc3QgPSBnZXRVUkxIb3N0T3JQcm90b2NvbCh0YWIudXJsKTtcblxuICAgIGNvbnN0IGlzQ3VzdG9tID0gZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuc29tZSgoe3VybH0pID0+IGlzVVJMSW5MaXN0KHRhYi51cmwsIHVybCkpO1xuXG4gICAgY29uc3QgdXJsVGV4dCA9IGhvc3RcbiAgICAgICAgLnNwbGl0KCcuJylcbiAgICAgICAgLnJlZHVjZTxzdHJpbmdbXT4oKGVsZW1lbnRzLCBwYXJ0LCBpKSA9PiBlbGVtZW50cy5jb25jYXQoXG4gICAgICAgICAgICA8d2JyIC8+LFxuICAgICAgICAgICAgYCR7aSA+IDAgPyAnLicgOiAnJ30ke3BhcnR9YFxuICAgICAgICApLCBbXSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdjdXN0b20tc2V0dGluZ3MtdG9nZ2xlJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnY3VzdG9tLXNldHRpbmdzLXRvZ2dsZS0tY2hlY2tlZCc6IGlzQ3VzdG9tLFxuICAgICAgICAgICAgICAgICdjdXN0b20tc2V0dGluZ3MtdG9nZ2xlLS1kaXNhYmxlZCc6IF9fVEhVTkRFUkJJUkRfXyB8fCB0YWIuaXNQcm90ZWN0ZWQsXG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25jbGljaz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoaXNDdXN0b20pIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZmlsdGVyZWQgPSBkYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5maWx0ZXIoKHt1cmx9KSA9PiAhaXNVUkxJbkxpc3QodGFiLnVybCwgdXJsKSk7XG4gICAgICAgICAgICAgICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2N1c3RvbVRoZW1lczogZmlsdGVyZWR9KTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBleHRlbmRlZCA9IGRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzLmNvbmNhdCh7XG4gICAgICAgICAgICAgICAgICAgICAgICB1cmw6IFtob3N0XSxcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoZW1lOiB7Li4uZGF0YS5zZXR0aW5ncy50aGVtZX0sXG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtjdXN0b21UaGVtZXM6IGV4dGVuZGVkfSk7XG4gICAgICAgICAgICAgICAgICAgIChlLmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQpLmNsYXNzTGlzdC5hZGQoJ2N1c3RvbS1zZXR0aW5ncy10b2dnbGUtLWNoZWNrZWQnKTsgLy8gU3BlZWQtdXAgcmVhY3Rpb25cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImN1c3RvbS1zZXR0aW5ncy10b2dnbGVfX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdvbmx5X2ZvcicpfSA8c3BhbiBjbGFzcz1cImN1c3RvbS1zZXR0aW5ncy10b2dnbGVfX3VybFwiID57dXJsVGV4dH08L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge0J1dHRvbiwgVG9nZ2xlfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmludGVyZmFjZSBNb2RlVG9nZ2xlUHJvcHMge1xuICAgIG1vZGU6IG51bWJlcjtcbiAgICBvbkNoYW5nZTogKG1vZGU6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTW9kZVRvZ2dsZSh7bW9kZSwgb25DaGFuZ2V9OiBNb2RlVG9nZ2xlUHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kZS10b2dnbGVcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb2RlLXRvZ2dsZV9fbGluZVwiPlxuICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3snbW9kZS10b2dnbGVfX2J1dHRvbi0tYWN0aXZlJzogbW9kZSA9PT0gMX19XG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IG9uQ2hhbmdlKDEpfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJpY29uIGljb24tLWRhcmstbW9kZVwiPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8VG9nZ2xlXG4gICAgICAgICAgICAgICAgICAgIGNoZWNrZWQ9e21vZGUgPT09IDF9XG4gICAgICAgICAgICAgICAgICAgIGxhYmVsT249e2dldExvY2FsTWVzc2FnZSgnZGFyaycpfVxuICAgICAgICAgICAgICAgICAgICBsYWJlbE9mZj17Z2V0TG9jYWxNZXNzYWdlKCdsaWdodCcpfVxuICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17KGNoZWNrZWQpID0+IG9uQ2hhbmdlKGNoZWNrZWQgPyAxIDogMCl9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7J21vZGUtdG9nZ2xlX19idXR0b24tLWFjdGl2ZSc6IG1vZGUgPT09IDB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiBvbkNoYW5nZSgwKX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaWNvbiBpY29uLS1saWdodC1tb2RlXCI+PC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJtb2RlLXRvZ2dsZV9fbGFiZWxcIj57Z2V0TG9jYWxNZXNzYWdlKCdtb2RlJyl9PC9sYWJlbD5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtFeHRXcmFwcGVyLCBUaGVtZX0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtpc1VSTEluTGlzdH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7VXBEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQgQ3VzdG9tU2V0dGluZ3NUb2dnbGUgZnJvbSAnLi4vY3VzdG9tLXNldHRpbmdzLXRvZ2dsZSc7XG5cbmltcG9ydCBNb2RlVG9nZ2xlIGZyb20gJy4vbW9kZS10b2dnbGUnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBGaWx0ZXJTZXR0aW5ncyh7ZGF0YSwgYWN0aW9uc306IEV4dFdyYXBwZXIsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICBjb25zdCBjdXN0b20gPSBkYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5maW5kKCh7dXJsfSkgPT4gaXNVUkxJbkxpc3QoZGF0YS5hY3RpdmVUYWIudXJsLCB1cmwpKTtcbiAgICBjb25zdCB0aGVtZSA9IGN1c3RvbSA/IGN1c3RvbS50aGVtZSA6IGRhdGEuc2V0dGluZ3MudGhlbWU7XG5cbiAgICBmdW5jdGlvbiBzZXRDb25maWcoY29uZmlnOiBQYXJ0aWFsPFRoZW1lPikge1xuICAgICAgICBpZiAoY3VzdG9tKSB7XG4gICAgICAgICAgICBjdXN0b20udGhlbWUgPSB7Li4uY3VzdG9tLnRoZW1lLCAuLi5jb25maWd9O1xuICAgICAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7Y3VzdG9tVGhlbWVzOiBkYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lc30pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgYWN0aW9ucy5zZXRUaGVtZShjb25maWcpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgYnJpZ2h0bmVzcyA9IChcbiAgICAgICAgPFVwRG93blxuICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmJyaWdodG5lc3N9XG4gICAgICAgICAgICBtaW49ezUwfVxuICAgICAgICAgICAgbWF4PXsxNTB9XG4gICAgICAgICAgICBzdGVwPXs1fVxuICAgICAgICAgICAgZGVmYXVsdD17MTAwfVxuICAgICAgICAgICAgbmFtZT17Z2V0TG9jYWxNZXNzYWdlKCdicmlnaHRuZXNzJyl9XG4gICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PiBzZXRDb25maWcoe2JyaWdodG5lc3M6IHZhbHVlfSl9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IGNvbnRyYXN0ID0gKFxuICAgICAgICA8VXBEb3duXG4gICAgICAgICAgICB2YWx1ZT17dGhlbWUuY29udHJhc3R9XG4gICAgICAgICAgICBtaW49ezUwfVxuICAgICAgICAgICAgbWF4PXsxNTB9XG4gICAgICAgICAgICBzdGVwPXs1fVxuICAgICAgICAgICAgZGVmYXVsdD17MTAwfVxuICAgICAgICAgICAgbmFtZT17Z2V0TG9jYWxNZXNzYWdlKCdjb250cmFzdCcpfVxuICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gc2V0Q29uZmlnKHtjb250cmFzdDogdmFsdWV9KX1cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgY29uc3QgZ3JheXNjYWxlID0gKFxuICAgICAgICA8VXBEb3duXG4gICAgICAgICAgICB2YWx1ZT17dGhlbWUuZ3JheXNjYWxlfVxuICAgICAgICAgICAgbWluPXswfVxuICAgICAgICAgICAgbWF4PXsxMDB9XG4gICAgICAgICAgICBzdGVwPXs1fVxuICAgICAgICAgICAgZGVmYXVsdD17MH1cbiAgICAgICAgICAgIG5hbWU9e2dldExvY2FsTWVzc2FnZSgnZ3JheXNjYWxlJyl9XG4gICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PiBzZXRDb25maWcoe2dyYXlzY2FsZTogdmFsdWV9KX1cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgY29uc3Qgc2VwaWEgPSAoXG4gICAgICAgIDxVcERvd25cbiAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5zZXBpYX1cbiAgICAgICAgICAgIG1pbj17MH1cbiAgICAgICAgICAgIG1heD17MTAwfVxuICAgICAgICAgICAgc3RlcD17NX1cbiAgICAgICAgICAgIGRlZmF1bHQ9ezB9XG4gICAgICAgICAgICBuYW1lPXtnZXRMb2NhbE1lc3NhZ2UoJ3NlcGlhJyl9XG4gICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PiBzZXRDb25maWcoe3NlcGlhOiB2YWx1ZX0pfVxuICAgICAgICAvPlxuICAgICk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImZpbHRlci1zZXR0aW5nc1wiPlxuICAgICAgICAgICAgPE1vZGVUb2dnbGUgbW9kZT17dGhlbWUubW9kZX0gb25DaGFuZ2U9eyhtb2RlKSA9PiBzZXRDb25maWcoe21vZGV9KX0gLz5cbiAgICAgICAgICAgIHticmlnaHRuZXNzfVxuICAgICAgICAgICAge2NvbnRyYXN0fVxuICAgICAgICAgICAge3NlcGlhfVxuICAgICAgICAgICAge2dyYXlzY2FsZX1cbiAgICAgICAgICAgIDxDdXN0b21TZXR0aW5nc1RvZ2dsZSBkYXRhPXtkYXRhfSBhY3Rpb25zPXthY3Rpb25zfSAvPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImZpbHRlci1zZXR0aW5nc19fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIHsuLi5jaGlsZHJlbn1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L3NlY3Rpb24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtFeHRXcmFwcGVyfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge0J1dHRvbiwgQ2hlY2tCb3gsIFNob3J0Y3V0fSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQge0tleWJvYXJkSWNvbn0gZnJvbSAnLi4vLi4vLi4vaWNvbnMnO1xuXG50eXBlIE1vcmVTaXRlU2V0dGluZ3NQcm9wcyA9IEV4dFdyYXBwZXIgJiB7XG4gICAgaXNFeHBhbmRlZDogYm9vbGVhbjtcbiAgICBvbkNsb3NlOiAoKSA9PiB2b2lkO1xufTtcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTW9yZVNpdGVTZXR0aW5ncyh7ZGF0YSwgYWN0aW9ucywgaXNFeHBhbmRlZCwgb25DbG9zZX06IE1vcmVTaXRlU2V0dGluZ3NQcm9wcykge1xuICAgIGZ1bmN0aW9uIHRvZ2dsZUVuYWJsZWRCeURlZmF1bHQoKSB7XG4gICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRCeURlZmF1bHQ6ICFkYXRhLnNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHR9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB0b2dnbGVEZXRlY3REYXJrVGhlbWUoKSB7XG4gICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2RldGVjdERhcmtUaGVtZTogIWRhdGEuc2V0dGluZ3MuZGV0ZWN0RGFya1RoZW1lfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdlxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNpdGUtc2V0dGluZ3MnOiB0cnVlLFxuICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MnOiB0cnVlLFxuICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MtLWV4cGFuZGVkJzogaXNFeHBhbmRlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3RvcFwiPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX190b3BfX3RleHRcIj57Z2V0TG9jYWxNZXNzYWdlKCdzaXRlX3RvZ2dsZScpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fdG9wX19jbG9zZVwiIHJvbGU9XCJidXR0b25cIiBvbmNsaWNrPXtvbkNsb3NlfT7inJU8L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXtbXG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19saW5lJyxcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2VuYWJsZWQtYnktZGVmYXVsdCcsXG4gICAgICAgICAgICAgICAgICAgIF19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19lbmFibGVkLWJ5LWRlZmF1bHRfX2NoZWNrYm94XCJcbiAgICAgICAgICAgICAgICAgICAgICAgIGNoZWNrZWQ9e2RhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdH1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXt0b2dnbGVFbmFibGVkQnlEZWZhdWx0fVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2VuYWJsZWQtYnktZGVmYXVsdF9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19lbmFibGVkLWJ5LWRlZmF1bHRfX2J1dHRvbi0tYWN0aXZlJzogZGF0YS5zZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0LFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e3RvZ2dsZUVuYWJsZWRCeURlZmF1bHR9XG4gICAgICAgICAgICAgICAgICAgID57Z2V0TG9jYWxNZXNzYWdlKCdlbmFibGVkX2J5X2RlZmF1bHQnKX08L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnZW5hYmxlX2Zvcl9hbGxfc2l0ZXNfYnlfZGVmYXVsdCcpfVxuICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPXtbXG4gICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xpbmUnLFxuICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19kZXRlY3QtZGFyay10aGVtZScsXG4gICAgICAgICAgICAgICAgXX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2RldGVjdC1kYXJrLXRoZW1lX19jaGVja2JveFwiXG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtkYXRhLnNldHRpbmdzLmRldGVjdERhcmtUaGVtZX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXt0b2dnbGVEZXRlY3REYXJrVGhlbWV9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGV0ZWN0LWRhcmstdGhlbWVfX2J1dHRvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGV0ZWN0LWRhcmstdGhlbWVfX2J1dHRvbi0tYWN0aXZlJzogZGF0YS5zZXR0aW5ncy5kZXRlY3REYXJrVGhlbWUsXG4gICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jbGljaz17dG9nZ2xlRGV0ZWN0RGFya1RoZW1lfVxuICAgICAgICAgICAgICAgICAgICA+e2dldExvY2FsTWVzc2FnZSgnZGV0ZWN0X2RhcmtfdGhlbWUnKX08L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnZGV0ZWN0X3dlYnNpdGVfZGFya190aGVtZScpfVxuICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc2hvcnRjdXQtd3JhcHBlcic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zaG9ydGN1dC13cmFwcGVyLS1zZXQnOiBkYXRhLnNob3J0Y3V0c1sndG9nZ2xlJ10sXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc2hvcnRjdXQnOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0LS1zZXQnOiBkYXRhLnNob3J0Y3V0c1sndG9nZ2xlJ10sXG4gICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAgICAgY29tbWFuZE5hbWU9XCJhZGRTaXRlXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIHNob3J0Y3V0cz17ZGF0YS5zaG9ydGN1dHN9XG4gICAgICAgICAgICAgICAgICAgICAgICB0ZXh0VGVtcGxhdGU9eyhob3RrZXkpID0+IChob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA/IGhvdGtleVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogZ2V0TG9jYWxNZXNzYWdlKCdjbGlja190b19zZXRfc2hvcnRjdXQnKVxuICAgICAgICAgICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uU2V0U2hvcnRjdXQ9eyhzaG9ydGN1dCkgPT4gYWN0aW9ucy5zZXRTaG9ydGN1dCgnYWRkU2l0ZScsIHNob3J0Y3V0KX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICAgICAgPEtleWJvYXJkSWNvbiAvPlxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnd2Vic2l0ZV90b2dnbGVfc2hvcnRjdXQnKX1cbiAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtBdXRvbWF0aW9uLCBFeHRXcmFwcGVyfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0F1dG9tYXRpb25Nb2RlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9hdXRvbWF0aW9uJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lckJ1Z2d5fSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge0J1dHRvbiwgQ2hlY2tCb3gsIFNob3J0Y3V0LCBUZXh0Qm94LCBUaW1lUmFuZ2VQaWNrZXJ9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7S2V5Ym9hcmRJY29ufSBmcm9tICcuLi8uLi8uLi9pY29ucyc7XG5cbnR5cGUgTW9yZVRvZ2dsZVNldHRpbmdzUHJvcHMgPSBFeHRXcmFwcGVyICYge1xuICAgIGlzRXhwYW5kZWQ6IGJvb2xlYW47XG4gICAgb25DbG9zZTogKCkgPT4gdm9pZDtcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1vcmVUb2dnbGVTZXR0aW5ncyh7ZGF0YSwgYWN0aW9ucywgaXNFeHBhbmRlZCwgb25DbG9zZX06IE1vcmVUb2dnbGVTZXR0aW5nc1Byb3BzKSB7XG4gICAgY29uc3QgaXNTeXN0ZW1BdXRvbWF0aW9uID0gZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlNZU1RFTTtcbiAgICBjb25zdCBsb2NhdGlvblNldHRpbmdzID0gZGF0YS5zZXR0aW5ncy5sb2NhdGlvbjtcbiAgICBjb25zdCB2YWx1ZXMgPSB7XG4gICAgICAgICdsYXRpdHVkZSc6IHtcbiAgICAgICAgICAgIG1pbjogLTkwLFxuICAgICAgICAgICAgbWF4OiA5MCxcbiAgICAgICAgfSxcbiAgICAgICAgJ2xvbmdpdHVkZSc6IHtcbiAgICAgICAgICAgIG1pbjogLTE4MCxcbiAgICAgICAgICAgIG1heDogMTgwLFxuICAgICAgICB9LFxuICAgIH07XG5cbiAgICBmdW5jdGlvbiBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvbjogbnVtYmVyIHwgbnVsbCkge1xuICAgICAgICBpZiAobG9jYXRpb24gPT0gbnVsbCkge1xuICAgICAgICAgICAgcmV0dXJuICcnO1xuICAgICAgICB9XG5cbiAgICAgICAgcmV0dXJuIGAke2xvY2F0aW9ufcKwYDtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBsb2NhdGlvbkNoYW5nZWQoaW5wdXRFbGVtZW50OiBIVE1MSW5wdXRFbGVtZW50LCBuZXdWYWx1ZTogc3RyaW5nLCB0eXBlOiAnbGF0aXR1ZGUnIHwgJ2xvbmdpdHVkZScpIHtcbiAgICAgICAgaWYgKG5ld1ZhbHVlLnRyaW0oKSA9PT0gJycpIHtcbiAgICAgICAgICAgIGlucHV0RWxlbWVudC52YWx1ZSA9ICcnO1xuXG4gICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBsb2NhdGlvbjoge1xuICAgICAgICAgICAgICAgICAgICAuLi5sb2NhdGlvblNldHRpbmdzLFxuICAgICAgICAgICAgICAgICAgICBbdHlwZV06IG51bGwsXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0pO1xuXG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBtaW46IG51bWJlciA9IHZhbHVlc1t0eXBlXS5taW47XG4gICAgICAgIGNvbnN0IG1heDogbnVtYmVyID0gdmFsdWVzW3R5cGVdLm1heDtcblxuICAgICAgICBuZXdWYWx1ZSA9IG5ld1ZhbHVlLnJlcGxhY2UoJywnLCAnLicpLnJlcGxhY2UoJ8KwJywgJycpO1xuXG4gICAgICAgIGxldCBudW0gPSBOdW1iZXIobmV3VmFsdWUpO1xuICAgICAgICBpZiAoaXNOYU4obnVtKSkge1xuICAgICAgICAgICAgbnVtID0gMDtcbiAgICAgICAgfSBlbHNlIGlmIChudW0gPiBtYXgpIHtcbiAgICAgICAgICAgIG51bSA9IG1heDtcbiAgICAgICAgfSBlbHNlIGlmIChudW0gPCBtaW4pIHtcbiAgICAgICAgICAgIG51bSA9IG1pbjtcbiAgICAgICAgfVxuXG4gICAgICAgIGlucHV0RWxlbWVudC52YWx1ZSA9IGdldExvY2F0aW9uU3RyaW5nKG51bSk7XG5cbiAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICBsb2NhdGlvbjoge1xuICAgICAgICAgICAgICAgIC4uLmxvY2F0aW9uU2V0dGluZ3MsXG4gICAgICAgICAgICAgICAgW3R5cGVdOiBudW0sXG4gICAgICAgICAgICB9LFxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShtb2RlOiBBdXRvbWF0aW9uWydtb2RlJ10pIHtcbiAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7YXV0b21hdGlvbjogey4uLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbiwgLi4ue21vZGUsIGVuYWJsZWQ6IEJvb2xlYW4obW9kZSl9fX0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXZcbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS10b2dnbGUtc2V0dGluZ3MnOiB0cnVlLFxuICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MnOiB0cnVlLFxuICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MtLWV4cGFuZGVkJzogaXNFeHBhbmRlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3RvcFwiPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX190b3BfX3RleHRcIj57Z2V0TG9jYWxNZXNzYWdlKCdhdXRvbWF0aW9uJyl9PC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX190b3BfX2Nsb3NlXCIgcm9sZT1cImJ1dHRvblwiIG9uY2xpY2s9e29uQ2xvc2V9PuKclTwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xpbmVcIj5cbiAgICAgICAgICAgICAgICAgICAgPENoZWNrQm94XG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuVElNRX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IGNoYW5nZUF1dG9tYXRpb25Nb2RlKGUudGFyZ2V0LmNoZWNrZWQgPyBBdXRvbWF0aW9uTW9kZS5USU1FIDogQXV0b21hdGlvbk1vZGUuTk9ORSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxUaW1lUmFuZ2VQaWNrZXJcbiAgICAgICAgICAgICAgICAgICAgICAgIHN0YXJ0VGltZT17ZGF0YS5zZXR0aW5ncy50aW1lLmFjdGl2YXRpb259XG4gICAgICAgICAgICAgICAgICAgICAgICBlbmRUaW1lPXtkYXRhLnNldHRpbmdzLnRpbWUuZGVhY3RpdmF0aW9ufVxuICAgICAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhbc3RhcnQsIGVuZF0pID0+IGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe3RpbWU6IHthY3RpdmF0aW9uOiBzdGFydCwgZGVhY3RpdmF0aW9uOiBlbmR9fSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3NldF9hY3RpdmVfaG91cnMnKX1cbiAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fbGluZSBoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xvY2F0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17ZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gY2hhbmdlQXV0b21hdGlvbk1vZGUoZS50YXJnZXQuY2hlY2tlZCA/IEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OIDogQXV0b21hdGlvbk1vZGUuTk9ORSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fbG9jYXRpb25fX2xhdGl0dWRlXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtnZXRMb2NhbE1lc3NhZ2UoJ2xhdGl0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBsb2NhdGlvbkNoYW5nZWQoZS50YXJnZXQsIGUudGFyZ2V0LnZhbHVlLCAnbGF0aXR1ZGUnKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXsobm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4gbm9kZS52YWx1ZSA9IGdldExvY2F0aW9uU3RyaW5nKGxvY2F0aW9uU2V0dGluZ3MubGF0aXR1ZGUpfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGU6IEtleWJvYXJkRXZlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpLmJsdXIoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xvY2F0aW9uX19sb25naXR1ZGVcIlxuICAgICAgICAgICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9e2dldExvY2FsTWVzc2FnZSgnbG9uZ2l0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGUpID0+IGxvY2F0aW9uQ2hhbmdlZChlLnRhcmdldCwgZS50YXJnZXQudmFsdWUsICdsb25naXR1ZGUnKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXsobm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4gbm9kZS52YWx1ZSA9IGdldExvY2F0aW9uU3RyaW5nKGxvY2F0aW9uU2V0dGluZ3MubG9uZ2l0dWRlKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fbG9jYXRpb24tZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnc2V0X2xvY2F0aW9uJyl9XG4gICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9e1tcbiAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fbGluZScsXG4gICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3N5c3RlbS1kYXJrLW1vZGUnLFxuICAgICAgICAgICAgICAgIF19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19zeXN0ZW0tZGFyay1tb2RlX19jaGVja2JveFwiXG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtpc1N5c3RlbUF1dG9tYXRpb259XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShlLnRhcmdldC5jaGVja2VkID8gQXV0b21hdGlvbk1vZGUuU1lTVEVNIDogQXV0b21hdGlvbk1vZGUuTk9ORSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc3lzdGVtLWRhcmstbW9kZV9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zeXN0ZW0tZGFyay1tb2RlX19idXR0b24tLWFjdGl2ZSc6IGlzU3lzdGVtQXV0b21hdGlvbixcbiAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShpc1N5c3RlbUF1dG9tYXRpb24gPyBBdXRvbWF0aW9uTW9kZS5OT05FIDogQXV0b21hdGlvbk1vZGUuU1lTVEVNKX1cbiAgICAgICAgICAgICAgICAgICAgPntnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGUnKX08L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnc3lzdGVtX2RhcmtfbW9kZV9kZXNjcmlwdGlvbicpfVxuICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICB7IWlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneSA/IG51bGwgOlxuICAgICAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fd2FybmluZ1wiPlxuICAgICAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnc3lzdGVtX2RhcmtfbW9kZV9jaHJvbWl1bV93YXJuaW5nJyl9XG4gICAgICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0LXdyYXBwZXInOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc2hvcnRjdXQtd3JhcHBlci0tc2V0JzogZGF0YS5zaG9ydGN1dHNbJ3RvZ2dsZSddLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPFNob3J0Y3V0XG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0JzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zaG9ydGN1dC0tc2V0JzogZGF0YS5zaG9ydGN1dHNbJ3RvZ2dsZSddLFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbW1hbmROYW1lPVwidG9nZ2xlXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIHNob3J0Y3V0cz17ZGF0YS5zaG9ydGN1dHN9XG4gICAgICAgICAgICAgICAgICAgICAgICB0ZXh0VGVtcGxhdGU9eyhob3RrZXkpID0+IChob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA/IGhvdGtleVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogZ2V0TG9jYWxNZXNzYWdlKCdjbGlja190b19zZXRfc2hvcnRjdXQnKVxuICAgICAgICAgICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uU2V0U2hvcnRjdXQ9eyhzaG9ydGN1dCkgPT4gYWN0aW9ucy5zZXRTaG9ydGN1dCgndG9nZ2xlJywgc2hvcnRjdXQpfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8S2V5Ym9hcmRJY29uIC8+XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgIDxwIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdleHRlbnNpb25fdG9nZ2xlX3Nob3J0Y3V0Jyl9XG4gICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0V3JhcHBlcn0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtBdXRvbWF0aW9uTW9kZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvYXV0b21hdGlvbic7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2lzQ2hyb21pdW19IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7aXNMb2NhbEZpbGV9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge1RvZ2dsZX0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtTZXR0aW5nc0ljb24sIFN1bk1vb25JY29uLCBTeXN0ZW1JY29uLCBXYXRjaEljb259IGZyb20gJy4uLy4uLy4uL2ljb25zJztcbmltcG9ydCBTaXRlVG9nZ2xlIGZyb20gJy4uL3NpdGUtdG9nZ2xlJztcblxuaW1wb3J0IE1vcmVOZXdIaWdobGlnaHQgZnJvbSAnLi9tb3JlLW5ldy1oaWdobGlnaHQnO1xuaW1wb3J0IE1vcmVTaXRlU2V0dGluZ3MgZnJvbSAnLi9tb3JlLXNpdGUtc2V0dGluZ3MnO1xuaW1wb3J0IE1vcmVUb2dnbGVTZXR0aW5ncyBmcm9tICcuL21vcmUtdG9nZ2xlLXNldHRpbmdzJztcblxuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbnR5cGUgSGVhZGVyUHJvcHMgPSBFeHRXcmFwcGVyICYge1xuICAgIG9uTW9yZVNpdGVTZXR0aW5nc0NsaWNrOiAoKSA9PiB2b2lkO1xuICAgIG9uTW9yZVRvZ2dsZVNldHRpbmdzQ2xpY2s6ICgpID0+IHZvaWQ7XG59O1xuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QXV0b21hdGlvbk1lc3NhZ2UocHJvcHM6IHtkYXRhOiBFeHRlbnNpb25EYXRhfSkge1xuICAgIGNvbnN0IHtkYXRhfSA9IHByb3BzO1xuICAgIGNvbnN0IGlzQXV0b21hdGlvbiA9IGRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkO1xuICAgIGNvbnN0IGlzVGltZUF1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuVElNRTtcbiAgICBjb25zdCBpc0xvY2F0aW9uQXV0b21hdGlvbiA9IGRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5tb2RlID09PSBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTjtcbiAgICByZXR1cm4gaXNBdXRvbWF0aW9uXG4gICAgICAgID8gKFxuICAgICAgICAgICAgaXNUaW1lQXV0b21hdGlvblxuICAgICAgICAgICAgICAgID8gKGRhdGEuaXNFbmFibGVkID8gZ2V0TG9jYWxNZXNzYWdlKCdhdXRvX25pZ2h0X3RpbWUnKSA6IGdldExvY2FsTWVzc2FnZSgnYXV0b19kYXlfdGltZScpKVxuICAgICAgICAgICAgICAgIDogaXNMb2NhdGlvbkF1dG9tYXRpb25cbiAgICAgICAgICAgICAgICAgICAgPyBkYXRhLmlzRW5hYmxlZCA/IGdldExvY2FsTWVzc2FnZSgnYXV0b19uaWdodF9hdF9sb2NhdGlvbicpIDogZ2V0TG9jYWxNZXNzYWdlKCdhdXRvX2RheV9hdF9sb2NhdGlvbicpXG4gICAgICAgICAgICAgICAgICAgIDogZGF0YS5pc0VuYWJsZWQgPyBnZXRMb2NhbE1lc3NhZ2UoJ2F1dG9fc3lzdGVtX2lzX2RhcmsnKSA6IGdldExvY2FsTWVzc2FnZSgnYXV0b19zeXN0ZW1faXNfbGlnaHQnKVxuICAgICAgICApXG4gICAgICAgIDogZ2V0TG9jYWxNZXNzYWdlKCdjb25maWd1cmVfYXV0b21hdGlvbicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9nZ2xlRXh0ZW5zaW9uKHByb3BzOiBFeHRXcmFwcGVyLCBlbmFibGVkOiBib29sZWFuKSB7XG4gICAgY29uc3Qge2RhdGEsIGFjdGlvbnN9ID0gcHJvcHM7XG4gICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgIGVuYWJsZWQsXG4gICAgICAgIGF1dG9tYXRpb246IHsuLi5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLntlbmFibGVkOiBmYWxzZX19LFxuICAgIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0U2l0ZVRvZ2dsZU1lc3NhZ2UocHJvcHM6IEV4dFdyYXBwZXIpIHtcbiAgICBjb25zdCB7ZGF0YX0gPSBwcm9wcztcbiAgICBjb25zdCB0YWIgPSBkYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBpc0ZpbGUgPSBpc0Nocm9taXVtICYmIGlzTG9jYWxGaWxlKHRhYi51cmwpO1xuXG4gICAgY29uc3QgaXNQcm90ZWN0ZWQgPSAhaXNGaWxlICYmICgoIV9fQ0hST01JVU1fTVYzX18gJiYgIXRhYi5pc0luamVjdGVkKSB8fCB0YWIuaXNQcm90ZWN0ZWQpO1xuXG4gICAgcmV0dXJuIGlzUHJvdGVjdGVkID9cbiAgICAgICAgZ2V0TG9jYWxNZXNzYWdlKCdwYWdlX3Byb3RlY3RlZCcpXG4gICAgICAgIDogaXNGaWxlICYmICFkYXRhLmlzQWxsb3dlZEZpbGVTY2hlbWVBY2Nlc3MgP1xuICAgICAgICAgICAgZ2V0TG9jYWxNZXNzYWdlKCdsb2NhbF9maWxlc19mb3JiaWRkZW4nKVxuICAgICAgICAgICAgOiB0YWIuaXNJbkRhcmtMaXN0ID9cbiAgICAgICAgICAgICAgICBnZXRMb2NhbE1lc3NhZ2UoJ3BhZ2VfaW5fZGFya19saXN0JylcbiAgICAgICAgICAgICAgICA6IHRhYi5pc0RhcmtUaGVtZURldGVjdGVkID9cbiAgICAgICAgICAgICAgICAgICAgZ2V0TG9jYWxNZXNzYWdlKCdkYXJrX3RoZW1lX2RldGVjdGVkJylcbiAgICAgICAgICAgICAgICAgICAgOiBnZXRMb2NhbE1lc3NhZ2UoJ2NvbmZpZ3VyZV9zaXRlX3RvZ2dsZScpO1xufVxuXG5mdW5jdGlvbiBIZWFkZXIocHJvcHM6IEhlYWRlclByb3BzKSB7XG4gICAgY29uc3Qge2RhdGEsIGFjdGlvbnMsIG9uTW9yZVNpdGVTZXR0aW5nc0NsaWNrLCBvbk1vcmVUb2dnbGVTZXR0aW5nc0NsaWNrfSA9IHByb3BzO1xuXG4gICAgZnVuY3Rpb24gdG9nZ2xlQXBwKGVuYWJsZWQ6IGJvb2xlYW4pIHtcbiAgICAgICAgdG9nZ2xlRXh0ZW5zaW9uKHByb3BzLCBlbmFibGVkKTtcbiAgICB9XG5cbiAgICBjb25zdCB0YWIgPSBkYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBpc0ZpbGUgPSBpc0Nocm9taXVtICYmIGlzTG9jYWxGaWxlKHRhYi51cmwpO1xuICAgIGNvbnN0IGlzQXV0b21hdGlvbiA9IGRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkO1xuICAgIGNvbnN0IGlzVGltZUF1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuVElNRTtcbiAgICBjb25zdCBpc0xvY2F0aW9uQXV0b21hdGlvbiA9IGRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5tb2RlID09PSBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTjtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuXG4gICAgY29uc3QgYXV0b21hdGlvbk1lc3NhZ2UgPSBnZXRBdXRvbWF0aW9uTWVzc2FnZSh7ZGF0YX0pO1xuXG4gICAgY29uc3QgaXNQcm90ZWN0ZWQgPSAhaXNGaWxlICYmICgoIV9fQ0hST01JVU1fTVYzX18gJiYgIXRhYi5pc0luamVjdGVkKSB8fCB0YWIuaXNQcm90ZWN0ZWQpO1xuICAgIGNvbnN0IGlzUHJvdGVjdGVkRmlsZSA9IGlzRmlsZSAmJiAhZGF0YS5pc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzO1xuICAgIGNvbnN0IGlzU2l0ZUVuYWJsZWQgPSAhKGlzUHJvdGVjdGVkIHx8IGlzUHJvdGVjdGVkRmlsZSB8fCB0YWIuaXNJbkRhcmtMaXN0KTtcblxuICAgIGNvbnN0IHNpdGVUb2dnbGVNZXNzYWdlID0gZ2V0U2l0ZVRvZ2dsZU1lc3NhZ2UocHJvcHMpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGhlYWRlciBjbGFzcz1cImhlYWRlclwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJoZWFkZXJfX2xvZ29cIj5cbiAgICAgICAgICAgICAgICBEYXJreXlcbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX2NvbnRyb2wgaGVhZGVyX19zaXRlLXRvZ2dsZVwiPlxuICAgICAgICAgICAgICAgIDxTaXRlVG9nZ2xlXG4gICAgICAgICAgICAgICAgICAgIGRhdGE9e2RhdGF9XG4gICAgICAgICAgICAgICAgICAgIGFjdGlvbnM9e2FjdGlvbnN9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5ncy1idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5ncy1idXR0b24tLW9mZic6ICFpc1NpdGVFbmFibGVkLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtvbk1vcmVTaXRlU2V0dGluZ3NDbGlja31cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxTZXR0aW5nc0ljb24gY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3MtYnV0dG9uX19pY29uXCIgLz5cbiAgICAgICAgICAgICAgICAgICAge3NpdGVUb2dnbGVNZXNzYWdlfVxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImhlYWRlcl9fY29udHJvbCBoZWFkZXJfX2FwcC10b2dnbGVcIj5cbiAgICAgICAgICAgICAgICA8VG9nZ2xlIGNoZWNrZWQ9e2RhdGEuaXNFbmFibGVkfSBsYWJlbE9uPXtnZXRMb2NhbE1lc3NhZ2UoJ29uJyl9IGxhYmVsT2ZmPXtnZXRMb2NhbE1lc3NhZ2UoJ29mZicpfSBvbkNoYW5nZT17dG9nZ2xlQXBwfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzLWJ1dHRvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzLWJ1dHRvbi0tb2ZmJzogIWRhdGEuaXNFbmFibGVkLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtvbk1vcmVUb2dnbGVTZXR0aW5nc0NsaWNrfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPFNldHRpbmdzSWNvbiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5ncy1idXR0b25fX2ljb25cIiAvPlxuICAgICAgICAgICAgICAgICAgICB7YXV0b21hdGlvbk1lc3NhZ2V9XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19hcHAtdG9nZ2xlX190aW1lJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX2FwcC10b2dnbGVfX3RpbWUtLWFjdGl2ZSc6IGlzQXV0b21hdGlvbixcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIHsoaXNUaW1lQXV0b21hdGlvblxuICAgICAgICAgICAgICAgICAgICAgICAgPyA8V2F0Y2hJY29uIGhvdXJzPXtub3cuZ2V0SG91cnMoKX0gbWludXRlcz17bm93LmdldE1pbnV0ZXMoKX0gLz5cbiAgICAgICAgICAgICAgICAgICAgICAgIDogKGlzTG9jYXRpb25BdXRvbWF0aW9uXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgPyAoPFN1bk1vb25JY29uIGRhdGU9e25vd30gbGF0aXR1ZGU9e2RhdGEuc2V0dGluZ3MubG9jYXRpb24ubGF0aXR1ZGUhfSBsb25naXR1ZGU9e2RhdGEuc2V0dGluZ3MubG9jYXRpb24ubG9uZ2l0dWRlIX0gLz4pXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgOiA8U3lzdGVtSWNvbiAvPikpfVxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2hlYWRlcj5cbiAgICApO1xufVxuXG5leHBvcnQge1xuICAgIEhlYWRlcixcbiAgICBNb3JlTmV3SGlnaGxpZ2h0LFxuICAgIE1vcmVTaXRlU2V0dGluZ3MsXG4gICAgTW9yZVRvZ2dsZVNldHRpbmdzLCAvLyBUT0RPOiBJbXBsZW1lbnQgcG9ydGFscyB0byBwbGFjZSBlbGVtZW50cyBpbnRvIDxib2R5Pi5cbn07XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5pbXBvcnQge3dpdGhTdGF0ZSwgdXNlU3RhdGV9IGZyb20gJ21hbGV2aWMvc3RhdGUnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5cblxuaW50ZXJmYWNlIExvYWRlclByb3BzIHtcbiAgICBjb21wbGV0ZTogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIExvYWRlclN0YXRlIHtcbiAgICBmaW5pc2hlZDogYm9vbGVhbjtcbiAgICBlcnJvck9jY3VyZWQ6IGJvb2xlYW47XG59XG5cbmZ1bmN0aW9uIExvYWRlcih7Y29tcGxldGUgPSBmYWxzZX06IExvYWRlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCB7c3RhdGUsIHNldFN0YXRlfSA9IHVzZVN0YXRlPExvYWRlclN0YXRlPih7ZmluaXNoZWQ6IGZhbHNlLCBlcnJvck9jY3VyZWQ6IGZhbHNlfSk7XG5cbiAgICAvLyBBZGQgYSBzZXRUaW1lb3V0IGZvciAzIHNlY29uZHMoaW4gd2hpY2ggdGhlIFVJIHNob3VsZCBiZSBsb2FkZWQgYWxyZWFkeSlcbiAgICAvLyBhZnRlciB0aGUgMyBzZWNvbmRzIHNob3cgYSBnZW5lcmljIGVycm9yIG1lc3NhZ2UgdGhhdCB0aGUgVUkgY291bGRuJ3QgYmUgbG9hZGVkLlxuICAgIGlmICghc3RhdGUuZXJyb3JPY2N1cmVkICYmICFjb21wbGV0ZSkge1xuICAgICAgICBjb250ZXh0LnN0b3JlLmxvYWRlclRpbWVvdXRJRCA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICAgICAgc2V0U3RhdGUoe2Vycm9yT2NjdXJlZDogdHJ1ZX0pO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgIH0sIDMwMDApO1xuICAgIH1cbiAgICBpZiAoY29tcGxldGUpIHtcbiAgICAgICAgY2xlYXJUaW1lb3V0KGNvbnRleHQuc3RvcmUubG9hZGVyVGltZW91dElEKTtcbiAgICB9XG5cbiAgICBjb25zdCBsYWJlbE1lc3NhZ2UgPSBzdGF0ZS5lcnJvck9jY3VyZWQgPyBcIkEgdW5rbm93biBlcnJvciBoYXMgb2NjdXJlZCwgdGhlIFVJIGNvdWxkbid0IGJlIGxvYWRlZFwiIDogZ2V0TG9jYWxNZXNzYWdlKCdsb2FkaW5nX3BsZWFzZV93YWl0Jyk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2XG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdsb2FkZXInOiB0cnVlLFxuICAgICAgICAgICAgICAgICdsb2FkZXItLWNvbXBsZXRlJzogY29tcGxldGUsXG4gICAgICAgICAgICAgICAgJ2xvYWRlci0tdHJhbnNpdGlvbi1lbmQnOiBzdGF0ZS5maW5pc2hlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbnRyYW5zaXRpb25lbmQ9eygpID0+IHNldFN0YXRlKHtmaW5pc2hlZDogdHJ1ZX0pfVxuICAgICAgICA+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnbG9hZGVyX19tZXNzYWdlJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnbG9hZGVyX19lcnJvcic6IHN0YXRlLmVycm9yT2NjdXJlZCxcbiAgICAgICAgICAgIH19PntsYWJlbE1lc3NhZ2V9PC9sYWJlbD5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgd2l0aFN0YXRlKExvYWRlcik7XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge1RoZW1lRW5naW5lfSBmcm9tICcuLi8uLi8uLi8uLi9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtNdWx0aVN3aXRjaH0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtvcGVuRXh0ZW5zaW9uUGFnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMnO1xuXG5jb25zdCBlbmdpbmVOYW1lczogQXJyYXk8W1RoZW1lRW5naW5lLCBzdHJpbmddPiA9IFtcbiAgICBbVGhlbWVFbmdpbmUuZHluYW1pY1RoZW1lLCBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9keW5hbWljJyldLFxuICAgIFtUaGVtZUVuZ2luZS5jc3NGaWx0ZXIsIGdldExvY2FsTWVzc2FnZSgnZW5naW5lX2ZpbHRlcicpXSxcbiAgICBbVGhlbWVFbmdpbmUuc3ZnRmlsdGVyLCBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9maWx0ZXJfcGx1cycpXSxcbiAgICBbVGhlbWVFbmdpbmUuc3RhdGljVGhlbWUsIGdldExvY2FsTWVzc2FnZSgnZW5naW5lX3N0YXRpYycpXSxcbl07XG5cbmludGVyZmFjZSBFbmdpbmVTd2l0Y2hQcm9wcyB7XG4gICAgZW5naW5lOiBUaGVtZUVuZ2luZTtcbiAgICBvbkNoYW5nZTogKGVuZ2luZTogVGhlbWVFbmdpbmUpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIG9wZW5DU1NFZGl0b3IoKSB7XG4gICAgb3BlbkV4dGVuc2lvblBhZ2UoJ3N0eWxlc2hlZXQtZWRpdG9yJyk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEVuZ2luZVN3aXRjaCh7ZW5naW5lLCBvbkNoYW5nZX06IEVuZ2luZVN3aXRjaFByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz1cImVuZ2luZS1zd2l0Y2hcIj5cbiAgICAgICAgICAgIDxNdWx0aVN3aXRjaFxuICAgICAgICAgICAgICAgIHZhbHVlPXtlbmdpbmVOYW1lcy5maW5kKChbY29kZV0pID0+IGNvZGUgPT09IGVuZ2luZSkhWzFdfVxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e2VuZ2luZU5hbWVzLm1hcCgoWywgbmFtZV0pID0+IG5hbWUpfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodmFsdWUpID0+IG9uQ2hhbmdlKGVuZ2luZU5hbWVzLmZpbmQoKFssIG5hbWVdKSA9PiBuYW1lID09PSB2YWx1ZSkhWzBdKX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICdlbmdpbmUtc3dpdGNoX19jc3MtZWRpdC1idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAnZW5naW5lLXN3aXRjaF9fY3NzLWVkaXQtYnV0dG9uX2FjdGl2ZSc6IGVuZ2luZSA9PT0gVGhlbWVFbmdpbmUuc3RhdGljVGhlbWUsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXtvcGVuQ1NTRWRpdG9yfVxuICAgICAgICAgICAgPjwvc3Bhbj5cbiAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cImVuZ2luZS1zd2l0Y2hfX2Rlc2NyaXB0aW9uXCI+e2dldExvY2FsTWVzc2FnZSgndGhlbWVfZ2VuZXJhdGlvbl9tb2RlJyl9PC9sYWJlbD5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtUaGVtZX0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtDaGVja0JveCwgVXBEb3duLCBTZWxlY3R9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW50ZXJmYWNlIEZvbnRTZXR0aW5nc1Byb3BzIHtcbiAgICBjb25maWc6IFRoZW1lO1xuICAgIGZvbnRzOiBzdHJpbmdbXTtcbiAgICBvbkNoYW5nZTogKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEZvbnRTZXR0aW5ncyh7Y29uZmlnLCBmb250cywgb25DaGFuZ2V9OiBGb250U2V0dGluZ3NQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiZm9udC1zZXR0aW5nc1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImZvbnQtc2V0dGluZ3NfX2ZvbnQtc2VsZWN0LWNvbnRhaW5lclwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJmb250LXNldHRpbmdzX19mb250LXNlbGVjdC1jb250YWluZXJfX2xpbmVcIj5cbiAgICAgICAgICAgICAgICAgICAgPENoZWNrQm94XG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtjb25maWcudXNlRm9udH1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IG9uQ2hhbmdlKHt1c2VGb250OiBlLnRhcmdldC5jaGVja2VkfSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxTZWxlY3RcbiAgICAgICAgICAgICAgICAgICAgICAgIHZhbHVlPXtjb25maWcuZm9udEZhbWlseX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodmFsdWUpID0+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2Uoe1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBmb250RmFtaWx5OiB2YWx1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdXNlRm9udDogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgb3B0aW9ucz17Zm9udHMucmVkdWNlKChtYXAsIGZvbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBtYXBbZm9udF0gPSAoXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIDxkaXYgc3R5bGU9e3snZm9udC1mYW1pbHknOiBmb250fX0+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB7Zm9udH1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gbWFwO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSwge30gYXMge1tmb250OiBzdHJpbmddOiBNYWxldmljLlNwZWN9KX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJmb250LXNldHRpbmdzX19mb250LXNlbGVjdC1jb250YWluZXJfX2xhYmVsXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3NlbGVjdF9mb250Jyl9XG4gICAgICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPFVwRG93blxuICAgICAgICAgICAgICAgIHZhbHVlPXtjb25maWcudGV4dFN0cm9rZX1cbiAgICAgICAgICAgICAgICBtaW49ezB9XG4gICAgICAgICAgICAgICAgbWF4PXsxfVxuICAgICAgICAgICAgICAgIHN0ZXA9ezAuMX1cbiAgICAgICAgICAgICAgICBkZWZhdWx0PXswfVxuICAgICAgICAgICAgICAgIG5hbWU9e2dldExvY2FsTWVzc2FnZSgndGV4dF9zdHJva2UnKX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PiBvbkNoYW5nZSh7dGV4dFN0cm9rZTogdmFsdWV9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvc2VjdGlvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0V4dFdyYXBwZXIsIFRoZW1lfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtpc1VSTEluTGlzdH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7QnV0dG9uLCBUb2dnbGV9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7U2V0dGluZ3NJY29ufSBmcm9tICcuLi8uLi8uLi9pY29ucyc7XG5pbXBvcnQge29wZW5FeHRlbnNpb25QYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscyc7XG5pbXBvcnQgQ3VzdG9tU2V0dGluZ3NUb2dnbGUgZnJvbSAnLi4vY3VzdG9tLXNldHRpbmdzLXRvZ2dsZSc7XG5pbXBvcnQgRW5naW5lU3dpdGNoIGZyb20gJy4uL2VuZ2luZS1zd2l0Y2gnO1xuaW1wb3J0IEZvbnRTZXR0aW5ncyBmcm9tICcuLi9mb250LXNldHRpbmdzJztcblxuYXN5bmMgZnVuY3Rpb24gb3BlblNldHRpbmdzKCkge1xuICAgIGF3YWl0IG9wZW5FeHRlbnNpb25QYWdlKCdvcHRpb25zJyk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1vcmVTZXR0aW5ncyh7ZGF0YSwgYWN0aW9ucywgZm9udHN9OiBFeHRXcmFwcGVyICYge2ZvbnRzOiBzdHJpbmdbXX0pIHtcbiAgICBjb25zdCB0YWIgPSBkYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBjdXN0b20gPSBkYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5maW5kKCh7dXJsfSkgPT4gaXNVUkxJbkxpc3QodGFiLnVybCwgdXJsKSk7XG4gICAgY29uc3QgdGhlbWUgPSBjdXN0b20gPyBjdXN0b20udGhlbWUgOiBkYXRhLnNldHRpbmdzLnRoZW1lO1xuXG4gICAgZnVuY3Rpb24gc2V0Q29uZmlnKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pIHtcbiAgICAgICAgaWYgKGN1c3RvbSkge1xuICAgICAgICAgICAgY3VzdG9tLnRoZW1lID0gey4uLmN1c3RvbS50aGVtZSwgLi4uY29uZmlnfTtcbiAgICAgICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2N1c3RvbVRoZW1lczogZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXN9KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGFjdGlvbnMuc2V0VGhlbWUoY29uZmlnKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibW9yZS1zZXR0aW5nc1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8Rm9udFNldHRpbmdzIGNvbmZpZz17dGhlbWV9IGZvbnRzPXtmb250c30gb25DaGFuZ2U9e3NldENvbmZpZ30gLz5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8RW5naW5lU3dpdGNoIGVuZ2luZT17dGhlbWUuZW5naW5lfSBvbkNoYW5nZT17KGVuZ2luZSkgPT4gc2V0Q29uZmlnKHtlbmdpbmV9KX0gLz5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8Q3VzdG9tU2V0dGluZ3NUb2dnbGUgZGF0YT17ZGF0YX0gYWN0aW9ucz17YWN0aW9uc30gLz5cbiAgICAgICAgICAgICAgICB7dGFiLmlzUHJvdGVjdGVkID8gKFxuICAgICAgICAgICAgICAgICAgICA8cCBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uIG1vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uLS13YXJuaW5nXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdwYWdlX3Byb3RlY3RlZCcpLnJlcGxhY2UoL1xcbi9nLCAnICcpfVxuICAgICAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgKSA6IHRhYi5pc0luRGFya0xpc3QgPyAoXG4gICAgICAgICAgICAgICAgICAgIDxwIGNsYXNzPVwibW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb24gbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb24tLXdhcm5pbmdcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3BhZ2VfaW5fZGFya19saXN0JykucmVwbGFjZSgvXFxuL2csICcgJyl9XG4gICAgICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICApIDogKFxuICAgICAgICAgICAgICAgICAgICA8cCBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdvbmx5X2Zvcl9kZXNjcmlwdGlvbicpfVxuICAgICAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAge2lzRmlyZWZveCA/IChcbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9yZS1zZXR0aW5nc19fc2VjdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICA8VG9nZ2xlXG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtkYXRhLnNldHRpbmdzLmNoYW5nZUJyb3dzZXJUaGVtZX1cbiAgICAgICAgICAgICAgICAgICAgICAgIGxhYmVsT249e2dldExvY2FsTWVzc2FnZSgnY3VzdG9tX2Jyb3dzZXJfdGhlbWVfb24nKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIGxhYmVsT2ZmPXtnZXRMb2NhbE1lc3NhZ2UoJ2N1c3RvbV9icm93c2VyX3RoZW1lX29mZicpfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhjaGVja2VkKSA9PiBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtjaGFuZ2VCcm93c2VyVGhlbWU6IGNoZWNrZWR9KX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnY2hhbmdlX2Jyb3dzZXJfdGhlbWUnKX1cbiAgICAgICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgKSA6IG51bGx9XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9yZS1zZXR0aW5nc19fc2VjdGlvblwiPlxuICAgICAgICAgICAgICAgIDxCdXR0b24gb25jbGljaz17b3BlblNldHRpbmdzfSBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NldHRpbmdzLWJ1dHRvblwiPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NldHRpbmdzLWJ1dHRvbl9fd3JhcHBlclwiPlxuICAgICAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZXR0aW5ncy1idXR0b25fX2ljb25cIj5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA8U2V0dGluZ3NJY29uIC8+XG4gICAgICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NldHRpbmdzLWJ1dHRvbl9fdGV4dFwiPlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ2FsbF9zZXR0aW5ncycpfVxuICAgICAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7RXh0V3JhcHBlcn0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtUb2dnbGUsIFRleHRMaXN0LCBTaG9ydGN1dH0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbnRlcmZhY2UgU2l0ZUxpc3RTZXR0aW5nc1Byb3BzIGV4dGVuZHMgRXh0V3JhcHBlciB7XG4gICAgaXNGb2N1c2VkOiBib29sZWFuO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBTaXRlTGlzdFNldHRpbmdzKHtkYXRhLCBhY3Rpb25zLCBpc0ZvY3VzZWR9OiBTaXRlTGlzdFNldHRpbmdzUHJvcHMpIHtcbiAgICBmdW5jdGlvbiBpc1NpdGVVcmxWYWxpZCh2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIHJldHVybiAvXihbXlxcLlxcc10rP1xcLj8pKyQvLnRlc3QodmFsdWUpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwic2l0ZS1saXN0LXNldHRpbmdzXCI+XG4gICAgICAgICAgICA8VG9nZ2xlXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzaXRlLWxpc3Qtc2V0dGluZ3NfX3RvZ2dsZVwiXG4gICAgICAgICAgICAgICAgY2hlY2tlZD17IWRhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdH1cbiAgICAgICAgICAgICAgICBsYWJlbE9uPXtnZXRMb2NhbE1lc3NhZ2UoJ2ludmVydF9saXN0ZWRfb25seScpfVxuICAgICAgICAgICAgICAgIGxhYmVsT2ZmPXtnZXRMb2NhbE1lc3NhZ2UoJ25vdF9pbnZlcnRfbGlzdGVkJyl9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7ZW5hYmxlZEJ5RGVmYXVsdDogIXZhbHVlfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFRleHRMaXN0XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzaXRlLWxpc3Qtc2V0dGluZ3NfX3RleHQtbGlzdFwiXG4gICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCJnb29nbGUuY29tL21hcHNcIlxuICAgICAgICAgICAgICAgIHZhbHVlcz17ZGF0YS5zZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0ID8gZGF0YS5zZXR0aW5ncy5kaXNhYmxlZEZvciA6IGRhdGEuc2V0dGluZ3MuZW5hYmxlZEZvcn1cbiAgICAgICAgICAgICAgICBpc0ZvY3VzZWQ9e2lzRm9jdXNlZH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlcykgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzaXRlTGlzdCA9IHZhbHVlcy5maWx0ZXIoaXNTaXRlVXJsVmFsaWQpO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBjaGFuZ2VzID0gZGF0YS5zZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0XG4gICAgICAgICAgICAgICAgICAgICAgICA/IHtkaXNhYmxlZEZvcjogc2l0ZUxpc3R9XG4gICAgICAgICAgICAgICAgICAgICAgICA6IHtlbmFibGVkRm9yOiBzaXRlTGlzdH07XG4gICAgICAgICAgICAgICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3MoY2hhbmdlcyk7XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICBjbGFzcz1cInNpdGUtbGlzdC1zZXR0aW5nc19fc2hvcnRjdXRcIlxuICAgICAgICAgICAgICAgIGNvbW1hbmROYW1lPVwiYWRkU2l0ZVwiXG4gICAgICAgICAgICAgICAgc2hvcnRjdXRzPXtkYXRhLnNob3J0Y3V0c31cbiAgICAgICAgICAgICAgICB0ZXh0VGVtcGxhdGU9eyhob3RrZXkpID0+IChob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgPyBgJHtnZXRMb2NhbE1lc3NhZ2UoJ2FkZF9zaXRlX3RvX2xpc3QnKX06ICR7aG90a2V5fWBcbiAgICAgICAgICAgICAgICAgICAgOiBnZXRMb2NhbE1lc3NhZ2UoJ3NldHVwX2FkZF9zaXRlX2hvdGtleScpXG4gICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgICBvblNldFNob3J0Y3V0PXsoc2hvcnRjdXQpID0+IGFjdGlvbnMuc2V0U2hvcnRjdXQoJ2FkZFNpdGUnLCBzaG9ydGN1dCl9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NlY3Rpb24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcbmltcG9ydCB7d2l0aEZvcm1zfSBmcm9tICdtYWxldmljL2Zvcm1zJztcbmltcG9ydCB7d2l0aFN0YXRlLCB1c2VTdGF0ZX0gZnJvbSAnbWFsZXZpYy9zdGF0ZSc7XG5cbmltcG9ydCB0eXBlIHtFeHRlbnNpb25EYXRhLCBFeHRlbnNpb25BY3Rpb25zfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2lzTW9iaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge1RhYlBhbmVsfSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge2NvbXBvc2V9IGZyb20gJy4uLy4uL3V0aWxzJztcbmltcG9ydCBOZXdCb2R5IGZyb20gJy4uL2JvZHknO1xuXG5pbXBvcnQgRmlsdGVyU2V0dGluZ3MgZnJvbSAnLi9maWx0ZXItc2V0dGluZ3MnO1xuaW1wb3J0IHtIZWFkZXIsIE1vcmVTaXRlU2V0dGluZ3MsIE1vcmVUb2dnbGVTZXR0aW5nc30gZnJvbSAnLi9oZWFkZXInO1xuaW1wb3J0IExvYWRlciBmcm9tICcuL2xvYWRlcic7XG5pbXBvcnQgTW9yZVNldHRpbmdzIGZyb20gJy4vbW9yZS1zZXR0aW5ncyc7XG5pbXBvcnQgU2l0ZUxpc3RTZXR0aW5ncyBmcm9tICcuL3NpdGUtbGlzdC1zZXR0aW5ncyc7XG5cblxuaW1wb3J0IHtQbHVzQm9keSwgYWN0aXZhdGV9IGZyb20gJ0BwbHVzL3BvcHVwL3BsdXMtYm9keSc7XG5cbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuaW50ZXJmYWNlIEJvZHlQcm9wcyB7XG4gICAgZGF0YTogRXh0ZW5zaW9uRGF0YTtcbiAgICBhY3Rpb25zOiBFeHRlbnNpb25BY3Rpb25zO1xufVxuXG5pbnRlcmZhY2UgQm9keVN0YXRlIHtcbiAgICBhY3RpdmVUYWI6IHN0cmluZztcbiAgICBtb3JlU2l0ZVNldHRpbmdzT3BlbjogYm9vbGVhbjtcbiAgICBtb3JlVG9nZ2xlU2V0dGluZ3NPcGVuOiBib29sZWFuO1xuICAgIG5ld1RvZ2dsZU1lbnVzSGlnaGxpZ2h0SGlkZGVuOiBib29sZWFuO1xufVxuXG5mdW5jdGlvbiBCb2R5KHByb3BzOiBCb2R5UHJvcHMgJiB7Zm9udHM6IHN0cmluZ1tdfSAmIHtpbnN0YWxsYXRpb246IHtkYXRlOiBudW1iZXI7IHZlcnNpb246IHN0cmluZ319KSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCB7c3RhdGUsIHNldFN0YXRlfSA9IHVzZVN0YXRlPEJvZHlTdGF0ZT4oe1xuICAgICAgICBhY3RpdmVUYWI6ICdGaWx0ZXInLFxuICAgICAgICBtb3JlU2l0ZVNldHRpbmdzT3BlbjogZmFsc2UsXG4gICAgICAgIG1vcmVUb2dnbGVTZXR0aW5nc09wZW46IGZhbHNlLFxuICAgICAgICBuZXdUb2dnbGVNZW51c0hpZ2hsaWdodEhpZGRlbjogZmFsc2UsXG4gICAgfSk7XG5cbiAgICBpZiAoIXByb3BzLmRhdGEuaXNSZWFkeSkge1xuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPGJvZHk+XG4gICAgICAgICAgICAgICAgPExvYWRlciBjb21wbGV0ZT17ZmFsc2V9IC8+XG4gICAgICAgICAgICA8L2JvZHk+XG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3QgdiA9IHByb3BzLmluc3RhbGxhdGlvbj8udmVyc2lvbj8uc3BsaXQoJy4nKS5tYXAoKHApID0+IHBhcnNlSW50KHApKTtcbiAgICBjb25zdCBuID0gdiAmJiB2Lmxlbmd0aCA+PSAzID8gKHZbMF0gKiAxZTYgKyB2WzFdICogMWUzICsgdlsyXSkgOiAwO1xuXG4gICAgaWYgKFxuICAgICAgICBfX1BMVVNfXyAmJiAoXG4gICAgICAgICAgICBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXZpZXdOZXdlc3REZXNpZ24gfHwgKGlzTW9iaWxlICYmIG4gJiYgbiA+PSA0MDA5MDkzKVxuICAgICAgICApXG4gICAgKSB7XG4gICAgICAgIHJldHVybiA8UGx1c0JvZHkgey4uLnByb3BzfSBmb250cz17cHJvcHMuZm9udHN9IC8+O1xuICAgIH1cblxuICAgIGlmIChpc01vYmlsZSB8fCBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXZpZXdOZXdEZXNpZ24pIHtcbiAgICAgICAgcmV0dXJuIDxOZXdCb2R5IHsuLi5wcm9wc30gZm9udHM9e3Byb3BzLmZvbnRzfSAvPjtcbiAgICB9XG5cblxuICAgIGZ1bmN0aW9uIHRvZ2dsZU1vcmVTaXRlU2V0dGluZ3MoKSB7XG4gICAgICAgIHNldFN0YXRlKHttb3JlU2l0ZVNldHRpbmdzT3BlbjogIXN0YXRlLm1vcmVTaXRlU2V0dGluZ3NPcGVuLCBtb3JlVG9nZ2xlU2V0dGluZ3NPcGVuOiBmYWxzZSwgbmV3VG9nZ2xlTWVudXNIaWdobGlnaHRIaWRkZW46IHRydWV9KTtcbiAgICAgICAgaWYgKHByb3BzLmRhdGEudWlIaWdobGlnaHRzLmluY2x1ZGVzKCduZXctdG9nZ2xlLW1lbnVzJykpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuaGlkZUhpZ2hsaWdodHMoWyduZXctdG9nZ2xlLW1lbnVzJ10pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlTW9yZVRvZ2dsZVNldHRpbmdzKCkge1xuICAgICAgICBzZXRTdGF0ZSh7bW9yZVRvZ2dsZVNldHRpbmdzT3BlbjogIXN0YXRlLm1vcmVUb2dnbGVTZXR0aW5nc09wZW4sIG1vcmVTaXRlU2V0dGluZ3NPcGVuOiBmYWxzZSwgbmV3VG9nZ2xlTWVudXNIaWdobGlnaHRIaWRkZW46IHRydWV9KTtcbiAgICAgICAgaWYgKHByb3BzLmRhdGEudWlIaWdobGlnaHRzLmluY2x1ZGVzKCduZXctdG9nZ2xlLW1lbnVzJykpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuaGlkZUhpZ2hsaWdodHMoWyduZXctdG9nZ2xlLW1lbnVzJ10pO1xuICAgICAgICB9XG4gICAgfVxuXG5cbiAgICBjb25zdCBmaWx0ZXJUYWIgPSA8RmlsdGVyU2V0dGluZ3MgZGF0YT17cHJvcHMuZGF0YX0gYWN0aW9ucz17cHJvcHMuYWN0aW9uc30+XG4gICAgPC9GaWx0ZXJTZXR0aW5ncz47XG5cbiAgICBjb25zdCBtb3JlVGFiID0gPE1vcmVTZXR0aW5ncyBkYXRhPXtwcm9wcy5kYXRhfSBhY3Rpb25zPXtwcm9wcy5hY3Rpb25zfSBmb250cz17cHJvcHMuZm9udHN9IC8+O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJvZHlcbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2V4dC1kaXNhYmxlZCc6ICFwcm9wcy5kYXRhLmlzRW5hYmxlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxMb2FkZXIgY29tcGxldGUgLz5cblxuICAgICAgICAgICAgPEhlYWRlclxuICAgICAgICAgICAgICAgIGRhdGE9e3Byb3BzLmRhdGF9XG4gICAgICAgICAgICAgICAgYWN0aW9ucz17cHJvcHMuYWN0aW9uc31cbiAgICAgICAgICAgICAgICBvbk1vcmVTaXRlU2V0dGluZ3NDbGljaz17dG9nZ2xlTW9yZVNpdGVTZXR0aW5nc31cbiAgICAgICAgICAgICAgICBvbk1vcmVUb2dnbGVTZXR0aW5nc0NsaWNrPXt0b2dnbGVNb3JlVG9nZ2xlU2V0dGluZ3N9XG4gICAgICAgICAgICAvPlxuXG4gICAgICAgICAgICA8VGFiUGFuZWxcbiAgICAgICAgICAgICAgICBhY3RpdmVUYWI9e3N0YXRlLmFjdGl2ZVRhYn1cbiAgICAgICAgICAgICAgICBvblN3aXRjaFRhYj17KHRhYikgPT4gc2V0U3RhdGUoe2FjdGl2ZVRhYjogdGFifSl9XG4gICAgICAgICAgICAgICAgdGFicz17X19USFVOREVSQklSRF9fID8ge1xuICAgICAgICAgICAgICAgICAgICAnRmlsdGVyJzogZmlsdGVyVGFiLFxuICAgICAgICAgICAgICAgICAgICAnTW9yZSc6IG1vcmVUYWIsXG4gICAgICAgICAgICAgICAgfSA6IHtcbiAgICAgICAgICAgICAgICAgICAgJ0ZpbHRlcic6IGZpbHRlclRhYixcbiAgICAgICAgICAgICAgICAgICAgJ1NpdGUgbGlzdCc6IChcbiAgICAgICAgICAgICAgICAgICAgICAgIDxTaXRlTGlzdFNldHRpbmdzIGRhdGE9e3Byb3BzLmRhdGF9IGFjdGlvbnM9e3Byb3BzLmFjdGlvbnN9IGlzRm9jdXNlZD17c3RhdGUuYWN0aXZlVGFiID09PSAnU2l0ZSBsaXN0J30gLz5cbiAgICAgICAgICAgICAgICAgICAgKSxcbiAgICAgICAgICAgICAgICAgICAgJ01vcmUnOiBtb3JlVGFiLFxuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgdGFiTGFiZWxzPXt7XG4gICAgICAgICAgICAgICAgICAgICdGaWx0ZXInOiBnZXRMb2NhbE1lc3NhZ2UoJ2ZpbHRlcicpLFxuICAgICAgICAgICAgICAgICAgICAnU2l0ZSBsaXN0JzogZ2V0TG9jYWxNZXNzYWdlKCdzaXRlX2xpc3QnKSxcbiAgICAgICAgICAgICAgICAgICAgJ01vcmUnOiBnZXRMb2NhbE1lc3NhZ2UoJ21vcmUnKSxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgLz5cblxuICAgICAgICAgICAgPE1vcmVTaXRlU2V0dGluZ3NcbiAgICAgICAgICAgICAgICBkYXRhPXtwcm9wcy5kYXRhfVxuICAgICAgICAgICAgICAgIGFjdGlvbnM9e3Byb3BzLmFjdGlvbnN9XG4gICAgICAgICAgICAgICAgaXNFeHBhbmRlZD17c3RhdGUubW9yZVNpdGVTZXR0aW5nc09wZW59XG4gICAgICAgICAgICAgICAgb25DbG9zZT17dG9nZ2xlTW9yZVNpdGVTZXR0aW5nc31cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8TW9yZVRvZ2dsZVNldHRpbmdzXG4gICAgICAgICAgICAgICAgZGF0YT17cHJvcHMuZGF0YX1cbiAgICAgICAgICAgICAgICBhY3Rpb25zPXtwcm9wcy5hY3Rpb25zfVxuICAgICAgICAgICAgICAgIGlzRXhwYW5kZWQ9e3N0YXRlLm1vcmVUb2dnbGVTZXR0aW5nc09wZW59XG4gICAgICAgICAgICAgICAgb25DbG9zZT17dG9nZ2xlTW9yZVRvZ2dsZVNldHRpbmdzfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9ib2R5PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNvbXBvc2UoQm9keSwgd2l0aFN0YXRlLCB3aXRoRm9ybXMpO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7c3luY30gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0ZW5zaW9uQWN0aW9ucywgRGVidWdNZXNzYWdlQkd0b0NTLCBEZWJ1Z01lc3NhZ2VCR3RvVUl9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7RGVidWdNZXNzYWdlVHlwZUJHdG9VSX0gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzTW9iaWxlLCBpc0ZpcmVmb3h9IGZyb20gJy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCBDb25uZWN0b3IgZnJvbSAnLi4vY29ubmVjdC9jb25uZWN0b3InO1xuaW1wb3J0IHtnZXRGb250TGlzdCwgc2F2ZUZpbGV9IGZyb20gJy4uL3V0aWxzJztcblxuaW1wb3J0IEJvZHkgZnJvbSAnLi9jb21wb25lbnRzL2JvZHknO1xuaW1wb3J0IHtmaXhOb3RDbG9zaW5nUG9wdXBPbk5hdmlnYXRpb259IGZyb20gJy4vdXRpbHMvaXNzdWVzJztcbmltcG9ydCB7aW5pdEFsdFVJLCBzaG91bGRVc2VBbHRVSX0gZnJvbSAnQHBsdXMvcG9wdXAvcGx1cy1ib2R5JztcblxuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuZnVuY3Rpb24gcmVuZGVyQm9keShkYXRhOiBFeHRlbnNpb25EYXRhLCBmb250czogc3RyaW5nW10sIGluc3RhbGxhdGlvbjoge2RhdGU6IG51bWJlcjsgdmVyc2lvbjogc3RyaW5nfSwgYWN0aW9uczogRXh0ZW5zaW9uQWN0aW9ucykge1xuICAgIGlmIChkYXRhLnNldHRpbmdzLnByZXZpZXdOZXdEZXNpZ24pIHtcbiAgICAgICAgaWYgKCFkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LmNvbnRhaW5zKCdwcmV2aWV3JykpIHtcbiAgICAgICAgICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGFzc0xpc3QuYWRkKCdwcmV2aWV3Jyk7XG4gICAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGFzc0xpc3QuY29udGFpbnMoJ3ByZXZpZXcnKSkge1xuICAgICAgICBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LnJlbW92ZSgncHJldmlldycpO1xuICAgIH1cblxuICAgIGlmIChkYXRhLm5ld3MgJiYgZGF0YS5uZXdzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgY29uc3QgbGF0ZXN0ID0gZGF0YS5uZXdzWzBdO1xuICAgICAgICBpZiAobGF0ZXN0ICYmICFsYXRlc3QuZGlzcGxheWVkKSB7XG4gICAgICAgICAgICBhY3Rpb25zLm1hcmtOZXdzQXNEaXNwbGF5ZWQoW2xhdGVzdC5pZF0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgc3luYyhkb2N1bWVudC5ib2R5LCAoXG4gICAgICAgIDxCb2R5IGRhdGE9e2RhdGF9IGFjdGlvbnM9e2FjdGlvbnN9IGZvbnRzPXtmb250c30gaW5zdGFsbGF0aW9uPXtpbnN0YWxsYXRpb259IC8+XG4gICAgKSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGdldEluc3RhbGxhdGlvbkRhdGEoKSB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlPGFueT4oKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KHtpbnN0YWxsYXRpb246IHt9fSwgKGRhdGEpID0+IHtcbiAgICAgICAgICAgIGlmIChkYXRhPy5pbnN0YWxsYXRpb24/LnZlcnNpb24pIHtcbiAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEuaW5zdGFsbGF0aW9uKTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmVzb2x2ZSh7fSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG5hc3luYyBmdW5jdGlvbiBzdGFydCgpIHtcbiAgICBpZiAoX19QTFVTX18gJiYgc2hvdWxkVXNlQWx0VUkoKSkge1xuICAgICAgICByZXR1cm4gYXdhaXQgaW5pdEFsdFVJKCk7XG4gICAgfVxuXG4gICAgY29uc3QgY29ubmVjdG9yID0gbmV3IENvbm5lY3RvcigpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd1bmxvYWQnLCAoKSA9PiBjb25uZWN0b3IuZGlzY29ubmVjdCgpKTtcblxuICAgIGNvbnN0IFtkYXRhLCBmb250cywgaW5zdGFsbGF0aW9uXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgICAgY29ubmVjdG9yLmdldERhdGEoKSxcbiAgICAgICAgZ2V0Rm9udExpc3QoKSxcbiAgICAgICAgZ2V0SW5zdGFsbGF0aW9uRGF0YSgpLFxuICAgIF0pO1xuICAgIHJlbmRlckJvZHkoZGF0YSwgZm9udHMsIGluc3RhbGxhdGlvbiwgY29ubmVjdG9yKTtcbiAgICBjb25uZWN0b3Iuc3Vic2NyaWJlVG9DaGFuZ2VzKChkYXRhKSA9PiByZW5kZXJCb2R5KGRhdGEsIGZvbnRzLCBpbnN0YWxsYXRpb24sIGNvbm5lY3RvcikpO1xufVxuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbG9hZCcsIHN0YXJ0KTtcblxuZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsYXNzTGlzdC50b2dnbGUoJ21vYmlsZScsIGlzTW9iaWxlKTtcbmRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGFzc0xpc3QudG9nZ2xlKCdmaXJlZm94JywgaXNGaXJlZm94KTtcblxuaWYgKGlzRmlyZWZveCkge1xuICAgIGZpeE5vdENsb3NpbmdQb3B1cE9uTmF2aWdhdGlvbigpO1xufVxuXG5kZWNsYXJlIGNvbnN0IF9fREVCVUdfXzogYm9vbGVhbjtcbmlmIChfX0RFQlVHX18pIHtcbiAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKHt0eXBlfTogRGVidWdNZXNzYWdlQkd0b0NTIHwgRGVidWdNZXNzYWdlQkd0b1VJKSA9PiB7XG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLkNTU19VUERBVEUpIHtcbiAgICAgICAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2xpbmtbcmVsPVwic3R5bGVzaGVldFwiXScpLmZvckVhY2goKGxpbms6IEhUTUxMaW5rRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IHVybCA9IGxpbmsuaHJlZjtcbiAgICAgICAgICAgICAgICBsaW5rLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICBjb25zdCBuZXdMaW5rID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGluaycpO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsucmVsID0gJ3N0eWxlc2hlZXQnO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsuaHJlZiA9IHVybC5yZXBsYWNlKC9cXD8uKiQvLCBgP25vY2FjaGU9JHtEYXRlLm5vdygpfWApO1xuICAgICAgICAgICAgICAgIGxpbmsucGFyZW50RWxlbWVudCEuaW5zZXJ0QmVmb3JlKG5ld0xpbmssIGxpbmspO1xuICAgICAgICAgICAgICAgIGxpbmsucmVtb3ZlKCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLlVQREFURSkge1xuICAgICAgICAgICAgbG9jYXRpb24ucmVsb2FkKCk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcbmlmIChfX1RFU1RfXykge1xuICAgIGNvbnN0IHNvY2tldCA9IG5ldyBXZWJTb2NrZXQoYHdzOi8vbG9jYWxob3N0Ojg4OTRgKTtcbiAgICBzb2NrZXQub25vcGVuID0gYXN5bmMgKCkgPT4ge1xuICAgICAgICBzb2NrZXQuc2VuZChKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICBkYXRhOiB7XG4gICAgICAgICAgICAgICAgdHlwZTogJ3BvcHVwJyxcbiAgICAgICAgICAgICAgICB1dWlkOiBgcmVhZHktJHtkb2N1bWVudC5sb2NhdGlvbi5wYXRobmFtZX1gLFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGlkOiBudWxsLFxuICAgICAgICB9KSk7XG4gICAgfTtcbiAgICBzb2NrZXQub25tZXNzYWdlID0gKGUpID0+IHtcbiAgICAgICAgY29uc3QgcmVzcG9uZCA9IChtZXNzYWdlOiB7aWQ/OiBudW1iZXI7IGRhdGE/OiBhbnk7IGVycm9yPzogc3RyaW5nfSkgPT4gc29ja2V0LnNlbmQoSlNPTi5zdHJpbmdpZnkobWVzc2FnZSkpO1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgbWVzc2FnZToge3R5cGU6IHN0cmluZzsgaWQ6IG51bWJlcjsgZGF0YTogYW55fSA9IEpTT04ucGFyc2UoZS5kYXRhKTtcbiAgICAgICAgICAgIGNvbnN0IHt0eXBlLCBpZCwgZGF0YX0gPSBtZXNzYWdlO1xuICAgICAgICAgICAgc3dpdGNoICh0eXBlKSB7XG4gICAgICAgICAgICAgICAgY2FzZSAncG9wdXAtY2xpY2snOiB7XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoZSByZXF1aXJlZCBlbGVtZW50IG1heSBub3QgZXhpc3QgeWV0XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGNoZWNrID0gKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZWxlbWVudDogSFRNTEVsZW1lbnQgfCBudWxsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlbGVtZW50KSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZWxlbWVudC5jbGljaygpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlc3BvbmQoe2lkfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlcXVlc3RJZGxlQ2FsbGJhY2soY2hlY2ssIHt0aW1lb3V0OiA1MDB9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgICAgICAgICBjaGVjaygpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY2FzZSAncG9wdXAtZXhpc3RzJzoge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGUgcmVxdWlyZWQgZWxlbWVudCBtYXkgbm90IGV4aXN0IHlldFxuICAgICAgICAgICAgICAgICAgICBjb25zdCBjaGVjayA9ICgpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGVsZW1lbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoZGF0YSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZWxlbWVudCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlc3BvbmQoe2lkLCBkYXRhOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlcXVlc3RJZGxlQ2FsbGJhY2soY2hlY2ssIHt0aW1lb3V0OiA1MDB9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgICAgICAgICBjaGVjaygpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY2FzZSAncG9wdXAtc2F2ZUZpbGUnOiB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHtuYW1lLCBjb250ZW50fSA9IGRhdGE7XG4gICAgICAgICAgICAgICAgICAgIHNhdmVGaWxlKG5hbWUsIGNvbnRlbnQpO1xuICAgICAgICAgICAgICAgICAgICByZXNwb25kKHtpZH0pO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgICAgICByZXNwb25kKHtlcnJvcjogU3RyaW5nKGVycil9KTtcbiAgICAgICAgfVxuICAgIH07XG59XG4iXSwibmFtZXMiOlsibSIsImNsYXNzZXMiLCJyZW5kZXIiLCJ0aHJvdHRsZSIsImdldENvbnRleHQiLCJDb2xvclBpY2tlciIsIk92ZXJsYXkiLCJSZXNldEJ1dHRvbiIsIkNvbnRyb2xHcm91cCIsIlNpdGVUb2dnbGUiLCJTZWxlY3QiLCJUaGVtZVByZXNldFBpY2tlciIsIk5hdkJ1dHRvbiIsIkJhY2tncm91bmRDb2xvciIsIlRleHRDb2xvciIsIlNjcm9sbGJhciIsIkJvZHkiLCJTaG9ydGN1dCIsIkxvYWRlciIsIk5ld0JvZHkiXSwibWFwcGluZ3MiOiI7OztJQUFBO0lBQ0EsU0FBU0EsR0FBQyxDQUFDLGNBQWMsRUFBRSxLQUFLLEVBQUUsR0FBRyxRQUFRLEVBQUU7SUFDL0MsSUFBSSxLQUFLLEdBQUcsS0FBSyxJQUFJLEVBQUU7SUFDdkIsSUFBSSxJQUFJLE9BQU8sY0FBYyxLQUFLLFFBQVEsRUFBRTtJQUM1QyxRQUFRLE1BQU0sR0FBRyxHQUFHLGNBQWM7SUFDbEMsUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQzdDLElBQUk7SUFDSixJQUFJLElBQUksT0FBTyxjQUFjLEtBQUssVUFBVSxFQUFFO0lBQzlDLFFBQVEsTUFBTSxTQUFTLEdBQUcsY0FBYztJQUN4QyxRQUFRLE9BQU8sRUFBRSxJQUFJLEVBQUUsU0FBUyxFQUFFLEtBQUssRUFBRSxRQUFRLEVBQUU7SUFDbkQsSUFBSTtJQUNKLElBQUksTUFBTSxJQUFJLEtBQUssQ0FBQyx1QkFBdUIsQ0FBQztJQUM1Qzs7SUNaQTtJQUNBLFNBQVMsa0JBQWtCLEdBQUc7SUFDOUIsSUFBSSxNQUFNLE9BQU8sR0FBRyxFQUFFO0lBQ3RCLElBQUksT0FBTztJQUNYLFFBQVEsR0FBRyxDQUFDLE1BQU0sRUFBRTtJQUNwQixZQUFZLE9BQU8sQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDO0lBQ2hDLFlBQVksT0FBTyxJQUFJO0lBQ3ZCLFFBQVEsQ0FBQztJQUNULFFBQVEsS0FBSyxDQUFDLEtBQUssRUFBRTtJQUNyQixZQUFZLElBQUksTUFBTTtJQUN0QixZQUFZLElBQUksTUFBTTtJQUN0QixZQUFZLE1BQU0sV0FBVyxHQUFHLElBQUksR0FBRyxFQUFFO0lBQ3pDLFlBQVksS0FBSyxJQUFJLENBQUMsR0FBRyxPQUFPLENBQUMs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QztJQUMzQixJQUFBLFFBQVEsQ0FBQyxDQUFDLE1BQU07SUFDWixRQUFBLEtBQUssQ0FBQztZQUNOLEtBQUssQ0FBQyxFQUFFO0lBQ0osWUFBQSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLFFBQVEsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQSxFQUFHLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQSxDQUFFLEVBQUUsRUFBRSxDQUFDLENBQUM7SUFDdEUsWUFBQSxNQUFNLENBQUMsR0FBRyxDQUFDLENBQUMsTUFBTSxLQUFLLENBQUMsR0FBRyxDQUFDLElBQUksUUFBUSxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsQ0FBRSxFQUFFLEVBQUUsQ0FBQyxHQUFHLEdBQUcsQ0FBQztnQkFDckUsT0FBTyxFQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQztZQUN2QjtJQUNBLFFBQUEsS0FBSyxDQUFDO1lBQ04sS0FBSyxDQUFDLEVBQUU7SUFDSixZQUFBLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLEtBQUssUUFBUSxDQUFDLENBQUMsQ0FBQyxTQUFTLENBQUMsQ0FBQyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsQ0FBQztJQUMzRSxZQUFBLE1BQU0sQ0FBQyxHQUFHLENBQUMsQ0FBQyxNQUFNLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxRQUFRLENBQUMsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLEdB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RUFBRTtJQUN4QixLQUFBLENBQUM7UUFDRixVQUFVLENBQUMsSUFBSSxFQUFFLEtBQUssRUFBRSxZQUFZLEVBQUUsU0FBUyxDQUFDO0lBQ2hELElBQUEsU0FBUyxDQUFDLGtCQUFrQixDQUFDLENBQUMsSUFBSSxLQUFLLFVBQVUsQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFLFlBQVksRUFBRSxTQUFTLENBQUMsQ0FBQztJQUM1RjtJQUVBLE1BQU0sQ0FBQyxnQkFBZ0IsQ0FBQyxNQUFNLEVBQUUsS0FBSyxDQUFDO0lBRXRDLFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxRQUFRLEVBQUUsUUFBUSxDQUFDO0lBQzdELFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxTQUFTLEVBQUUsU0FBUyxDQUFDO0lBT2hEO0lBQ1gsSUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFNBQVMsQ0FBQyxXQUFXLENBQUMsQ0FBQyxFQUFDLElBQUksRUFBMEMsS0FBSTtJQUNyRixRQUFBLElBQUksSUFBSSxLQUFLLHNCQUFzQixDQUFDLFVBQVUsRUFBRTtnQkFDNUMsUUFBUSxDQUFDLGdCQUFnQixDQUFDLHdCQUF3QixDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBcUIsS0FBSTtJQUNsRixnQkFBQSxNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsSUFBSTtJQUNyQixnQkFBQSxJQUFJLENBQUMsUUFBUSxHQUFHLElBQUk7b0JBQ3BCLE1BQU0sT0FBTyxHQUFHLFFBQVEsQ0FBQyxhQUFhLENBQUMsTUFBTSxDQUFDO0lBQzlDLGdCQUFBLE9BQU8sQ0FBQyxHQUFHLEdBQUcsWUFBWTtJQUMxQixnQkFBQSxPQUFPLENBQUMsSUFBSSxHQUFHLEdBQUcsQ0FBQyxPQUFPLENBQUMsT0FBTyxFQUFFLENBQUEsU0FBQSxFQUFZLElBQUksQ0FBQyxHQUFHLEVBQUUsQ0FBQSxDQUFFLENBQUM7b0JBQzdELElBQUksQ0FBQyxhQUFjLENBQUMsWUFBWSxDQUFDLE9BQU8sRUFBRSxJQUFJLENBQUM7b0JBQy9DLElBQUksQ0FBQyxNQUFNLEVBQUU7SUFDakIsWUFBQSxDQUFDLENBQUM7WUFDTjtJQUVBLFFBQUEsSUFBSSxJQUFJLEtBQUssc0JBQXNCLENBQUMsTUFBTSxFQUFFO2dCQUN4QyxRQUFRLENBQUMsTUFBTSxFQUFFO1lBQ3JCO0lBQ0osSUFBQSxDQUFDLENBQUM7SUFDTjs7Ozs7OyIsInhfZ29vZ2xlX2lnbm9yZUxpc3QiOlswLDEsNiw3XX0=
