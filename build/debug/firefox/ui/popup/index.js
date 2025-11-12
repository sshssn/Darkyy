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
    // Note: if you are using these constants in tests, make sure they are not compiled out by adding false to them
    const isChromium = (false);
    const isFirefox = true;
    const isWindows = platform.startsWith('win');
    const isMacOS = platform.startsWith('mac');
    const isMobile = (isNavigatorDefined && navigator.userAgentData) ? navigator.userAgentData.mobile : (userAgent.includes('mobile') || (false));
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
            {
                return await this.firefoxSendRequestWithResponse(MessageTypeUItoBG.GET_DATA);
            }
        }
        async getDevToolsData() {
            {
                return await this.firefoxSendRequestWithResponse(MessageTypeUItoBG.GET_DEVTOOLS_DATA);
            }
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
            if (typeof browser !== 'undefined' && browser.commands && browser.commands.update && browser.commands.getAll) {
                try {
                    await browser.commands.update({ name: command, shortcut });
                }
                catch {
                    // Ignore this error
                }
                // Query the real shortcut to get the exact value displayed by Firefox on about:addons
                // or in case user has non-standard keyboard layout
                const commands = await browser.commands.getAll();
                const cmd = commands.find((cmd) => cmd.name === command);
                return cmd && cmd.shortcut || null;
            }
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
            {
                return await this.firefoxSendRequestWithResponse(MessageTypeUItoBG.APPLY_DEV_DYNAMIC_THEME_FIXES, text);
            }
        }
        resetDevDynamicThemeFixes() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_DEV_DYNAMIC_THEME_FIXES });
        }
        async applyDevInversionFixes(text) {
            {
                return await this.firefoxSendRequestWithResponse(MessageTypeUItoBG.APPLY_DEV_INVERSION_FIXES, text);
            }
        }
        resetDevInversionFixes() {
            chrome.runtime.sendMessage({ type: MessageTypeUItoBG.RESET_DEV_INVERSION_FIXES });
        }
        async applyDevStaticThemes(text) {
            {
                return await this.firefoxSendRequestWithResponse(MessageTypeUItoBG.APPLY_DEV_STATIC_THEMES, text);
            }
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
        let enteringShortcutInProgress = false;
        function startEnteringShortcut(node) {
            if (enteringShortcutInProgress) {
                return;
            }
            enteringShortcutInProgress = true;
            const initialText = node.textContent;
            node.textContent = '...⌨';
            // Note: these variables are function-global to be able to update shortcut display,
            // but they are overwritten right before shortcut is set.
            let ctrl = false, alt = false, command = false, shift = false, key = null;
            function updateShortcut() {
                if (!enteringShortcutInProgress) {
                    return;
                }
                const shortcut = `${ctrl ? 'Ctrl+' : ''}${alt ? 'Alt+' : command ? 'Command+' : ''}${shift ? 'Shift+' : ''}${key ? key : ''}`;
                node.textContent = shortcut;
            }
            function onKeyDown(e) {
                e.preventDefault();
                ctrl = e.ctrlKey;
                alt = e.altKey;
                command = e.metaKey;
                shift = e.shiftKey;
                key = null;
                if (e.key === '.') {
                    key = 'Period';
                }
                else if (e.key === ',') {
                    key = 'Comma';
                }
                else if (/^Digit[0-9]$/.test(e.code)) {
                    // This is a digit key
                    // e.key can be inaccurate if Shift is also pressed
                    key = e.code.substring(5, 6);
                }
                else if (/^Key[A-Z]$/.test(e.code)) {
                    // This is a letter key
                    if (/^[A-Za-z]$/.test(e.key)) {
                        // This is a letter key, on a Latin-like layout, and has no accents
                        // It can be used as a shortcut, but e.code does not have to match e.key
                        // e.key matches what Firefox displays on about:addons and it represents the software
                        // interpretation of the key considering the active keyboard layout
                        // e.code represents the physical location of the key, ignoring the keyboard layout
                        // Therefore we use the e.key converted to upper case.
                        key = e.key.toUpperCase();
                    }
                    else if (e.keyCode !== 0) {
                        // This is a letter key on a non-latin layout or on Latin layout with accents,
                        // but it is internally reproducible by Firefox
                        // This check relies on deprecated e.keyCode because it actually represents the internal
                        // implementation-dependent value. The actual key comes from non-deprecated e.code
                        // For details see https://developer.mozilla.org/docs/Web/API/KeyboardEvent/keyCode
                        key = e.code.substring(3);
                    }
                    // This letter is not well-represented by Firefox, probably because it is a Latin-like
                    // key with accent. This key will not work, even if set via about:addons
                }
                updateShortcut();
                if ((ctrl || alt || command || shift) && key) {
                    removeListeners();
                    node.blur();
                    const shortcut = `${ctrl ? 'Ctrl+' : ''}${alt ? 'Alt+' : command ? 'Command+' : ''}${shift ? 'Shift+' : ''}${key ? key : ''}`;
                    props.onSetShortcut(shortcut).then((shortcut) => {
                        enteringShortcutInProgress = false;
                        node.classList.remove('shortcut--edit');
                        node.textContent = props.textTemplate(shortcut);
                    });
                }
            }
            // Note: technically, there are left and right keys for all of these,
            // but most people won't click two identical keys at once
            function onKeyUp(e) {
                if (e.key === 'Control') {
                    ctrl = false;
                }
                else if (e.key === 'Alt') {
                    alt = false;
                }
                else if (e.key === 'Command') {
                    command = false;
                }
                else if (e.key === 'Shift') {
                    shift = false;
                }
                else {
                    key = null;
                }
                updateShortcut();
            }
            function onBlur() {
                removeListeners();
                node.classList.remove('shortcut--edit');
                if (enteringShortcutInProgress) {
                    node.textContent = initialText;
                }
                enteringShortcutInProgress = false;
            }
            function removeListeners() {
                window.removeEventListener('keydown', onKeyDown, { capture: true, passive: false, once: false });
                window.removeEventListener('keyup', onKeyUp, { capture: true, passive: false, once: false });
                window.removeEventListener('blur', onBlur, { capture: true, once: true });
            }
            window.addEventListener('keydown', onKeyDown, { capture: true, passive: false, once: false });
            window.addEventListener('keyup', onKeyUp, { capture: true, passive: false, once: false });
            window.addEventListener('blur', onBlur, { capture: true, once: true });
            node.classList.add('shortcut--edit');
        }
        function onClick(e) {
            e.preventDefault();
            {
                startEnteringShortcut(e.target);
                return;
            }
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
        const { isDarkThemeDetected, isProtected, isInDarkList } = tab;
        let descriptionText = '';
        if (isPDF(tab.url)) {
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
            if (type === MessageTypeCStoUI.EXPORT_CSS_RESPONSE && sender.tab && sender.tab.id === tabId && ((((!sender.contextId || sender.contextId === documentId) )))) {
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
            chrome.tabs.sendMessage(data.activeTab.id, { type: MessageTypeUItoCS.EXPORT_CSS }, { frameId: 0 });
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
            mode: AutomationMode.NONE}};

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
                null ,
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
        const isFile = isChromium;
        const isProtected = ((!tab.isInjected) || tab.isProtected);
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
        const isFile = isChromium;
        const isAutomation = data.settings.automation.enabled;
        const isTimeAutomation = data.settings.automation.mode === AutomationMode.TIME;
        const isLocationAutomation = data.settings.automation.mode === AutomationMode.LOCATION;
        const now = new Date();
        const automationMessage = getAutomationMessage({ data });
        const isProtected = ((!tab.isInjected) || tab.isProtected);
        const isProtectedFile = isFile;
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
            (m$1("div", { class: "more-settings__section" },
                m$1(Toggle, { checked: data.settings.changeBrowserTheme, labelOn: getLocalMessage('custom_browser_theme_on'), labelOff: getLocalMessage('custom_browser_theme_off'), onChange: (checked) => actions.changeSettings({ changeBrowserTheme: checked }) }),
                m$1("p", { class: "more-settings__description" }, getLocalMessage('change_browser_theme')))) ,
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

    function fixNotClosingPopupOnNavigation() {
        // This event listener must not be passive since it calls e.preventDefault()
        document.addEventListener('click', (e) => {
            if (e.defaultPrevented || e.button === 2) {
                return;
            }
            let target = e.target;
            while (target && !(target instanceof HTMLAnchorElement)) {
                target = target.parentElement;
            }
            if (target && target.hasAttribute('href')) {
                chrome.tabs.create({ url: target.getAttribute('href') });
                e.preventDefault();
                {
                    window.close();
                }
            }
        });
    }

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
        fixNotClosingPopupOnNavigation();
    }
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
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2Zvcm1zLm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL3N0YXRlLm1qcyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9sb2NhbGVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3V0aWxzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2J1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY2hlY2tib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbnRyb2wtZ3JvdXAvY29udHJvbC1ncm91cC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWF0aC1ldmFsLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21lZGlhLXF1ZXJ5LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3RleHQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvY29sb3IudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdGV4dGJveC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWF0aC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb2xvci1waWNrZXIvaHNiLXBpY2tlci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9kcm9wZG93bi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItZHJvcGRvd24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL292ZXJsYXkvaW5kZXgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbWVzc2FnZS1ib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL211bHRpLXN3aXRjaC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbmF2LWJ1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvcmVzZXQtYnV0dG9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy92aXJ0dWFsLXNjcm9sbC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvc2VsZWN0L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9zaG9ydGN1dC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdGhyb3R0bGUudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvc2xpZGVyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90YWItcGFuZWwvdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90YWItcGFuZWwvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHQtbGlzdC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdGltZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy90aW1lLXJhbmdlLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdG9nZ2xlL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy91cGRvd24vdHJhY2sudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3VwZG93bi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvYXV0b21hdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9rZXlib2FyZC1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zZXR0aW5ncy1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zdW4tbW9vbi1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9zeXN0ZW0taWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvaWNvbnMvd2F0Y2gtaWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbWFpbi1wYWdlL2FwcC1zd2l0Y2gudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL21haW4tcGFnZS9oZWxwLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jYWNoZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy91cmwudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLXRvZ2dsZS9jaGVja21hcmstaWNvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLXRvZ2dsZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbWFpbi1wYWdlL3NpdGUtdG9nZ2xlLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90aGVtZS1jb250cm9sLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9iYWNrZ3JvdW5kLWNvbG9yLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9mb3JtYXQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvYnJpZ2h0bmVzcy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvY29sb3Itc2NoZW1lLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9jb250cmFzdC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvZXhwb3J0LXRoZW1lLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9mb250LXBpY2tlci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvZ3JheXNjYWxlLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9pbW1lZGlhdGUtbW9kaWZ5LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvbW9kZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZGVmYXVsdHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvcmVzZXQtYnV0dG9uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9zY2hlbWUudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL3RoZW1lL2NvbnRyb2xzL3Njcm9sbGJhci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvc2VsZWN0aW9uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy9zZXBpYS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvc3R5bGUtc3lzdGVtLWNvbnRyb2xzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90ZXh0LWNvbG9yLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9jb250cm9scy90ZXh0LXN0cm9rZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvY29udHJvbHMvdXNlLWZvbnQudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL3VpZC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS9wcmVzZXQtcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC90aGVtZS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9tYWluLXBhZ2UvdGhlbWUtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL21haW4tcGFnZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvbmV3cy1zZWN0aW9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9wYWdlLXZpZXdlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvcGFnZS9jb2xsYXBzaWJsZS1wYW5lbC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvcGFnZS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvYm9keS9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9jdXN0b20tc2V0dGluZ3MtdG9nZ2xlL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2ZpbHRlci1zZXR0aW5ncy9tb2RlLXRvZ2dsZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9maWx0ZXItc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvaGVhZGVyL21vcmUtc2l0ZS1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9oZWFkZXIvbW9yZS10b2dnbGUtc2V0dGluZ3MudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvaGVhZGVyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2xvYWRlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9lbmdpbmUtc3dpdGNoL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9wb3B1cC9jb21wb25lbnRzL2ZvbnQtc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvbW9yZS1zZXR0aW5ncy9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvY29tcG9uZW50cy9zaXRlLWxpc3Qtc2V0dGluZ3MvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2NvbXBvbmVudHMvYm9keS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdXRpbHMvaXNzdWVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL3BvcHVwL2luZGV4LnRzeCJdLCJzb3VyY2VzQ29udGVudCI6WyIvKiBtYWxldmljQDAuMjAuMiAtIEF1ZyAxMCwgMjAyNCAqL1xuZnVuY3Rpb24gbSh0YWdPckNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKSB7XG4gICAgcHJvcHMgPSBwcm9wcyB8fCB7fTtcbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgICBjb25zdCB0YWcgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogdGFnLCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb25zdCBjb21wb25lbnQgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogY29tcG9uZW50LCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbnN1cHBvcnRlZCBzcGVjIHR5cGUnKTtcbn1cblxuZXhwb3J0IHsgbSB9O1xuIiwiLyogbWFsZXZpY0AwLjIwLjIgLSBBdWcgMTAsIDIwMjQgKi9cbmZ1bmN0aW9uIGNyZWF0ZVBsdWdpbnNTdG9yZSgpIHtcbiAgICBjb25zdCBwbHVnaW5zID0gW107XG4gICAgcmV0dXJuIHtcbiAgICAgICAgYWRkKHBsdWdpbikge1xuICAgICAgICAgICAgcGx1Z2lucy5wdXNoKHBsdWdpbik7XG4gICAgICAgICAgICByZXR1cm4gdGhpcztcbiAgICAgICAgfSxcbiAgICAgICAgYXBwbHkocHJvcHMpIHtcbiAgICAgICAgICAgIGxldCByZXN1bHQ7XG4gICAgICAgICAgICBsZXQgcGx1Z2luO1xuICAgICAgICAgICAgY29uc3QgdXNlZFBsdWdpbnMgPSBuZXcgU2V0KCk7XG4gICAgICAgICAgICBmb3IgKGxldCBpID0gcGx1Z2lucy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgIHBsdWdpbiA9IHBsdWdpbnNbaV07XG4gICAgICAgICAgICAgICAgaWYgKHVzZWRQbHVnaW5zLmhhcyhwbHVnaW4pKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXN1bHQgPSBwbHVnaW4ocHJvcHMpO1xuICAgICAgICAgICAgICAgIGlmIChyZXN1bHQgIT0gbnVsbCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB1c2VkUGx1Z2lucy5hZGQocGx1Z2luKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9LFxuICAgICAgICBkZWxldGUocGx1Z2luKSB7XG4gICAgICAgICAgICBmb3IgKGxldCBpID0gcGx1Z2lucy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgIGlmIChwbHVnaW5zW2ldID09PSBwbHVnaW4pIHtcbiAgICAgICAgICAgICAgICAgICAgcGx1Z2lucy5zcGxpY2UoaSwgMSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiB0aGlzO1xuICAgICAgICB9LFxuICAgICAgICBlbXB0eSgpIHtcbiAgICAgICAgICAgIHJldHVybiBwbHVnaW5zLmxlbmd0aCA9PT0gMDtcbiAgICAgICAgfSxcbiAgICB9O1xufVxuZnVuY3Rpb24gaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIGl0ZXJhdG9yKSB7XG4gICAgcGFpcnNcbiAgICAgICAgLmZpbHRlcigoW2tleV0pID0+IHR5cGVba2V5XSlcbiAgICAgICAgLmZvckVhY2goKFtrZXksIHBsdWdpbnNdKSA9PiB7XG4gICAgICAgIHJldHVybiB0eXBlW2tleV0uZm9yRWFjaCgocGx1Z2luKSA9PiBpdGVyYXRvcihwbHVnaW5zLCBwbHVnaW4pKTtcbiAgICB9KTtcbn1cbmZ1bmN0aW9uIGFkZENvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMpIHtcbiAgICBpdGVyYXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycywgKHBsdWdpbnMsIHBsdWdpbikgPT4gcGx1Z2lucy5hZGQocGx1Z2luKSk7XG59XG5mdW5jdGlvbiBkZWxldGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzKSB7XG4gICAgaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIChwbHVnaW5zLCBwbHVnaW4pID0+IHBsdWdpbnMuZGVsZXRlKHBsdWdpbikpO1xufVxuZnVuY3Rpb24gY3JlYXRlUGx1Z2luc0FQSShrZXkpIHtcbiAgICBjb25zdCBhcGkgPSB7XG4gICAgICAgIGFkZCh0eXBlLCBwbHVnaW4pIHtcbiAgICAgICAgICAgIGlmICghdHlwZVtrZXldKSB7XG4gICAgICAgICAgICAgICAgdHlwZVtrZXldID0gW107XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0eXBlW2tleV0ucHVzaChwbHVnaW4pO1xuICAgICAgICAgICAgcmV0dXJuIGFwaTtcbiAgICAgICAgfSxcbiAgICB9O1xuICAgIHJldHVybiBhcGk7XG59XG5cbmNvbnN0IFhIVE1MX05TID0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTkveGh0bWwnO1xuY29uc3QgU1ZHX05TID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJztcblxuY29uc3QgUExVR0lOU19DUkVBVEVfRUxFTUVOVCA9IFN5bWJvbCgpO1xuY29uc3QgcGx1Z2luc0NyZWF0ZUVsZW1lbnQgPSBjcmVhdGVQbHVnaW5zU3RvcmUoKTtcbmZ1bmN0aW9uIGNyZWF0ZUVsZW1lbnQoc3BlYywgcGFyZW50KSB7XG4gICAgY29uc3QgcmVzdWx0ID0gcGx1Z2luc0NyZWF0ZUVsZW1lbnQuYXBwbHkoeyBzcGVjLCBwYXJlbnQgfSk7XG4gICAgaWYgKHJlc3VsdCkge1xuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBjb25zdCB0YWcgPSBzcGVjLnR5cGU7XG4gICAgaWYgKHRhZyA9PT0gJ3N2ZycpIHtcbiAgICAgICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhTVkdfTlMsICdzdmcnKTtcbiAgICB9XG4gICAgY29uc3QgbmFtZXNwYWNlID0gcGFyZW50Lm5hbWVzcGFjZVVSSTtcbiAgICBpZiAobmFtZXNwYWNlID09PSBYSFRNTF9OUyB8fCBuYW1lc3BhY2UgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCh0YWcpO1xuICAgIH1cbiAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKG5hbWVzcGFjZSwgdGFnKTtcbn1cblxuZnVuY3Rpb24gY2xhc3NlcyguLi5hcmdzKSB7XG4gICAgY29uc3QgY2xhc3NlcyA9IFtdO1xuICAgIGNvbnN0IHByb2Nlc3MgPSAoYykgPT4ge1xuICAgICAgICBpZiAoIWMpXG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIGlmICh0eXBlb2YgYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaChjKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChBcnJheS5pc0FycmF5KGMpKSB7XG4gICAgICAgICAgICBjLmZvckVhY2gocHJvY2Vzcyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAodHlwZW9mIGMgPT09ICdvYmplY3QnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goLi4uT2JqZWN0LmtleXMoYykuZmlsdGVyKChrZXkpID0+IEJvb2xlYW4oY1trZXldKSkpO1xuICAgICAgICB9XG4gICAgfTtcbiAgICBhcmdzLmZvckVhY2gocHJvY2Vzcyk7XG4gICAgcmV0dXJuIGNsYXNzZXMuam9pbignICcpO1xufVxuZnVuY3Rpb24gc2V0SW5saW5lQ1NTUHJvcGVydHlWYWx1ZShlbGVtZW50LCBwcm9wLCAkdmFsdWUpIHtcbiAgICBpZiAoJHZhbHVlICE9IG51bGwgJiYgJHZhbHVlICE9PSAnJykge1xuICAgICAgICBsZXQgdmFsdWUgPSBTdHJpbmcoJHZhbHVlKTtcbiAgICAgICAgbGV0IGltcG9ydGFudCA9ICcnO1xuICAgICAgICBpZiAodmFsdWUuZW5kc1dpdGgoJyFpbXBvcnRhbnQnKSkge1xuICAgICAgICAgICAgdmFsdWUgPSB2YWx1ZS5zdWJzdHJpbmcoMCwgdmFsdWUubGVuZ3RoIC0gMTApO1xuICAgICAgICAgICAgaW1wb3J0YW50ID0gJ2ltcG9ydGFudCc7XG4gICAgICAgIH1cbiAgICAgICAgZWxlbWVudC5zdHlsZS5zZXRQcm9wZXJ0eShwcm9wLCB2YWx1ZSwgaW1wb3J0YW50KTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGVsZW1lbnQuc3R5bGUucmVtb3ZlUHJvcGVydHkocHJvcCk7XG4gICAgfVxufVxuXG5mdW5jdGlvbiBpc09iamVjdCh2YWx1ZSkge1xuICAgIHJldHVybiB2YWx1ZSAhPSBudWxsICYmIHR5cGVvZiB2YWx1ZSA9PT0gJ29iamVjdCc7XG59XG5cbmNvbnN0IGV2ZW50TGlzdGVuZXJzID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIGFkZEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIGxpc3RlbmVyKSB7XG4gICAgbGV0IGxpc3RlbmVycztcbiAgICBpZiAoZXZlbnRMaXN0ZW5lcnMuaGFzKGVsZW1lbnQpKSB7XG4gICAgICAgIGxpc3RlbmVycyA9IGV2ZW50TGlzdGVuZXJzLmdldChlbGVtZW50KTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGxpc3RlbmVycyA9IG5ldyBNYXAoKTtcbiAgICAgICAgZXZlbnRMaXN0ZW5lcnMuc2V0KGVsZW1lbnQsIGxpc3RlbmVycyk7XG4gICAgfVxuICAgIGlmIChsaXN0ZW5lcnMuZ2V0KGV2ZW50KSAhPT0gbGlzdGVuZXIpIHtcbiAgICAgICAgaWYgKGxpc3RlbmVycy5oYXMoZXZlbnQpKSB7XG4gICAgICAgICAgICBlbGVtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5nZXQoZXZlbnQpKTtcbiAgICAgICAgfVxuICAgICAgICBlbGVtZW50LmFkZEV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVyKTtcbiAgICAgICAgbGlzdGVuZXJzLnNldChldmVudCwgbGlzdGVuZXIpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIHJlbW92ZUV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQpIHtcbiAgICBpZiAoIWV2ZW50TGlzdGVuZXJzLmhhcyhlbGVtZW50KSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGxpc3RlbmVycyA9IGV2ZW50TGlzdGVuZXJzLmdldChlbGVtZW50KTtcbiAgICBlbGVtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5nZXQoZXZlbnQpKTtcbiAgICBsaXN0ZW5lcnMuZGVsZXRlKGV2ZW50KTtcbn1cblxuZnVuY3Rpb24gc2V0Q2xhc3NPYmplY3QoZWxlbWVudCwgY2xhc3NPYmopIHtcbiAgICBjb25zdCBjbHMgPSBBcnJheS5pc0FycmF5KGNsYXNzT2JqKVxuICAgICAgICA/IGNsYXNzZXMoLi4uY2xhc3NPYmopXG4gICAgICAgIDogY2xhc3NlcyhjbGFzc09iaik7XG4gICAgaWYgKGNscykge1xuICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZSgnY2xhc3MnLCBjbHMpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUoJ2NsYXNzJyk7XG4gICAgfVxufVxuZnVuY3Rpb24gbWVyZ2VWYWx1ZXMob2JqLCBvbGQpIHtcbiAgICBjb25zdCB2YWx1ZXMgPSBuZXcgTWFwKCk7XG4gICAgY29uc3QgbmV3UHJvcHMgPSBuZXcgU2V0KE9iamVjdC5rZXlzKG9iaikpO1xuICAgIGNvbnN0IG9sZFByb3BzID0gT2JqZWN0LmtleXMob2xkKTtcbiAgICBvbGRQcm9wc1xuICAgICAgICAuZmlsdGVyKChwcm9wKSA9PiAhbmV3UHJvcHMuaGFzKHByb3ApKVxuICAgICAgICAuZm9yRWFjaCgocHJvcCkgPT4gdmFsdWVzLnNldChwcm9wLCBudWxsKSk7XG4gICAgbmV3UHJvcHMuZm9yRWFjaCgocHJvcCkgPT4gdmFsdWVzLnNldChwcm9wLCBvYmpbcHJvcF0pKTtcbiAgICByZXR1cm4gdmFsdWVzO1xufVxuZnVuY3Rpb24gc2V0U3R5bGVPYmplY3QoZWxlbWVudCwgc3R5bGVPYmosIHByZXYpIHtcbiAgICBsZXQgcHJldk9iajtcbiAgICBpZiAoaXNPYmplY3QocHJldikpIHtcbiAgICAgICAgcHJldk9iaiA9IHByZXY7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBwcmV2T2JqID0ge307XG4gICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdzdHlsZScpO1xuICAgIH1cbiAgICBjb25zdCBkZWNsYXJhdGlvbnMgPSBtZXJnZVZhbHVlcyhzdHlsZU9iaiwgcHJldk9iaik7XG4gICAgZGVjbGFyYXRpb25zLmZvckVhY2goKCR2YWx1ZSwgcHJvcCkgPT4gc2V0SW5saW5lQ1NTUHJvcGVydHlWYWx1ZShlbGVtZW50LCBwcm9wLCAkdmFsdWUpKTtcbn1cbmZ1bmN0aW9uIHNldEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIGxpc3RlbmVyKSB7XG4gICAgaWYgKHR5cGVvZiBsaXN0ZW5lciA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBhZGRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICByZW1vdmVFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50KTtcbiAgICB9XG59XG5jb25zdCBzcGVjaWFsQXR0cnMgPSBuZXcgU2V0KFtcbiAgICAna2V5JyxcbiAgICAnb25jcmVhdGUnLFxuICAgICdvbnVwZGF0ZScsXG4gICAgJ29ucmVuZGVyJyxcbiAgICAnb25yZW1vdmUnLFxuXSk7XG5jb25zdCBQTFVHSU5TX1NFVF9BVFRSSUJVVEUgPSBTeW1ib2woKTtcbmNvbnN0IHBsdWdpbnNTZXRBdHRyaWJ1dGUgPSBjcmVhdGVQbHVnaW5zU3RvcmUoKTtcbmZ1bmN0aW9uIGdldFByb3BlcnR5VmFsdWUob2JqLCBwcm9wKSB7XG4gICAgcmV0dXJuIG9iaiAmJiBvYmouaGFzT3duUHJvcGVydHkocHJvcCkgPyBvYmpbcHJvcF0gOiBudWxsO1xufVxuZnVuY3Rpb24gc3luY0F0dHJzKGVsZW1lbnQsIGF0dHJzLCBwcmV2KSB7XG4gICAgY29uc3QgdmFsdWVzID0gbWVyZ2VWYWx1ZXMoYXR0cnMsIHByZXYgfHwge30pO1xuICAgIHZhbHVlcy5mb3JFYWNoKCh2YWx1ZSwgYXR0cikgPT4ge1xuICAgICAgICBpZiAoIXBsdWdpbnNTZXRBdHRyaWJ1dGUuZW1wdHkoKSkge1xuICAgICAgICAgICAgY29uc3QgcmVzdWx0ID0gcGx1Z2luc1NldEF0dHJpYnV0ZS5hcHBseSh7XG4gICAgICAgICAgICAgICAgZWxlbWVudCxcbiAgICAgICAgICAgICAgICBhdHRyLFxuICAgICAgICAgICAgICAgIHZhbHVlLFxuICAgICAgICAgICAgICAgIGdldCBwcmV2KCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gZ2V0UHJvcGVydHlWYWx1ZShwcmV2LCBhdHRyKTtcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBpZiAocmVzdWx0ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGF0dHIgPT09ICdjbGFzcycgJiYgaXNPYmplY3QodmFsdWUpKSB7XG4gICAgICAgICAgICBzZXRDbGFzc09iamVjdChlbGVtZW50LCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoYXR0ciA9PT0gJ3N0eWxlJyAmJiBpc09iamVjdCh2YWx1ZSkpIHtcbiAgICAgICAgICAgIGNvbnN0IHByZXZWYWx1ZSA9IGdldFByb3BlcnR5VmFsdWUocHJldiwgYXR0cik7XG4gICAgICAgICAgICBzZXRTdHlsZU9iamVjdChlbGVtZW50LCB2YWx1ZSwgcHJldlZhbHVlKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChhdHRyLnN0YXJ0c1dpdGgoJ29uJykpIHtcbiAgICAgICAgICAgIGNvbnN0IGV2ZW50ID0gYXR0ci5zdWJzdHJpbmcoMik7XG4gICAgICAgICAgICBzZXRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoc3BlY2lhbEF0dHJzLmhhcyhhdHRyKSkgO1xuICAgICAgICBlbHNlIGlmICh2YWx1ZSA9PSBudWxsIHx8IHZhbHVlID09PSBmYWxzZSkge1xuICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUoYXR0cik7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZShhdHRyLCB2YWx1ZSA9PT0gdHJ1ZSA/ICcnIDogU3RyaW5nKHZhbHVlKSk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuY2xhc3MgTGlua2VkTGlzdCB7XG4gICAgY29uc3RydWN0b3IoLi4uaXRlbXMpIHtcbiAgICAgICAgdGhpcy5uZXh0cyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgICAgIHRoaXMucHJldnMgPSBuZXcgV2Vha01hcCgpO1xuICAgICAgICB0aGlzLmZpcnN0ID0gbnVsbDtcbiAgICAgICAgdGhpcy5sYXN0ID0gbnVsbDtcbiAgICAgICAgaXRlbXMuZm9yRWFjaCgoaXRlbSkgPT4gdGhpcy5wdXNoKGl0ZW0pKTtcbiAgICB9XG4gICAgZW1wdHkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmZpcnN0ID09IG51bGw7XG4gICAgfVxuICAgIHB1c2goaXRlbSkge1xuICAgICAgICBpZiAodGhpcy5lbXB0eSgpKSB7XG4gICAgICAgICAgICB0aGlzLmZpcnN0ID0gaXRlbTtcbiAgICAgICAgICAgIHRoaXMubGFzdCA9IGl0ZW07XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICB0aGlzLm5leHRzLnNldCh0aGlzLmxhc3QsIGl0ZW0pO1xuICAgICAgICAgICAgdGhpcy5wcmV2cy5zZXQoaXRlbSwgdGhpcy5sYXN0KTtcbiAgICAgICAgICAgIHRoaXMubGFzdCA9IGl0ZW07XG4gICAgICAgIH1cbiAgICB9XG4gICAgaW5zZXJ0QmVmb3JlKG5ld0l0ZW0sIHJlZkl0ZW0pIHtcbiAgICAgICAgY29uc3QgcHJldiA9IHRoaXMuYmVmb3JlKHJlZkl0ZW0pO1xuICAgICAgICB0aGlzLnByZXZzLnNldChuZXdJdGVtLCBwcmV2KTtcbiAgICAgICAgdGhpcy5uZXh0cy5zZXQobmV3SXRlbSwgcmVmSXRlbSk7XG4gICAgICAgIHRoaXMucHJldnMuc2V0KHJlZkl0ZW0sIG5ld0l0ZW0pO1xuICAgICAgICBwcmV2ICYmIHRoaXMubmV4dHMuc2V0KHByZXYsIG5ld0l0ZW0pO1xuICAgICAgICByZWZJdGVtID09PSB0aGlzLmZpcnN0ICYmICh0aGlzLmZpcnN0ID0gbmV3SXRlbSk7XG4gICAgfVxuICAgIGRlbGV0ZShpdGVtKSB7XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLmJlZm9yZShpdGVtKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMuYWZ0ZXIoaXRlbSk7XG4gICAgICAgIHByZXYgJiYgdGhpcy5uZXh0cy5zZXQocHJldiwgbmV4dCk7XG4gICAgICAgIG5leHQgJiYgdGhpcy5wcmV2cy5zZXQobmV4dCwgcHJldik7XG4gICAgICAgIGl0ZW0gPT09IHRoaXMuZmlyc3QgJiYgKHRoaXMuZmlyc3QgPSBuZXh0KTtcbiAgICAgICAgaXRlbSA9PT0gdGhpcy5sYXN0ICYmICh0aGlzLmxhc3QgPSBwcmV2KTtcbiAgICB9XG4gICAgYmVmb3JlKGl0ZW0pIHtcbiAgICAgICAgcmV0dXJuIHRoaXMucHJldnMuZ2V0KGl0ZW0pIHx8IG51bGw7XG4gICAgfVxuICAgIGFmdGVyKGl0ZW0pIHtcbiAgICAgICAgcmV0dXJuIHRoaXMubmV4dHMuZ2V0KGl0ZW0pIHx8IG51bGw7XG4gICAgfVxuICAgIGxvb3AoaXRlcmF0b3IpIHtcbiAgICAgICAgaWYgKHRoaXMuZW1wdHkoKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGxldCBjdXJyZW50ID0gdGhpcy5maXJzdDtcbiAgICAgICAgZG8ge1xuICAgICAgICAgICAgaWYgKGl0ZXJhdG9yKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gd2hpbGUgKChjdXJyZW50ID0gdGhpcy5hZnRlcihjdXJyZW50KSkpO1xuICAgIH1cbiAgICBjb3B5KCkge1xuICAgICAgICBjb25zdCBsaXN0ID0gbmV3IExpbmtlZExpc3QoKTtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBsaXN0LnB1c2goaXRlbSk7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgICAgICByZXR1cm4gbGlzdDtcbiAgICB9XG4gICAgZm9yRWFjaChpdGVyYXRvcikge1xuICAgICAgICB0aGlzLmxvb3AoKGl0ZW0pID0+IHtcbiAgICAgICAgICAgIGl0ZXJhdG9yKGl0ZW0pO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICB9XG4gICAgZmluZChpdGVyYXRvcikge1xuICAgICAgICBsZXQgcmVzdWx0ID0gbnVsbDtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBpZiAoaXRlcmF0b3IoaXRlbSkpIHtcbiAgICAgICAgICAgICAgICByZXN1bHQgPSBpdGVtO1xuICAgICAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgbWFwKGl0ZXJhdG9yKSB7XG4gICAgICAgIGNvbnN0IHJlc3VsdHMgPSBbXTtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICByZXN1bHRzLnB1c2goaXRlcmF0b3IoaXRlbSkpO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIHJlc3VsdHM7XG4gICAgfVxufVxuXG5mdW5jdGlvbiBtYXRjaENoaWxkcmVuKHZub2RlLCBvbGQpIHtcbiAgICBjb25zdCBvbGRDaGlsZHJlbiA9IG9sZC5jaGlsZHJlbigpO1xuICAgIGNvbnN0IG9sZENoaWxkcmVuQnlLZXkgPSBuZXcgTWFwKCk7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW5XaXRob3V0S2V5ID0gW107XG4gICAgb2xkQ2hpbGRyZW4uZm9yRWFjaCgodikgPT4ge1xuICAgICAgICBjb25zdCBrZXkgPSB2LmtleSgpO1xuICAgICAgICBpZiAoa2V5ID09IG51bGwpIHtcbiAgICAgICAgICAgIG9sZENoaWxkcmVuV2l0aG91dEtleS5wdXNoKHYpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgb2xkQ2hpbGRyZW5CeUtleS5zZXQoa2V5LCB2KTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIGNvbnN0IGNoaWxkcmVuID0gdm5vZGUuY2hpbGRyZW4oKTtcbiAgICBjb25zdCBtYXRjaGVzID0gW107XG4gICAgY29uc3QgdW5tYXRjaGVkID0gbmV3IFNldChvbGRDaGlsZHJlbik7XG4gICAgY29uc3Qga2V5cyA9IG5ldyBTZXQoKTtcbiAgICBjaGlsZHJlbi5mb3JFYWNoKCh2KSA9PiB7XG4gICAgICAgIGxldCBtYXRjaCA9IG51bGw7XG4gICAgICAgIGxldCBndWVzcyA9IG51bGw7XG4gICAgICAgIGNvbnN0IGtleSA9IHYua2V5KCk7XG4gICAgICAgIGlmIChrZXkgIT0gbnVsbCkge1xuICAgICAgICAgICAgaWYgKGtleXMuaGFzKGtleSkpIHtcbiAgICAgICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0R1cGxpY2F0ZSBrZXknKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGtleXMuYWRkKGtleSk7XG4gICAgICAgICAgICBpZiAob2xkQ2hpbGRyZW5CeUtleS5oYXMoa2V5KSkge1xuICAgICAgICAgICAgICAgIGd1ZXNzID0gb2xkQ2hpbGRyZW5CeUtleS5nZXQoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChvbGRDaGlsZHJlbldpdGhvdXRLZXkubGVuZ3RoID4gMCkge1xuICAgICAgICAgICAgZ3Vlc3MgPSBvbGRDaGlsZHJlbldpdGhvdXRLZXkuc2hpZnQoKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodi5tYXRjaGVzKGd1ZXNzKSkge1xuICAgICAgICAgICAgbWF0Y2ggPSBndWVzcztcbiAgICAgICAgfVxuICAgICAgICBtYXRjaGVzLnB1c2goW3YsIG1hdGNoXSk7XG4gICAgICAgIGlmIChtYXRjaCkge1xuICAgICAgICAgICAgdW5tYXRjaGVkLmRlbGV0ZShtYXRjaCk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4geyBtYXRjaGVzLCB1bm1hdGNoZWQgfTtcbn1cblxuZnVuY3Rpb24gZXhlY3V0ZSh2bm9kZSwgb2xkLCB2ZG9tKSB7XG4gICAgY29uc3QgZGlkTWF0Y2ggPSB2bm9kZSAmJiBvbGQgJiYgdm5vZGUubWF0Y2hlcyhvbGQpO1xuICAgIGlmIChkaWRNYXRjaCAmJiB2bm9kZS5wYXJlbnQoKSA9PT0gb2xkLnBhcmVudCgpKSB7XG4gICAgICAgIHZkb20ucmVwbGFjZVZOb2RlKG9sZCwgdm5vZGUpO1xuICAgIH1cbiAgICBlbHNlIGlmICh2bm9kZSkge1xuICAgICAgICB2ZG9tLmFkZFZOb2RlKHZub2RlKTtcbiAgICB9XG4gICAgY29uc3QgY29udGV4dCA9IHZkb20uZ2V0Vk5vZGVDb250ZXh0KHZub2RlKTtcbiAgICBjb25zdCBvbGRDb250ZXh0ID0gdmRvbS5nZXRWTm9kZUNvbnRleHQob2xkKTtcbiAgICBpZiAob2xkICYmICFkaWRNYXRjaCkge1xuICAgICAgICBvbGQuZGV0YWNoKG9sZENvbnRleHQpO1xuICAgICAgICBvbGQuY2hpbGRyZW4oKS5mb3JFYWNoKCh2KSA9PiBleGVjdXRlKG51bGwsIHYsIHZkb20pKTtcbiAgICAgICAgb2xkLmRldGFjaGVkKG9sZENvbnRleHQpO1xuICAgIH1cbiAgICBpZiAodm5vZGUgJiYgIWRpZE1hdGNoKSB7XG4gICAgICAgIHZub2RlLmF0dGFjaChjb250ZXh0KTtcbiAgICAgICAgdm5vZGUuY2hpbGRyZW4oKS5mb3JFYWNoKCh2KSA9PiBleGVjdXRlKHYsIG51bGwsIHZkb20pKTtcbiAgICAgICAgdm5vZGUuYXR0YWNoZWQoY29udGV4dCk7XG4gICAgfVxuICAgIGlmIChkaWRNYXRjaCkge1xuICAgICAgICBjb25zdCByZXN1bHQgPSB2bm9kZS51cGRhdGUob2xkLCBjb250ZXh0KTtcbiAgICAgICAgaWYgKHJlc3VsdCAhPT0gdmRvbS5MRUFWRSkge1xuICAgICAgICAgICAgY29uc3QgeyBtYXRjaGVzLCB1bm1hdGNoZWQgfSA9IG1hdGNoQ2hpbGRyZW4odm5vZGUsIG9sZCk7XG4gICAgICAgICAgICB1bm1hdGNoZWQuZm9yRWFjaCgodikgPT4gZXhlY3V0ZShudWxsLCB2LCB2ZG9tKSk7XG4gICAgICAgICAgICBtYXRjaGVzLmZvckVhY2goKFt2LCBvXSkgPT4gZXhlY3V0ZSh2LCBvLCB2ZG9tKSk7XG4gICAgICAgICAgICB2bm9kZS51cGRhdGVkKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgfVxufVxuXG5mdW5jdGlvbiBtKHRhZ09yQ29tcG9uZW50LCBwcm9wcywgLi4uY2hpbGRyZW4pIHtcbiAgICBwcm9wcyA9IHByb3BzIHx8IHt9O1xuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgIGNvbnN0IHRhZyA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiB0YWcsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGNvbnN0IGNvbXBvbmVudCA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiBjb21wb25lbnQsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICB0aHJvdyBuZXcgRXJyb3IoJ1Vuc3VwcG9ydGVkIHNwZWMgdHlwZScpO1xufVxuZnVuY3Rpb24gaXNTcGVjKHgpIHtcbiAgICByZXR1cm4gaXNPYmplY3QoeCkgJiYgeC50eXBlICE9IG51bGwgJiYgeC5ub2RlVHlwZSA9PSBudWxsO1xufVxuZnVuY3Rpb24gaXNOb2RlU3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzU3BlYyh4KSAmJiB0eXBlb2YgeC50eXBlID09PSAnc3RyaW5nJztcbn1cbmZ1bmN0aW9uIGlzQ29tcG9uZW50U3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzU3BlYyh4KSAmJiB0eXBlb2YgeC50eXBlID09PSAnZnVuY3Rpb24nO1xufVxuXG5jbGFzcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHBhcmVudCkge1xuICAgICAgICB0aGlzLnBhcmVudFZOb2RlID0gcGFyZW50O1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBwYXJlbnQodm5vZGUpIHtcbiAgICAgICAgaWYgKHZub2RlKSB7XG4gICAgICAgICAgICB0aGlzLnBhcmVudFZOb2RlID0gdm5vZGU7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHRoaXMucGFyZW50Vk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW107XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7IH1cbiAgICBkZXRhY2goY29udGV4dCkgeyB9XG4gICAgdXBkYXRlKG9sZCwgY29udGV4dCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgYXR0YWNoZWQoY29udGV4dCkgeyB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkgeyB9XG4gICAgdXBkYXRlZChjb250ZXh0KSB7IH1cbn1cbmZ1bmN0aW9uIG5vZGVNYXRjaGVzU3BlYyhub2RlLCBzcGVjKSB7XG4gICAgcmV0dXJuIChub2RlIGluc3RhbmNlb2YgRWxlbWVudCAmJlxuICAgICAgICAoKG5vZGUubmFtZXNwYWNlVVJJID09PSBYSFRNTF9OUyAmJlxuICAgICAgICAgICAgc3BlYy50eXBlID09PSBub2RlLnRhZ05hbWUudG9Mb2NhbGVMb3dlckNhc2UoKSkgfHxcbiAgICAgICAgICAgIChub2RlLm5hbWVzcGFjZVVSSSAhPT0gWEhUTUxfTlMgJiYgc3BlYy50eXBlID09PSBub2RlLnRhZ05hbWUpKSk7XG59XG5jb25zdCByZWZpbmVkRWxlbWVudHMgPSBuZXcgV2Vha01hcCgpO1xuZnVuY3Rpb24gbWFya0VsZW1lbnRBc1JlZmluZWQoZWxlbWVudCwgdmRvbSkge1xuICAgIGxldCByZWZpbmVkO1xuICAgIGlmIChyZWZpbmVkRWxlbWVudHMuaGFzKHZkb20pKSB7XG4gICAgICAgIHJlZmluZWQgPSByZWZpbmVkRWxlbWVudHMuZ2V0KHZkb20pO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcmVmaW5lZCA9IG5ldyBXZWFrU2V0KCk7XG4gICAgICAgIHJlZmluZWRFbGVtZW50cy5zZXQodmRvbSwgcmVmaW5lZCk7XG4gICAgfVxuICAgIHJlZmluZWQuYWRkKGVsZW1lbnQpO1xufVxuZnVuY3Rpb24gaXNFbGVtZW50UmVmaW5lZChlbGVtZW50LCB2ZG9tKSB7XG4gICAgcmV0dXJuIHJlZmluZWRFbGVtZW50cy5oYXModmRvbSkgJiYgcmVmaW5lZEVsZW1lbnRzLmdldCh2ZG9tKS5oYXMoZWxlbWVudCk7XG59XG5jbGFzcyBFbGVtZW50Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHNwZWMsIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiAob3RoZXIgaW5zdGFuY2VvZiBFbGVtZW50Vk5vZGUgJiYgdGhpcy5zcGVjLnR5cGUgPT09IG90aGVyLnNwZWMudHlwZSk7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuc3BlYy5wcm9wcy5rZXk7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBnZXRFeGlzdGluZ0VsZW1lbnQoY29udGV4dCkge1xuICAgICAgICBjb25zdCBwYXJlbnQgPSBjb250ZXh0LnBhcmVudDtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSBjb250ZXh0Lm5vZGU7XG4gICAgICAgIGxldCBlbGVtZW50O1xuICAgICAgICBpZiAobm9kZU1hdGNoZXNTcGVjKGV4aXN0aW5nLCB0aGlzLnNwZWMpKSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gZXhpc3Rpbmc7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoIWlzRWxlbWVudFJlZmluZWQocGFyZW50LCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQocGFyZW50KSkge1xuICAgICAgICAgICAgY29uc3Qgc2libGluZyA9IGNvbnRleHQuc2libGluZztcbiAgICAgICAgICAgIGNvbnN0IGd1ZXNzID0gc2libGluZ1xuICAgICAgICAgICAgICAgID8gc2libGluZy5uZXh0RWxlbWVudFNpYmxpbmdcbiAgICAgICAgICAgICAgICA6IHBhcmVudC5maXJzdEVsZW1lbnRDaGlsZDtcbiAgICAgICAgICAgIGlmIChndWVzcyAmJiAhY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGd1ZXNzKSkge1xuICAgICAgICAgICAgICAgIGlmIChub2RlTWF0Y2hlc1NwZWMoZ3Vlc3MsIHRoaXMuc3BlYykpIHtcbiAgICAgICAgICAgICAgICAgICAgZWxlbWVudCA9IGd1ZXNzO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcGFyZW50LnJlbW92ZUNoaWxkKGd1ZXNzKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGVsZW1lbnQ7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIGxldCBlbGVtZW50O1xuICAgICAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZ2V0RXhpc3RpbmdFbGVtZW50KGNvbnRleHQpO1xuICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgIGVsZW1lbnQgPSBleGlzdGluZztcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGVsZW1lbnQgPSBjcmVhdGVFbGVtZW50KHRoaXMuc3BlYywgY29udGV4dC5wYXJlbnQpO1xuICAgICAgICAgICAgbWFya0VsZW1lbnRBc1JlZmluZWQoZWxlbWVudCwgY29udGV4dC52ZG9tKTtcbiAgICAgICAgfVxuICAgICAgICBzeW5jQXR0cnMoZWxlbWVudCwgdGhpcy5zcGVjLnByb3BzLCBudWxsKTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIHRoaXMuc3BlYy5jaGlsZHJlbiwgdGhpcywgZmFsc2UpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSBwcmV2Q29udGV4dC5ub2RlO1xuICAgICAgICBzeW5jQXR0cnMoZWxlbWVudCwgdGhpcy5zcGVjLnByb3BzLCBwcmV2LnNwZWMucHJvcHMpO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlRE9NVk5vZGUoZWxlbWVudCwgdGhpcy5zcGVjLmNoaWxkcmVuLCB0aGlzLCBmYWxzZSk7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbmNyZWF0ZSwgb25yZW5kZXIgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9uY3JlYXRlKSB7XG4gICAgICAgICAgICBvbmNyZWF0ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvbnJlbmRlcikge1xuICAgICAgICAgICAgb25yZW5kZXIoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBkZXRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb25yZW1vdmUgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9ucmVtb3ZlKSB7XG4gICAgICAgICAgICBvbnJlbW92ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9udXBkYXRlLCBvbnJlbmRlciB9ID0gdGhpcy5zcGVjLnByb3BzO1xuICAgICAgICBpZiAob251cGRhdGUpIHtcbiAgICAgICAgICAgIG9udXBkYXRlKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9ucmVuZGVyKSB7XG4gICAgICAgICAgICBvbnJlbmRlcihjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgfVxufVxuY29uc3Qgc3ltYm9scyA9IHtcbiAgICBDUkVBVEVEOiBTeW1ib2woKSxcbiAgICBSRU1PVkVEOiBTeW1ib2woKSxcbiAgICBVUERBVEVEOiBTeW1ib2woKSxcbiAgICBSRU5ERVJFRDogU3ltYm9sKCksXG4gICAgQUNUSVZFOiBTeW1ib2woKSxcbiAgICBERUZBVUxUU19BU1NJR05FRDogU3ltYm9sKCksXG59O1xuY29uc3QgZG9tUGx1Z2lucyA9IFtcbiAgICBbUExVR0lOU19DUkVBVEVfRUxFTUVOVCwgcGx1Z2luc0NyZWF0ZUVsZW1lbnRdLFxuICAgIFtQTFVHSU5TX1NFVF9BVFRSSUJVVEUsIHBsdWdpbnNTZXRBdHRyaWJ1dGVdLFxuXTtcbmNsYXNzIENvbXBvbmVudFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihzcGVjLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5sb2NrID0gZmFsc2U7XG4gICAgICAgIHRoaXMuc3BlYyA9IHNwZWM7XG4gICAgICAgIHRoaXMucHJldiA9IG51bGw7XG4gICAgICAgIHRoaXMuc3RvcmUgPSB7fTtcbiAgICAgICAgdGhpcy5zdG9yZVtzeW1ib2xzLkFDVElWRV0gPSB0aGlzO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiAob3RoZXIgaW5zdGFuY2VvZiBDb21wb25lbnRWTm9kZSAmJlxuICAgICAgICAgICAgdGhpcy5zcGVjLnR5cGUgPT09IG90aGVyLnNwZWMudHlwZSk7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuc3BlYy5wcm9wcy5rZXk7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBjcmVhdGVDb250ZXh0KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQgfSA9IGNvbnRleHQ7XG4gICAgICAgIGNvbnN0IHsgc3BlYywgcHJldiwgc3RvcmUgfSA9IHRoaXM7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBzcGVjLFxuICAgICAgICAgICAgcHJldixcbiAgICAgICAgICAgIHN0b3JlLFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZXM7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgcGFyZW50LFxuICAgICAgICAgICAgb25DcmVhdGU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuQ1JFQVRFRF0gPSBmbiksXG4gICAgICAgICAgICBvblVwZGF0ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5VUERBVEVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uUmVtb3ZlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlJFTU9WRURdID0gZm4pLFxuICAgICAgICAgICAgb25SZW5kZXI6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuUkVOREVSRURdID0gZm4pLFxuICAgICAgICAgICAgcmVmcmVzaDogKCkgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IGFjdGl2ZVZOb2RlID0gc3RvcmVbc3ltYm9scy5BQ1RJVkVdO1xuICAgICAgICAgICAgICAgIGFjdGl2ZVZOb2RlLnJlZnJlc2goY29udGV4dCk7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgbGVhdmU6ICgpID0+IGNvbnRleHQudmRvbS5MRUFWRSxcbiAgICAgICAgICAgIGdldFN0b3JlOiAoZGVmYXVsdHMpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZGVmYXVsdHMgJiYgIXN0b3JlW3N5bWJvbHMuREVGQVVMVFNfQVNTSUdORURdKSB7XG4gICAgICAgICAgICAgICAgICAgIE9iamVjdC5lbnRyaWVzKGRlZmF1bHRzKS5mb3JFYWNoKChbcHJvcCwgdmFsdWVdKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzdG9yZVtwcm9wXSA9IHZhbHVlO1xuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmVbc3ltYm9scy5ERUZBVUxUU19BU1NJR05FRF0gPSB0cnVlO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gc3RvcmU7XG4gICAgICAgICAgICB9LFxuICAgICAgICB9O1xuICAgIH1cbiAgICB1bmJveChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IENvbXBvbmVudCA9IHRoaXMuc3BlYy50eXBlO1xuICAgICAgICBjb25zdCBwcm9wcyA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgY29uc3QgY2hpbGRyZW4gPSB0aGlzLnNwZWMuY2hpbGRyZW47XG4gICAgICAgIHRoaXMubG9jayA9IHRydWU7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gQ29tcG9uZW50Vk5vZGUuY29udGV4dDtcbiAgICAgICAgQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IHRoaXMuY3JlYXRlQ29udGV4dChjb250ZXh0KTtcbiAgICAgICAgbGV0IHVuYm94ZWQgPSBudWxsO1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgdW5ib3hlZCA9IENvbXBvbmVudChwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgICAgICB9XG4gICAgICAgIGZpbmFsbHkge1xuICAgICAgICAgICAgQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IHByZXZDb250ZXh0O1xuICAgICAgICAgICAgdGhpcy5sb2NrID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHVuYm94ZWQ7XG4gICAgfVxuICAgIHJlZnJlc2goY29udGV4dCkge1xuICAgICAgICBpZiAodGhpcy5sb2NrKSB7XG4gICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NhbGxpbmcgcmVmcmVzaCBkdXJpbmcgdW5ib3hpbmcgY2F1c2VzIGluZmluaXRlIGxvb3AnKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnByZXYgPSB0aGlzLnNwZWM7XG4gICAgICAgIGNvbnN0IGxhdGVzdENvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHRoaXMpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChsYXRlc3RDb250ZXh0KTtcbiAgICAgICAgaWYgKHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByZXZDaGlsZCA9IHRoaXMuY2hpbGQ7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZSh1bmJveGVkLCB0aGlzKTtcbiAgICAgICAgY29udGV4dC52ZG9tLmV4ZWN1dGUodGhpcy5jaGlsZCwgcHJldkNoaWxkKTtcbiAgICAgICAgdGhpcy51cGRhdGVkKGNvbnRleHQpO1xuICAgIH1cbiAgICBhZGRQbHVnaW5zKCkge1xuICAgICAgICBhZGRDb21wb25lbnRQbHVnaW5zKHRoaXMuc3BlYy50eXBlLCBkb21QbHVnaW5zKTtcbiAgICB9XG4gICAgZGVsZXRlUGx1Z2lucygpIHtcbiAgICAgICAgZGVsZXRlQ29tcG9uZW50UGx1Z2lucyh0aGlzLnNwZWMudHlwZSwgZG9tUGx1Z2lucyk7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuYWRkUGx1Z2lucygpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChjb250ZXh0KTtcbiAgICAgICAgY29uc3QgY2hpbGRTcGVjID0gdW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFID8gbnVsbCA6IHVuYm94ZWQ7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShjaGlsZFNwZWMsIHRoaXMpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICB0aGlzLnN0b3JlID0gcHJldi5zdG9yZTtcbiAgICAgICAgdGhpcy5wcmV2ID0gcHJldi5zcGVjO1xuICAgICAgICB0aGlzLnN0b3JlW3N5bWJvbHMuQUNUSVZFXSA9IHRoaXM7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgdGhpcy5hZGRQbHVnaW5zKCk7XG4gICAgICAgIGNvbnN0IHVuYm94ZWQgPSB0aGlzLnVuYm94KHByZXZDb250ZXh0KTtcbiAgICAgICAgbGV0IHJlc3VsdCA9IG51bGw7XG4gICAgICAgIGlmICh1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIHJlc3VsdCA9IHVuYm94ZWQ7XG4gICAgICAgICAgICB0aGlzLmNoaWxkID0gcHJldi5jaGlsZDtcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5hZG9wdFZOb2RlKHRoaXMuY2hpbGQsIHRoaXMpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHVuYm94ZWQsIHRoaXMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIGhhbmRsZShldmVudCwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBmbiA9IHRoaXMuc3RvcmVbZXZlbnRdO1xuICAgICAgICBpZiAoZm4pIHtcbiAgICAgICAgICAgIGNvbnN0IG5vZGVzID0gY29udGV4dC5ub2Rlcy5sZW5ndGggPT09IDAgPyBbbnVsbF0gOiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgZm4oLi4ubm9kZXMpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5kZWxldGVQbHVnaW5zKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuQ1JFQVRFRCwgY29udGV4dCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVOREVSRUQsIGNvbnRleHQpO1xuICAgIH1cbiAgICBkZXRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVNT1ZFRCwgY29udGV4dCk7XG4gICAgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmRlbGV0ZVBsdWdpbnMoKTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5VUERBVEVELCBjb250ZXh0KTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5SRU5ERVJFRCwgY29udGV4dCk7XG4gICAgfVxufVxuQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IG51bGw7XG5mdW5jdGlvbiBnZXRDb21wb25lbnRDb250ZXh0KCkge1xuICAgIHJldHVybiBDb21wb25lbnRWTm9kZS5jb250ZXh0O1xufVxuY2xhc3MgVGV4dFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3Rvcih0ZXh0LCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy50ZXh0ID0gdGV4dDtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBUZXh0Vk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBnZXRFeGlzdGluZ05vZGUoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IHBhcmVudCB9ID0gY29udGV4dDtcbiAgICAgICAgbGV0IG5vZGU7XG4gICAgICAgIGlmIChjb250ZXh0Lm5vZGUgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgICAgICBub2RlID0gY29udGV4dC5ub2RlO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKCFpc0VsZW1lbnRSZWZpbmVkKHBhcmVudCwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKHBhcmVudCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHNpYmxpbmcgPSBjb250ZXh0LnNpYmxpbmc7XG4gICAgICAgICAgICBjb25zdCBndWVzcyA9IHNpYmxpbmcgPyBzaWJsaW5nLm5leHRTaWJsaW5nIDogcGFyZW50LmZpcnN0Q2hpbGQ7XG4gICAgICAgICAgICBpZiAoZ3Vlc3MgJiZcbiAgICAgICAgICAgICAgICAhY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGd1ZXNzKSAmJlxuICAgICAgICAgICAgICAgIGd1ZXNzIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICAgICAgICAgIG5vZGUgPSBndWVzcztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbm9kZTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmdldEV4aXN0aW5nTm9kZShjb250ZXh0KTtcbiAgICAgICAgbGV0IG5vZGU7XG4gICAgICAgIGlmIChleGlzdGluZykge1xuICAgICAgICAgICAgbm9kZSA9IGV4aXN0aW5nO1xuICAgICAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHRoaXMudGV4dDtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIG5vZGUgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZSh0aGlzLnRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShub2RlLCB0aGlzKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICBjb25zdCB7IG5vZGUgfSA9IHByZXZDb250ZXh0O1xuICAgICAgICBpZiAodGhpcy50ZXh0ICE9PSBwcmV2LnRleHQpIHtcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSB0aGlzLnRleHQ7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKG5vZGUsIHRoaXMpO1xuICAgIH1cbn1cbmNsYXNzIElubGluZUZ1bmN0aW9uVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKGZuLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5mbiA9IGZuO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIElubGluZUZ1bmN0aW9uVk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBjYWxsKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZm4gPSB0aGlzLmZuO1xuICAgICAgICBjb25zdCBpbmxpbmVGbkNvbnRleHQgPSB7XG4gICAgICAgICAgICBwYXJlbnQ6IGNvbnRleHQucGFyZW50LFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZXM7XG4gICAgICAgICAgICB9LFxuICAgICAgICB9O1xuICAgICAgICBjb25zdCByZXN1bHQgPSBmbihpbmxpbmVGbkNvbnRleHQpO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUocmVzdWx0LCB0aGlzKTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5jYWxsKGNvbnRleHQpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIHRoaXMuY2FsbChwcmV2Q29udGV4dCk7XG4gICAgfVxufVxuY2xhc3MgTnVsbFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIE51bGxWTm9kZTtcbiAgICB9XG59XG5jbGFzcyBET01WTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Iobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLm5vZGUgPSBub2RlO1xuICAgICAgICB0aGlzLmNoaWxkU3BlY3MgPSBjaGlsZFNwZWNzO1xuICAgICAgICB0aGlzLmlzTmF0aXZlID0gaXNOYXRpdmU7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgRE9NVk5vZGUgJiYgdGhpcy5ub2RlID09PSBvdGhlci5ub2RlO1xuICAgIH1cbiAgICB3cmFwKCkge1xuICAgICAgICB0aGlzLmNoaWxkVk5vZGVzID0gdGhpcy5jaGlsZFNwZWNzLm1hcCgoc3BlYykgPT4gY3JlYXRlVk5vZGUoc3BlYywgdGhpcykpO1xuICAgIH1cbiAgICBpbnNlcnROb2RlKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQsIHNpYmxpbmcgfSA9IGNvbnRleHQ7XG4gICAgICAgIGNvbnN0IHNob3VsZEluc2VydCA9ICEocGFyZW50ID09PSB0aGlzLm5vZGUucGFyZW50RWxlbWVudCAmJlxuICAgICAgICAgICAgc2libGluZyA9PT0gdGhpcy5ub2RlLnByZXZpb3VzU2libGluZyk7XG4gICAgICAgIGlmIChzaG91bGRJbnNlcnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHRhcmdldCA9IHNpYmxpbmcgPyBzaWJsaW5nLm5leHRTaWJsaW5nIDogcGFyZW50LmZpcnN0Q2hpbGQ7XG4gICAgICAgICAgICBwYXJlbnQuaW5zZXJ0QmVmb3JlKHRoaXMubm9kZSwgdGFyZ2V0KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICAgICAgdGhpcy5pbnNlcnROb2RlKGNvbnRleHQpO1xuICAgIH1cbiAgICBkZXRhY2goY29udGV4dCkge1xuICAgICAgICBjb250ZXh0LnBhcmVudC5yZW1vdmVDaGlsZCh0aGlzLm5vZGUpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICAgICAgdGhpcy5pbnNlcnROb2RlKGNvbnRleHQpO1xuICAgIH1cbiAgICBjbGVhbnVwRE9NQ2hpbGRyZW4oY29udGV4dCkge1xuICAgICAgICBjb25zdCBlbGVtZW50ID0gdGhpcy5ub2RlO1xuICAgICAgICBmb3IgKGxldCBjdXJyZW50ID0gZWxlbWVudC5sYXN0Q2hpbGQ7IGN1cnJlbnQgIT0gbnVsbDspIHtcbiAgICAgICAgICAgIGlmIChjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQoY3VycmVudCkpIHtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gY3VycmVudC5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICBjb25zdCBwcmV2ID0gY3VycmVudC5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVDaGlsZChjdXJyZW50KTtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gcHJldjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICByZWZpbmUoY29udGV4dCkge1xuICAgICAgICBpZiAoIXRoaXMuaXNOYXRpdmUpIHtcbiAgICAgICAgICAgIHRoaXMuY2xlYW51cERPTUNoaWxkcmVuKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSB0aGlzLm5vZGU7XG4gICAgICAgIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIGNvbnRleHQudmRvbSk7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBub2RlIH0gPSB0aGlzO1xuICAgICAgICBpZiAobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQgJiZcbiAgICAgICAgICAgICFpc0VsZW1lbnRSZWZpbmVkKG5vZGUsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChub2RlKSkge1xuICAgICAgICAgICAgdGhpcy5yZWZpbmUoY29udGV4dCk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmNoaWxkVk5vZGVzO1xuICAgIH1cbn1cbmZ1bmN0aW9uIGlzRE9NVk5vZGUodikge1xuICAgIHJldHVybiB2IGluc3RhbmNlb2YgRE9NVk5vZGU7XG59XG5mdW5jdGlvbiBjcmVhdGVET01WTm9kZShub2RlLCBjaGlsZFNwZWNzLCBwYXJlbnQsIGlzTmF0aXZlKSB7XG4gICAgcmV0dXJuIG5ldyBET01WTm9kZShub2RlLCBjaGlsZFNwZWNzLCBwYXJlbnQsIGlzTmF0aXZlKTtcbn1cbmNsYXNzIEFycmF5Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKGl0ZW1zLCBrZXksIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLml0ZW1zID0gaXRlbXM7XG4gICAgICAgIHRoaXMuaWQgPSBrZXk7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgQXJyYXlWTm9kZTtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5pZDtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmNoaWxkVk5vZGVzO1xuICAgIH1cbiAgICB3cmFwKCkge1xuICAgICAgICB0aGlzLmNoaWxkVk5vZGVzID0gdGhpcy5pdGVtcy5tYXAoKHNwZWMpID0+IGNyZWF0ZVZOb2RlKHNwZWMsIHRoaXMpKTtcbiAgICB9XG4gICAgYXR0YWNoKCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICB9XG4gICAgdXBkYXRlKCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICB9XG59XG5mdW5jdGlvbiBjcmVhdGVWTm9kZShzcGVjLCBwYXJlbnQpIHtcbiAgICBpZiAoaXNOb2RlU3BlYyhzcGVjKSkge1xuICAgICAgICByZXR1cm4gbmV3IEVsZW1lbnRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoaXNDb21wb25lbnRTcGVjKHNwZWMpKSB7XG4gICAgICAgIGlmIChzcGVjLnR5cGUgPT09IEFycmF5KSB7XG4gICAgICAgICAgICByZXR1cm4gbmV3IEFycmF5Vk5vZGUoc3BlYy5jaGlsZHJlbiwgc3BlYy5wcm9wcy5rZXksIHBhcmVudCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG5ldyBDb21wb25lbnRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHNwZWMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgIHJldHVybiBuZXcgVGV4dFZOb2RlKHNwZWMsIHBhcmVudCk7XG4gICAgfVxuICAgIGlmIChzcGVjID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBOdWxsVk5vZGUocGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcGVjID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHJldHVybiBuZXcgSW5saW5lRnVuY3Rpb25WTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoc3BlYyBpbnN0YW5jZW9mIE5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZURPTVZOb2RlKHNwZWMsIFtdLCBwYXJlbnQsIHRydWUpO1xuICAgIH1cbiAgICBpZiAoQXJyYXkuaXNBcnJheShzcGVjKSkge1xuICAgICAgICByZXR1cm4gbmV3IEFycmF5Vk5vZGUoc3BlYywgbnVsbCwgcGFyZW50KTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbmFibGUgdG8gY3JlYXRlIHZpcnR1YWwgbm9kZSBmb3Igc3BlYycpO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVWRE9NKHJvb3ROb2RlKSB7XG4gICAgY29uc3QgY29udGV4dHMgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IGh1YnMgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IHBhcmVudE5vZGVzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBwYXNzaW5nTGlua3MgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IGxpbmtlZFBhcmVudHMgPSBuZXcgV2Vha1NldCgpO1xuICAgIGNvbnN0IExFQVZFID0gU3ltYm9sKCk7XG4gICAgZnVuY3Rpb24gZXhlY3V0ZSQxKHZub2RlLCBvbGQpIHtcbiAgICAgICAgZXhlY3V0ZSh2bm9kZSwgb2xkLCB2ZG9tKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHBhcmVudE5vZGVzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnRleHRzLnNldCh2bm9kZSwge1xuICAgICAgICAgICAgcGFyZW50OiBwYXJlbnROb2RlLFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgbGlua2VkID0gcGFzc2luZ0xpbmtzXG4gICAgICAgICAgICAgICAgICAgIC5nZXQodm5vZGUpXG4gICAgICAgICAgICAgICAgICAgIC5maW5kKChsaW5rKSA9PiBsaW5rLm5vZGUgIT0gbnVsbCk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGxpbmtlZCA/IGxpbmtlZC5ub2RlIDogbnVsbDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHBhc3NpbmdMaW5rc1xuICAgICAgICAgICAgICAgICAgICAuZ2V0KHZub2RlKVxuICAgICAgICAgICAgICAgICAgICAubWFwKChsaW5rKSA9PiBsaW5rLm5vZGUpXG4gICAgICAgICAgICAgICAgICAgIC5maWx0ZXIoKG5vZGUpID0+IG5vZGUpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGdldCBzaWJsaW5nKCkge1xuICAgICAgICAgICAgICAgIGlmIChwYXJlbnROb2RlID09PSByb290Tm9kZS5wYXJlbnRFbGVtZW50KSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKS5maXJzdC5ub2RlLnByZXZpb3VzU2libGluZztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY29uc3QgaHViID0gaHVicy5nZXQocGFyZW50Tm9kZSk7XG4gICAgICAgICAgICAgICAgbGV0IGN1cnJlbnQgPSBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKS5maXJzdDtcbiAgICAgICAgICAgICAgICB3aGlsZSAoKGN1cnJlbnQgPSBodWIubGlua3MuYmVmb3JlKGN1cnJlbnQpKSkge1xuICAgICAgICAgICAgICAgICAgICBpZiAoY3VycmVudC5ub2RlKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gY3VycmVudC5ub2RlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHZkb20sXG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdGVSb290Vk5vZGVMaW5rcyh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnROb2RlID0gcm9vdE5vZGUucGFyZW50RWxlbWVudCB8fCBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XG4gICAgICAgIGNvbnN0IG5vZGUgPSByb290Tm9kZTtcbiAgICAgICAgY29uc3QgbGlua3MgPSBuZXcgTGlua2VkTGlzdCh7XG4gICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbm9kZSxcbiAgICAgICAgfSk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIGxpbmtzLmNvcHkoKSk7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGh1YnMuc2V0KHBhcmVudE5vZGUsIHtcbiAgICAgICAgICAgIG5vZGU6IHBhcmVudE5vZGUsXG4gICAgICAgICAgICBsaW5rcyxcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0ZVZOb2RlTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gdm5vZGUucGFyZW50KCk7XG4gICAgICAgIGNvbnN0IGlzQnJhbmNoID0gbGlua2VkUGFyZW50cy5oYXMocGFyZW50KTtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IGlzRE9NVk5vZGUocGFyZW50KVxuICAgICAgICAgICAgPyBwYXJlbnQubm9kZVxuICAgICAgICAgICAgOiBwYXJlbnROb2Rlcy5nZXQocGFyZW50KTtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IG5ldyBMaW5rZWRMaXN0KCk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIHZub2RlTGlua3MpO1xuICAgICAgICBpZiAoaXNCcmFuY2gpIHtcbiAgICAgICAgICAgIGNvbnN0IG5ld0xpbmsgPSB7XG4gICAgICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgICAgICBub2RlOiBudWxsLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgICAgIGxldCBjdXJyZW50ID0gdm5vZGU7XG4gICAgICAgICAgICBkbyB7XG4gICAgICAgICAgICAgICAgcGFzc2luZ0xpbmtzLmdldChjdXJyZW50KS5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudCgpO1xuICAgICAgICAgICAgfSB3aGlsZSAoY3VycmVudCAmJiAhaXNET01WTm9kZShjdXJyZW50KSk7XG4gICAgICAgICAgICBodWJzLmdldChwYXJlbnROb2RlKS5saW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgbGlua2VkUGFyZW50cy5hZGQocGFyZW50KTtcbiAgICAgICAgICAgIGNvbnN0IGxpbmtzID0gaXNET01WTm9kZShwYXJlbnQpXG4gICAgICAgICAgICAgICAgPyBodWJzLmdldChwYXJlbnROb2RlKS5saW5rc1xuICAgICAgICAgICAgICAgIDogcGFzc2luZ0xpbmtzLmdldChwYXJlbnQpO1xuICAgICAgICAgICAgbGlua3MuZm9yRWFjaCgobGluaykgPT4gdm5vZGVMaW5rcy5wdXNoKGxpbmspKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBmdW5jdGlvbiBjb25uZWN0RE9NVk5vZGUodm5vZGUpIHtcbiAgICAgICAgaWYgKGlzRE9NVk5vZGUodm5vZGUpKSB7XG4gICAgICAgICAgICBjb25zdCB7IG5vZGUgfSA9IHZub2RlO1xuICAgICAgICAgICAgaHVicy5zZXQobm9kZSwge1xuICAgICAgICAgICAgICAgIG5vZGUsXG4gICAgICAgICAgICAgICAgbGlua3M6IG5ldyBMaW5rZWRMaXN0KHtcbiAgICAgICAgICAgICAgICAgICAgcGFyZW50Tm9kZTogbm9kZSxcbiAgICAgICAgICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgICAgICAgICB9KSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZm9yRWFjaCgobGluaykgPT4gKGxpbmsubm9kZSA9IG5vZGUpKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBmdW5jdGlvbiBhZGRWTm9kZSh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnQgPSB2bm9kZS5wYXJlbnQoKTtcbiAgICAgICAgaWYgKHBhcmVudCA9PSBudWxsKSB7XG4gICAgICAgICAgICBjcmVhdGVSb290Vk5vZGVMaW5rcyh2bm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBjcmVhdGVWTm9kZUxpbmtzKHZub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBjb25uZWN0RE9NVk5vZGUodm5vZGUpO1xuICAgICAgICBjcmVhdFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGdldFZOb2RlQ29udGV4dCh2bm9kZSkge1xuICAgICAgICByZXR1cm4gY29udGV4dHMuZ2V0KHZub2RlKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHBhcmVudE5vZGVzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnN0IGh1YiA9IGh1YnMuZ2V0KHBhcmVudE5vZGUpO1xuICAgICAgICBjb25zdCBhbGxMaW5rcyA9IFtdO1xuICAgICAgICBsZXQgY3VycmVudCA9IHZub2RlO1xuICAgICAgICB3aGlsZSAoKGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudCgpKSAmJiAhaXNET01WTm9kZShjdXJyZW50KSkge1xuICAgICAgICAgICAgYWxsTGlua3MucHVzaChwYXNzaW5nTGlua3MuZ2V0KGN1cnJlbnQpKTtcbiAgICAgICAgfVxuICAgICAgICBhbGxMaW5rcy5wdXNoKGh1Yi5saW5rcyk7XG4gICAgICAgIHJldHVybiBhbGxMaW5rcztcbiAgICB9XG4gICAgZnVuY3Rpb24gcmVwbGFjZVZOb2RlKG9sZCwgdm5vZGUpIHtcbiAgICAgICAgaWYgKHZub2RlLnBhcmVudCgpID09IG51bGwpIHtcbiAgICAgICAgICAgIGFkZFZOb2RlKHZub2RlKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBvbGRDb250ZXh0ID0gY29udGV4dHMuZ2V0KG9sZCk7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50OiBwYXJlbnROb2RlIH0gPSBvbGRDb250ZXh0O1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBjb25zdCBvbGRMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQob2xkKTtcbiAgICAgICAgY29uc3QgbmV3TGluayA9IHtcbiAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICBub2RlOiBudWxsLFxuICAgICAgICB9O1xuICAgICAgICBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkuZm9yRWFjaCgobGlua3MpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IG5leHRMaW5rID0gbGlua3MuYWZ0ZXIob2xkTGlua3MubGFzdCk7XG4gICAgICAgICAgICBvbGRMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5kZWxldGUobGluaykpO1xuICAgICAgICAgICAgaWYgKG5leHRMaW5rKSB7XG4gICAgICAgICAgICAgICAgbGlua3MuaW5zZXJ0QmVmb3JlKG5ld0xpbmssIG5leHRMaW5rKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgICAgIGxpbmtzLnB1c2gobmV3TGluayk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgICBjb25zdCB2bm9kZUxpbmtzID0gbmV3IExpbmtlZExpc3QobmV3TGluayk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIHZub2RlTGlua3MpO1xuICAgICAgICBjcmVhdFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGFkb3B0Vk5vZGUodm5vZGUsIHBhcmVudCkge1xuICAgICAgICBjb25zdCB2bm9kZUxpbmtzID0gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnN0IHBhcmVudExpbmtzID0gcGFzc2luZ0xpbmtzLmdldChwYXJlbnQpLmNvcHkoKTtcbiAgICAgICAgdm5vZGUucGFyZW50KHBhcmVudCk7XG4gICAgICAgIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKS5mb3JFYWNoKChsaW5rcykgPT4ge1xuICAgICAgICAgICAgdm5vZGVMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5pbnNlcnRCZWZvcmUobGluaywgcGFyZW50TGlua3MuZmlyc3QpKTtcbiAgICAgICAgICAgIHBhcmVudExpbmtzLmZvckVhY2goKGxpbmspID0+IGxpbmtzLmRlbGV0ZShsaW5rKSk7XG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBpc0RPTU5vZGVDYXB0dXJlZChub2RlKSB7XG4gICAgICAgIHJldHVybiBodWJzLmhhcyhub2RlKSAmJiBub2RlICE9PSByb290Tm9kZS5wYXJlbnRFbGVtZW50O1xuICAgIH1cbiAgICBjb25zdCB2ZG9tID0ge1xuICAgICAgICBleGVjdXRlOiBleGVjdXRlJDEsXG4gICAgICAgIGFkZFZOb2RlLFxuICAgICAgICBnZXRWTm9kZUNvbnRleHQsXG4gICAgICAgIHJlcGxhY2VWTm9kZSxcbiAgICAgICAgYWRvcHRWTm9kZSxcbiAgICAgICAgaXNET01Ob2RlQ2FwdHVyZWQsXG4gICAgICAgIExFQVZFLFxuICAgIH07XG4gICAgcmV0dXJuIHZkb207XG59XG5cbmNvbnN0IHJvb3RzID0gbmV3IFdlYWtNYXAoKTtcbmNvbnN0IHZkb21zID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIHJlYWxpemUobm9kZSwgdm5vZGUpIHtcbiAgICBjb25zdCBvbGQgPSByb290cy5nZXQobm9kZSkgfHwgbnVsbDtcbiAgICByb290cy5zZXQobm9kZSwgdm5vZGUpO1xuICAgIGxldCB2ZG9tO1xuICAgIGlmICh2ZG9tcy5oYXMobm9kZSkpIHtcbiAgICAgICAgdmRvbSA9IHZkb21zLmdldChub2RlKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHZkb20gPSBjcmVhdGVWRE9NKG5vZGUpO1xuICAgICAgICB2ZG9tcy5zZXQobm9kZSwgdmRvbSk7XG4gICAgfVxuICAgIHZkb20uZXhlY3V0ZSh2bm9kZSwgb2xkKTtcbiAgICByZXR1cm4gdmRvbS5nZXRWTm9kZUNvbnRleHQodm5vZGUpO1xufVxuZnVuY3Rpb24gcmVuZGVyKGVsZW1lbnQsIHNwZWMpIHtcbiAgICBjb25zdCB2bm9kZSA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIEFycmF5LmlzQXJyYXkoc3BlYykgPyBzcGVjIDogW3NwZWNdLCBudWxsLCBmYWxzZSk7XG4gICAgcmVhbGl6ZShlbGVtZW50LCB2bm9kZSk7XG4gICAgcmV0dXJuIGVsZW1lbnQ7XG59XG5mdW5jdGlvbiBzeW5jKG5vZGUsIHNwZWMpIHtcbiAgICBjb25zdCB2bm9kZSA9IGNyZWF0ZVZOb2RlKHNwZWMsIG51bGwpO1xuICAgIGNvbnN0IGNvbnRleHQgPSByZWFsaXplKG5vZGUsIHZub2RlKTtcbiAgICBjb25zdCB7IG5vZGVzIH0gPSBjb250ZXh0O1xuICAgIGlmIChub2Rlcy5sZW5ndGggIT09IDEgfHwgbm9kZXNbMF0gIT09IG5vZGUpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdTcGVjIGRvZXMgbm90IG1hdGNoIHRoZSBub2RlJyk7XG4gICAgfVxuICAgIHJldHVybiBub2Rlc1swXTtcbn1cbmZ1bmN0aW9uIHRlYXJkb3duKG5vZGUpIHtcbiAgICByb290cy5kZWxldGUobm9kZSk7XG4gICAgdmRvbXMuZGVsZXRlKG5vZGUpO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVDb21wb25lbnQoZm4pIHtcbiAgICBjb25zdCBjb21wb25lbnQgPSAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb21wb25lbnRDb250ZXh0KCk7XG4gICAgICAgIHJldHVybiBmbihjb250ZXh0LCBwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgIH07XG4gICAgcmV0dXJuIChwcm9wcywgLi4uY2hpbGRyZW4pID0+IHtcbiAgICAgICAgcmV0dXJuIG0oY29tcG9uZW50LCBwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgIH07XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZShhdHRyc09yQ2hpbGQsIC4uLm90aGVyQ2hpbGRyZW4pIHtcbiAgICBjb25zdCBhdHRycyA9IGlzT2JqZWN0KGF0dHJzT3JDaGlsZCkgJiYgIWlzU3BlYyhhdHRyc09yQ2hpbGQpID8gYXR0cnNPckNoaWxkIDogbnVsbDtcbiAgICBjb25zdCBjaGlsZHJlbiA9IGF0dHJzID09IG51bGxcbiAgICAgICAgPyBbYXR0cnNPckNoaWxkXS5jb25jYXQob3RoZXJDaGlsZHJlbilcbiAgICAgICAgOiBvdGhlckNoaWxkcmVuO1xuICAgIHJldHVybiB7IGF0dHJzLCBjaGlsZHJlbiB9O1xufVxuZnVuY3Rpb24gY3JlYXRlVGFnRnVuY3Rpb24odGFnKSB7XG4gICAgcmV0dXJuIChhdHRyc09yQ2hpbGQsIC4uLm90aGVyQ2hpbGRyZW4pID0+IHtcbiAgICAgICAgY29uc3QgeyBhdHRycywgY2hpbGRyZW4gfSA9IG5vcm1hbGl6ZShhdHRyc09yQ2hpbGQsIG90aGVyQ2hpbGRyZW4pO1xuICAgICAgICByZXR1cm4gbSh0YWcsIGF0dHJzLCBjaGlsZHJlbik7XG4gICAgfTtcbn1cbmNvbnN0IHRhZ3MgPSBuZXcgUHJveHkoe30sIHtcbiAgICBnZXQ6IChfLCB0YWcpID0+IHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZVRhZ0Z1bmN0aW9uKHRhZyk7XG4gICAgfSxcbn0pO1xuXG5mdW5jdGlvbiBzcGVjRnJvbU5vZGUobm9kZSkge1xuICAgIHJldHVybiB3YWxrTm9kZShub2RlKTtcbn1cbmZ1bmN0aW9uIHdhbGtOb2RlKG5vZGUpIHtcbiAgICBpZiAobm9kZSBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgcmV0dXJuIG5vZGUudGV4dENvbnRlbnRcbiAgICAgICAgICAgIC50cmltKClcbiAgICAgICAgICAgIC5yZXBsYWNlQWxsKC9cXHIvZywgJycpXG4gICAgICAgICAgICAucmVwbGFjZUFsbCgvXFxzKj9cXG5cXHMqL2csICdcXG4nKTtcbiAgICB9XG4gICAgaWYgKCEobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQpKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBjb25zdCB0YWcgPSBub2RlLm5hbWVzcGFjZVVSSSA9PT0gWEhUTUxfTlNcbiAgICAgICAgPyBub2RlLnRhZ05hbWUudG9Mb2NhbGVMb3dlckNhc2UoKVxuICAgICAgICA6IG5vZGUudGFnTmFtZTtcbiAgICBjb25zdCBhdHRycyA9IHt9O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbm9kZS5hdHRyaWJ1dGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGF0dHIgPSBub2RlLmF0dHJpYnV0ZXNbaV07XG4gICAgICAgIGF0dHJzW2F0dHIubmFtZV0gPSBTdHJpbmcoYXR0ci52YWx1ZSk7XG4gICAgfVxuICAgIGNvbnN0IGNoaWxkcmVuID0gQXJyYXkuZnJvbShub2RlLmNoaWxkTm9kZXMpXG4gICAgICAgIC5tYXAod2Fsa05vZGUpXG4gICAgICAgIC5maWx0ZXIoKGMpID0+IGMgPT09IG51bGwgfHxcbiAgICAgICAgKHR5cGVvZiBjID09PSAnc3RyaW5nJyAmJiBjICE9PSAnJykgfHxcbiAgICAgICAgdHlwZW9mIGMgPT09ICdvYmplY3QnKTtcbiAgICByZXR1cm4gbSh0YWcsIGF0dHJzLCAuLi5jaGlsZHJlbik7XG59XG5cbmNvbnN0IHBsdWdpbnMgPSB7XG4gICAgY3JlYXRlRWxlbWVudDogY3JlYXRlUGx1Z2luc0FQSShQTFVHSU5TX0NSRUFURV9FTEVNRU5UKSxcbiAgICBzZXRBdHRyaWJ1dGU6IGNyZWF0ZVBsdWdpbnNBUEkoUExVR0lOU19TRVRfQVRUUklCVVRFKSxcbn07XG5cbmV4cG9ydCB7IGNyZWF0ZUNvbXBvbmVudCBhcyBjb21wb25lbnQsIGdldENvbXBvbmVudENvbnRleHQgYXMgZ2V0Q29udGV4dCwgcGx1Z2lucywgcmVuZGVyLCBzcGVjRnJvbU5vZGUsIHN5bmMsIGNyZWF0ZVRhZ0Z1bmN0aW9uIGFzIHRhZywgdGFncywgdGVhcmRvd24gfTtcbiIsImV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlVUl0b0JHIHtcbiAgICBHRVRfREFUQSA9ICd1aS1iZy1nZXQtZGF0YScsXG4gICAgR0VUX0RFVlRPT0xTX0RBVEEgPSAndWktYmctZ2V0LWRldnRvb2xzLWRhdGEnLFxuICAgIFNVQlNDUklCRV9UT19DSEFOR0VTID0gJ3VpLWJnLXN1YnNjcmliZS10by1jaGFuZ2VzJyxcbiAgICBVTlNVQlNDUklCRV9GUk9NX0NIQU5HRVMgPSAndWktYmctdW5zdWJzY3JpYmUtZnJvbS1jaGFuZ2VzJyxcbiAgICBDSEFOR0VfU0VUVElOR1MgPSAndWktYmctY2hhbmdlLXNldHRpbmdzJyxcbiAgICBTRVRfVEhFTUUgPSAndWktYmctc2V0LXRoZW1lJyxcbiAgICBUT0dHTEVfQUNUSVZFX1RBQiA9ICd1aS1iZy10b2dnbGUtYWN0aXZlLXRhYicsXG4gICAgTUFSS19ORVdTX0FTX1JFQUQgPSAndWktYmctbWFyay1uZXdzLWFzLXJlYWQnLFxuICAgIE1BUktfTkVXU19BU19ESVNQTEFZRUQgPSAndWktYmctbWFyay1uZXdzLWFzLWRpc3BsYXllZCcsXG4gICAgTE9BRF9DT05GSUcgPSAndWktYmctbG9hZC1jb25maWcnLFxuICAgIEFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTID0gJ3VpLWJnLWFwcGx5LWRldi1keW5hbWljLXRoZW1lLWZpeGVzJyxcbiAgICBSRVNFVF9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBSRVNFVF9ERVZfSU5WRVJTSU9OX0ZJWEVTID0gJ3VpLWJnLXJlc2V0LWRldi1pbnZlcnNpb24tZml4ZXMnLFxuICAgIEFQUExZX0RFVl9TVEFUSUNfVEhFTUVTID0gJ3VpLWJnLWFwcGx5LWRldi1zdGF0aWMtdGhlbWVzJyxcbiAgICBSRVNFVF9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1yZXNldC1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgU1RBUlRfQUNUSVZBVElPTiA9ICd1aS1iZy1zdGFydC1hY3RpdmF0aW9uJyxcbiAgICBSRVNFVF9BQ1RJVkFUSU9OID0gJ3VpLWJnLXJlc2V0LWFjdGl2YXRpb24nLFxuICAgIENPTE9SX1NDSEVNRV9DSEFOR0UgPSAndWktYmctY29sb3Itc2NoZW1lLWNoYW5nZScsXG4gICAgSElERV9ISUdITElHSFRTID0gJ3VpLWJnLWhpZGUtaGlnaGxpZ2h0cydcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENIQU5HRVMgPSAnYmctdWktY2hhbmdlcydcbn1cblxuZXhwb3J0IGVudW0gRGVidWdNZXNzYWdlVHlwZUJHdG9VSSB7XG4gICAgQ1NTX1VQREFURSA9ICdkZWJ1Zy1iZy11aS1jc3MtdXBkYXRlJyxcbiAgICBVUERBVEUgPSAnZGVidWctYmctdWktdXBkYXRlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUJHdG9DUyB7XG4gICAgQUREX0NTU19GSUxURVIgPSAnYmctY3MtYWRkLWNzcy1maWx0ZXInLFxuICAgIEFERF9EWU5BTUlDX1RIRU1FID0gJ2JnLWNzLWFkZC1keW5hbWljLXRoZW1lJyxcbiAgICBBRERfU1RBVElDX1RIRU1FID0gJ2JnLWNzLWFkZC1zdGF0aWMtdGhlbWUnLFxuICAgIEFERF9TVkdfRklMVEVSID0gJ2JnLWNzLWFkZC1zdmctZmlsdGVyJyxcbiAgICBDTEVBTl9VUCA9ICdiZy1jcy1jbGVhbi11cCcsXG4gICAgRkVUQ0hfUkVTUE9OU0UgPSAnYmctY3MtZmV0Y2gtcmVzcG9uc2UnLFxuICAgIFVOU1VQUE9SVEVEX1NFTkRFUiA9ICdiZy1jcy11bnN1cHBvcnRlZC1zZW5kZXInXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIFJFTE9BRCA9ICdkZWJ1Zy1iZy1jcy1yZWxvYWQnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ2NzLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIERBUktfVEhFTUVfREVURUNURUQgPSAnY3MtYmctZGFyay10aGVtZS1kZXRlY3RlZCcsXG4gICAgREFSS19USEVNRV9OT1RfREVURUNURUQgPSAnY3MtYmctZGFyay10aGVtZS1ub3QtZGV0ZWN0ZWQnLFxuICAgIEZFVENIID0gJ2NzLWJnLWZldGNoJyxcbiAgICBET0NVTUVOVF9DT05ORUNUID0gJ2NzLWJnLWRvY3VtZW50LWNvbm5lY3QnLFxuICAgIERPQ1VNRU5UX0ZPUkdFVCA9ICdjcy1iZy1kb2N1bWVudC1mb3JnZXQnLFxuICAgIERPQ1VNRU5UX0ZSRUVaRSA9ICdjcy1iZy1kb2N1bWVudC1mcmVlemUnLFxuICAgIERPQ1VNRU5UX1JFU1VNRSA9ICdjcy1iZy1kb2N1bWVudC1yZXN1bWUnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVDU3RvQkcge1xuICAgIExPRyA9ICdkZWJ1Zy1jcy1iZy1sb2cnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQ1N0b1VJIHtcbiAgICBFWFBPUlRfQ1NTX1JFU1BPTlNFID0gJ2NzLXVpLWV4cG9ydC1jc3MtcmVzcG9uc2UnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlVUl0b0NTIHtcbiAgICBFWFBPUlRfQ1NTID0gJ3VpLWNzLWV4cG9ydC1jc3MnXG59XG4iLCJkZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fRklSRUZPWF9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcblxuaW50ZXJmYWNlIFVzZXJBZ2VudERhdGEge1xuICAgIGJyYW5kczogQXJyYXk8e1xuICAgICAgICBicmFuZDogc3RyaW5nO1xuICAgICAgICB2ZXJzaW9uOiBzdHJpbmc7XG4gICAgfT47XG4gICAgbW9iaWxlOiBib29sZWFuO1xuICAgIHBsYXRmb3JtOiBzdHJpbmc7XG59XG5cbmRlY2xhcmUgZ2xvYmFsIHtcbiAgICBpbnRlcmZhY2UgTmF2aWdhdG9ySUQge1xuICAgICAgICB1c2VyQWdlbnREYXRhOiBVc2VyQWdlbnREYXRhO1xuICAgIH1cbn1cblxuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuY29uc3QgaXNOYXZpZ2F0b3JEZWZpbmVkID0gdHlwZW9mIG5hdmlnYXRvciAhPT0gJ3VuZGVmaW5lZCc7XG5jb25zdCB1c2VyQWdlbnQgPSBpc05hdmlnYXRvckRlZmluZWQgPyAobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEgJiYgQXJyYXkuaXNBcnJheShuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5icmFuZHMpKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzLm1hcCgoYnJhbmQpID0+IGAke2JyYW5kLmJyYW5kLnRvTG93ZXJDYXNlKCl9ICR7YnJhbmQudmVyc2lvbn1gKS5qb2luKCcgJykgOiBuYXZpZ2F0b3IudXNlckFnZW50LnRvTG93ZXJDYXNlKClcbiAgICA6ICdzb21lIHVzZXJhZ2VudCc7XG5cbmNvbnN0IHBsYXRmb3JtID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIHR5cGVvZiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybSA9PT0gJ3N0cmluZycpID9cbiAgICBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpIDogbmF2aWdhdG9yLnBsYXRmb3JtLnRvTG93ZXJDYXNlKClcbiAgICA6ICdzb21lIHBsYXRmb3JtJztcblxuLy8gTm90ZTogaWYgeW91IGFyZSB1c2luZyB0aGVzZSBjb25zdGFudHMgaW4gdGVzdHMsIG1ha2Ugc3VyZSB0aGV5IGFyZSBub3QgY29tcGlsZWQgb3V0IGJ5IGFkZGluZyBfX1RFU1RfXyB0byB0aGVtXG5leHBvcnQgY29uc3QgaXNDaHJvbWl1bSA9IF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXyB8fCAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9tZScpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnY2hyb21pdW0nKSkpO1xuZXhwb3J0IGNvbnN0IGlzRmlyZWZveCA9IF9fRklSRUZPWF9NVjJfXyB8fCBfX1RIVU5ERVJCSVJEX18gfHwgKChfX1RFU1RfXyB8fCAoIV9fQ0hST01JVU1fTVYyX18gJiYgIV9fQ0hST01JVU1fTVYzX18pKSAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdmaXJlZm94JykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCd0aHVuZGVyYmlyZCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnbGlicmV3b2xmJykpKTtcbmV4cG9ydCBjb25zdCBpc1ZpdmFsZGkgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygndml2YWxkaScpKTtcbmV4cG9ydCBjb25zdCBpc1lhQnJvd3NlciA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCd5YWJyb3dzZXInKSk7XG5leHBvcnQgY29uc3QgaXNPcGVyYSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnb3ByJykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCdvcGVyYScpKSk7XG5leHBvcnQgY29uc3QgaXNFZGdlID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZycpKTtcbmV4cG9ydCBjb25zdCBpc1NhZmFyaSA9ICFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fICYmICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3NhZmFyaScpICYmICFpc0Nocm9taXVtO1xuZXhwb3J0IGNvbnN0IGlzV2luZG93cyA9IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ3dpbicpO1xuZXhwb3J0IGNvbnN0IGlzTWFjT1MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCdtYWMnKTtcbmV4cG9ydCBjb25zdCBpc01vYmlsZSA9IChpc05hdmlnYXRvckRlZmluZWQgJiYgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEpID8gbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEubW9iaWxlIDogKHVzZXJBZ2VudC5pbmNsdWRlcygnbW9iaWxlJykgfHwgKF9fUExVU19fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygnZWRnaW9zJykpKTtcbmV4cG9ydCBjb25zdCBpc1NoYWRvd0RvbVN1cHBvcnRlZCA9IHR5cGVvZiBTaGFkb3dSb290ID09PSAnZnVuY3Rpb24nO1xuZXhwb3J0IGNvbnN0IGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8IChcbiAgICB0eXBlb2YgTWVkaWFRdWVyeUxpc3QgPT09ICdmdW5jdGlvbicgJiZcbiAgICB0eXBlb2YgTWVkaWFRdWVyeUxpc3QucHJvdG90eXBlLmFkZEV2ZW50TGlzdGVuZXIgPT09ICdmdW5jdGlvbidcbik7XG5leHBvcnQgY29uc3QgaXNMYXllclJ1bGVTdXBwb3J0ZWQgPSB0eXBlb2YgQ1NTTGF5ZXJCbG9ja1J1bGUgPT09ICdmdW5jdGlvbic7XG4vLyBSZXR1cm4gdHJ1ZSBpZiBicm93c2VyIGlzIGtub3duIHRvIGhhdmUgYSBidWcgd2l0aCBNZWRpYSBRdWVyaWVzLCBzcGVjaWZpY2FsbHkgQ2hyb21pdW0gb24gTGludXggYW5kIEtpd2kgb24gQW5kcm9pZFxuLy8gV2UgYXNzdW1lIHRoYXQgaWYgd2UgYXJlIG9uIEFuZHJvaWQsIHRoZW4gd2UgYXJlIHJ1bm5pbmcgaW4gS2l3aSBzaW5jZSBpdCBpcyB0aGUgb25seSBtb2JpbGUgYnJvd3NlciB3ZSBjYW4gaW5zdGFsbCBEYXJrIFJlYWRlciBpblxuZXhwb3J0IGNvbnN0IGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneSA9ICFfX1RFU1RfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKFxuICAgICgoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSAmJiBbJ0xpbnV4JywgJ0FuZHJvaWQnXS5pbmNsdWRlcyhuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybSkpXG4gICAgfHwgcGxhdGZvcm0uc3RhcnRzV2l0aCgnbGludXgnKSk7XG4vLyBOb3RlOiBtYWtlIHN1cmUgdGhhdCB0aGlzIHZhbHVlIG1hdGNoZXMgbWFuaWZlc3QuanNvbiBrZXlzXG5leHBvcnQgY29uc3QgaXNOb25QZXJzaXN0ZW50ID0gIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WM19fIHx8IGlzU2FmYXJpKTtcblxuZXhwb3J0IGNvbnN0IGNocm9taXVtVmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvY2hyb20oPzplfGl1bSkoPzpcXC98ICkoW14gXSspLyk7XG4gICAgaWYgKG0gJiYgbVsxXSkge1xuICAgICAgICByZXR1cm4gbVsxXTtcbiAgICB9XG4gICAgcmV0dXJuICcnO1xufSkoKTtcblxuZXhwb3J0IGNvbnN0IGZpcmVmb3hWZXJzaW9uID0gKCgpID0+IHtcbiAgICBjb25zdCBtID0gdXNlckFnZW50Lm1hdGNoKC8oPzpmaXJlZm94fGxpYnJld29sZikoPzpcXC98ICkoW14gXSspLyk7XG4gICAgaWYgKG0gJiYgbVsxXSkge1xuICAgICAgICByZXR1cm4gbVsxXTtcbiAgICB9XG4gICAgcmV0dXJuICcnO1xufSkoKTtcblxuZXhwb3J0IGNvbnN0IGlzRGVmaW5lZFNlbGVjdG9yU3VwcG9ydGVkID0gKCgpID0+IHtcbiAgICB0cnkge1xuICAgICAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCc6ZGVmaW5lZCcpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYXJlQ2hyb21lVmVyc2lvbnMoJGE6IHN0cmluZywgJGI6IHN0cmluZyk6IC0xIHwgMCB8IDEge1xuICAgIGNvbnN0IGEgPSAkYS5zcGxpdCgnLicpLm1hcCgoeCkgPT4gcGFyc2VJbnQoeCkpO1xuICAgIGNvbnN0IGIgPSAkYi5zcGxpdCgnLicpLm1hcCgoeCkgPT4gcGFyc2VJbnQoeCkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYS5sZW5ndGg7IGkrKykge1xuICAgICAgICBpZiAoYVtpXSAhPT0gYltpXSkge1xuICAgICAgICAgICAgcmV0dXJuIGFbaV0gPCBiW2ldID8gLTEgOiAxO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiAwO1xufVxuXG5leHBvcnQgY29uc3QgaXNYTUxIdHRwUmVxdWVzdFN1cHBvcnRlZCA9IHR5cGVvZiBYTUxIdHRwUmVxdWVzdCA9PT0gJ2Z1bmN0aW9uJztcblxuZXhwb3J0IGNvbnN0IGlzRmV0Y2hTdXBwb3J0ZWQgPSB0eXBlb2YgZmV0Y2ggPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0NTU0NvbG9yU2NoZW1lUHJvcFN1cHBvcnRlZCA9IF9fQ0hST01JVU1fTVYzX18gfHwgKCgpID0+IHtcbiAgICB0cnkge1xuICAgICAgICBpZiAodHlwZW9mIGRvY3VtZW50ID09PSAndW5kZWZpbmVkJykge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGlmICghZWwgfHwgdHlwZW9mIGVsLnN0eWxlICE9PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGlmICh0eXBlb2YgZWwuc3R5bGUuY29sb3JTY2hlbWUgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFRPRE86IHJlbW92ZSB0aGUgZm9sbG93aW5nIGNvZGUgYWZ0ZXIgZW5mb3JjaW5nIHN0cm9uZyBDU1AgaW4gYWxsIGJ1aWxkc1xuICAgICAgICAvLyBUaGlzIGZlYXR1cmUgZGV0ZWN0aW9uIG1ldGhvZCByZXF1aXJlcyB3ZWFrIG9yIG1pc3NpbmcgQ1NQIGluIG1hbmlmZXN0Lmpzb25cbiAgICAgICAgZWwuc2V0QXR0cmlidXRlKCdzdHlsZScsICdjb2xvci1zY2hlbWU6IGRhcmsnKTtcbiAgICAgICAgcmV0dXJuIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxufSkoKTtcbiIsImltcG9ydCB0eXBlIHtFeHRlbnNpb25EYXRhLCBFeHRlbnNpb25BY3Rpb25zLCBUaGVtZSwgVXNlclNldHRpbmdzLCBEZXZUb29sc0RhdGEsIE1lc3NhZ2VVSXRvQkcsIE1lc3NhZ2VCR3RvVUl9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TWVzc2FnZVR5cGVCR3RvVUksIE1lc3NhZ2VUeXBlVUl0b0JHfSBmcm9tICcuLi8uLi91dGlscy9tZXNzYWdlJztcbmltcG9ydCB7aXNGaXJlZm94fSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgYnJvd3Nlcjoge1xuICAgIGNvbW1hbmRzOiB7XG4gICAgICAgIHVwZGF0ZSh7bmFtZSwgc2hvcnRjdXR9OiBjaHJvbWUuY29tbWFuZHMuQ29tbWFuZCk6IFByb21pc2U8dm9pZD47XG4gICAgICAgIGdldEFsbCgpOiBQcm9taXNlPGNocm9tZS5jb21tYW5kcy5Db21tYW5kW10+O1xuICAgIH07XG59O1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBDb25uZWN0b3IgaW1wbGVtZW50cyBFeHRlbnNpb25BY3Rpb25zIHtcbiAgICBwcml2YXRlIGNoYW5nZVN1YnNjcmliZXJzOiBTZXQ8KGRhdGE6IEV4dGVuc2lvbkRhdGEpID0+IHZvaWQ+O1xuXG4gICAgY29uc3RydWN0b3IoKSB7XG4gICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMgPSBuZXcgU2V0KCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBzZW5kUmVxdWVzdDxUPih0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRywgZGF0YT86IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGUsIGRhdGF9LCAoe2RhdGEsIGVycm9yfTogTWVzc2FnZVVJdG9CRykgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChlcnJvcikge1xuICAgICAgICAgICAgICAgICAgICByZWplY3QoZXJyb3IpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHJlc29sdmUoZGF0YSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPFQ+KHR5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLCBkYXRhPzogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICAgICAgICBjb25zdCBkYXRhUG9ydCA9IGNocm9tZS5ydW50aW1lLmNvbm5lY3Qoe25hbWU6IHR5cGV9KTtcbiAgICAgICAgICAgIGRhdGFQb3J0Lm9uRGlzY29ubmVjdC5hZGRMaXN0ZW5lcigoKSA9PiByZWplY3QoKSk7XG4gICAgICAgICAgICBkYXRhUG9ydC5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKHtkYXRhLCBlcnJvcn0pID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkYXRhUG9ydC5kaXNjb25uZWN0KCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIGRhdGEgJiYgZGF0YVBvcnQucG9zdE1lc3NhZ2Uoe2RhdGF9KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgZ2V0RGF0YSgpOiBQcm9taXNlPEV4dGVuc2lvbkRhdGE+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPEV4dGVuc2lvbkRhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9EQVRBKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDxFeHRlbnNpb25EYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQSk7XG4gICAgfVxuXG4gICAgYXN5bmMgZ2V0RGV2VG9vbHNEYXRhKCk6IFByb21pc2U8RGV2VG9vbHNEYXRhPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxEZXZUb29sc0RhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9ERVZUT09MU19EQVRBKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDxEZXZUb29sc0RhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9ERVZUT09MU19EQVRBKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIG9uQ2hhbmdlc1JlY2VpdmVkID0gKHt0eXBlLCBkYXRhfTogTWVzc2FnZUJHdG9VSSkgPT4ge1xuICAgICAgICBpZiAodHlwZSA9PT0gTWVzc2FnZVR5cGVCR3RvVUkuQ0hBTkdFUykge1xuICAgICAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5mb3JFYWNoKChjYWxsYmFjaykgPT4gY2FsbGJhY2soZGF0YSkpO1xuICAgICAgICB9XG4gICAgfTtcblxuICAgIHN1YnNjcmliZVRvQ2hhbmdlcyhjYWxsYmFjazogKGRhdGE6IEV4dGVuc2lvbkRhdGEpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5hZGQoY2FsbGJhY2spO1xuICAgICAgICBpZiAodGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5zaXplID09PSAxKSB7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIodGhpcy5vbkNoYW5nZXNSZWNlaXZlZCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU1VCU0NSSUJFX1RPX0NIQU5HRVN9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8qKlxuICAgICAqXG4gICAgICogQHBhcmFtIGNvbW1hbmQgVGhlIGNvbW1hbmQgdG8gYmUgdXBkYXRlZFxuICAgICAqIEBwYXJhbSBzaG9ydGN1dCBUaGUgbmV3IHNob3J0Y3V0IHBhdHRlcm4gYWZ0ZXIgdGhlIG9wZXJhdGlvbiBjb21wbGV0ZXNcbiAgICAgKi9cbiAgICBhc3luYyBzZXRTaG9ydGN1dChjb21tYW5kOiBzdHJpbmcsIHNob3J0Y3V0OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCAmJiB0eXBlb2YgYnJvd3NlciAhPT0gJ3VuZGVmaW5lZCcgJiYgYnJvd3Nlci5jb21tYW5kcyAmJiBicm93c2VyLmNvbW1hbmRzLnVwZGF0ZSAmJiBicm93c2VyLmNvbW1hbmRzLmdldEFsbCkge1xuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBhd2FpdCBicm93c2VyLmNvbW1hbmRzLnVwZGF0ZSh7bmFtZTogY29tbWFuZCwgc2hvcnRjdXR9KTtcbiAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIC8vIElnbm9yZSB0aGlzIGVycm9yXG4gICAgICAgICAgICB9XG4gICAgICAgICAgICAvLyBRdWVyeSB0aGUgcmVhbCBzaG9ydGN1dCB0byBnZXQgdGhlIGV4YWN0IHZhbHVlIGRpc3BsYXllZCBieSBGaXJlZm94IG9uIGFib3V0OmFkZG9uc1xuICAgICAgICAgICAgLy8gb3IgaW4gY2FzZSB1c2VyIGhhcyBub24tc3RhbmRhcmQga2V5Ym9hcmQgbGF5b3V0XG4gICAgICAgICAgICBjb25zdCBjb21tYW5kcyA9IGF3YWl0IGJyb3dzZXIuY29tbWFuZHMuZ2V0QWxsKCk7XG4gICAgICAgICAgICBjb25zdCBjbWQgPSBjb21tYW5kcy5maW5kKChjbWQpID0+IGNtZC5uYW1lID09PSBjb21tYW5kKTtcbiAgICAgICAgICAgIHJldHVybiBjbWQgJiYgY21kLnNob3J0Y3V0IHx8IG51bGw7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgY2hhbmdlU2V0dGluZ3Moc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPik6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuQ0hBTkdFX1NFVFRJTkdTLCBkYXRhOiBzZXR0aW5nc30pO1xuICAgIH1cblxuICAgIHNldFRoZW1lKHRoZW1lOiBQYXJ0aWFsPFRoZW1lPik6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU0VUX1RIRU1FLCBkYXRhOiB0aGVtZX0pO1xuICAgIH1cblxuICAgIHRvZ2dsZUFjdGl2ZVRhYigpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlRPR0dMRV9BQ1RJVkVfVEFCLCBkYXRhOiB7fX0pO1xuICAgIH1cblxuICAgIG1hcmtOZXdzQXNSZWFkKGlkczogc3RyaW5nW10pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLk1BUktfTkVXU19BU19SRUFELCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBtYXJrTmV3c0FzRGlzcGxheWVkKGlkczogc3RyaW5nW10pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLk1BUktfTkVXU19BU19ESVNQTEFZRUQsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIGxvYWRDb25maWcob3B0aW9uczoge2xvY2FsOiBib29sZWFufSk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuTE9BRF9DT05GSUcsIGRhdGE6IG9wdGlvbnN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldkR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLCB0ZXh0KTtcbiAgICB9XG5cbiAgICByZXNldERldkR5bmFtaWNUaGVtZUZpeGVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldkludmVyc2lvbkZpeGVzKHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZJbnZlcnNpb25GaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9JTlZFUlNJT05fRklYRVN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldlN0YXRpY1RoZW1lcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9TVEFUSUNfVEhFTUVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZTdGF0aWNUaGVtZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfU1RBVElDX1RIRU1FU30pO1xuICAgIH1cblxuICAgIHN0YXJ0QWN0aXZhdGlvbihlbWFpbDogc3RyaW5nLCBrZXk6IHN0cmluZyk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU1RBUlRfQUNUSVZBVElPTiwgZGF0YToge2VtYWlsLCBrZXl9fSk7XG4gICAgfVxuXG4gICAgcmVzZXRBY3RpdmF0aW9uKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfQUNUSVZBVElPTn0pO1xuICAgIH1cblxuICAgIGFzeW5jIGhpZGVIaWdobGlnaHRzKGlkczogc3RyaW5nW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkhJREVfSElHSExJR0hUUywgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgZGlzY29ubmVjdCgpOiB2b2lkIHtcbiAgICAgICAgaWYgKHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuc2l6ZSA+IDApIHtcbiAgICAgICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuY2xlYXIoKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLm9uTWVzc2FnZS5yZW1vdmVMaXN0ZW5lcih0aGlzLm9uQ2hhbmdlc1JlY2VpdmVkKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5VTlNVQlNDUklCRV9GUk9NX0NIQU5HRVN9KTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiIsImltcG9ydCB7aXNNb2JpbGV9IGZyb20gJy4uL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gY2xhc3NlcyguLi5hcmdzOiBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYm9vbGVhbn0+KTogc3RyaW5nIHtcbiAgICBjb25zdCBjbGFzc2VzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGFyZ3MuZmlsdGVyKChjKSA9PiBCb29sZWFuKGMpKS5mb3JFYWNoKChjKSA9PiB7XG4gICAgICAgIGlmICh0eXBlb2YgYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaChjKTtcbiAgICAgICAgfSBlbHNlIGlmICh0eXBlb2YgYyA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaCguLi5PYmplY3Qua2V5cyhjKS5maWx0ZXIoKGtleSkgPT4gQm9vbGVhbihjW2tleV0pKSk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gY2xhc3Nlcy5qb2luKCcgJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wb3NlPFQgZXh0ZW5kcyBNYWxldmljLkNvbXBvbmVudD4odHlwZTogVCwgLi4ud3JhcHBlcnM6IEFycmF5PCh0OiBUKSA9PiBUPik6IFQge1xuICAgIHJldHVybiB3cmFwcGVycy5yZWR1Y2UoKHQsIHcpID0+IHcodCksIHR5cGUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb3BlbkZpbGUob3B0aW9uczoge2V4dGVuc2lvbnM6IHN0cmluZ1tdfSwgY2FsbGJhY2s6IChjb250ZW50OiBzdHJpbmcpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2lucHV0Jyk7XG4gICAgaW5wdXQudHlwZSA9ICdmaWxlJztcbiAgICBpbnB1dC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIGlmIChvcHRpb25zLmV4dGVuc2lvbnMgJiYgb3B0aW9ucy5leHRlbnNpb25zLmxlbmd0aCA+IDApIHtcbiAgICAgICAgaW5wdXQuYWNjZXB0ID0gb3B0aW9ucy5leHRlbnNpb25zLm1hcCgoZXh0KSA9PiBgLiR7ZXh0fWApLmpvaW4oJywnKTtcbiAgICB9XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IEZpbGVSZWFkZXIoKTtcbiAgICByZWFkZXIub25sb2FkZW5kID0gKCkgPT4gY2FsbGJhY2socmVhZGVyLnJlc3VsdCBhcyBzdHJpbmcpO1xuICAgIGlucHV0Lm9uY2hhbmdlID0gKCkgPT4ge1xuICAgICAgICBpZiAoaW5wdXQuZmlsZXMhWzBdKSB7XG4gICAgICAgICAgICByZWFkZXIucmVhZEFzVGV4dChpbnB1dC5maWxlcyFbMF0pO1xuICAgICAgICAgICAgZG9jdW1lbnQuYm9keS5yZW1vdmVDaGlsZChpbnB1dCk7XG4gICAgICAgIH1cbiAgICB9O1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaW5wdXQpO1xuICAgIGlucHV0LmNsaWNrKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzYXZlRmlsZShuYW1lOiBzdHJpbmcsIGNvbnRlbnQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgYS5ocmVmID0gVVJMLmNyZWF0ZU9iamVjdFVSTChuZXcgQmxvYihbY29udGVudF0pKTtcbiAgICBhLmRvd25sb2FkID0gbmFtZTtcbiAgICBhLmNsaWNrKCk7XG59XG5cbnR5cGUgQW55Vm9pZEZ1bmN0aW9uID0gKC4uLmFyZ3M6IGFueVtdKSA9PiB2b2lkO1xuXG5leHBvcnQgZnVuY3Rpb24gdGhyb3R0bGU8RiBleHRlbmRzIEFueVZvaWRGdW5jdGlvbj4oY2FsbGJhY2s6IEYpOiBGIHtcbiAgICBsZXQgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gICAgcmV0dXJuICgoLi4uYXJnczogYW55W10pID0+IHtcbiAgICAgICAgaWYgKCFmcmFtZUlkKSB7XG4gICAgICAgICAgICBjYWxsYmFjayguLi5hcmdzKTtcbiAgICAgICAgICAgIGZyYW1lSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gKGZyYW1lSWQgPSBudWxsKSk7XG4gICAgICAgIH1cbiAgICB9KSBhcyBGO1xufVxuXG5pbnRlcmZhY2UgU3dpcGVFdmVudE9iamVjdCB7XG4gICAgY2xpZW50WDogbnVtYmVyO1xuICAgIGNsaWVudFk6IG51bWJlcjtcbn1cblxudHlwZSBTd2lwZUV2ZW50SGFuZGxlcjxUID0gdm9pZD4gPSAoZTogU3dpcGVFdmVudE9iamVjdCwgbmF0aXZlRXZlbnQ6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBUO1xudHlwZSBTdGFydFN3aXBlSGFuZGxlciA9IFN3aXBlRXZlbnRIYW5kbGVyPHttb3ZlOiBTd2lwZUV2ZW50SGFuZGxlcjsgdXA6IFN3aXBlRXZlbnRIYW5kbGVyfT47XG5cbmZ1bmN0aW9uIG9uU3dpcGVTdGFydChcbiAgICBzdGFydEV2ZW50T2JqOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCxcbiAgICBzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyLFxuKTogdm9pZCB7XG4gICAgY29uc3QgaXNUb3VjaEV2ZW50ID1cbiAgICAgICAgdHlwZW9mIFRvdWNoRXZlbnQgIT09ICd1bmRlZmluZWQnICYmXG4gICAgICAgIHN0YXJ0RXZlbnRPYmogaW5zdGFuY2VvZiBUb3VjaEV2ZW50O1xuICAgIGNvbnN0IHRvdWNoSWQgPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgPyAoc3RhcnRFdmVudE9iaikuY2hhbmdlZFRvdWNoZXNbMF0uaWRlbnRpZmllclxuICAgICAgICA6IG51bGw7XG4gICAgY29uc3QgcG9pbnRlck1vdmVFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaG1vdmUnIDogJ21vdXNlbW92ZSc7XG4gICAgY29uc3QgcG9pbnRlclVwRXZlbnQgPSBpc1RvdWNoRXZlbnQgPyAndG91Y2hlbmQnIDogJ21vdXNldXAnO1xuXG4gICAgaWYgKCFpc1RvdWNoRXZlbnQpIHtcbiAgICAgICAgc3RhcnRFdmVudE9iai5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGdldFN3aXBlRXZlbnRPYmplY3QoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgY29uc3Qge2NsaWVudFgsIGNsaWVudFl9ID0gaXNUb3VjaEV2ZW50XG4gICAgICAgICAgICA/IGdldFRvdWNoKGUgYXMgVG91Y2hFdmVudClcbiAgICAgICAgICAgIDogZSBhcyBNb3VzZUV2ZW50O1xuICAgICAgICByZXR1cm4ge2NsaWVudFgsIGNsaWVudFl9O1xuICAgIH1cblxuICAgIGNvbnN0IHN0YXJ0U0UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KHN0YXJ0RXZlbnRPYmopO1xuICAgIGNvbnN0IHttb3ZlOiBtb3ZlSGFuZGxlciwgdXA6IHVwSGFuZGxlcn0gPSBzdGFydEhhbmRsZXIoc3RhcnRTRSwgc3RhcnRFdmVudE9iaik7XG5cbiAgICBmdW5jdGlvbiBnZXRUb3VjaChlOiBUb3VjaEV2ZW50KSB7XG4gICAgICAgIHJldHVybiBBcnJheS5mcm9tKGUuY2hhbmdlZFRvdWNoZXMpLmZpbmQoXG4gICAgICAgICAgICAoe2lkZW50aWZpZXI6IGlkfSkgPT4gaWQgPT09IHRvdWNoSWQsXG4gICAgICAgICkhO1xuICAgIH1cblxuICAgIGNvbnN0IG9uUG9pbnRlck1vdmUgPSB0aHJvdHRsZSgoZSkgPT4ge1xuICAgICAgICBjb25zdCBzZSA9IGdldFN3aXBlRXZlbnRPYmplY3QoZSk7XG4gICAgICAgIG1vdmVIYW5kbGVyKHNlLCBlKTtcbiAgICB9KTtcblxuICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgdW5zdWJzY3JpYmUoKTtcbiAgICAgICAgY29uc3Qgc2UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KGUpO1xuICAgICAgICB1cEhhbmRsZXIoc2UsIGUpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHVuc3Vic2NyaWJlKCkge1xuICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlKTtcbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwKTtcbiAgICB9XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCwge3Bhc3NpdmU6IHRydWV9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVN3aXBlSGFuZGxlcihzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyKTogKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiB2b2lkIHtcbiAgICByZXR1cm4gKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBvblN3aXBlU3RhcnQoZSwgc3RhcnRIYW5kbGVyKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEZvbnRMaXN0KCk6IFByb21pc2U8c3RyaW5nW10+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8c3RyaW5nW10+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGlmICghY2hyb21lLmZvbnRTZXR0aW5ncykge1xuICAgICAgICAgICAgLy8gVG9kbzogUmVtb3ZlIGl0IGFzIHNvb24gYXMgRmlyZWZveCBhbmQgRWRnZSBnZXQgc3VwcG9ydC5cbiAgICAgICAgICAgIHJlc29sdmUoW1xuICAgICAgICAgICAgICAgICdzZXJpZicsXG4gICAgICAgICAgICAgICAgJ3NhbnMtc2VyaWYnLFxuICAgICAgICAgICAgICAgICdtb25vc3BhY2UnLFxuICAgICAgICAgICAgICAgICdjdXJzaXZlJyxcbiAgICAgICAgICAgICAgICAnZmFudGFzeScsXG4gICAgICAgICAgICAgICAgJ3N5c3RlbS11aScsXG4gICAgICAgICAgICBdKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjaHJvbWUuZm9udFNldHRpbmdzLmdldEZvbnRMaXN0KChsaXN0KSA9PiB7XG4gICAgICAgICAgICBjb25zdCBmb250cyA9IGxpc3QubWFwKChmKSA9PiBmLmZvbnRJZCk7XG4gICAgICAgICAgICByZXNvbHZlKGZvbnRzKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbnR5cGUgRXh0ZW5zaW9uUGFnZSA9ICdkZXZ0b29scycgfCAnb3B0aW9ucycgfCAnc3R5bGVzaGVldC1lZGl0b3InO1xuXG4vLyBUT0RPKEFudG9uKTogVGhlcmUgbXVzdCBiZSBhIGJldHRlciB3YXkgdG8gZG8gdGhpc1xuLy8gVGhpcyBmdW5jdGlvbiBwaW5nLXBvbmdzIGEgbWVzc2FnZSB0byBwb3NzaWJsZSBEZXZUb29scyBwb3B1cHMuXG4vLyBUaGlzIGZ1bmN0aW9uIHNob3VsZCBoYXZlIHJlYXNvbmFibGUgcGVyZm9ybWFuY2Ugc2luY2UgaXQgc2VuZHNcbi8vIG1lc3NhZ2VzIG9ubHkgdG8gcG9wdXBzIGFuZCBub3QgcmVndWxhciB3aW5kb3dzLlxuYXN5bmMgZnVuY3Rpb24gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLndpbmRvd3MuZ2V0QWxsKHtcbiAgICAgICAgICAgIHBvcHVsYXRlOiB0cnVlLFxuICAgICAgICAgICAgd2luZG93VHlwZXM6IFsncG9wdXAnXSxcbiAgICAgICAgfSwgKHcpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3BvbnNlczogQXJyYXk8UHJvbWlzZTxzdHJpbmc+PiA9IFtdO1xuICAgICAgICAgICAgbGV0IGZvdW5kID0gZmFsc2U7XG4gICAgICAgICAgICBmb3IgKGNvbnN0IHdpbmRvdyBvZiB3KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcmVzcG9uc2UgPSBjaHJvbWUudGFicy5zZW5kTWVzc2FnZTxzdHJpbmcsICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BvbmcnPih3aW5kb3cudGFicyFbMF0hLmlkISwgJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcGluZycsIHtmcmFtZUlkOiAwfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2UudGhlbigocmVzcG9uc2UpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHJlc3BvbnNlID09PSAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19wb25nJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgZm91bmQgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZSh3aW5kb3cudGFicyFbMF0pO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2VzLnB1c2gocmVzcG9uc2UpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgUHJvbWlzZS5hbGwocmVzcG9uc2VzKS50aGVuKCgpID0+ICFmb3VuZCAmJiByZXNvbHZlKG51bGwpKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGdldEV4dGVuc2lvblBhZ2VUYWIodXJsOiBzdHJpbmcpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICByZXR1cm4gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpO1xuICAgIH1cbiAgICByZXR1cm4gbmV3IFByb21pc2U8Y2hyb21lLnRhYnMuVGFiPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUudGFicy5xdWVyeSh7XG4gICAgICAgICAgICB1cmwsXG4gICAgICAgIH0sIChbdGFiXSkgPT4gcmVzb2x2ZSh0YWIgfHwgbnVsbCkpO1xuICAgIH0pO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkV4dGVuc2lvblBhZ2UocGFnZTogRXh0ZW5zaW9uUGFnZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHVybCA9IGNocm9tZS5ydW50aW1lLmdldFVSTChgL3VpLyR7cGFnZX0vaW5kZXguaHRtbGApO1xuICAgIGlmIChpc01vYmlsZSB8fCBwYWdlID09PSAnb3B0aW9ucycpIHtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uUGFnZVRhYiA9IGF3YWl0IGdldEV4dGVuc2lvblBhZ2VUYWIodXJsKTtcbiAgICAgICAgaWYgKGV4dGVuc2lvblBhZ2VUYWIgIT09IG51bGwpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLnVwZGF0ZShleHRlbnNpb25QYWdlVGFiLmlkISwge2FjdGl2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUudGFicy5jcmVhdGUoe3VybH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBleHRlbnNpb25QYWdlVGFiID0gYXdhaXQgZ2V0RXh0ZW5zaW9uUGFnZVRhYih1cmwpO1xuICAgICAgICBpZiAoZXh0ZW5zaW9uUGFnZVRhYiAhPT0gbnVsbCkge1xuICAgICAgICAgICAgY2hyb21lLndpbmRvd3MudXBkYXRlKGV4dGVuc2lvblBhZ2VUYWIud2luZG93SWQsIHtmb2N1c2VkOiB0cnVlfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNocm9tZS53aW5kb3dzLmNyZWF0ZSh7XG4gICAgICAgICAgICAgICAgdHlwZTogJ3BvcHVwJyxcbiAgICAgICAgICAgICAgICB1cmwsXG4gICAgICAgICAgICAgICAgd2lkdGg6IDgwMCxcbiAgICAgICAgICAgICAgICBoZWlnaHQ6IDYwMCxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCIvKiBtYWxldmljQDAuMjAuMiAtIEF1ZyAxMCwgMjAyNCAqL1xuaW1wb3J0IHsgcGx1Z2lucyB9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuZnVuY3Rpb24gd2l0aEZvcm1zKHR5cGUpIHtcbiAgICBwbHVnaW5zLnNldEF0dHJpYnV0ZS5hZGQodHlwZSwgKHsgZWxlbWVudCwgYXR0ciwgdmFsdWUgfSkgPT4ge1xuICAgICAgICBpZiAoYXR0ciA9PT0gJ3ZhbHVlJyAmJiBlbGVtZW50IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkge1xuICAgICAgICAgICAgY29uc3QgdGV4dCA9IChlbGVtZW50LnZhbHVlID0gdmFsdWUgPT0gbnVsbCA/ICcnIDogdmFsdWUpO1xuICAgICAgICAgICAgZWxlbWVudC52YWx1ZSA9IHRleHQ7XG4gICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9KTtcbiAgICByZXR1cm4gdHlwZTtcbn1cblxuZXhwb3J0IHsgd2l0aEZvcm1zIH07XG4iLCIvKiBtYWxldmljQDAuMjAuMiAtIEF1ZyAxMCwgMjAyNCAqL1xuaW1wb3J0IHsgZ2V0Q29udGV4dCB9IGZyb20gJ21hbGV2aWMvZG9tJztcblxubGV0IGN1cnJlbnRVc2VTdGF0ZUZuID0gbnVsbDtcbmZ1bmN0aW9uIHVzZVN0YXRlKGluaXRpYWxTdGF0ZSkge1xuICAgIGlmICghY3VycmVudFVzZVN0YXRlRm4pIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdgdXNlU3RhdGUoKWAgc2hvdWxkIGJlIGNhbGxlZCBpbnNpZGUgYSBjb21wb25lbnQnKTtcbiAgICB9XG4gICAgcmV0dXJuIGN1cnJlbnRVc2VTdGF0ZUZuKGluaXRpYWxTdGF0ZSk7XG59XG5mdW5jdGlvbiB3aXRoU3RhdGUodHlwZSkge1xuICAgIGNvbnN0IFN0YXRlZnVsID0gKHByb3BzLCAuLi5jaGlsZHJlbikgPT4ge1xuICAgICAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgICAgICBjb25zdCB1c2VTdGF0ZSA9IChpbml0aWFsKSA9PiB7XG4gICAgICAgICAgICBpZiAoIWNvbnRleHQpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4geyBzdGF0ZTogaW5pdGlhbCwgc2V0U3RhdGU6IG51bGwgfTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IHsgc3RvcmUsIHJlZnJlc2ggfSA9IGNvbnRleHQ7XG4gICAgICAgICAgICBzdG9yZS5zdGF0ZSA9IHN0b3JlLnN0YXRlIHx8IGluaXRpYWw7XG4gICAgICAgICAgICBjb25zdCBzZXRTdGF0ZSA9IChuZXdTdGF0ZSkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChsb2NrKSB7XG4gICAgICAgICAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcignU2V0dGluZyBzdGF0ZSBkdXJpbmcgdW5ib3hpbmcgY2F1c2VzIGluZmluaXRlIGxvb3AnKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgc3RvcmUuc3RhdGUgPSBPYmplY3QuYXNzaWduKE9iamVjdC5hc3NpZ24oe30sIHN0b3JlLnN0YXRlKSwgbmV3U3RhdGUpO1xuICAgICAgICAgICAgICAgIHJlZnJlc2goKTtcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIHN0YXRlOiBzdG9yZS5zdGF0ZSxcbiAgICAgICAgICAgICAgICBzZXRTdGF0ZSxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH07XG4gICAgICAgIGxldCBsb2NrID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgcHJldlVzZVN0YXRlRm4gPSBjdXJyZW50VXNlU3RhdGVGbjtcbiAgICAgICAgY3VycmVudFVzZVN0YXRlRm4gPSB1c2VTdGF0ZTtcbiAgICAgICAgbGV0IHJlc3VsdDtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIHJlc3VsdCA9IHR5cGUocHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICAgICAgfVxuICAgICAgICBmaW5hbGx5IHtcbiAgICAgICAgICAgIGN1cnJlbnRVc2VTdGF0ZUZuID0gcHJldlVzZVN0YXRlRm47XG4gICAgICAgICAgICBsb2NrID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9O1xuICAgIHJldHVybiBTdGF0ZWZ1bDtcbn1cblxuZXhwb3J0IHsgdXNlU3RhdGUsIHdpdGhTdGF0ZSB9O1xuIiwiZXhwb3J0IGZ1bmN0aW9uIGdldExvY2FsTWVzc2FnZShtZXNzYWdlTmFtZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gY2hyb21lLmkxOG4uZ2V0TWVzc2FnZShtZXNzYWdlTmFtZSkgfHwgbWVzc2FnZU5hbWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRVSUxhbmd1YWdlKCk6IHN0cmluZyB7XG4gICAgbGV0IGNvZGU6IHN0cmluZztcbiAgICBpZiAoJ2kxOG4nIGluIGNocm9tZSAmJiAnZ2V0VUlMYW5ndWFnZScgaW4gY2hyb21lLmkxOG4gJiYgdHlwZW9mIGNocm9tZS5pMThuLmdldFVJTGFuZ3VhZ2UgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29kZSA9IGNocm9tZS5pMThuLmdldFVJTGFuZ3VhZ2UoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICAvLyBCYWNrZ3JvdW5kIHNlcnZpY2Ugd29ya2VycyBkbyBub3QgaGF2ZSBhY2Nlc3MgdG8gXCJmb3JlZ3JvdW5kXCIgQVBJcyBsaWtlIGNocm9tZS5pMThuXG4gICAgICAgIGNvZGUgPSBuYXZpZ2F0b3IubGFuZ3VhZ2Uuc3BsaXQoJy0nKVswXTtcbiAgICB9XG4gICAgaWYgKGNvZGUuZW5kc1dpdGgoJy1tYWMnKSkge1xuICAgICAgICByZXR1cm4gY29kZS5zdWJzdHJpbmcoMCwgY29kZS5sZW5ndGggLSA0KTtcbiAgICB9XG4gICAgcmV0dXJuIGNvZGU7XG59XG4iLCJpbXBvcnQge2NsYXNzZXN9IGZyb20gJy4uL3V0aWxzJztcblxuZnVuY3Rpb24gdG9BcnJheTxUPih4OiBUIHwgVFtdKTogVFtdIHtcbiAgICByZXR1cm4gQXJyYXkuaXNBcnJheSh4KSA/IHggOiBbeF07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUNsYXNzKFxuICAgIGNsczogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0gfCBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fT4sXG4gICAgcHJvcHNDbHM6IHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9IHwgQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0+IHwgdW5kZWZpbmVkXG4pOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vcm1hbGl6ZWQgPSB0b0FycmF5KGNscykuY29uY2F0KHRvQXJyYXkocHJvcHNDbHMpKTtcbiAgICByZXR1cm4gY2xhc3NlcyguLi5ub3JtYWxpemVkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG9taXRBdHRycyhvbWl0OiBzdHJpbmdbXSwgYXR0cnM6IE1hbGV2aWMuTm9kZUF0dHJzKTogTWFsZXZpYy5Ob2RlQXR0cnM8RWxlbWVudCwgRWxlbWVudD4ge1xuICAgIGNvbnN0IHJlc3VsdDogTWFsZXZpYy5Ob2RlQXR0cnMgPSB7fTtcbiAgICBPYmplY3Qua2V5cyhhdHRycykuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICAgIGlmIChvbWl0LmluZGV4T2Yoa2V5KSA8IDApIHtcbiAgICAgICAgICAgIHJlc3VsdFtrZXldID0gYXR0cnNba2V5XTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiByZXN1bHQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0VsZW1lbnRIaWRkZW4oZWxlbWVudDogSFRNTEVsZW1lbnQpOiBib29sZWFuIHtcbiAgICByZXR1cm4gZWxlbWVudC5vZmZzZXRQYXJlbnQgPT09IG51bGw7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCdXR0b24ocHJvcHM6IE1hbGV2aWMuTm9kZUF0dHJzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygnYnV0dG9uJywgcHJvcHMuY2xhc3MpO1xuICAgIGNvbnN0IGF0dHJzID0gb21pdEF0dHJzKFsnY2xhc3MnXSwgcHJvcHMpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJ1dHRvbiBjbGFzcz17Y2xzfSB7Li4uYXR0cnN9PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJidXR0b25fX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW59XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvYnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBDaGVja0JveChwcm9wczogTWFsZXZpYy5Ob2RlQXR0cnMsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICBjb25zdCBjbHMgPSBtZXJnZUNsYXNzKCdjaGVja2JveCcsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJywgJ2NoZWNrZWQnLCAnb25jaGFuZ2UnXSwgcHJvcHMpO1xuICAgIGNvbnN0IGNoZWNrID0gKGRvbU5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IGRvbU5vZGUuY2hlY2tlZCA9IEJvb2xlYW4ocHJvcHMuY2hlY2tlZCk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8bGFiZWwgY2xhc3M9e2Nsc30gey4uLmF0dHJzfT5cbiAgICAgICAgICAgIDxpbnB1dFxuICAgICAgICAgICAgICAgIGNsYXNzPVwiY2hlY2tib3hfX2lucHV0XCJcbiAgICAgICAgICAgICAgICB0eXBlPVwiY2hlY2tib3hcIlxuICAgICAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmNoZWNrZWR9XG4gICAgICAgICAgICAgICAgb25jaGFuZ2U9e3Byb3BzLm9uY2hhbmdlfVxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtjaGVja31cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNoZWNrYm94X19jaGVja21hcmtcIj48L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNoZWNrYm94X19jb250ZW50XCI+e2NoaWxkcmVufTwvc3Bhbj5cbiAgICAgICAgPC9sYWJlbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZnVuY3Rpb24gQ29udHJvbEdyb3VwKFxuICAgIHByb3BzOiB7Y2xhc3M/OiBzdHJpbmd9LFxuICAgIGNvbnRyb2w6IE1hbGV2aWMuU3BlYyxcbiAgICBkZXNjcmlwdGlvbjogTWFsZXZpYy5TcGVjLFxuKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICB7Y29udHJvbH1cbiAgICAgICAgICAgIHtkZXNjcmlwdGlvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIENvbnRyb2wocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2NvbnRyb2wnLCBwcm9wcy5jbGFzc119ID5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gRGVzY3JpcHRpb24ocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2Rlc2NyaXB0aW9uJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihDb250cm9sR3JvdXAsIHtDb250cm9sLCBEZXNjcmlwdGlvbn0pO1xuIiwiLy8gZXZhbE1hdGggaXMgYSBmdW5jdGlvbiB0aGF0J3MgYWJsZSB0byBldmFsdWF0ZXMgYSBtYXRoZW1hdGljYWwgZXhwcmVzc2lvbiBhbmQgcmV0dXJuIGl0J3Mgb3V0cHV0LlxuLy9cbi8vIEludGVybmFsbHkgaXQgdXNlcyB0aGUgU2h1bnRpbmcgWWFyZCBhbGdvcml0aG0uIEZpcnN0IGl0IHByb2R1Y2VzIGEgcmV2ZXJzZSBwb2xpc2ggbm90YXRpb24oUlBOKSBzdGFjay5cbi8vIEV4YW1wbGU6IDEgKyAyICogMyAtPiBbMSwgMiwgMywgKiwgK10gd2hpY2ggd2l0aCBwYXJlbnRoZXNlcyBtZWFucyAxICgyIDMgKikgK1xuLy9cbi8vIFRoZW4gaXQgZXZhbHVhdGVzIHRoZSBSUE4gc3RhY2sgYW5kIHJldHVybnMgdGhlIG91dHB1dC5cbmV4cG9ydCBmdW5jdGlvbiBldmFsTWF0aChleHByZXNzaW9uOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIC8vIFN0YWNrIHdoZXJlIG9wZXJhdG9ycyAmIG51bWJlcnMgYXJlIHN0b3JlZCBpbiBSUE4uXG4gICAgY29uc3QgcnBuU3RhY2s6IHN0cmluZ1tdID0gW107XG4gICAgLy8gVGhlIHdvcmtpbmcgc3RhY2sgd2hlcmUgbmV3IHRva2VucyBhcmUgcHVzaGVkLlxuICAgIGNvbnN0IHdvcmtpbmdTdGFjazogc3RyaW5nW10gPSBbXTtcblxuICAgIGxldCBsYXN0VG9rZW46IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICAvLyBJdGVyYXRlIG92ZXIgdGhlIGV4cHJlc3Npb24uXG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IGV4cHJlc3Npb24ubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3QgdG9rZW4gPSBleHByZXNzaW9uW2ldO1xuXG4gICAgICAgIC8vIFNraXAgaWYgdGhlIHRva2VuIGlzIGVtcHR5IG9yIGEgd2hpdGVzcGFjZS5cbiAgICAgICAgaWYgKCF0b2tlbiB8fCB0b2tlbiA9PT0gJyAnKSB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIElzIHRoZSB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICBpZiAob3BlcmF0b3JzLmhhcyh0b2tlbikpIHtcbiAgICAgICAgICAgIGNvbnN0IG9wID0gb3BlcmF0b3JzLmdldCh0b2tlbik7XG5cbiAgICAgICAgICAgIC8vIEdvIHRyb3VnaCB0aGUgd29ya2luZ3N0YWNrIGFuZCBkZXRlcm1pbmUgaXQncyBwbGFjZSBpbiB0aGUgd29ya2luZ1N0YWNrXG4gICAgICAgICAgICB3aGlsZSAod29ya2luZ1N0YWNrLmxlbmd0aCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGN1cnJlbnRPcCA9IG9wZXJhdG9ycy5nZXQod29ya2luZ1N0YWNrWzBdKTtcbiAgICAgICAgICAgICAgICBpZiAoIWN1cnJlbnRPcCkge1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICAvLyBJcyB0aGUgY3VycmVudCBvcGVyYXRpb24gZXF1YWwgb3IgbGVzcyB0aGFuIHRoZSBjdXJyZW50IG9wZXJhdGlvbj9cbiAgICAgICAgICAgICAgICAvLyBUaGVuIG1vdmUgdGhhdCBvcGVyYXRpb24gdG8gdGhlIHJwblN0YWNrLlxuICAgICAgICAgICAgICAgIGlmIChvcCEubGVzc09yRXF1YWxUaGFuKGN1cnJlbnRPcCkpIHtcbiAgICAgICAgICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh3b3JraW5nU3RhY2suc2hpZnQoKSEpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIEFkZCB0aGUgb3BlcmF0aW9uIHRvIHRoZSB3b3JraW5nU3RhY2suXG4gICAgICAgICAgICB3b3JraW5nU3RhY2sudW5zaGlmdCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSB3YXMgdGhlIGxhc3QgdG9rZW4gYSBvcGVyYXRvcj9cbiAgICAgICAgfSBlbHNlIGlmICghbGFzdFRva2VuIHx8IG9wZXJhdG9ycy5oYXMobGFzdFRva2VuKSkge1xuICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSBqdXN0IGFwcGVuZCB0aGUgcmVzdWx0IHRvIHRoZSBsYXN0IHRva2VuKGUuZy4gbXVsdGlwbGUgZGlnaXRzIG51bWJlcnMpLlxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcnBuU3RhY2tbcnBuU3RhY2subGVuZ3RoIC0gMV0gKz0gdG9rZW47XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2V0IHRoZSBsYXN0IHRva2VuLlxuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbjtcbiAgICB9XG5cbiAgICAvLyBQdXNoIHRoZSB3b3JraW5nIHN0YWNrIG9uIHRvcCBvZiB0aGUgcnBuU3RhY2suXG4gICAgcnBuU3RhY2sucHVzaCguLi53b3JraW5nU3RhY2spO1xuXG4gICAgLy8gTm93IGV2YWx1YXRlIHRoZSBycG5TdGFjay5cbiAgICBjb25zdCBzdGFjazogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gcnBuU3RhY2subGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHJwblN0YWNrW2ldKTtcbiAgICAgICAgaWYgKG9wKSB7XG4gICAgICAgICAgICAvLyBHZXQgdGhlIGFyZ3VtZW50cyBvZiBmb3IgdGhlIG9wZXJhdGlvbihmaXJzdCB0d28gaW4gdGhlIHN0YWNrKS5cbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSBzdGFjay5zcGxpY2UoMCwgMik7XG4gICAgICAgICAgICAvLyBFeGN1dGUgaXQsIGJlY2F1c2Ugb2YgcmV2ZXJzZSBub3RhdGlvbiB3ZSBmaXJzdCBwYXNzIHNlY29uZCBpdGVtIHRoZW4gdGhlIGZpcnN0IGl0ZW0uXG4gICAgICAgICAgICBzdGFjay5wdXNoKG9wLmV4ZWMoYXJnc1sxXSwgYXJnc1swXSkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgLy8gQWRkIHRoZSBudW1iZXIgdG8gdGhlIHN0YWNrLlxuICAgICAgICAgICAgc3RhY2sudW5zaGlmdChwYXJzZUZsb2F0KHJwblN0YWNrW2ldKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gc3RhY2tbMF07XG59XG5cbi8vIE9wZXJhdG9yIGNsYXNzICBkZWZpbmVzIGEgb3BlcmF0b3IgdGhhdCBjYW4gYmUgcGFyc2VkICYgZXZhbHVhdGVkIGJ5IGV2YWxNYXRoLlxuY2xhc3MgT3BlcmF0b3Ige1xuICAgIHByaXZhdGUgcHJlY2VuZGNlOiBudW1iZXI7XG4gICAgcHJpdmF0ZSBleGVjTWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXI7XG5cbiAgICBjb25zdHJ1Y3RvcihwcmVjZWRlbmNlOiBudW1iZXIsIG1ldGhvZDogKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcikgPT4gbnVtYmVyKSB7XG4gICAgICAgIHRoaXMucHJlY2VuZGNlID0gcHJlY2VkZW5jZTtcbiAgICAgICAgdGhpcy5leGVjTWV0aG9kID0gbWV0aG9kO1xuICAgIH1cblxuICAgIGV4ZWMobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuZXhlY01ldGhvZChsZWZ0LCByaWdodCk7XG4gICAgfVxuXG4gICAgbGVzc09yRXF1YWxUaGFuKG9wOiBPcGVyYXRvcikge1xuICAgICAgICByZXR1cm4gdGhpcy5wcmVjZW5kY2UgPD0gb3AucHJlY2VuZGNlO1xuICAgIH1cbn1cblxuY29uc3Qgb3BlcmF0b3JzOiBSZWFkb25seTxNYXA8c3RyaW5nLCBPcGVyYXRvcj4+ID0gbmV3IE1hcChbXG4gICAgWycrJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCArIHJpZ2h0KV0sXG4gICAgWyctJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAtIHJpZ2h0KV0sXG4gICAgWycqJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAqIHJpZ2h0KV0sXG4gICAgWycvJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAvIHJpZ2h0KV0sXG5dKTtcbiIsImltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZH0gZnJvbSAnLi9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5sZXQgb3ZlcnJpZGU6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcblxubGV0IHF1ZXJ5OiBNZWRpYVF1ZXJ5TGlzdCB8IG51bGwgPSBudWxsO1xuY29uc3Qgb25DaGFuZ2U6ICh7bWF0Y2hlc306IHttYXRjaGVzOiBib29sZWFufSkgPT4gdm9pZCA9ICh7bWF0Y2hlc30pID0+IGxpc3RlbmVycy5mb3JFYWNoKChsaXN0ZW5lcikgPT4gbGlzdGVuZXIobWF0Y2hlcykpO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDwoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3RvcihjYWxsYmFjazogKGlzRGFyazogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICAgIGxpc3RlbmVycy5hZGQoY2FsbGJhY2spO1xuICAgIGlmIChxdWVyeSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIHF1ZXJ5ID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpO1xuICAgIGlmIChpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkKSB7XG4gICAgICAgIC8vIE1lZGlhUXVlcnlMaXN0IGNoYW5nZSBldmVudCBpcyBub3QgY2FuY2VsbGFibGUgYW5kIGRvZXMgbm90IGJ1YmJsZVxuICAgICAgICBxdWVyeS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkuYWRkTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHN0b3BDb2xvclNjaGVtZUNoYW5nZURldGVjdG9yKCk6IHZvaWQge1xuICAgIGlmICghcXVlcnkgfHwgIW9uQ2hhbmdlKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgb25DaGFuZ2UpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIHF1ZXJ5LnJlbW92ZUxpc3RlbmVyKG9uQ2hhbmdlKTtcbiAgICB9XG4gICAgbGlzdGVuZXJzLmNsZWFyKCk7XG4gICAgcXVlcnkgPSBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZW11bGF0ZUNvbG9yU2NoZW1lKGNvbG9yU2NoZW1lOiAnbGlnaHQnIHwgJ2RhcmsnKTogdm9pZCB7XG4gICAgaWYgKF9fVEVTVF9fKSB7XG4gICAgICAgIGNvbnN0IGlzRGFyayA9IGNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgICAgIG92ZXJyaWRlID0gaXNEYXJrO1xuICAgICAgICBsaXN0ZW5lcnMuZm9yRWFjaCgobCkgPT4gbChpc0RhcmspKTtcbiAgICB9XG59XG5cbmV4cG9ydCBjb25zdCBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCA9ICgpOiBib29sZWFuID0+IChfX1RFU1RfXyAmJiB0eXBlb2Ygb3ZlcnJpZGUgPT09ICdib29sZWFuJykgPyBvdmVycmlkZSA6IChxdWVyeSB8fCBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJykpLm1hdGNoZXM7XG4iLCJleHBvcnQgaW50ZXJmYWNlIFRleHRSYW5nZSB7XG4gICAgc3RhcnQ6IG51bWJlcjtcbiAgICBlbmQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHRQb3NpdGlvbk1lc3NhZ2UodGV4dDogc3RyaW5nLCBpbmRleDogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBpZiAoIWlzRmluaXRlKGluZGV4KSkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoYFdyb25nIGNoYXIgaW5kZXggJHtpbmRleH1gKTtcbiAgICB9XG4gICAgbGV0IG1lc3NhZ2UgPSAnJztcbiAgICBsZXQgbGluZSA9IDA7XG4gICAgbGV0IHByZXZMbjogbnVtYmVyO1xuICAgIGxldCBuZXh0TG4gPSAwO1xuICAgIGRvIHtcbiAgICAgICAgbGluZSsrO1xuICAgICAgICBwcmV2TG4gPSBuZXh0TG47XG4gICAgICAgIG5leHRMbiA9IHRleHQuaW5kZXhPZignXFxuJywgcHJldkxuICsgMSk7XG4gICAgfSB3aGlsZSAobmV4dExuID49IDAgJiYgbmV4dExuIDw9IGluZGV4KTtcbiAgICBjb25zdCBjb2x1bW4gPSBpbmRleCAtIHByZXZMbjtcbiAgICBtZXNzYWdlICs9IGBsaW5lICR7bGluZX0sIGNvbHVtbiAke2NvbHVtbn1gO1xuICAgIG1lc3NhZ2UgKz0gJ1xcbic7XG4gICAgaWYgKGluZGV4IDwgdGV4dC5sZW5ndGgpIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyhwcmV2TG4gKyAxLCBuZXh0TG4pO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIG1lc3NhZ2UgKz0gdGV4dC5zdWJzdHJpbmcodGV4dC5sYXN0SW5kZXhPZignXFxuJykgKyAxKTtcbiAgICB9XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBtZXNzYWdlICs9IGAke25ldyBBcnJheShjb2x1bW4pLmpvaW4oJy0nKX1eYDtcbiAgICByZXR1cm4gbWVzc2FnZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHREaWZmSW5kZXgoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IHNob3J0ID0gTWF0aC5taW4oYS5sZW5ndGgsIGIubGVuZ3RoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNob3J0OyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGlmIChhLmxlbmd0aCAhPT0gYi5sZW5ndGgpIHtcbiAgICAgICAgcmV0dXJuIHNob3J0O1xuICAgIH1cbiAgICByZXR1cm4gLTE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUFycmF5KHRleHQ6IHN0cmluZyk6IHN0cmluZ1tdIHtcbiAgICByZXR1cm4gdGV4dC5yZXBsYWNlKC9cXHIvZywgJycpXG4gICAgICAgIC5zcGxpdCgnXFxuJylcbiAgICAgICAgLm1hcCgocykgPT4gcy50cmltKCkpXG4gICAgICAgIC5maWx0ZXIoKHMpID0+IHMpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0QXJyYXkoYXJyOiByZWFkb25seSBzdHJpbmdbXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGFyci5jb25jYXQoJycpLmpvaW4oJ1xcbicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlcyhyZWdleDogUmVnRXhwLCBpbnB1dDogc3RyaW5nLCBncm91cCA9IDApOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgbWF0Y2hlczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaChtW2dyb3VwXSk7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaGVzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlc1dpdGhPZmZzZXRzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4ge1xuICAgIGNvbnN0IG1hdGNoZXM6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaCh7dGV4dDogbVtncm91cF0sIG9mZnNldDogbS5pbmRleCF9KTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRTdHJpbmdTaXplKHZhbHVlOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIHJldHVybiB2YWx1ZS5sZW5ndGggKiAyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0SGFzaENvZGUodGV4dDogc3RyaW5nKTogbnVtYmVyIHtcbiAgICBjb25zdCBsZW4gPSB0ZXh0Lmxlbmd0aDtcbiAgICBsZXQgaGFzaCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBjID0gdGV4dC5jaGFyQ29kZUF0KGkpO1xuICAgICAgICBoYXNoID0gKChoYXNoIDw8IDUpIC0gaGFzaCArIGMpICYgNDI5NDk2NzI5NTtcbiAgICB9XG4gICAgcmV0dXJuIGhhc2g7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVSZWdFeHBTcGVjaWFsQ2hhcnMoaW5wdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGlucHV0LnJlcGxhY2VBbGwoL1tcXF4kLiorP1xcKFxcKVxcW1xcXXt9fFxcLVxcXFxdL2csICdcXFxcJCYnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFBhcmVudGhlc2VzUmFuZ2UoaW5wdXQ6IHN0cmluZywgc2VhcmNoU3RhcnRJbmRleCA9IDApOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICByZXR1cm4gZ2V0T3BlbkNsb3NlUmFuZ2UoaW5wdXQsIHNlYXJjaFN0YXJ0SW5kZXgsICcoJywgJyknLCBbXSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRPcGVuQ2xvc2VSYW5nZShcbiAgICBpbnB1dDogc3RyaW5nLFxuICAgIHNlYXJjaFN0YXJ0SW5kZXg6IG51bWJlcixcbiAgICBvcGVuVG9rZW46IHN0cmluZyxcbiAgICBjbG9zZVRva2VuOiBzdHJpbmcsXG4gICAgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10sXG4pOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICBsZXQgaW5kZXhPZjogKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBudW1iZXI7XG4gICAgaWYgKGV4Y2x1ZGVSYW5nZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIGluZGV4T2YgPSAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IGlucHV0LmluZGV4T2YodG9rZW4sIHBvcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgdG9rZW4sIHBvcywgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuXG4gICAgY29uc3Qge2xlbmd0aH0gPSBpbnB1dDtcbiAgICBsZXQgZGVwdGggPSAwO1xuICAgIGxldCBmaXJzdE9wZW5JbmRleCA9IC0xO1xuICAgIGZvciAobGV0IGkgPSBzZWFyY2hTdGFydEluZGV4OyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZmlyc3RPcGVuSW5kZXggPSBvcGVuSW5kZXg7XG4gICAgICAgICAgICBkZXB0aCsrO1xuICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGNsb3NlSW5kZXggPSBpbmRleE9mKGNsb3NlVG9rZW4sIGkpO1xuICAgICAgICAgICAgaWYgKGNsb3NlSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCB8fCBjbG9zZUluZGV4IDw9IG9wZW5JbmRleCkge1xuICAgICAgICAgICAgICAgIGRlcHRoLS07XG4gICAgICAgICAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7c3RhcnQ6IGZpcnN0T3BlbkluZGV4LCBlbmQ6IGNsb3NlSW5kZXggKyAxfTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgaSA9IGNsb3NlSW5kZXg7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZWFyY2g6IHN0cmluZywgcG9zaXRpb246IG51bWJlciwgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pIHtcbiAgICBjb25zdCBpID0gaW5wdXQuaW5kZXhPZihzZWFyY2gsIHBvc2l0aW9uKTtcbiAgICBjb25zdCBleGNsdXNpb24gPSBleGNsdWRlUmFuZ2VzLmZpbmQoKHIpID0+IGkgPj0gci5zdGFydCAmJiBpIDwgci5lbmQpO1xuICAgIGlmIChleGNsdXNpb24pIHtcbiAgICAgICAgcmV0dXJuIGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQsIHNlYXJjaCwgZXhjbHVzaW9uLmVuZCwgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuICAgIHJldHVybiBpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3BsaXRFeGNsdWRpbmcoaW5wdXQ6IHN0cmluZywgc2VwYXJhdG9yOiBzdHJpbmcsIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBjb21tYUluZGV4ID0gLTE7XG4gICAgbGV0IGN1cnJJbmRleCA9IDA7XG4gICAgd2hpbGUgKChjb21tYUluZGV4ID0gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VwYXJhdG9yLCBjdXJySW5kZXgsIGV4Y2x1ZGVSYW5nZXMpKSA+PSAwKSB7XG4gICAgICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCwgY29tbWFJbmRleCkudHJpbSgpKTtcbiAgICAgICAgY3VyckluZGV4ID0gY29tbWFJbmRleCArIDE7XG4gICAgfVxuICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCkudHJpbSgpKTtcbiAgICByZXR1cm4gcGFydHM7XG59XG4iLCJpbXBvcnQge2V2YWxNYXRofSBmcm9tICcuL21hdGgtZXZhbCc7XG5pbXBvcnQge2lzU3lzdGVtRGFya01vZGVFbmFibGVkfSBmcm9tICcuL21lZGlhLXF1ZXJ5JztcbmltcG9ydCB7Z2V0UGFyZW50aGVzZXNSYW5nZX0gZnJvbSAnLi90ZXh0JztcblxuZXhwb3J0IGludGVyZmFjZSBSR0JBIHtcbiAgICByOiBudW1iZXI7XG4gICAgZzogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbiAgICBhPzogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEhTTEEge1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgbDogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmNvbnN0IGhzbGFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEhTTEE+KCk7XG5jb25zdCByZ2JhUGFyc2VDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBSR0JBPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb2xvcldpdGhDYWNoZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICAkY29sb3IgPSAkY29sb3IudHJpbSgpO1xuICAgIGlmIChyZ2JhUGFyc2VDYWNoZS5oYXMoJGNvbG9yKSkge1xuICAgICAgICByZXR1cm4gcmdiYVBhcnNlQ2FjaGUuZ2V0KCRjb2xvcikhO1xuICAgIH1cbiAgICAvLyBXZSBjYW5ub3QgX3JlYWxseV8gcGFyc2UgYW55IGNvbG9yIHdoaWNoIGhhcyB0aGUgY2FsYygpIGV4cHJlc3Npb24sXG4gICAgLy8gc28gd2UgdHJ5IG91ciBiZXN0IHRvIHJlbW92ZSB0aG9zZSBhbmQgdGhlbiBwYXJzZSB0aGUgdmFsdWUuXG4gICAgaWYgKCRjb2xvci5pbmNsdWRlcygnY2FsYygnKSkge1xuICAgICAgICAkY29sb3IgPSBsb3dlckNhbGNFeHByZXNzaW9uKCRjb2xvcik7XG4gICAgfVxuICAgIGNvbnN0IGNvbG9yID0gcGFyc2UoJGNvbG9yKTtcbiAgICBpZiAoY29sb3IpIHtcbiAgICAgICAgcmdiYVBhcnNlQ2FjaGUuc2V0KCRjb2xvciwgY29sb3IpO1xuICAgICAgICByZXR1cm4gY29sb3I7XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VUb0hTTFdpdGhDYWNoZShjb2xvcjogc3RyaW5nKTogSFNMQSB8IG51bGwge1xuICAgIGlmIChoc2xhUGFyc2VDYWNoZS5oYXMoY29sb3IpKSB7XG4gICAgICAgIHJldHVybiBoc2xhUGFyc2VDYWNoZS5nZXQoY29sb3IpITtcbiAgICB9XG4gICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcik7XG4gICAgaWYgKCFyZ2IpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGNvbnN0IGhzbCA9IHJnYlRvSFNMKHJnYik7XG4gICAgaHNsYVBhcnNlQ2FjaGUuc2V0KGNvbG9yLCBoc2wpO1xuICAgIHJldHVybiBoc2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGVhckNvbG9yQ2FjaGUoKTogdm9pZCB7XG4gICAgaHNsYVBhcnNlQ2FjaGUuY2xlYXIoKTtcbiAgICByZ2JhUGFyc2VDYWNoZS5jbGVhcigpO1xufVxuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9IU0xfYW5kX0hTVlxuZXhwb3J0IGZ1bmN0aW9uIGhzbFRvUkdCKHtoLCBzLCBsLCBhID0gMX06IEhTTEEpOiBSR0JBIHtcbiAgICBpZiAocyA9PT0gMCkge1xuICAgICAgICBjb25zdCBbciwgYiwgZ10gPSBbbCwgbCwgbF0ubWFwKCh4KSA9PiBNYXRoLnJvdW5kKHggKiAyNTUpKTtcbiAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICB9XG5cbiAgICBjb25zdCBjID0gKDEgLSBNYXRoLmFicygyICogbCAtIDEpKSAqIHM7XG4gICAgY29uc3QgeCA9IGMgKiAoMSAtIE1hdGguYWJzKChoIC8gNjApICUgMiAtIDEpKTtcbiAgICBjb25zdCBtID0gbCAtIGMgLyAyO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IChcbiAgICAgICAgaCA8IDYwID8gW2MsIHgsIDBdIDpcbiAgICAgICAgICAgIGggPCAxMjAgPyBbeCwgYywgMF0gOlxuICAgICAgICAgICAgICAgIGggPCAxODAgPyBbMCwgYywgeF0gOlxuICAgICAgICAgICAgICAgICAgICBoIDwgMjQwID8gWzAsIHgsIGNdIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIGggPCAzMDAgPyBbeCwgMCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIFtjLCAwLCB4XVxuICAgICkubWFwKChuKSA9PiBNYXRoLnJvdW5kKChuICsgbSkgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IU0woe3I6IHIyNTUsIGc6IGcyNTUsIGI6IGIyNTUsIGEgPSAxfTogUkdCQSk6IEhTTEEge1xuICAgIGNvbnN0IHIgPSByMjU1IC8gMjU1O1xuICAgIGNvbnN0IGcgPSBnMjU1IC8gMjU1O1xuICAgIGNvbnN0IGIgPSBiMjU1IC8gMjU1O1xuXG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgYyA9IG1heCAtIG1pbjtcblxuICAgIGNvbnN0IGwgPSAobWF4ICsgbWluKSAvIDI7XG5cbiAgICBpZiAoYyA9PT0gMCkge1xuICAgICAgICByZXR1cm4ge2g6IDAsIHM6IDAsIGwsIGF9O1xuICAgIH1cblxuICAgIGxldCBoID0gKFxuICAgICAgICBtYXggPT09IHIgPyAoKChnIC0gYikgLyBjKSAlIDYpIDpcbiAgICAgICAgICAgIG1heCA9PT0gZyA/ICgoYiAtIHIpIC8gYyArIDIpIDpcbiAgICAgICAgICAgICAgICAoKHIgLSBnKSAvIGMgKyA0KVxuICAgICkgKiA2MDtcbiAgICBpZiAoaCA8IDApIHtcbiAgICAgICAgaCArPSAzNjA7XG4gICAgfVxuXG4gICAgY29uc3QgcyA9IGMgLyAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpO1xuXG4gICAgcmV0dXJuIHtoLCBzLCBsLCBhfTtcbn1cblxuZnVuY3Rpb24gdG9GaXhlZChuOiBudW1iZXIsIGRpZ2l0cyA9IDApOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVkID0gbi50b0ZpeGVkKGRpZ2l0cyk7XG4gICAgaWYgKGRpZ2l0cyA9PT0gMCkge1xuICAgICAgICByZXR1cm4gZml4ZWQ7XG4gICAgfVxuICAgIGNvbnN0IGRvdCA9IGZpeGVkLmluZGV4T2YoJy4nKTtcbiAgICBpZiAoZG90ID49IDApIHtcbiAgICAgICAgY29uc3QgemVyb3NNYXRjaCA9IGZpeGVkLm1hdGNoKC8wKyQvKTtcbiAgICAgICAgaWYgKHplcm9zTWF0Y2gpIHtcbiAgICAgICAgICAgIGlmICh6ZXJvc01hdGNoLmluZGV4ID09PSBkb3QgKyAxKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCBkb3QpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCB6ZXJvc01hdGNoLmluZGV4KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZml4ZWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZ2JUb1N0cmluZyhyZ2I6IFJHQkEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtyLCBnLCBiLCBhfSA9IHJnYjtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgcmdiYSgke3RvRml4ZWQocil9LCAke3RvRml4ZWQoZyl9LCAke3RvRml4ZWQoYil9LCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgcmdiKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0pYDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvSGV4U3RyaW5nKHtyLCBnLCBiLCBhfTogUkdCQSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAjJHsoYSAhPSBudWxsICYmIGEgPCAxID8gW3IsIGcsIGIsIE1hdGgucm91bmQoYSAqIDI1NSldIDogW3IsIGcsIGJdKS5tYXAoKHgpID0+IHtcbiAgICAgICAgcmV0dXJuIGAke3ggPCAxNiA/ICcwJyA6ICcnfSR7eC50b1N0cmluZygxNil9YDtcbiAgICB9KS5qb2luKCcnKX1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9TdHJpbmcoaHNsOiBIU0xBKTogc3RyaW5nIHtcbiAgICBjb25zdCB7aCwgcywgbCwgYX0gPSBoc2w7XG4gICAgaWYgKGEgIT0gbnVsbCAmJiBhIDwgMSkge1xuICAgICAgICByZXR1cm4gYGhzbGEoJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lLCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgaHNsKCR7dG9GaXhlZChoKX0sICR7dG9GaXhlZChzICogMTAwKX0lLCAke3RvRml4ZWQobCAqIDEwMCl9JSlgO1xufVxuXG5jb25zdCByZ2JNYXRjaCA9IC9ecmdiYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoc2xNYXRjaCA9IC9eaHNsYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoZXhNYXRjaCA9IC9eI1swLTlhLWZdKyQvaTtcblxuY29uc3Qgc3VwcG9ydGVkQ29sb3JGdW5jcyA9IFtcbiAgICAnY29sb3InLFxuICAgICdjb2xvci1taXgnLFxuICAgICdod2InLFxuICAgICdsYWInLFxuICAgICdsY2gnLFxuICAgICdva2xhYicsXG4gICAgJ29rbGNoJyxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBjID0gJGNvbG9yLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChjLmluY2x1ZGVzKCcoZnJvbSAnKSkge1xuICAgICAgICBpZiAoYy5pbmRleE9mKCcoZnJvbScpICE9PSBjLmxhc3RJbmRleE9mKCcoZnJvbScpKSB7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChyZ2JNYXRjaCkpIHtcbiAgICAgICAgaWYgKGMuc3RhcnRzV2l0aCgncmdiKCMnKSB8fCBjLnN0YXJ0c1dpdGgoJ3JnYmEoIycpKSB7XG4gICAgICAgICAgICBpZiAoYy5sYXN0SW5kZXhPZigncmdiJykgPiAwKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcGFyc2VSR0IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMubWF0Y2goaHNsTWF0Y2gpKSB7XG4gICAgICAgIHJldHVybiBwYXJzZUhTTChjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoZXhNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSGV4KGMpO1xuICAgIH1cblxuICAgIGlmIChrbm93bkNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldENvbG9yQnlOYW1lKGMpO1xuICAgIH1cblxuICAgIGlmIChzeXN0ZW1Db2xvcnMuaGFzKGMpKSB7XG4gICAgICAgIHJldHVybiBnZXRTeXN0ZW1Db2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYyA9PT0gJ3RyYW5zcGFyZW50Jykge1xuICAgICAgICByZXR1cm4ge3I6IDAsIGc6IDAsIGI6IDAsIGE6IDB9O1xuICAgIH1cblxuICAgIGlmIChcbiAgICAgICAgYy5lbmRzV2l0aCgnKScpICYmXG4gICAgICAgIHN1cHBvcnRlZENvbG9yRnVuY3Muc29tZShcbiAgICAgICAgICAgIChmbikgPT4gYy5zdGFydHNXaXRoKGZuKSAmJiBjW2ZuLmxlbmd0aF0gPT09ICcoJyAmJiBjLmxhc3RJbmRleE9mKGZuKSA9PT0gMFxuICAgICAgICApXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLnN0YXJ0c1dpdGgoJ2xpZ2h0LWRhcmsoJykgJiYgYy5lbmRzV2l0aCgnKScpKSB7XG4gICAgICAgIC8vIGxpZ2h0LWRhcmsoW2NvbG9yKCldLCBbY29sb3IoKV0pXG4gICAgICAgIGNvbnN0IG1hdGNoID0gYy5tYXRjaCgvXmxpZ2h0LWRhcmtcXChcXHMqKFthLXpdKyhcXCguKlxcKSk/KSxcXHMqKFthLXpdKyhcXCguKlxcKSk/KVxccypcXCkkLyk7XG4gICAgICAgIGlmIChtYXRjaCkge1xuICAgICAgICAgICAgY29uc3Qgc2NoZW1lQ29sb3IgPSBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCgpID8gbWF0Y2hbM10gOiBtYXRjaFsxXTtcbiAgICAgICAgICAgIHJldHVybiBwYXJzZShzY2hlbWVDb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0TnVtYmVycygkY29sb3I6IHN0cmluZykge1xuICAgIGNvbnN0IG51bWJlcnM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IHByZXZQb3MgPSAwO1xuICAgIGxldCBpc01pbmluZyA9IGZhbHNlO1xuICAgIC8vIEdldCB0aGUgZmlyc3QgYChgLlxuICAgIGNvbnN0IHN0YXJ0SW5kZXggPSAkY29sb3IuaW5kZXhPZignKCcpO1xuICAgICRjb2xvciA9ICRjb2xvci5zdWJzdHJpbmcoc3RhcnRJbmRleCArIDEsICRjb2xvci5sZW5ndGggLSAxKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8ICRjb2xvci5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBjID0gJGNvbG9yW2ldO1xuICAgICAgICAvLyBDaGVjayBpZiBgY2AgaXMgYSBkaWdpdC5cbiAgICAgICAgaWYgKGMgPj0gJzAnICYmIGMgPD0gJzknIHx8IGMgPT09ICcuJyB8fCBjID09PSAnKycgfHwgYyA9PT0gJy0nKSB7XG4gICAgICAgICAgICAvLyBFbmFibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSB0cnVlO1xuICAgICAgICB9IGVsc2UgaWYgKGlzTWluaW5nICYmIChjID09PSAnICcgfHwgYyA9PT0gJywnIHx8IGMgPT09ICcvJykpIHtcbiAgICAgICAgICAgIC8vIGlzTWluaW5nIGlzIHRydWUgYW5kIHdlIGdvdCBhIHRlcm1pbmF0aW5nXG4gICAgICAgICAgICAvLyBjaGFyYWN0ZXIuIFNvIHdlIGNhbiBwdXNoIHRoZSBjdXJyZW50IG51bWJlclxuICAgICAgICAgICAgLy8gaW50byB0aGUgYXJyYXkuXG4gICAgICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCBpKSk7XG4gICAgICAgICAgICAvLyBEaXNhYmxlIHRoZSBtaW5pbmcgZmxhZy5cbiAgICAgICAgICAgIGlzTWluaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAvLyBFbnN1cmUgdGhlIHByZXZQb3MgaXMgY29ycmVjdC5cbiAgICAgICAgICAgIHByZXZQb3MgPSBpICsgMTtcbiAgICAgICAgfSBlbHNlIGlmICghaXNNaW5pbmcpIHtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9XG4gICAgfVxuICAgIC8vIFB1c2ggdGhlIGxhc3QgbnVtYmVyLlxuICAgIGlmIChpc01pbmluZykge1xuICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCAkY29sb3IubGVuZ3RoKSk7XG4gICAgfVxuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzRnJvbVN0cmluZyhzdHI6IHN0cmluZywgcmFuZ2U6IG51bWJlcltdLCB1bml0czoge1t1bml0OiBzdHJpbmddOiBudW1iZXJ9KSB7XG4gICAgY29uc3QgcmF3ID0gZ2V0TnVtYmVycyhzdHIpO1xuICAgIGNvbnN0IHVuaXRzTGlzdCA9IE9iamVjdC5lbnRyaWVzKHVuaXRzKTtcbiAgICBjb25zdCBudW1iZXJzID0gcmF3Lm1hcCgocikgPT4gci50cmltKCkpLm1hcCgociwgaSkgPT4ge1xuICAgICAgICBsZXQgbjogbnVtYmVyO1xuICAgICAgICBjb25zdCB1bml0ID0gdW5pdHNMaXN0LmZpbmQoKFt1XSkgPT4gci5lbmRzV2l0aCh1KSk7XG4gICAgICAgIGlmICh1bml0KSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyLnN1YnN0cmluZygwLCByLmxlbmd0aCAtIHVuaXRbMF0ubGVuZ3RoKSkgLyB1bml0WzFdICogcmFuZ2VbaV07XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAocmFuZ2VbaV0gPiAxKSB7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5yb3VuZChuKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbjtcbiAgICB9KTtcbiAgICByZXR1cm4gbnVtYmVycztcbn1cblxuY29uc3QgcmdiUmFuZ2UgPSBbMjU1LCAyNTUsIDI1NSwgMV07XG5jb25zdCByZ2JVbml0cyA9IHsnJSc6IDEwMH07XG5cbmZ1bmN0aW9uIHBhcnNlUkdCKCRyZ2I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBbciwgZywgYiwgYSA9IDFdID0gZ2V0TnVtYmVyc0Zyb21TdHJpbmcoJHJnYiwgcmdiUmFuZ2UsIHJnYlVuaXRzKTtcbiAgICBpZiAociA9PSBudWxsIHx8IGcgPT0gbnVsbCB8fCBiID09IG51bGwgfHwgYSA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xufVxuXG5jb25zdCBoc2xSYW5nZSA9IFszNjAsIDEsIDEsIDFdO1xuY29uc3QgaHNsVW5pdHMgPSB7JyUnOiAxMDAsICdkZWcnOiAzNjAsICdyYWQnOiAyICogTWF0aC5QSSwgJ3R1cm4nOiAxfTtcblxuZnVuY3Rpb24gcGFyc2VIU0woJGhzbDogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtoLCBzLCBsLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkaHNsLCBoc2xSYW5nZSwgaHNsVW5pdHMpO1xuICAgIGlmIChoID09IG51bGwgfHwgcyA9PSBudWxsIHx8IGwgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBoc2xUb1JHQih7aCwgcywgbCwgYX0pO1xufVxuXG5mdW5jdGlvbiBwYXJzZUhleCgkaGV4OiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgaCA9ICRoZXguc3Vic3RyaW5nKDEpO1xuICAgIHN3aXRjaCAoaC5sZW5ndGgpIHtcbiAgICAgICAgY2FzZSAzOlxuICAgICAgICBjYXNlIDQ6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAxLCAyXS5tYXAoKGkpID0+IHBhcnNlSW50KGAke2hbaV19JHtoW2ldfWAsIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDMgPyAxIDogKHBhcnNlSW50KGAke2hbM119JHtoWzNdfWAsIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgICAgIGNhc2UgNjpcbiAgICAgICAgY2FzZSA4OiB7XG4gICAgICAgICAgICBjb25zdCBbciwgZywgYl0gPSBbMCwgMiwgNF0ubWFwKChpKSA9PiBwYXJzZUludChoLnN1YnN0cmluZyhpLCBpICsgMiksIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDYgPyAxIDogKHBhcnNlSW50KGguc3Vic3RyaW5nKDYsIDgpLCAxNikgLyAyNTUpO1xuICAgICAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0Q29sb3JCeU5hbWUoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0ga25vd25Db2xvcnMuZ2V0KCRjb2xvcikhO1xuICAgIHJldHVybiB7XG4gICAgICAgIHI6IChuID4+IDE2KSAmIDI1NSxcbiAgICAgICAgZzogKG4gPj4gOCkgJiAyNTUsXG4gICAgICAgIGI6IChuID4+IDApICYgMjU1LFxuICAgICAgICBhOiAxLFxuICAgIH07XG59XG5cbmZ1bmN0aW9uIGdldFN5c3RlbUNvbG9yKCRjb2xvcjogc3RyaW5nKTogUkdCQSB7XG4gICAgY29uc3QgbiA9IHN5c3RlbUNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuLy8gbG93ZXJDYWxjRXhwcmVzc2lvbiBpcyBhIGhlbHBlciBmdW5jdGlvbiB0aGF0IHRyaWVzIHRvIHJlbW92ZSBgY2FsYyguLi4pYFxuLy8gZXhwcmVzc2lvbnMgZnJvbSB0aGUgZ2l2ZW4gc3RyaW5nLiBJdCBjYW4gb25seSBsb3dlciBleHByZXNzaW9ucyB0byBhIGNlcnRhaW5cbi8vIGRlZ3JlZSBzbyB3ZSBjYW4ga2VlcCB0aGlzIGZ1bmN0aW9uIGVhc3kgYW5kIHNpbXBsZSB0byB1bmRlcnN0YW5kLlxuZXhwb3J0IGZ1bmN0aW9uIGxvd2VyQ2FsY0V4cHJlc3Npb24oY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgLy8gc2VhcmNoSW5kZXggd2lsbCBiZSB1c2VkIGFzIHNlYXJjaEluZGV4IGFuZCBhcyBhIFwiY3Vyc29yXCIgd2l0aGluXG4gICAgLy8gdGhlIGNhbGMoLi4uKSBleHByZXNzaW9uLlxuICAgIGxldCBzZWFyY2hJbmRleCA9IDA7XG5cbiAgICAvLyBSZXBsYWNlIHRoZSBjb250ZW50IGJldHdlZW4gdHdvIGluZGljZXMuXG4gICAgY29uc3QgcmVwbGFjZUJldHdlZW5JbmRpY2VzID0gKHN0YXJ0OiBudW1iZXIsIGVuZDogbnVtYmVyLCByZXBsYWNlbWVudDogc3RyaW5nKSA9PiB7XG4gICAgICAgIGNvbG9yID0gY29sb3Iuc3Vic3RyaW5nKDAsIHN0YXJ0KSArIHJlcGxhY2VtZW50ICsgY29sb3Iuc3Vic3RyaW5nKGVuZCk7XG4gICAgfTtcblxuICAgIC8vIFJ1biB0aGlzIGNvZGUgdW50aWwgaXQgZG9lc24ndCBmaW5kIGFueSBgY2FsYyguLi4pYC5cbiAgICB3aGlsZSAoKHNlYXJjaEluZGV4ID0gY29sb3IuaW5kZXhPZignY2FsYygnKSkgIT09IC0xKSB7XG4gICAgICAgIC8vIEdldCB0aGUgcGFyZW50aGVzZXMgcmFuZ2VzIG9mIGBjYWxjKC4uLilgLlxuICAgICAgICBjb25zdCByYW5nZSA9IGdldFBhcmVudGhlc2VzUmFuZ2UoY29sb3IsIHNlYXJjaEluZGV4KTtcbiAgICAgICAgaWYgKCFyYW5nZSkge1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBHZXQgdGhlIGNvbnRlbnQgYmV0d2VlbiB0aGUgcGFyZW50aGVzZXMuXG4gICAgICAgIGxldCBzbGljZSA9IGNvbG9yLnNsaWNlKHJhbmdlLnN0YXJ0ICsgMSwgcmFuZ2UuZW5kIC0gMSk7XG4gICAgICAgIC8vIERvZXMgdGhlIGNvbnRlbnQgaW5jbHVkZSBhIHBlcmNlbnRhZ2U/XG4gICAgICAgIGNvbnN0IGluY2x1ZGVzUGVyY2VudGFnZSA9IHNsaWNlLmluY2x1ZGVzKCclJyk7XG4gICAgICAgIC8vIFJlbW92ZSBhbGwgcGVyY2VudGFnZXMuXG4gICAgICAgIHNsaWNlID0gc2xpY2Uuc3BsaXQoJyUnKS5qb2luKCcnKTtcblxuICAgICAgICAvLyBQYXNzIHRoZSBjb250ZW50IHRvIHRoZSBldmFsTWF0aCBsaWJyYXJ5IGFuZCByb3VuZCBpdHMgb3V0cHV0LlxuICAgICAgICBjb25zdCBvdXRwdXQgPSBNYXRoLnJvdW5kKGV2YWxNYXRoKHNsaWNlKSk7XG5cbiAgICAgICAgLy8gUmVwbGFjZSBgY2FsYyguLi4pYCB3aXRoIHRoZSByZXN1bHQuXG4gICAgICAgIHJlcGxhY2VCZXR3ZWVuSW5kaWNlcyhyYW5nZS5zdGFydCAtIDQsIHJhbmdlLmVuZCwgb3V0cHV0ICsgKGluY2x1ZGVzUGVyY2VudGFnZSA/ICclJyA6ICcnKSk7XG4gICAgfVxuICAgIHJldHVybiBjb2xvcjtcbn1cblxuY29uc3Qga25vd25Db2xvcnM6IE1hcDxzdHJpbmcsIG51bWJlcj4gPSBuZXcgTWFwKE9iamVjdC5lbnRyaWVzKHtcbiAgICBhbGljZWJsdWU6IDB4ZjBmOGZmLFxuICAgIGFudGlxdWV3aGl0ZTogMHhmYWViZDcsXG4gICAgYXF1YTogMHgwMGZmZmYsXG4gICAgYXF1YW1hcmluZTogMHg3ZmZmZDQsXG4gICAgYXp1cmU6IDB4ZjBmZmZmLFxuICAgIGJlaWdlOiAweGY1ZjVkYyxcbiAgICBiaXNxdWU6IDB4ZmZlNGM0LFxuICAgIGJsYWNrOiAweDAwMDAwMCxcbiAgICBibGFuY2hlZGFsbW9uZDogMHhmZmViY2QsXG4gICAgYmx1ZTogMHgwMDAwZmYsXG4gICAgYmx1ZXZpb2xldDogMHg4YTJiZTIsXG4gICAgYnJvd246IDB4YTUyYTJhLFxuICAgIGJ1cmx5d29vZDogMHhkZWI4ODcsXG4gICAgY2FkZXRibHVlOiAweDVmOWVhMCxcbiAgICBjaGFydHJldXNlOiAweDdmZmYwMCxcbiAgICBjaG9jb2xhdGU6IDB4ZDI2OTFlLFxuICAgIGNvcmFsOiAweGZmN2Y1MCxcbiAgICBjb3JuZmxvd2VyYmx1ZTogMHg2NDk1ZWQsXG4gICAgY29ybnNpbGs6IDB4ZmZmOGRjLFxuICAgIGNyaW1zb246IDB4ZGMxNDNjLFxuICAgIGN5YW46IDB4MDBmZmZmLFxuICAgIGRhcmtibHVlOiAweDAwMDA4YixcbiAgICBkYXJrY3lhbjogMHgwMDhiOGIsXG4gICAgZGFya2dvbGRlbnJvZDogMHhiODg2MGIsXG4gICAgZGFya2dyYXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmV5OiAweGE5YTlhOSxcbiAgICBkYXJrZ3JlZW46IDB4MDA2NDAwLFxuICAgIGRhcmtraGFraTogMHhiZGI3NmIsXG4gICAgZGFya21hZ2VudGE6IDB4OGIwMDhiLFxuICAgIGRhcmtvbGl2ZWdyZWVuOiAweDU1NmIyZixcbiAgICBkYXJrb3JhbmdlOiAweGZmOGMwMCxcbiAgICBkYXJrb3JjaGlkOiAweDk5MzJjYyxcbiAgICBkYXJrcmVkOiAweDhiMDAwMCxcbiAgICBkYXJrc2FsbW9uOiAweGU5OTY3YSxcbiAgICBkYXJrc2VhZ3JlZW46IDB4OGZiYzhmLFxuICAgIGRhcmtzbGF0ZWJsdWU6IDB4NDgzZDhiLFxuICAgIGRhcmtzbGF0ZWdyYXk6IDB4MmY0ZjRmLFxuICAgIGRhcmtzbGF0ZWdyZXk6IDB4MmY0ZjRmLFxuICAgIGRhcmt0dXJxdW9pc2U6IDB4MDBjZWQxLFxuICAgIGRhcmt2aW9sZXQ6IDB4OTQwMGQzLFxuICAgIGRlZXBwaW5rOiAweGZmMTQ5MyxcbiAgICBkZWVwc2t5Ymx1ZTogMHgwMGJmZmYsXG4gICAgZGltZ3JheTogMHg2OTY5NjksXG4gICAgZGltZ3JleTogMHg2OTY5NjksXG4gICAgZG9kZ2VyYmx1ZTogMHgxZTkwZmYsXG4gICAgZmlyZWJyaWNrOiAweGIyMjIyMixcbiAgICBmbG9yYWx3aGl0ZTogMHhmZmZhZjAsXG4gICAgZm9yZXN0Z3JlZW46IDB4MjI4YjIyLFxuICAgIGZ1Y2hzaWE6IDB4ZmYwMGZmLFxuICAgIGdhaW5zYm9ybzogMHhkY2RjZGMsXG4gICAgZ2hvc3R3aGl0ZTogMHhmOGY4ZmYsXG4gICAgZ29sZDogMHhmZmQ3MDAsXG4gICAgZ29sZGVucm9kOiAweGRhYTUyMCxcbiAgICBncmF5OiAweDgwODA4MCxcbiAgICBncmV5OiAweDgwODA4MCxcbiAgICBncmVlbjogMHgwMDgwMDAsXG4gICAgZ3JlZW55ZWxsb3c6IDB4YWRmZjJmLFxuICAgIGhvbmV5ZGV3OiAweGYwZmZmMCxcbiAgICBob3RwaW5rOiAweGZmNjliNCxcbiAgICBpbmRpYW5yZWQ6IDB4Y2Q1YzVjLFxuICAgIGluZGlnbzogMHg0YjAwODIsXG4gICAgaXZvcnk6IDB4ZmZmZmYwLFxuICAgIGtoYWtpOiAweGYwZTY4YyxcbiAgICBsYXZlbmRlcjogMHhlNmU2ZmEsXG4gICAgbGF2ZW5kZXJibHVzaDogMHhmZmYwZjUsXG4gICAgbGF3bmdyZWVuOiAweDdjZmMwMCxcbiAgICBsZW1vbmNoaWZmb246IDB4ZmZmYWNkLFxuICAgIGxpZ2h0Ymx1ZTogMHhhZGQ4ZTYsXG4gICAgbGlnaHRjb3JhbDogMHhmMDgwODAsXG4gICAgbGlnaHRjeWFuOiAweGUwZmZmZixcbiAgICBsaWdodGdvbGRlbnJvZHllbGxvdzogMHhmYWZhZDIsXG4gICAgbGlnaHRncmF5OiAweGQzZDNkMyxcbiAgICBsaWdodGdyZXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JlZW46IDB4OTBlZTkwLFxuICAgIGxpZ2h0cGluazogMHhmZmI2YzEsXG4gICAgbGlnaHRzYWxtb246IDB4ZmZhMDdhLFxuICAgIGxpZ2h0c2VhZ3JlZW46IDB4MjBiMmFhLFxuICAgIGxpZ2h0c2t5Ymx1ZTogMHg4N2NlZmEsXG4gICAgbGlnaHRzbGF0ZWdyYXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c2xhdGVncmV5OiAweDc3ODg5OSxcbiAgICBsaWdodHN0ZWVsYmx1ZTogMHhiMGM0ZGUsXG4gICAgbGlnaHR5ZWxsb3c6IDB4ZmZmZmUwLFxuICAgIGxpbWU6IDB4MDBmZjAwLFxuICAgIGxpbWVncmVlbjogMHgzMmNkMzIsXG4gICAgbGluZW46IDB4ZmFmMGU2LFxuICAgIG1hZ2VudGE6IDB4ZmYwMGZmLFxuICAgIG1hcm9vbjogMHg4MDAwMDAsXG4gICAgbWVkaXVtYXF1YW1hcmluZTogMHg2NmNkYWEsXG4gICAgbWVkaXVtYmx1ZTogMHgwMDAwY2QsXG4gICAgbWVkaXVtb3JjaGlkOiAweGJhNTVkMyxcbiAgICBtZWRpdW1wdXJwbGU6IDB4OTM3MGRiLFxuICAgIG1lZGl1bXNlYWdyZWVuOiAweDNjYjM3MSxcbiAgICBtZWRpdW1zbGF0ZWJsdWU6IDB4N2I2OGVlLFxuICAgIG1lZGl1bXNwcmluZ2dyZWVuOiAweDAwZmE5YSxcbiAgICBtZWRpdW10dXJxdW9pc2U6IDB4NDhkMWNjLFxuICAgIG1lZGl1bXZpb2xldHJlZDogMHhjNzE1ODUsXG4gICAgbWlkbmlnaHRibHVlOiAweDE5MTk3MCxcbiAgICBtaW50Y3JlYW06IDB4ZjVmZmZhLFxuICAgIG1pc3R5cm9zZTogMHhmZmU0ZTEsXG4gICAgbW9jY2FzaW46IDB4ZmZlNGI1LFxuICAgIG5hdmFqb3doaXRlOiAweGZmZGVhZCxcbiAgICBuYXZ5OiAweDAwMDA4MCxcbiAgICBvbGRsYWNlOiAweGZkZjVlNixcbiAgICBvbGl2ZTogMHg4MDgwMDAsXG4gICAgb2xpdmVkcmFiOiAweDZiOGUyMyxcbiAgICBvcmFuZ2U6IDB4ZmZhNTAwLFxuICAgIG9yYW5nZXJlZDogMHhmZjQ1MDAsXG4gICAgb3JjaGlkOiAweGRhNzBkNixcbiAgICBwYWxlZ29sZGVucm9kOiAweGVlZThhYSxcbiAgICBwYWxlZ3JlZW46IDB4OThmYjk4LFxuICAgIHBhbGV0dXJxdW9pc2U6IDB4YWZlZWVlLFxuICAgIHBhbGV2aW9sZXRyZWQ6IDB4ZGI3MDkzLFxuICAgIHBhcGF5YXdoaXA6IDB4ZmZlZmQ1LFxuICAgIHBlYWNocHVmZjogMHhmZmRhYjksXG4gICAgcGVydTogMHhjZDg1M2YsXG4gICAgcGluazogMHhmZmMwY2IsXG4gICAgcGx1bTogMHhkZGEwZGQsXG4gICAgcG93ZGVyYmx1ZTogMHhiMGUwZTYsXG4gICAgcHVycGxlOiAweDgwMDA4MCxcbiAgICByZWJlY2NhcHVycGxlOiAweDY2MzM5OSxcbiAgICByZWQ6IDB4ZmYwMDAwLFxuICAgIHJvc3licm93bjogMHhiYzhmOGYsXG4gICAgcm95YWxibHVlOiAweDQxNjllMSxcbiAgICBzYWRkbGVicm93bjogMHg4YjQ1MTMsXG4gICAgc2FsbW9uOiAweGZhODA3MixcbiAgICBzYW5keWJyb3duOiAweGY0YTQ2MCxcbiAgICBzZWFncmVlbjogMHgyZThiNTcsXG4gICAgc2Vhc2hlbGw6IDB4ZmZmNWVlLFxuICAgIHNpZW5uYTogMHhhMDUyMmQsXG4gICAgc2lsdmVyOiAweGMwYzBjMCxcbiAgICBza3libHVlOiAweDg3Y2VlYixcbiAgICBzbGF0ZWJsdWU6IDB4NmE1YWNkLFxuICAgIHNsYXRlZ3JheTogMHg3MDgwOTAsXG4gICAgc2xhdGVncmV5OiAweDcwODA5MCxcbiAgICBzbm93OiAweGZmZmFmYSxcbiAgICBzcHJpbmdncmVlbjogMHgwMGZmN2YsXG4gICAgc3RlZWxibHVlOiAweDQ2ODJiNCxcbiAgICB0YW46IDB4ZDJiNDhjLFxuICAgIHRlYWw6IDB4MDA4MDgwLFxuICAgIHRoaXN0bGU6IDB4ZDhiZmQ4LFxuICAgIHRvbWF0bzogMHhmZjYzNDcsXG4gICAgdHVycXVvaXNlOiAweDQwZTBkMCxcbiAgICB2aW9sZXQ6IDB4ZWU4MmVlLFxuICAgIHdoZWF0OiAweGY1ZGViMyxcbiAgICB3aGl0ZTogMHhmZmZmZmYsXG4gICAgd2hpdGVzbW9rZTogMHhmNWY1ZjUsXG4gICAgeWVsbG93OiAweGZmZmYwMCxcbiAgICB5ZWxsb3dncmVlbjogMHg5YWNkMzIsXG59KSk7XG5cbmNvbnN0IHN5c3RlbUNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIEFjdGl2ZUJvcmRlcjogMHgzYjk5ZmMsXG4gICAgQWN0aXZlQ2FwdGlvbjogMHgwMDAwMDAsXG4gICAgQXBwV29ya3NwYWNlOiAweGFhYWFhYSxcbiAgICBCYWNrZ3JvdW5kOiAweDYzNjNjZSxcbiAgICBCdXR0b25GYWNlOiAweGZmZmZmZixcbiAgICBCdXR0b25IaWdobGlnaHQ6IDB4ZTllOWU5LFxuICAgIEJ1dHRvblNoYWRvdzogMHg5ZmEwOWYsXG4gICAgQnV0dG9uVGV4dDogMHgwMDAwMDAsXG4gICAgQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEdyYXlUZXh0OiAweDdmN2Y3ZixcbiAgICBIaWdobGlnaHQ6IDB4YjJkN2ZmLFxuICAgIEhpZ2hsaWdodFRleHQ6IDB4MDAwMDAwLFxuICAgIEluYWN0aXZlQm9yZGVyOiAweGZmZmZmZixcbiAgICBJbmFjdGl2ZUNhcHRpb246IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEluZm9CYWNrZ3JvdW5kOiAweGZiZmNjNSxcbiAgICBJbmZvVGV4dDogMHgwMDAwMDAsXG4gICAgTWVudTogMHhmNmY2ZjYsXG4gICAgTWVudVRleHQ6IDB4ZmZmZmZmLFxuICAgIFNjcm9sbGJhcjogMHhhYWFhYWEsXG4gICAgVGhyZWVERGFya1NoYWRvdzogMHgwMDAwMDAsXG4gICAgVGhyZWVERmFjZTogMHhjMGMwYzAsXG4gICAgVGhyZWVESGlnaGxpZ2h0OiAweGZmZmZmZixcbiAgICBUaHJlZURMaWdodFNoYWRvdzogMHhmZmZmZmYsXG4gICAgVGhyZWVEU2hhZG93OiAweDAwMDAwMCxcbiAgICBXaW5kb3c6IDB4ZWNlY2VjLFxuICAgIFdpbmRvd0ZyYW1lOiAweGFhYWFhYSxcbiAgICBXaW5kb3dUZXh0OiAweDAwMDAwMCxcbiAgICAnLXdlYmtpdC1mb2N1cy1yaW5nLWNvbG9yJzogMHhlNTk3MDAsXG59KS5tYXAoKFtrZXksIHZhbHVlXSkgPT4gW2tleS50b0xvd2VyQ2FzZSgpLCB2YWx1ZV0gYXMgW3N0cmluZywgbnVtYmVyXSkpO1xuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9SZWxhdGl2ZV9sdW1pbmFuY2VcbmV4cG9ydCBmdW5jdGlvbiBnZXRTUkdCTGlnaHRuZXNzKHI6IG51bWJlciwgZzogbnVtYmVyLCBiOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoMC4yMTI2ICogciArIDAuNzE1MiAqIGcgKyAwLjA3MjIgKiBiKSAvIDI1NTtcbn1cblxubGV0IGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG5sZXQgY29udGV4dDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuXG5mdW5jdGlvbiBkb21QYXJzZUNvbG9yKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICAgIGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgICAgICBjYW52YXMud2lkdGggPSAxO1xuICAgICAgICBjYW52YXMuaGVpZ2h0ID0gMTtcbiAgICAgICAgY29udGV4dCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcsIHt3aWxsUmVhZEZyZXF1ZW50bHk6IHRydWV9KSE7XG4gICAgfVxuICAgIGNvbnRleHQuZmlsbFN0eWxlID0gJGNvbG9yO1xuICAgIGNvbnRleHQuZmlsbFJlY3QoMCwgMCwgMSwgMSk7XG4gICAgY29uc3QgZCA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIDEsIDEpLmRhdGE7XG4gICAgY29uc3QgY29sb3IgPSBgcmdiYSgke2RbMF19LCAke2RbMV19LCAke2RbMl19LCAkeyhkWzNdIC8gMjU1KS50b0ZpeGVkKDIpfSlgO1xuICAgIHJldHVybiBwYXJzZVJHQihjb2xvcik7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgVGV4dEJveFByb3BzIGV4dGVuZHMgTWFsZXZpYy5Ob2RlQXR0cnMge1xuICAgIHR5cGU/OiAndGV4dCcgfCAndGltZSc7XG4gICAgb25pbnB1dD86IChlOiBFdmVudCAmIHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiB2b2lkO1xuICAgIG9uY2hhbmdlPzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRleHRCb3gocHJvcHM6IFRleHRCb3hQcm9wcykge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ3RleHRib3gnLCBwcm9wcy5jbGFzcyk7XG4gICAgY29uc3QgYXR0cnMgPSBvbWl0QXR0cnMoWydjbGFzcycsICd0eXBlJ10sIHByb3BzKTtcbiAgICBjb25zdCB0eXBlID0gcHJvcHMudHlwZSB8fCAndGV4dCc7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8aW5wdXQgY2xhc3M9e2Nsc30gdHlwZT17dHlwZX0gc3BlbGxjaGVjaz1cImZhbHNlXCIgey4uLmF0dHJzfSAvPlxuICAgICk7XG59XG4iLCJleHBvcnQgdHlwZSBNYXRyaXg1eDUgPSBbXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdXG5dO1xuXG5leHBvcnQgdHlwZSBNYXRyaXg1eDEgPSBbXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeCA9IE1hdHJpeDV4NSB8IE1hdHJpeDV4MTtcblxuZXhwb3J0IGZ1bmN0aW9uIHNjYWxlKHg6IG51bWJlciwgaW5Mb3c6IG51bWJlciwgaW5IaWdoOiBudW1iZXIsIG91dExvdzogbnVtYmVyLCBvdXRIaWdoOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoeCAtIGluTG93KSAqIChvdXRIaWdoIC0gb3V0TG93KSAvIChpbkhpZ2ggLSBpbkxvdykgKyBvdXRMb3c7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFtcCh4OiBudW1iZXIsIG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWluKG1heCwgTWF0aC5tYXgobWluLCB4KSk7XG59XG5cbi8vIE5vdGU6IHRoZSBjYWxsZXIgaXMgcmVzcG9uc2libGUgZm9yIGVuc3VyaW5nIHRoYXQgbWF0cml4IGRpbWVuc2lvbnMgbWFrZSBzZW5zZVxuZXhwb3J0IGZ1bmN0aW9uIG11bHRpcGx5TWF0cmljZXM8TSBleHRlbmRzIE1hdHJpeD4obTE6IE1hdHJpeDV4NSwgbTI6IE1hdHJpeDV4NSB8IE1hdHJpeDV4MSk6IE0ge1xuICAgIGNvbnN0IHJlc3VsdDogbnVtYmVyW11bXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBtMS5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICByZXN1bHRbaV0gPSBbXTtcbiAgICAgICAgZm9yIChsZXQgaiA9IDAsIGxlbjIgPSBtMlswXS5sZW5ndGg7IGogPCBsZW4yOyBqKyspIHtcbiAgICAgICAgICAgIGxldCBzdW0gPSAwO1xuICAgICAgICAgICAgZm9yIChsZXQgayA9IDAsIGxlbjMgPSBtMVswXS5sZW5ndGg7IGsgPCBsZW4zOyBrKyspIHtcbiAgICAgICAgICAgICAgICBzdW0gKz0gbTFbaV1ba10gKiBtMltrXVtqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc3VsdFtpXVtqXSA9IHN1bTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0IGFzIE07XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtSR0JBfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQge3BhcnNlQ29sb3JXaXRoQ2FjaGUsIHJnYlRvSFNMLCBoc2xUb1N0cmluZywgcmdiVG9IZXhTdHJpbmd9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7Y2xhbXAsIHNjYWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9tYXRoJztcbmltcG9ydCB7Y3JlYXRlU3dpcGVIYW5kbGVyfSBmcm9tICcuLi8uLi91dGlscyc7XG5pbXBvcnQge2lzRWxlbWVudEhpZGRlbn0gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgSFNCIHtcbiAgICBoOiBudW1iZXI7XG4gICAgczogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclByb3BzIHtcbiAgICBjb2xvcjogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbiAgICBvbkNvbG9yUHJldmlldzogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBIU0JQaWNrZXJTdGF0ZSB7XG4gICAgd2FzUHJldkhpZGRlbjogYm9vbGVhbjtcbiAgICBodWVDYW52YXNSZW5kZXJlZDogYm9vbGVhbjtcbiAgICBhY3RpdmVIU0I6IEhTQiB8IG51bGw7XG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogKChjb2xvcjogc3RyaW5nKSA9PiB2b2lkKSB8IG51bGw7XG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xuICAgIHNiVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xufVxuXG5jb25zdCBoc2JQaWNrZXJEZWZhdWx0czogSFNCUGlja2VyU3RhdGUgPSB7XG4gICAgd2FzUHJldkhpZGRlbjogdHJ1ZSxcbiAgICBodWVDYW52YXNSZW5kZXJlZDogZmFsc2UsXG4gICAgYWN0aXZlSFNCOiBudWxsLFxuICAgIGFjdGl2ZUNoYW5nZUhhbmRsZXI6IG51bGwsXG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6IG51bGwsXG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbn07XG5cbmZ1bmN0aW9uIHJnYlRvSFNCKHtyLCBnLCBifTogUkdCQSkge1xuICAgIGNvbnN0IG1pbiA9IE1hdGgubWluKHIsIGcsIGIpO1xuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KHIsIGcsIGIpO1xuICAgIHJldHVybiB7XG4gICAgICAgIGg6IHJnYlRvSFNMKHtyLCBnLCBifSkuaCxcbiAgICAgICAgczogbWF4ID09PSAwID8gMCA6ICgxIC0gKG1pbiAvIG1heCkpLFxuICAgICAgICBiOiBtYXggLyAyNTUsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn06IEhTQik6IFJHQkEge1xuICAgIGxldCBjOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl07XG4gICAgaWYgKGh1ZSA8IDYwKSB7XG4gICAgICAgIGMgPSBbMSwgaHVlIC8gNjAsIDBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMTIwKSB7XG4gICAgICAgIGMgPSBbKDEyMCAtIGh1ZSkgLyA2MCwgMSwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxODApIHtcbiAgICAgICAgYyA9IFswLCAxLCAoaHVlIC0gMTIwKSAvIDYwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDI0MCkge1xuICAgICAgICBjID0gWzAsICgyNDAgLSBodWUpIC8gNjAsIDFdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMzAwKSB7XG4gICAgICAgIGMgPSBbKGh1ZSAtIDI0MCkgLyA2MCwgMCwgMV07XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYyA9IFsxLCAwLCAoMzYwIC0gaHVlKSAvIDYwXTtcbiAgICB9XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heCguLi5jKTtcbiAgICBjb25zdCBbciwgZywgYl0gPSBjXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKyAobWF4IC0gdikgKiAoMSAtIHNhdCkpXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKiBicilcbiAgICAgICAgLm1hcCgodikgPT4gTWF0aC5yb3VuZCh2ICogMjU1KSk7XG5cbiAgICByZXR1cm4ge3IsIGcsIGIsIGE6IDF9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1N0cmluZyhoc2I6IEhTQikge1xuICAgIGNvbnN0IHJnYiA9IGhzYlRvUkdCKGhzYik7XG4gICAgcmV0dXJuIHJnYlRvSGV4U3RyaW5nKHJnYik7XG59XG5cbmZ1bmN0aW9uIHJlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCBnZXRQaXhlbDogKHg6IG51bWJlciwgeTogbnVtYmVyKSA9PiBVaW50OENsYW1wZWRBcnJheSkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICBjb25zdCBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuICAgIGNvbnN0IGltYWdlRGF0YSA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIHdpZHRoLCBoZWlnaHQpO1xuICAgIGNvbnN0IGQgPSBpbWFnZURhdGEuZGF0YTtcbiAgICBmb3IgKGxldCB5ID0gMDsgeSA8IGhlaWdodDsgeSsrKSB7XG4gICAgICAgIGZvciAobGV0IHggPSAwOyB4IDwgd2lkdGg7IHgrKykge1xuICAgICAgICAgICAgY29uc3QgaSA9IDQgKiAoeSAqIHdpZHRoICsgeCk7XG4gICAgICAgICAgICBjb25zdCBjID0gZ2V0UGl4ZWwoeCwgeSk7XG4gICAgICAgICAgICBmb3IgKGxldCBqID0gMDsgaiA8IDQ7IGorKykge1xuICAgICAgICAgICAgICAgIGRbaSArIGpdID0gY1tqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICBjb250ZXh0LnB1dEltYWdlRGF0YShpbWFnZURhdGEsIDAsIDApO1xufVxuXG5mdW5jdGlvbiByZW5kZXJIdWUoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHtoZWlnaHR9ID0gY2FudmFzO1xuICAgIHJlbmRlcihjYW52YXMsIChfLCB5KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IHNjYWxlKHksIDAsIGhlaWdodCwgMCwgMzYwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogMSwgYjogMX0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyU0IoaHVlOiBudW1iZXIsIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICBjb25zdCB7d2lkdGgsIGhlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKHgsIHkpID0+IHtcbiAgICAgICAgY29uc3Qgc2F0ID0gc2NhbGUoeCwgMCwgd2lkdGggLSAxLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBzY2FsZSh5LCAwLCBoZWlnaHQgLSAxLCAxLCAwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gSFNCUGlja2VyKHByb3BzOiBIU0JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmUgPSBjb250ZXh0LmdldFN0b3JlKGhzYlBpY2tlckRlZmF1bHRzKTtcbiAgICBzdG9yZS5hY3RpdmVDaGFuZ2VIYW5kbGVyID0gcHJvcHMub25DaGFuZ2U7XG5cbiAgICBjb25zdCBwcmV2Q29sb3IgPSBjb250ZXh0LnByZXYgJiYgY29udGV4dC5wcmV2LnByb3BzLmNvbG9yO1xuICAgIGNvbnN0IHByZXZBY3RpdmVDb2xvciA9IHN0b3JlLmFjdGl2ZUhTQiA/IGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikgOiBudWxsO1xuICAgIGNvbnN0IGRpZENvbG9yQ2hhbmdlID0gcHJvcHMuY29sb3IgIT09IHByZXZDb2xvciAmJiBwcm9wcy5jb2xvciAhPT0gcHJldkFjdGl2ZUNvbG9yO1xuICAgIGxldCBhY3RpdmVIU0I6IEhTQjtcbiAgICBpZiAoZGlkQ29sb3JDaGFuZ2UpIHtcbiAgICAgICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShwcm9wcy5jb2xvcikhO1xuICAgICAgICBhY3RpdmVIU0IgPSByZ2JUb0hTQihyZ2IpO1xuICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBhY3RpdmVIU0I7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlSFNCID0gc3RvcmUuYWN0aXZlSFNCITtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblNCQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgaHVlID0gYWN0aXZlSFNCIS5oO1xuICAgICAgICBjb25zdCBwcmV2SHVlID0gcHJldkNvbG9yICYmIHJnYlRvSFNCKHBhcnNlQ29sb3JXaXRoQ2FjaGUocHJldkNvbG9yKSEpLmg7XG4gICAgICAgIGlmIChzdG9yZS53YXNQcmV2SGlkZGVuIHx8IGh1ZSAhPT0gcHJldkh1ZSkge1xuICAgICAgICAgICAgcmVuZGVyU0IoaHVlLCBjYW52YXMpO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLndhc1ByZXZIaWRkZW4gPSBmYWxzZTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkh1ZUNhbnZhc1JlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgICAgIGlmIChzdG9yZS5odWVDYW52YXNSZW5kZXJlZCB8fCBpc0VsZW1lbnRIaWRkZW4oY2FudmFzKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkID0gdHJ1ZTtcbiAgICAgICAgcmVuZGVySHVlKGNhbnZhcyk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY3JlYXRlSFNCU3dpcGVIYW5kbGVyKGdldEV2ZW50SFNCOiAoZToge2NsaWVudFg6IG51bWJlcjsgY2xpZW50WTogbnVtYmVyOyByZWN0OiBDbGllbnRSZWN0fSkgPT4gSFNCKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVTd2lwZUhhbmRsZXIoKHN0YXJ0RXZ0LCBzdGFydE5hdGl2ZUV2dCkgPT4ge1xuICAgICAgICAgICAgdHlwZSBTd2lwZUV2ZW50ID0gdHlwZW9mIHN0YXJ0RXZ0O1xuXG4gICAgICAgICAgICBjb25zdCByZWN0ID0gKHN0YXJ0TmF0aXZlRXZ0LmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQpLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJNb3ZlKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHByb3BzLm9uQ29sb3JQcmV2aWV3KGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikpO1xuICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBTd2lwZUV2ZW50KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgaHNiID0gZ2V0RXZlbnRIU0Ioey4uLmUsIHJlY3R9KTtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBoc2I7XG4gICAgICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UoaHNiVG9TdHJpbmcoaHNiKSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5zdGFydEV2dCwgcmVjdH0pO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgbW92ZTogb25Qb2ludGVyTW92ZSxcbiAgICAgICAgICAgICAgICB1cDogb25Qb2ludGVyVXAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBjb25zdCBvblNCUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRYLCBjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBjbGFtcCgoY2xpZW50WCAtIHJlY3QubGVmdCkgLyByZWN0LndpZHRoLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBjbGFtcCgxIC0gKGNsaWVudFkgLSByZWN0LnRvcCkgLyByZWN0LmhlaWdodCwgMCwgMSk7XG4gICAgICAgIHJldHVybiB7Li4uYWN0aXZlSFNCLCBzOiBzYXQsIGI6IGJyfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IG9uSHVlUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBodWUgPSBjbGFtcCgoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKSAqIDM2MDtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIGg6IGh1ZX07XG4gICAgfSk7XG5cbiAgICBjb25zdCBodWVDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiBoc2xUb1N0cmluZyh7aDogYWN0aXZlSFNCLmgsIHM6IDEsIGw6IDAuNSwgYTogMX0pLFxuICAgICAgICAnbGVmdCc6ICcwJScsXG4gICAgICAgICd0b3AnOiBgJHthY3RpdmVIU0IuaCAvIDM2MCAqIDEwMH0lYCxcbiAgICB9O1xuICAgIGNvbnN0IHNiQ3Vyc29yU3R5bGUgPSB7XG4gICAgICAgICdiYWNrZ3JvdW5kLWNvbG9yJzogcmdiVG9IZXhTdHJpbmcoaHNiVG9SR0IoYWN0aXZlSFNCKSksXG4gICAgICAgICdsZWZ0JzogYCR7YWN0aXZlSFNCLnMgKiAxMDB9JWAsXG4gICAgICAgICd0b3AnOiBgJHsoMSAtIGFjdGl2ZUhTQi5iKSAqIDEwMH0lYCxcbiAgICB9O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJoc2ItcGlja2VyXCI+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25TQlBvaW50ZXJEb3dufVxuICAgICAgICAgICAgICAgIG9udXBkYXRlPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uU0JQb2ludGVyRG93biwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlciA9IG9uU0JQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jYW52YXNcIiBvbnJlbmRlcj17b25TQkNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWN1cnNvclwiIHN0eWxlPXtzYkN1cnNvclN0eWxlfT48L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNvbnRhaW5lclwiXG4gICAgICAgICAgICAgICAgb25tb3VzZWRvd249e29uSHVlUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBvbkh1ZVBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlciA9IG9uSHVlUG9pbnRlckRvd247XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICA8Y2FudmFzIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNhbnZhc1wiIG9ucmVuZGVyPXtvbkh1ZUNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX2h1ZS1jdXJzb3JcIiBzdHlsZT17aHVlQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IFRleHRCb3ggZnJvbSAnLi4vdGV4dGJveCc7XG5cbmltcG9ydCBIU0JQaWNrZXIgZnJvbSAnLi9oc2ItcGlja2VyJztcblxuaW50ZXJmYWNlIENvbG9yUGlja2VyUHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIGNhblJlc2V0OiBib29sZWFuO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBDb2xvclBpY2tlclN0b3JlIHtcbiAgICBpc0ZvY3VzZWQ6IGJvb2xlYW47XG4gICAgdGV4dEJveE5vZGU6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgcHJldmlld05vZGU6IEhUTUxFbGVtZW50O1xufVxuXG5mdW5jdGlvbiBpc1ZhbGlkQ29sb3IoY29sb3I6IHN0cmluZykge1xuICAgIHJldHVybiBCb29sZWFuKHBhcnNlQ29sb3JXaXRoQ2FjaGUoY29sb3IpKTtcbn1cblxuY29uc3QgY29sb3JQaWNrZXJGb2N1c2VzID0gbmV3IFdlYWtNYXA8Tm9kZSwgKCkgPT4gdm9pZD4oKTtcblxuZnVuY3Rpb24gZm9jdXNDb2xvclBpY2tlcihub2RlOiBOb2RlKSB7XG4gICAgY29uc3QgZm9jdXMgPSBjb2xvclBpY2tlckZvY3VzZXMuZ2V0KG5vZGUpITtcbiAgICBmb2N1cygpO1xufVxuXG5mdW5jdGlvbiBDb2xvclBpY2tlcihwcm9wczogQ29sb3JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29udGV4dC5vblJlbmRlcigobm9kZSkgPT4gY29sb3JQaWNrZXJGb2N1c2VzLnNldChub2RlLCBmb2N1cykpO1xuICAgIGNvbnN0IHN0b3JlOiBDb2xvclBpY2tlclN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGNvbnN0IGlzQ29sb3JWYWxpZCA9IGlzVmFsaWRDb2xvcihwcm9wcy5jb2xvcik7XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yUHJldmlldyhwcmV2aWV3Q29sb3I6IHN0cmluZykge1xuICAgICAgICBzdG9yZS5wcmV2aWV3Tm9kZS5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLnZhbHVlID0gcHJldmlld0NvbG9yO1xuICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS5ibHVyKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25Db2xvckNoYW5nZShyYXdWYWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IHZhbHVlID0gcmF3VmFsdWUudHJpbSgpO1xuICAgICAgICBpZiAoaXNWYWxpZENvbG9yKHZhbHVlKSkge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UocHJvcHMuY29sb3IpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBibHVyKCkge1xuICAgICAgICBpZiAoIXN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBvbk91dGVyQ2xpY2spO1xuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlRm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGZvY3VzKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbk91dGVyQ2xpY2soZTogTW91c2VFdmVudCkge1xuICAgICAgICBpZiAoIWUuY29tcG9zZWRQYXRoKCkuc29tZSgoZWwpID0+IGVsID09PSBjb250ZXh0Lm5vZGUpKSB7XG4gICAgICAgICAgICBibHVyKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCB0ZXh0Qm94ID0gKFxuICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX2lucHV0XCJcbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWwpID0+IHtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZSA9IGVsIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICcnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB7dmFsdWV9ID0gaW5wdXQ7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JDaGFuZ2UodmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JQcmV2aWV3KHZhbHVlKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25mb2N1cz17Zm9jdXN9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IHByZXZpZXdFbGVtZW50ID0gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3ByZXZpZXdcIlxuICAgICAgICAgICAgb25jbGljaz17dG9nZ2xlRm9jdXN9XG4gICAgICAgICAgICBvbnJlbmRlcj17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnByZXZpZXdOb2RlID0gZWw7XG4gICAgICAgICAgICAgICAgZWwuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gaXNDb2xvclZhbGlkID8gcHJvcHMuY29sb3IgOiAndHJhbnNwYXJlbnQnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApO1xuXG4gICAgY29uc3QgcmVzZXRCdXR0b24gPSBwcm9wcy5jYW5SZXNldCA/IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIHJvbGU9XCJidXR0b25cIlxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3Jlc2V0XCJcbiAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICBwcm9wcy5vblJlc2V0KCk7XG4gICAgICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApIDogbnVsbDtcblxuICAgIGNvbnN0IHRleHRCb3hMaW5lID0gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fdGV4dGJveC1saW5lXCI+XG4gICAgICAgICAgICB7dGV4dEJveH1cbiAgICAgICAgICAgIHtwcmV2aWV3RWxlbWVudH1cbiAgICAgICAgICAgIHtyZXNldEJ1dHRvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCBoc2JMaW5lID0gaXNDb2xvclZhbGlkID8gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9faHNiLWxpbmVcIj5cbiAgICAgICAgICAgIDxIU0JQaWNrZXJcbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMuY29sb3J9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e29uQ29sb3JDaGFuZ2V9XG4gICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXc9e29uQ29sb3JQcmV2aWV3fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29sb3ItcGlja2VyJywgc3RvcmUuaXNGb2N1c2VkICYmICdjb2xvci1waWNrZXItLWZvY3VzZWQnLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjb2xvci1waWNrZXJfX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7dGV4dEJveExpbmV9XG4gICAgICAgICAgICAgICAge2hzYkxpbmV9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbG9yUGlja2VyLCB7Zm9jdXM6IGZvY3VzQ29sb3JQaWNrZXJ9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuZXhwb3J0IHR5cGUgRHJvcERvd25PcHRpb248VD4gPSB7aWQ6IFQ7IGNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGR9O1xuXG5pbnRlcmZhY2UgRHJvcERvd25Qcm9wczxUPiB7XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgc2VsZWN0ZWQ6IFQ7XG4gICAgb3B0aW9uczogQXJyYXk8RHJvcERvd25PcHRpb248VD4+O1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IFQpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBEcm9wRG93blN0b3JlIHtcbiAgICBpc09wZW46IGJvb2xlYW47XG4gICAgbGlzdE5vZGU6IEhUTUxFbGVtZW50O1xuICAgIHNlbGVjdGVkTm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIERyb3BEb3duPFQ+KHByb3BzOiBEcm9wRG93blByb3BzPFQ+KSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZTogRHJvcERvd25TdG9yZSA9IGNvbnRleHQuc3RvcmU7XG5cbiAgICBpZiAoY29udGV4dC5wcmV2KSB7XG4gICAgICAgIGNvbnN0IGN1cnJPcHRpb25zID0gcHJvcHMub3B0aW9ucy5tYXAoKG8pID0+IG8uaWQpO1xuICAgICAgICBjb25zdCBwcmV2T3B0aW9ucyA9IChjb250ZXh0LnByZXYucHJvcHMub3B0aW9ucyBhcyBBcnJheTxEcm9wRG93bk9wdGlvbjxUPj4pLm1hcCgobykgPT4gby5pZCk7XG4gICAgICAgIGlmIChjdXJyT3B0aW9ucy5sZW5ndGggIT09IHByZXZPcHRpb25zLmxlbmd0aCB8fCBjdXJyT3B0aW9ucy5zb21lKChvLCBpKSA9PiBvICE9PSBwcmV2T3B0aW9uc1tpXSkpIHtcbiAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZUxpc3ROb2RlKGVsOiBIVE1MRWxlbWVudCkge1xuICAgICAgICBzdG9yZS5saXN0Tm9kZSA9IGVsO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNhdmVTZWxlY3RlZE5vZGUoZWw6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHN0b3JlLnNlbGVjdGVkTm9kZSA9IGVsO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU2VsZWN0ZWRDbGljaygpIHtcbiAgICAgICAgc3RvcmUuaXNPcGVuID0gIXN0b3JlLmlzT3BlbjtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgaWYgKHN0b3JlLmlzT3Blbikge1xuICAgICAgICAgICAgY29uc3Qgb25PdXRlckNsaWNrID0gKGU6IE1vdXNlRXZlbnQpID0+IHtcbiAgICAgICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrKTtcblxuICAgICAgICAgICAgICAgIGNvbnN0IGxpc3RSZWN0ID0gc3RvcmUubGlzdE5vZGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgICAgICAgICAgY29uc3QgZXggPSBlLmNsaWVudFg7XG4gICAgICAgICAgICAgICAgY29uc3QgZXkgPSBlLmNsaWVudFk7XG4gICAgICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgICAgICBleCA8IGxpc3RSZWN0LmxlZnQgfHxcbiAgICAgICAgICAgICAgICAgICAgZXggPiBsaXN0UmVjdC5yaWdodCB8fFxuICAgICAgICAgICAgICAgICAgICBleSA8IGxpc3RSZWN0LnRvcCB8fFxuICAgICAgICAgICAgICAgICAgICBleSA+IGxpc3RSZWN0LmJvdHRvbVxuICAgICAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5pc09wZW4gPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNyZWF0ZUxpc3RJdGVtKHZhbHVlOiBEcm9wRG93bk9wdGlvbjxUPikge1xuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnZHJvcGRvd25fX2xpc3RfX2l0ZW0nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAnZHJvcGRvd25fX2xpc3RfX2l0ZW0tLXNlbGVjdGVkJzogdmFsdWUuaWQgPT09IHByb3BzLnNlbGVjdGVkLFxuICAgICAgICAgICAgICAgICAgICBbcHJvcHMuY2xhc3MhXTogQm9vbGVhbihwcm9wcy5jbGFzcyksXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUuaWQpO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAge3ZhbHVlLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3Qgc2VsZWN0ZWRDb250ZW50ID0gcHJvcHMub3B0aW9ucy5maW5kKCh2YWx1ZSkgPT4gdmFsdWUuaWQgPT09IHByb3BzLnNlbGVjdGVkKSEuY29udGVudDtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdkcm9wZG93bic6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2Ryb3Bkb3duLS1vcGVuJzogc3RvcmUuaXNPcGVuLFxuICAgICAgICAgICAgICAgIFtwcm9wcy5jbGFzcyFdOiBCb29sZWFuKHByb3BzLmNsYXNzKSxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJkcm9wZG93bl9fbGlzdFwiXG4gICAgICAgICAgICAgICAgb25jcmVhdGU9e3NhdmVMaXN0Tm9kZX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICB7cHJvcHMub3B0aW9uc1xuICAgICAgICAgICAgICAgICAgICAuc2xpY2UoKVxuICAgICAgICAgICAgICAgICAgICAuc29ydCgoYSwgYikgPT4gYS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQgPyAtMSA6IGIuaWQgPT09IHByb3BzLnNlbGVjdGVkID8gMSA6IDApXG4gICAgICAgICAgICAgICAgICAgIC5tYXAoY3JlYXRlTGlzdEl0ZW0pfVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz1cImRyb3Bkb3duX19zZWxlY3RlZFwiXG4gICAgICAgICAgICAgICAgb25jcmVhdGU9e3NhdmVTZWxlY3RlZE5vZGV9XG4gICAgICAgICAgICAgICAgb25jbGljaz17b25TZWxlY3RlZENsaWNrfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiZHJvcGRvd25fX3NlbGVjdGVkX190ZXh0XCI+XG4gICAgICAgICAgICAgICAgICAgIHtzZWxlY3RlZENvbnRlbnR9XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4gPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IENvbG9yUGlja2VyIGZyb20gJy4uL2NvbG9yLXBpY2tlcic7XG5pbXBvcnQgRHJvcERvd24gZnJvbSAnLi4vZHJvcGRvd24nO1xuXG5pbnRlcmZhY2UgQ29sb3JEcm9wRG93blByb3BzIHtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICB2YWx1ZTogc3RyaW5nO1xuICAgIGNvbG9yU3VnZ2VzdGlvbjogc3RyaW5nO1xuICAgIGhhc0RlZmF1bHRPcHRpb24/OiBib29sZWFuO1xuICAgIGhhc0F1dG9PcHRpb24/OiBib29sZWFuO1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IHN0cmluZykgPT4gdm9pZDtcbiAgICBvblJlc2V0OiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgQ29sb3JEcm9wRG93blN0b3JlIHtcbiAgICBpc09wZW46IGJvb2xlYW47XG4gICAgbGlzdE5vZGU6IEhUTUxFbGVtZW50O1xuICAgIHNlbGVjdGVkTm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIENvbG9yRHJvcERvd24ocHJvcHM6IENvbG9yRHJvcERvd25Qcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmU6IENvbG9yRHJvcERvd25TdG9yZSA9IGNvbnRleHQuc3RvcmU7XG5cbiAgICBjb25zdCBsYWJlbHMgPSB7XG4gICAgICAgIERFRkFVTFQ6ICdEZWZhdWx0JyxcbiAgICAgICAgQVVUTzogJ0F1dG8nLFxuICAgICAgICBDVVNUT006ICdDdXN0b20nLFxuICAgIH07XG5cbiAgICBjb25zdCBkcm9wRG93bk9wdGlvbnMgPSBbXG4gICAgICAgIHByb3BzLmhhc0RlZmF1bHRPcHRpb24gPyB7aWQ6ICdkZWZhdWx0JywgY29udGVudDogbGFiZWxzLkRFRkFVTFR9IDogbnVsbCxcbiAgICAgICAgcHJvcHMuaGFzQXV0b09wdGlvbiA/IHtpZDogJ2F1dG8nLCBjb250ZW50OiBsYWJlbHMuQVVUT30gOiBudWxsLFxuICAgICAgICB7aWQ6ICdjdXN0b20nLCBjb250ZW50OiBsYWJlbHMuQ1VTVE9NfSxcbiAgICBdLmZpbHRlcigodikgPT4gdikgYXMgQXJyYXk8e2lkOiBzdHJpbmc7IGNvbnRlbnQ6IHN0cmluZ30+O1xuXG4gICAgY29uc3Qgc2VsZWN0ZWREcm9wRG93blZhbHVlID0gKFxuICAgICAgICBwcm9wcy52YWx1ZSA9PT0gJycgPyAnZGVmYXVsdCcgOlxuICAgICAgICAgICAgcHJvcHMudmFsdWUgPT09ICdhdXRvJyA/ICdhdXRvJyA6XG4gICAgICAgICAgICAgICAgJ2N1c3RvbSdcbiAgICApO1xuXG4gICAgZnVuY3Rpb24gb25Ecm9wRG93bkNoYW5nZSh2YWx1ZTogJ2RlZmF1bHQnIHwgJ2F1dG8nIHwgJ2N1c3RvbScpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0ge1xuICAgICAgICAgICAgZGVmYXVsdDogJycsXG4gICAgICAgICAgICBhdXRvOiAnYXV0bycsXG4gICAgICAgICAgICBjdXN0b206IHByb3BzLmNvbG9yU3VnZ2VzdGlvbixcbiAgICAgICAgfVt2YWx1ZV07XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKHJlc3VsdCk7XG4gICAgfVxuXG4gICAgY29uc3QgaXNQaWNrZXJWaXNpYmxlID0gQm9vbGVhbihwYXJzZUNvbG9yV2l0aENhY2hlKHByb3BzLnZhbHVlKSk7XG5cbiAgICBjb25zdCBwcmV2VmFsdWUgPSBjb250ZXh0LnByZXYgPyBjb250ZXh0LnByZXYucHJvcHMudmFsdWUgOiBudWxsO1xuICAgIGNvbnN0IHNob3VsZEZvY3VzT25QaWNrZXIgPSAoXG4gICAgICAgIChwcm9wcy52YWx1ZSAhPT0gJycgJiYgcHJvcHMudmFsdWUgIT09ICdhdXRvJykgJiZcbiAgICAgICAgcHJldlZhbHVlICE9IG51bGwgJiZcbiAgICAgICAgKHByZXZWYWx1ZSA9PT0gJycgfHwgcHJldlZhbHVlID09PSAnYXV0bycpXG4gICAgKTtcblxuICAgIGZ1bmN0aW9uIG9uUm9vdFJlbmRlcihyb290OiBFbGVtZW50KSB7XG4gICAgICAgIGlmIChzaG91bGRGb2N1c09uUGlja2VyKSB7XG4gICAgICAgICAgICBjb25zdCBwaWNrZXJOb2RlID0gcm9vdC5xdWVyeVNlbGVjdG9yKCcuY29sb3ItZHJvcGRvd25fX3BpY2tlcicpITtcbiAgICAgICAgICAgIENvbG9yUGlja2VyLmZvY3VzKHBpY2tlck5vZGUpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2NvbG9yLWRyb3Bkb3duJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnY29sb3ItZHJvcGRvd24tLW9wZW4nOiBzdG9yZS5pc09wZW4sXG4gICAgICAgICAgICAgICAgW3Byb3BzLmNsYXNzIV06IEJvb2xlYW4ocHJvcHMuY2xhc3MpLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9ucmVuZGVyPXtvblJvb3RSZW5kZXJ9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxEcm9wRG93biBjbGFzcz1cImNvbG9yLWRyb3Bkb3duX19vcHRpb25zXCJcbiAgICAgICAgICAgICAgICBvcHRpb25zPXtkcm9wRG93bk9wdGlvbnN9XG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3NlbGVjdGVkRHJvcERvd25WYWx1ZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25Ecm9wRG93bkNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8Q29sb3JQaWNrZXJcbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnY29sb3ItZHJvcGRvd25fX3BpY2tlcic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICdjb2xvci1kcm9wZG93bl9fcGlja2VyLS1oaWRkZW4nOiAhaXNQaWNrZXJWaXNpYmxlLFxuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgY29sb3I9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgICAgICBjYW5SZXNldD17dHJ1ZX1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXtwcm9wcy5vblJlc2V0fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge2dldENvbnRleHQsIHJlbmRlcn0gZnJvbSAnbWFsZXZpYy9kb20nO1xuaW1wb3J0IHtpc1N0cmluZ2lmeWluZ30gZnJvbSAnbWFsZXZpYy9zdHJpbmcnO1xuXG5jb25zdCBERUZBVUxUX09WRVJMQVlfS0VZID0gU3ltYm9sKCk7XG5jb25zdCBvdmVybGF5Tm9kZXMgPSBuZXcgTWFwPGFueSwgSFRNTEVsZW1lbnQ+KCk7XG5jb25zdCBjbGlja0xpc3RlbmVycyA9IG5ldyBXZWFrTWFwPEhUTUxFbGVtZW50LCAoKSA9PiB2b2lkPigpO1xuXG5mdW5jdGlvbiBnZXRPdmVybGF5RE9NTm9kZShrZXk6IGFueSkge1xuICAgIGlmIChrZXkgPT0gbnVsbCkge1xuICAgICAgICBrZXkgPSBERUZBVUxUX09WRVJMQVlfS0VZO1xuICAgIH1cblxuICAgIGlmICghb3ZlcmxheU5vZGVzLmhhcyhrZXkpKSB7XG4gICAgICAgIGNvbnN0IG5vZGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuYWRkKCdvdmVybGF5Jyk7XG4gICAgICAgIG5vZGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICAgICAgaWYgKGNsaWNrTGlzdGVuZXJzLmhhcyhub2RlKSAmJiBlLmN1cnJlbnRUYXJnZXQgPT09IG5vZGUpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBsaXN0ZW5lciA9IGNsaWNrTGlzdGVuZXJzLmdldChub2RlKSE7XG4gICAgICAgICAgICAgICAgbGlzdGVuZXIoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgb3ZlcmxheU5vZGVzLnNldChrZXksIG5vZGUpO1xuICAgIH1cbiAgICByZXR1cm4gb3ZlcmxheU5vZGVzLmdldChrZXkpO1xufVxuXG5pbnRlcmZhY2UgT3ZlcmxheVByb3BzIHtcbiAgICBrZXk/OiBhbnk7XG59XG5cbmZ1bmN0aW9uIE92ZXJsYXkocHJvcHM6IE92ZXJsYXlQcm9wcykge1xuICAgIGlmIChpc1N0cmluZ2lmeWluZygpKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KTtcbn1cblxuaW50ZXJmYWNlIE92ZXJsYXlQb3J0YWxQcm9wcyB7XG4gICAga2V5PzogYW55O1xuICAgIG9uT3V0ZXJDbGljaz86ICgpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIFBvcnRhbChwcm9wczogT3ZlcmxheVBvcnRhbFByb3BzLCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pOiB2b2lkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuXG4gICAgY29udGV4dC5vblJlbmRlcigoKSA9PiB7XG4gICAgICAgIGNvbnN0IG5vZGUgPSBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpITtcbiAgICAgICAgaWYgKHByb3BzLm9uT3V0ZXJDbGljaykge1xuICAgICAgICAgICAgY2xpY2tMaXN0ZW5lcnMuc2V0KG5vZGUsIHByb3BzLm9uT3V0ZXJDbGljayk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjbGlja0xpc3RlbmVycy5kZWxldGUobm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgcmVuZGVyKG5vZGUsIGNvbnRlbnQpO1xuICAgIH0pO1xuXG4gICAgY29udGV4dC5vblJlbW92ZSgoKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbnRhaW5lciA9IGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSkhO1xuICAgICAgICByZW5kZXIoY29udGFpbmVyLCBudWxsKTtcbiAgICB9KTtcblxuICAgIHJldHVybiBjb250ZXh0LmxlYXZlKCk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oT3ZlcmxheSwge1BvcnRhbH0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuaW1wb3J0IE92ZXJsYXkgZnJvbSAnLi4vb3ZlcmxheSc7XG5cbmludGVyZmFjZSBNZXNzYWdlQm94UHJvcHMge1xuICAgIGNhcHRpb246IHN0cmluZztcbiAgICBvbk9LPzogKCkgPT4gdm9pZDtcbiAgICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG4gICAgaGlkZUNhbmNlbD86IGJvb2xlYW47XG4gICAgcG9ydGFsS2V5PzogYW55O1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNZXNzYWdlQm94KHByb3BzOiBNZXNzYWdlQm94UHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8T3ZlcmxheS5Qb3J0YWwga2V5PXtwcm9wcy5wb3J0YWxLZXl9IG9uT3V0ZXJDbGljaz17cHJvcHMub25DYW5jZWx9PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1lc3NhZ2UtYm94XCI+XG4gICAgICAgICAgICAgICAgPGxhYmVsIGNsYXNzPVwibWVzc2FnZS1ib3hfX2NhcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge3Byb3BzLmNhcHRpb259XG4gICAgICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbnNcIj5cbiAgICAgICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz1cIm1lc3NhZ2UtYm94X19idXR0b24gbWVzc2FnZS1ib3hfX2J1dHRvbi1va1wiIG9uY2xpY2s9e3Byb3BzLm9uT0t9PlxuICAgICAgICAgICAgICAgICAgICAgICAgT0tcbiAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIHtwcm9wcy5oaWRlQ2FuY2VsID8gbnVsbCA6XG4gICAgICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbiBtZXNzYWdlLWJveF9fYnV0dG9uLWNhbmNlbFwiIG9uY2xpY2s9e3Byb3BzLm9uQ2FuY2VsfT5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBDYW5jZWxcbiAgICAgICAgICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9PdmVybGF5LlBvcnRhbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW50ZXJmYWNlIE11bHRpU3dpdGNoUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nO1xuICAgIG9wdGlvbnM6IHN0cmluZ1tdO1xuICAgIHZhbHVlOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNdWx0aVN3aXRjaChwcm9wczogTXVsdGlTd2l0Y2hQcm9wcywgLi4uY2hpbGRyZW46IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ211bHRpLXN3aXRjaCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwibXVsdGktc3dpdGNoX19oaWdobGlnaHRcIlxuICAgICAgICAgICAgICAgIHN0eWxlPXt7XG4gICAgICAgICAgICAgICAgICAgICdsZWZ0JzogYCR7cHJvcHMub3B0aW9ucy5pbmRleE9mKHByb3BzLnZhbHVlKSAvIHByb3BzLm9wdGlvbnMubGVuZ3RoICogMTAwfSVgLFxuICAgICAgICAgICAgICAgICAgICAnd2lkdGgnOiBgJHsxIC8gcHJvcHMub3B0aW9ucy5sZW5ndGggKiAxMDB9JWAsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICB7cHJvcHMub3B0aW9ucy5tYXAoKG9wdGlvbikgPT4gKFxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnbXVsdGktc3dpdGNoX19vcHRpb24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ211bHRpLXN3aXRjaF9fb3B0aW9uLS1zZWxlY3RlZCc6IG9wdGlvbiA9PT0gcHJvcHMudmFsdWUsXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IG9wdGlvbiAhPT0gcHJvcHMudmFsdWUgJiYgcHJvcHMub25DaGFuZ2Uob3B0aW9uKX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIHtvcHRpb259XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgKSl9XG4gICAgICAgICAgICB7Li4uY2hpbGRyZW59XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuXG5pbnRlcmZhY2UgTmF2QnV0dG9uUHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFJlc2V0QnV0dG9uKHByb3BzOiBOYXZCdXR0b25Qcm9wcywgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9e1snbmF2LWJ1dHRvbicsIHByb3BzLmNsYXNzXX1cbiAgICAgICAgICAgIG9uY2xpY2s9e3Byb3BzLm9uQ2xpY2t9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibmF2LWJ1dHRvbl9fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L0J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuXG5pbnRlcmZhY2UgUmVzZXRCdXR0b25Qcm9wcyB7XG4gICAgb25DbGljazogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUmVzZXRCdXR0b24ocHJvcHM6IFJlc2V0QnV0dG9uUHJvcHMsIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgIGNsYXNzPVwicmVzZXQtYnV0dG9uXCJcbiAgICAgICAgICAgIG9uY2xpY2s9e3Byb3BzLm9uQ2xpY2t9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicmVzZXQtYnV0dG9uX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJyZXNldC1idXR0b25fX2ljb25cIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtyZW5kZXIsIGdldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW50ZXJmYWNlIFZpcnR1YWxTY3JvbGxQcm9wcyB7XG4gICAgcm9vdDogTWFsZXZpYy5TcGVjO1xuICAgIGl0ZW1zOiBNYWxldmljLlNwZWNbXTtcbiAgICBzY3JvbGxUb0luZGV4PzogbnVtYmVyIHwgbnVsbCB8IHVuZGVmaW5lZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVmlydHVhbFNjcm9sbChwcm9wczogVmlydHVhbFNjcm9sbFByb3BzKSB7XG4gICAgaWYgKHByb3BzLml0ZW1zLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICByZXR1cm4gcHJvcHMucm9vdDtcbiAgICB9XG5cbiAgICBjb25zdCB7c3RvcmV9ID0gZ2V0Q29udGV4dCgpO1xuXG4gICAgZnVuY3Rpb24gcmVuZGVyQ29udGVudChyb290OiBFbGVtZW50LCBzY3JvbGxUb0luZGV4OiBudW1iZXIpIHtcbiAgICAgICAgaWYgKHJvb3QuY2xpZW50V2lkdGggPT09IDApIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChzdG9yZS5pdGVtSGVpZ2h0ID09IG51bGwpIHtcbiAgICAgICAgICAgIGNvbnN0IHRlbXBJdGVtID0ge1xuICAgICAgICAgICAgICAgIC4uLnByb3BzLml0ZW1zWzBdLFxuICAgICAgICAgICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAgICAgICAgIC4uLnByb3BzLml0ZW1zWzBdLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZTogbnVsbCxcbiAgICAgICAgICAgICAgICAgICAgb251cGRhdGU6IG51bGwsXG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyOiBudWxsLFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9O1xuICAgICAgICAgICAgY29uc3QgdGVtcE5vZGUgPSByZW5kZXIocm9vdCwgdGVtcEl0ZW0pLmZpcnN0RWxlbWVudENoaWxkITtcbiAgICAgICAgICAgIHN0b3JlLml0ZW1IZWlnaHQgPSB0ZW1wTm9kZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5oZWlnaHQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qge2l0ZW1IZWlnaHR9ID0gc3RvcmU7XG5cbiAgICAgICAgY29uc3Qgd3JhcHBlciA9IHJlbmRlcihyb290LCAoXG4gICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICAgICAgICAgICAgJ2ZsZXgnOiAnbm9uZScsXG4gICAgICAgICAgICAgICAgICAgICdoZWlnaHQnOiBgJHtwcm9wcy5pdGVtcy5sZW5ndGggKiBpdGVtSGVpZ2h0fXB4YCxcbiAgICAgICAgICAgICAgICAgICAgJ292ZXJmbG93JzogJ2hpZGRlbicsXG4gICAgICAgICAgICAgICAgICAgICdwb3NpdGlvbic6ICdyZWxhdGl2ZScsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICkpLmZpcnN0RWxlbWVudENoaWxkO1xuXG4gICAgICAgIGlmIChzY3JvbGxUb0luZGV4ID49IDApIHtcbiAgICAgICAgICAgIHJvb3Quc2Nyb2xsVG9wID0gc2Nyb2xsVG9JbmRleCAqIGl0ZW1IZWlnaHQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgY29udGFpbmVySGVpZ2h0ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudEhlaWdodCAtIHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wOyAvLyBVc2UgdGhpcyBoZWlnaHQgYXMgYSBmaXggZm9yIGFuaW1hdGVkIGhlaWdodFxuXG4gICAgICAgIC8vIFByZXZlbnQgcmVtb3ZpbmcgZm9jdXNlZCBlbGVtZW50XG4gICAgICAgIGxldCBmb2N1c2VkSW5kZXggPSAtMTtcbiAgICAgICAgaWYgKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQpIHtcbiAgICAgICAgICAgIGxldCBjdXJyZW50ID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDtcbiAgICAgICAgICAgIHdoaWxlIChjdXJyZW50ICYmIGN1cnJlbnQucGFyZW50RWxlbWVudCAhPT0gd3JhcHBlcikge1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudEVsZW1lbnQhO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN1cnJlbnQpIHtcbiAgICAgICAgICAgICAgICBmb2N1c2VkSW5kZXggPSBzdG9yZS5ub2Rlc0luZGljZXMuZ2V0KGN1cnJlbnQpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgc3RvcmUubm9kZXNJbmRpY2VzID0gc3RvcmUubm9kZXNJbmRpY2VzIHx8IG5ldyBXZWFrTWFwKCk7XG4gICAgICAgIGNvbnN0IHNhdmVOb2RlSW5kZXggPSAobm9kZTogRWxlbWVudCwgaW5kZXg6IG51bWJlcikgPT4gc3RvcmUubm9kZXNJbmRpY2VzLnNldChub2RlLCBpbmRleCk7XG5cbiAgICAgICAgY29uc3QgaXRlbXMgPSBwcm9wcy5pdGVtc1xuICAgICAgICAgICAgLm1hcCgoaXRlbSwgaW5kZXgpID0+IHtcbiAgICAgICAgICAgICAgICByZXR1cm4ge2l0ZW0sIGluZGV4fTtcbiAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAuZmlsdGVyKCh7aW5kZXh9KSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgZVRvcCA9IGluZGV4ICogaXRlbUhlaWdodDtcbiAgICAgICAgICAgICAgICBjb25zdCBlQm90dG9tID0gKGluZGV4ICsgMSkgKiBpdGVtSGVpZ2h0O1xuICAgICAgICAgICAgICAgIGNvbnN0IHJUb3AgPSByb290LnNjcm9sbFRvcDtcbiAgICAgICAgICAgICAgICBjb25zdCByQm90dG9tID0gcm9vdC5zY3JvbGxUb3AgKyBjb250YWluZXJIZWlnaHQ7XG4gICAgICAgICAgICAgICAgY29uc3QgaXNUb3BCb3VuZFZpc2libGUgPSBlVG9wID49IHJUb3AgJiYgZVRvcCA8PSByQm90dG9tO1xuICAgICAgICAgICAgICAgIGNvbnN0IGlzQm90dG9tQm91bmRWaXNpYmxlID0gZUJvdHRvbSA+PSByVG9wICYmIGVCb3R0b20gPD0gckJvdHRvbTtcbiAgICAgICAgICAgICAgICByZXR1cm4gaXNUb3BCb3VuZFZpc2libGUgfHwgaXNCb3R0b21Cb3VuZFZpc2libGUgfHwgZm9jdXNlZEluZGV4ID09PSBpbmRleDtcbiAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAubWFwKCh7aXRlbSwgaW5kZXh9KSA9PiAoXG4gICAgICAgICAgICAgICAgPGRpdlxuICAgICAgICAgICAgICAgICAgICBrZXk9e2luZGV4fVxuICAgICAgICAgICAgICAgICAgICBvbnJlbmRlcj17KG5vZGUpID0+IHNhdmVOb2RlSW5kZXgobm9kZSwgaW5kZXgpfVxuICAgICAgICAgICAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2xlZnQnOiAnMCcsXG4gICAgICAgICAgICAgICAgICAgICAgICAncG9zaXRpb24nOiAnYWJzb2x1dGUnLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ3RvcCc6IGAke2luZGV4ICogaXRlbUhlaWdodH1weGAsXG4gICAgICAgICAgICAgICAgICAgICAgICAnd2lkdGgnOiAnMTAwJScsXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICB7aXRlbX1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICkpO1xuXG4gICAgICAgIHJlbmRlcih3cmFwcGVyISwgaXRlbXMpO1xuICAgIH1cblxuICAgIGxldCByb290Tm9kZTogRWxlbWVudDtcbiAgICBsZXQgcHJldlNjcm9sbFRvcDogbnVtYmVyO1xuICAgIGNvbnN0IHJvb3REaWRNb3VudCA9IHByb3BzLnJvb3QucHJvcHMub25jcmVhdGU7XG4gICAgY29uc3Qgcm9vdERpZFVwZGF0ZSA9IHByb3BzLnJvb3QucHJvcHMub251cGRhdGU7XG4gICAgY29uc3Qgcm9vdERpZFJlbmRlciA9IHByb3BzLnJvb3QucHJvcHMub25yZW5kZXI7XG5cbiAgICByZXR1cm4ge1xuICAgICAgICAuLi5wcm9wcy5yb290LFxuICAgICAgICBwcm9wczoge1xuICAgICAgICAgICAgLi4ucHJvcHMucm9vdC5wcm9wcyxcbiAgICAgICAgICAgIG9uY3JlYXRlOiByb290RGlkTW91bnQsXG4gICAgICAgICAgICBvbnVwZGF0ZTogcm9vdERpZFVwZGF0ZSxcbiAgICAgICAgICAgIG9ucmVuZGVyOiAobm9kZSkgPT4ge1xuICAgICAgICAgICAgICAgIHJvb3ROb2RlID0gbm9kZTtcbiAgICAgICAgICAgICAgICByb290RGlkUmVuZGVyICYmIHJvb3REaWRSZW5kZXIocm9vdE5vZGUpO1xuICAgICAgICAgICAgICAgIC8vIFRPRE86IHJlbW92ZSB0eXBlIGNhc3QgYWZ0ZXIgZGVwZW5kZW5jeSB1cGRhdGVcbiAgICAgICAgICAgICAgICByZW5kZXJDb250ZW50KHJvb3ROb2RlLCBpc05hTihwcm9wcy5zY3JvbGxUb0luZGV4ISkgPyAtMSA6IHByb3BzLnNjcm9sbFRvSW5kZXghKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBvbnNjcm9sbDogKCkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChyb290Tm9kZS5zY3JvbGxUb3AgPT09IHByZXZTY3JvbGxUb3ApIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBwcmV2U2Nyb2xsVG9wID0gcm9vdE5vZGUuc2Nyb2xsVG9wO1xuICAgICAgICAgICAgICAgIHJlbmRlckNvbnRlbnQocm9vdE5vZGUsIC0xKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICAgIGNoaWxkcmVuOiBbXSxcbiAgICB9IGFzIE1hbGV2aWMuU3BlYztcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcbmltcG9ydCB7d2l0aFN0YXRlLCB1c2VTdGF0ZX0gZnJvbSAnbWFsZXZpYy9zdGF0ZSc7XG5cbmltcG9ydCBCdXR0b24gZnJvbSAnLi4vYnV0dG9uJztcbmltcG9ydCBUZXh0Qm94IGZyb20gJy4uL3RleHRib3gnO1xuaW1wb3J0IFZpcnR1YWxTY3JvbGwgZnJvbSAnLi4vdmlydHVhbC1zY3JvbGwnO1xuXG5pbnRlcmZhY2UgU2VsZWN0UHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIHZhbHVlOiBzdHJpbmc7XG4gICAgb3B0aW9uczoge1xuICAgICAgICBbdmFsdWU6IHN0cmluZ106IE1hbGV2aWMuQ2hpbGQ7XG4gICAgfTtcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBTZWxlY3RTdGF0ZSB7XG4gICAgaXNFeHBhbmRlZDogYm9vbGVhbjtcbiAgICBmb2N1c2VkSW5kZXg6IG51bWJlciB8IG51bGw7XG59XG5cbmZ1bmN0aW9uIFNlbGVjdChwcm9wczogU2VsZWN0UHJvcHMpIHtcbiAgICBjb25zdCB7c3RhdGUsIHNldFN0YXRlfSA9IHVzZVN0YXRlPFNlbGVjdFN0YXRlPih7aXNFeHBhbmRlZDogZmFsc2UsIGZvY3VzZWRJbmRleDogbnVsbH0pO1xuICAgIGNvbnN0IHZhbHVlcyA9IE9iamVjdC5rZXlzKHByb3BzLm9wdGlvbnMpO1xuXG4gICAgY29uc3Qge3N0b3JlfSA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCB2YWx1ZU5vZGVzOiBNYXA8c3RyaW5nLCBFbGVtZW50PiA9IHN0b3JlLnZhbHVlTm9kZXMgfHwgKHN0b3JlLnZhbHVlTm9kZXMgPSBuZXcgTWFwKCkpO1xuICAgIGNvbnN0IG5vZGVzVmFsdWVzOiBXZWFrTWFwPEVsZW1lbnQsIHN0cmluZz4gPSBzdG9yZS5ub2Rlc1ZhbHVlcyB8fCAoc3RvcmUubm9kZXNWYWx1ZXMgPSBuZXcgV2Vha01hcCgpKTtcblxuICAgIGZ1bmN0aW9uIG9uUmVuZGVyKG5vZGU6IEVsZW1lbnQpIHtcbiAgICAgICAgc3RvcmUucm9vdE5vZGUgPSBub2RlO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uT3V0ZXJDbGljayhlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGNvbnN0IHIgPSAoc3RvcmUucm9vdE5vZGUgYXMgRWxlbWVudCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgIGlmIChlLmNsaWVudFggPCByLmxlZnQgfHwgZS5jbGllbnRYID4gci5yaWdodCB8fCBlLmNsaWVudFkgPCByLnRvcCB8fCBlLmNsaWVudFkgPiByLmJvdHRvbSkge1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgb25PdXRlckNsaWNrKTtcbiAgICAgICAgICAgIGNvbGxhcHNlTGlzdCgpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25UZXh0SW5wdXQoZTogRXZlbnQpIHtcbiAgICAgICAgY29uc3QgdGV4dCA9IChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KVxuICAgICAgICAgICAgLnZhbHVlXG4gICAgICAgICAgICAudG9Mb3dlckNhc2UoKVxuICAgICAgICAgICAgLnRyaW0oKTtcblxuICAgICAgICBleHBhbmRMaXN0KCk7XG5cbiAgICAgICAgdmFsdWVzLnNvbWUoKHZhbHVlKSA9PiB7XG4gICAgICAgICAgICBpZiAodmFsdWUudG9Mb3dlckNhc2UoKS5pbmRleE9mKHRleHQpID09PSAwKSB7XG4gICAgICAgICAgICAgICAgc2Nyb2xsVG9WYWx1ZSh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uS2V5UHJlc3MoZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgY29uc3QgdmFsdWUgPSBpbnB1dC52YWx1ZTtcbiAgICAgICAgICAgIGlucHV0LmJsdXIoKTtcbiAgICAgICAgICAgIGNvbGxhcHNlTGlzdCgpO1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2Nyb2xsVG9WYWx1ZSh2YWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIHNldFN0YXRlKHtmb2N1c2VkSW5kZXg6IHZhbHVlcy5pbmRleE9mKHZhbHVlKX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uRXhwYW5kQ2xpY2soKSB7XG4gICAgICAgIGlmIChzdGF0ZS5pc0V4cGFuZGVkKSB7XG4gICAgICAgICAgICBjb2xsYXBzZUxpc3QoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGV4cGFuZExpc3QoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGV4cGFuZExpc3QoKSB7XG4gICAgICAgIHNldFN0YXRlKHtpc0V4cGFuZGVkOiB0cnVlfSk7XG4gICAgICAgIHNjcm9sbFRvVmFsdWUocHJvcHMudmFsdWUpO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBvbk91dGVyQ2xpY2ssIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY29sbGFwc2VMaXN0KCkge1xuICAgICAgICBzZXRTdGF0ZSh7aXNFeHBhbmRlZDogZmFsc2V9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblNlbGVjdE9wdGlvbihlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGxldCBjdXJyZW50ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICAgIHdoaWxlIChjdXJyZW50ICYmICFub2Rlc1ZhbHVlcy5oYXMoY3VycmVudCkpIHtcbiAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudEVsZW1lbnQhO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKGN1cnJlbnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlID0gbm9kZXNWYWx1ZXMuZ2V0KGN1cnJlbnQpITtcbiAgICAgICAgICAgIHByb3BzLm9uQ2hhbmdlKHZhbHVlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbGxhcHNlTGlzdCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNhdmVWYWx1ZU5vZGUodmFsdWU6IHN0cmluZywgZG9tTm9kZTogRWxlbWVudCkge1xuICAgICAgICB2YWx1ZU5vZGVzLnNldCh2YWx1ZSwgZG9tTm9kZSk7XG4gICAgICAgIG5vZGVzVmFsdWVzLnNldChkb21Ob2RlLCB2YWx1ZSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gcmVtb3ZlVmFsdWVOb2RlKHZhbHVlOiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgZWwgPSB2YWx1ZU5vZGVzLmdldCh2YWx1ZSk7XG4gICAgICAgIHZhbHVlTm9kZXMuZGVsZXRlKHZhbHVlKTtcbiAgICAgICAgbm9kZXNWYWx1ZXMuZGVsZXRlKGVsISk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXtbXG4gICAgICAgICAgICAgICAgJ3NlbGVjdCcsXG4gICAgICAgICAgICAgICAgc3RhdGUuaXNFeHBhbmRlZCAmJiAnc2VsZWN0LS1leHBhbmRlZCcsXG4gICAgICAgICAgICAgICAgcHJvcHMuY2xhc3MsXG4gICAgICAgICAgICBdfVxuICAgICAgICAgICAgb25yZW5kZXI9e29uUmVuZGVyfVxuICAgICAgICA+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNlbGVjdF9fbGluZVwiPlxuICAgICAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwic2VsZWN0X190ZXh0Ym94XCJcbiAgICAgICAgICAgICAgICAgICAgdmFsdWU9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgICAgICBvbmlucHV0PXtvblRleHRJbnB1dH1cbiAgICAgICAgICAgICAgICAgICAgb25rZXlwcmVzcz17b25LZXlQcmVzc31cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJzZWxlY3RfX2V4cGFuZFwiXG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e29uRXhwYW5kQ2xpY2t9XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNlbGVjdF9fZXhwYW5kX19pY29uXCI+PC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPFZpcnR1YWxTY3JvbGxcbiAgICAgICAgICAgICAgICByb290PXs8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ3NlbGVjdF9fbGlzdCc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnc2VsZWN0X19saXN0LS1leHBhbmRlZCc6IHN0YXRlLmlzRXhwYW5kZWQsXG4gICAgICAgICAgICAgICAgICAgICAgICAnc2VsZWN0X19saXN0LS1zaG9ydCc6IE9iamVjdC5rZXlzKHByb3BzLm9wdGlvbnMpLmxlbmd0aCA8PSA3LFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtvblNlbGVjdE9wdGlvbn1cbiAgICAgICAgICAgICAgICAvPn1cbiAgICAgICAgICAgICAgICBpdGVtcz17T2JqZWN0LmVudHJpZXMocHJvcHMub3B0aW9ucykubWFwKChbdmFsdWUsIGNvbnRlbnRdKSA9PiAoXG4gICAgICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNlbGVjdF9fb3B0aW9uXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIGRhdGE9e3ZhbHVlfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25yZW5kZXI9eyhkb21Ob2RlKSA9PiBzYXZlVmFsdWVOb2RlKHZhbHVlLCBkb21Ob2RlKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9ucmVtb3ZlPXsoKSA9PiByZW1vdmVWYWx1ZU5vZGUodmFsdWUpfVxuICAgICAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgICAgICB7Y29udGVudH1cbiAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgICkpfVxuICAgICAgICAgICAgICAgIHNjcm9sbFRvSW5kZXg9e3N0YXRlLmZvY3VzZWRJbmRleH1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCB3aXRoU3RhdGUoU2VsZWN0KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtTaG9ydGN1dHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aXNGaXJlZm94LCBpc0VkZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7bWVyZ2VDbGFzc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgU2hvcnRjdXRMaW5rUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX07XG4gICAgY29tbWFuZE5hbWU6IHN0cmluZztcbiAgICBzaG9ydGN1dHM6IFNob3J0Y3V0cztcbiAgICB0ZXh0VGVtcGxhdGU6IChzaG9ydGN1dDogc3RyaW5nIHwgbnVsbCkgPT4gc3RyaW5nO1xuICAgIG9uU2V0U2hvcnRjdXQ6IChzaG9ydGN1dDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZyB8IG51bGw+O1xufVxuXG4vKipcbiAqIERpc3BsYXlzIGEgc2hvcnRjdXQgYW5kIG5hdmlnYXRlc1xuICogdG8gQ2hyb21lIENvbW1hbmRzIHBhZ2Ugb24gY2xpY2suXG4gKi9cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNob3J0Y3V0TGluayhwcm9wczogU2hvcnRjdXRMaW5rUHJvcHMpIHtcbiAgICBjb25zdCBzaG9ydGN1dCA9IHByb3BzLnNob3J0Y3V0c1twcm9wcy5jb21tYW5kTmFtZV07XG4gICAgY29uc3Qgc2hvcnRjdXRNZXNzYWdlID0gcHJvcHMudGV4dFRlbXBsYXRlKHNob3J0Y3V0KTtcbiAgICBjb25zdCBjbHMgPSBtZXJnZUNsYXNzKCdzaG9ydGN1dCcsIFtzaG9ydGN1dCA/ICdzaG9ydGN1dC0tc2V0JyA6IG51bGwsIHByb3BzLmNsYXNzXSk7XG5cbiAgICBsZXQgZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MgPSBmYWxzZTtcblxuICAgIGZ1bmN0aW9uIHN0YXJ0RW50ZXJpbmdTaG9ydGN1dChub2RlOiBIVE1MQW5jaG9yRWxlbWVudCkge1xuICAgICAgICBpZiAoZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IHRydWU7XG5cbiAgICAgICAgY29uc3QgaW5pdGlhbFRleHQgPSBub2RlLnRleHRDb250ZW50O1xuICAgICAgICBub2RlLnRleHRDb250ZW50ID0gJy4uLuKMqCc7XG5cbiAgICAgICAgLy8gTm90ZTogdGhlc2UgdmFyaWFibGVzIGFyZSBmdW5jdGlvbi1nbG9iYWwgdG8gYmUgYWJsZSB0byB1cGRhdGUgc2hvcnRjdXQgZGlzcGxheSxcbiAgICAgICAgLy8gYnV0IHRoZXkgYXJlIG92ZXJ3cml0dGVuIHJpZ2h0IGJlZm9yZSBzaG9ydGN1dCBpcyBzZXQuXG4gICAgICAgIGxldCBjdHJsID0gZmFsc2UsIGFsdCA9IGZhbHNlLCBjb21tYW5kID0gZmFsc2UsIHNoaWZ0ID0gZmFsc2UsIGtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cbiAgICAgICAgZnVuY3Rpb24gdXBkYXRlU2hvcnRjdXQoKSB7XG4gICAgICAgICAgICBpZiAoIWVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3Qgc2hvcnRjdXQgPSBgJHtjdHJsID8gJ0N0cmwrJyA6ICcnfSR7YWx0ID8gJ0FsdCsnIDogY29tbWFuZCA/ICdDb21tYW5kKycgOiAnJ30ke3NoaWZ0ID8gJ1NoaWZ0KycgOiAnJ30ke2tleSA/IGtleSA6ICcnfWA7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gc2hvcnRjdXQ7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbktleURvd24oZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICAgY3RybCA9IGUuY3RybEtleTtcbiAgICAgICAgICAgIGFsdCA9IGUuYWx0S2V5O1xuICAgICAgICAgICAgY29tbWFuZCA9IGUubWV0YUtleTtcbiAgICAgICAgICAgIHNoaWZ0ID0gZS5zaGlmdEtleTtcblxuICAgICAgICAgICAga2V5ID0gbnVsbDtcbiAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJy4nKSB7XG4gICAgICAgICAgICAgICAga2V5ID0gJ1BlcmlvZCc7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnLCcpIHtcbiAgICAgICAgICAgICAgICBrZXkgPSAnQ29tbWEnO1xuICAgICAgICAgICAgfSBlbHNlIGlmICgvXkRpZ2l0WzAtOV0kLy50ZXN0KGUuY29kZSkpIHtcbiAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgZGlnaXQga2V5XG4gICAgICAgICAgICAgICAgLy8gZS5rZXkgY2FuIGJlIGluYWNjdXJhdGUgaWYgU2hpZnQgaXMgYWxzbyBwcmVzc2VkXG4gICAgICAgICAgICAgICAga2V5ID0gZS5jb2RlLnN1YnN0cmluZyg1LCA2KTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoL15LZXlbQS1aXSQvLnRlc3QoZS5jb2RlKSkge1xuICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBsZXR0ZXIga2V5XG4gICAgICAgICAgICAgICAgaWYgKC9eW0EtWmEtel0kLy50ZXN0KGUua2V5KSkge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgbGV0dGVyIGtleSwgb24gYSBMYXRpbi1saWtlIGxheW91dCwgYW5kIGhhcyBubyBhY2NlbnRzXG4gICAgICAgICAgICAgICAgICAgIC8vIEl0IGNhbiBiZSB1c2VkIGFzIGEgc2hvcnRjdXQsIGJ1dCBlLmNvZGUgZG9lcyBub3QgaGF2ZSB0byBtYXRjaCBlLmtleVxuICAgICAgICAgICAgICAgICAgICAvLyBlLmtleSBtYXRjaGVzIHdoYXQgRmlyZWZveCBkaXNwbGF5cyBvbiBhYm91dDphZGRvbnMgYW5kIGl0IHJlcHJlc2VudHMgdGhlIHNvZnR3YXJlXG4gICAgICAgICAgICAgICAgICAgIC8vIGludGVycHJldGF0aW9uIG9mIHRoZSBrZXkgY29uc2lkZXJpbmcgdGhlIGFjdGl2ZSBrZXlib2FyZCBsYXlvdXRcbiAgICAgICAgICAgICAgICAgICAgLy8gZS5jb2RlIHJlcHJlc2VudHMgdGhlIHBoeXNpY2FsIGxvY2F0aW9uIG9mIHRoZSBrZXksIGlnbm9yaW5nIHRoZSBrZXlib2FyZCBsYXlvdXRcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhlcmVmb3JlIHdlIHVzZSB0aGUgZS5rZXkgY29udmVydGVkIHRvIHVwcGVyIGNhc2UuXG4gICAgICAgICAgICAgICAgICAgIGtleSA9IGUua2V5LnRvVXBwZXJDYXNlKCk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleUNvZGUgIT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhpcyBpcyBhIGxldHRlciBrZXkgb24gYSBub24tbGF0aW4gbGF5b3V0IG9yIG9uIExhdGluIGxheW91dCB3aXRoIGFjY2VudHMsXG4gICAgICAgICAgICAgICAgICAgIC8vIGJ1dCBpdCBpcyBpbnRlcm5hbGx5IHJlcHJvZHVjaWJsZSBieSBGaXJlZm94XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoaXMgY2hlY2sgcmVsaWVzIG9uIGRlcHJlY2F0ZWQgZS5rZXlDb2RlIGJlY2F1c2UgaXQgYWN0dWFsbHkgcmVwcmVzZW50cyB0aGUgaW50ZXJuYWxcbiAgICAgICAgICAgICAgICAgICAgLy8gaW1wbGVtZW50YXRpb24tZGVwZW5kZW50IHZhbHVlLiBUaGUgYWN0dWFsIGtleSBjb21lcyBmcm9tIG5vbi1kZXByZWNhdGVkIGUuY29kZVxuICAgICAgICAgICAgICAgICAgICAvLyBGb3IgZGV0YWlscyBzZWUgaHR0cHM6Ly9kZXZlbG9wZXIubW96aWxsYS5vcmcvZG9jcy9XZWIvQVBJL0tleWJvYXJkRXZlbnQva2V5Q29kZVxuICAgICAgICAgICAgICAgICAgICBrZXkgPSBlLmNvZGUuc3Vic3RyaW5nKDMpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAvLyBUaGlzIGxldHRlciBpcyBub3Qgd2VsbC1yZXByZXNlbnRlZCBieSBGaXJlZm94LCBwcm9iYWJseSBiZWNhdXNlIGl0IGlzIGEgTGF0aW4tbGlrZVxuICAgICAgICAgICAgICAgIC8vIGtleSB3aXRoIGFjY2VudC4gVGhpcyBrZXkgd2lsbCBub3Qgd29yaywgZXZlbiBpZiBzZXQgdmlhIGFib3V0OmFkZG9uc1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICB1cGRhdGVTaG9ydGN1dCgpO1xuXG4gICAgICAgICAgICBpZiAoKGN0cmwgfHwgYWx0IHx8IGNvbW1hbmQgfHwgc2hpZnQpICYmIGtleSkge1xuICAgICAgICAgICAgICAgIHJlbW92ZUxpc3RlbmVycygpO1xuICAgICAgICAgICAgICAgIG5vZGUuYmx1cigpO1xuICAgICAgICAgICAgICAgIGNvbnN0IHNob3J0Y3V0ID0gYCR7Y3RybCA/ICdDdHJsKycgOiAnJ30ke2FsdCA/ICdBbHQrJyA6IGNvbW1hbmQgPyAnQ29tbWFuZCsnIDogJyd9JHtzaGlmdCA/ICdTaGlmdCsnIDogJyd9JHtrZXkgPyBrZXkgOiAnJ31gO1xuICAgICAgICAgICAgICAgIHByb3BzLm9uU2V0U2hvcnRjdXQoc2hvcnRjdXQpLnRoZW4oKHNob3J0Y3V0KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIG5vZGUuY2xhc3NMaXN0LnJlbW92ZSgnc2hvcnRjdXQtLWVkaXQnKTtcbiAgICAgICAgICAgICAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHByb3BzLnRleHRUZW1wbGF0ZShzaG9ydGN1dCk7XG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBOb3RlOiB0ZWNobmljYWxseSwgdGhlcmUgYXJlIGxlZnQgYW5kIHJpZ2h0IGtleXMgZm9yIGFsbCBvZiB0aGVzZSxcbiAgICAgICAgLy8gYnV0IG1vc3QgcGVvcGxlIHdvbid0IGNsaWNrIHR3byBpZGVudGljYWwga2V5cyBhdCBvbmNlXG4gICAgICAgIGZ1bmN0aW9uIG9uS2V5VXAoZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnQ29udHJvbCcpIHtcbiAgICAgICAgICAgICAgICBjdHJsID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQWx0Jykge1xuICAgICAgICAgICAgICAgIGFsdCA9IGZhbHNlO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0NvbW1hbmQnKSB7XG4gICAgICAgICAgICAgICAgY29tbWFuZCA9IGZhbHNlO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ1NoaWZ0Jykge1xuICAgICAgICAgICAgICAgIHNoaWZ0ID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGtleSA9IG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB1cGRhdGVTaG9ydGN1dCgpO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25CbHVyKCkge1xuICAgICAgICAgICAgcmVtb3ZlTGlzdGVuZXJzKCk7XG4gICAgICAgICAgICBub2RlLmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3J0Y3V0LS1lZGl0Jyk7XG4gICAgICAgICAgICBpZiAoZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gaW5pdGlhbFRleHQ7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IGZhbHNlO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXJzKCkge1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbktleURvd24sIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9IGFzIEV2ZW50TGlzdGVuZXJPcHRpb25zKTtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXl1cCcsIG9uS2V5VXAsIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9IGFzIEV2ZW50TGlzdGVuZXJPcHRpb25zKTtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdibHVyJywgb25CbHVyLCB7Y2FwdHVyZTogdHJ1ZSwgb25jZTogdHJ1ZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICB9XG5cbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbktleURvd24sIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9KTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgb25LZXlVcCwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0pO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignYmx1cicsIG9uQmx1ciwge2NhcHR1cmU6IHRydWUsIG9uY2U6IHRydWV9KTtcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuYWRkKCdzaG9ydGN1dC0tZWRpdCcpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uQ2xpY2soZTogRXZlbnQpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICBzdGFydEVudGVyaW5nU2hvcnRjdXQoZS50YXJnZXQgYXMgSFRNTEFuY2hvckVsZW1lbnQpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGlmIChpc0VkZ2UpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7XG4gICAgICAgICAgICAgICAgdXJsOiBgZWRnZTovL2V4dGVuc2lvbnMvc2hvcnRjdXRzYCxcbiAgICAgICAgICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjaHJvbWUudGFicy5jcmVhdGUoe1xuICAgICAgICAgICAgdXJsOiBgY2hyb21lOi8vZXh0ZW5zaW9ucy9jb25maWd1cmVDb21tYW5kcyNjb21tYW5kLSR7Y2hyb21lLnJ1bnRpbWUuaWR9LSR7cHJvcHMuY29tbWFuZE5hbWV9YCxcbiAgICAgICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25SZW5kZXIobm9kZTogSFRNTEFuY2hvckVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHNob3J0Y3V0TWVzc2FnZTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8YVxuICAgICAgICAgICAgY2xhc3M9e2Nsc31cbiAgICAgICAgICAgIGhyZWY9XCIjXCJcbiAgICAgICAgICAgIG9uY2xpY2s9e29uQ2xpY2t9XG4gICAgICAgICAgICBvbmNyZWF0ZT17b25SZW5kZXJ9XG4gICAgICAgID48L2E+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBmdW5jdGlvbiB0aHJvdHRsZTxUIGV4dGVuZHMoLi4uYXJnczogYW55W10pID0+IGFueT4oY2FsbGJhY2s6IFQpOiBUICYge2NhbmNlbDogKCkgPT4gdm9pZH0ge1xuICAgIGxldCBwZW5kaW5nID0gZmFsc2U7XG4gICAgbGV0IGZyYW1lSWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICAgIGxldCBsYXN0QXJnczogYW55W107XG5cbiAgICBjb25zdCB0aHJvdHRsZWQ6IFQgPSAoKC4uLmFyZ3M6IGFueVtdKSA9PiB7XG4gICAgICAgIGxhc3RBcmdzID0gYXJncztcbiAgICAgICAgaWYgKGZyYW1lSWQpIHtcbiAgICAgICAgICAgIHBlbmRpbmcgPSB0cnVlO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY2FsbGJhY2soLi4ubGFzdEFyZ3MpO1xuICAgICAgICAgICAgZnJhbWVJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7XG4gICAgICAgICAgICAgICAgZnJhbWVJZCA9IG51bGw7XG4gICAgICAgICAgICAgICAgaWYgKHBlbmRpbmcpIHtcbiAgICAgICAgICAgICAgICAgICAgY2FsbGJhY2soLi4ubGFzdEFyZ3MpO1xuICAgICAgICAgICAgICAgICAgICBwZW5kaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9KSBhcyBhbnk7XG5cbiAgICBjb25zdCBjYW5jZWwgPSAoKSA9PiB7XG4gICAgICAgIC8vIFRPRE86IHJlc29sdmUgY2FzdCBvbmNlIHR5cGVzIGFyZSB1cGRhdGVkXG4gICAgICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKGZyYW1lSWQhKTtcbiAgICAgICAgcGVuZGluZyA9IGZhbHNlO1xuICAgICAgICBmcmFtZUlkID0gbnVsbDtcbiAgICB9O1xuXG4gICAgcmV0dXJuIE9iamVjdC5hc3NpZ24odGhyb3R0bGVkLCB7Y2FuY2VsfSk7XG59XG5cbnR5cGUgVGFzayA9ICgpID0+IHZvaWQ7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBBc3luY1Rhc2tRdWV1ZSB7XG4gICAgYWRkOiAodGFzazogVGFzaykgPT4gdm9pZDtcbiAgICBjYW5jZWw6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBc3luY1Rhc2tzUXVldWUoKTogQXN5bmNUYXNrUXVldWUge1xuICAgIGNvbnN0IHRhc2tzOiBUYXNrW10gPSBbXTtcbiAgICBsZXQgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgICBmdW5jdGlvbiBydW5UYXNrcygpIHtcbiAgICAgICAgbGV0IHRhc2s6IFRhc2sgfCB1bmRlZmluZWQ7XG4gICAgICAgIHdoaWxlICgodGFzayA9IHRhc2tzLnNoaWZ0KCkpKSB7XG4gICAgICAgICAgICB0YXNrKCk7XG4gICAgICAgIH1cbiAgICAgICAgZnJhbWVJZCA9IG51bGw7XG4gICAgICAgIGlmIChfX1RFU1RfXykge1xuICAgICAgICAgICAgZG9jdW1lbnQuZGlzcGF0Y2hFdmVudChuZXcgQ3VzdG9tRXZlbnQoJ19fZGFya3JlYWRlcl9fdGVzdF9fYXN5bmNRdWV1ZUNvbXBsZXRlJykpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gYWRkKHRhc2s6IFRhc2spIHtcbiAgICAgICAgdGFza3MucHVzaCh0YXNrKTtcbiAgICAgICAgaWYgKCFmcmFtZUlkKSB7XG4gICAgICAgICAgICBmcmFtZUlkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHJ1blRhc2tzKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNhbmNlbCgpIHtcbiAgICAgICAgdGFza3Muc3BsaWNlKDApO1xuICAgICAgICAvLyBUT0RPOiByZXNvbHZlIGNhc3Qgb25jZSB0eXBlcyBhcmUgdXBkYXRlZFxuICAgICAgICBjYW5jZWxBbmltYXRpb25GcmFtZShmcmFtZUlkISk7XG4gICAgICAgIGZyYW1lSWQgPSBudWxsO1xuICAgIH1cblxuICAgIHJldHVybiB7YWRkLCBjYW5jZWx9O1xufVxuXG5jb25zdCBkZWxheVRva2VucyA9IG5ldyBTZXQ8c3ltYm9sPjtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlcXVlc3RBbmltYXRpb25GcmFtZU9uY2UodG9rZW46IHN5bWJvbCwgY2FsbGJhY2s6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBpZiAoZGVsYXlUb2tlbnMuaGFzKHRva2VuKSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIGRlbGF5VG9rZW5zLmFkZCh0b2tlbik7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHtcbiAgICAgICAgZGVsYXlUb2tlbnMuZGVsZXRlKHRva2VuKTtcbiAgICAgICAgY2FsbGJhY2soKTtcbiAgICB9KTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtzY2FsZSwgY2xhbXB9IGZyb20gJy4uLy4uLy4uL3V0aWxzL21hdGgnO1xuaW1wb3J0IHt0aHJvdHRsZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdGhyb3R0bGUnO1xuXG5pbnRlcmZhY2UgU2xpZGVyUHJvcHMge1xuICAgIHZhbHVlOiBudW1iZXI7XG4gICAgbWluOiBudW1iZXI7XG4gICAgbWF4OiBudW1iZXI7XG4gICAgc3RlcDogbnVtYmVyO1xuICAgIGZvcm1hdFZhbHVlOiAodmFsdWU6IG51bWJlcikgPT4gc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IG51bWJlcikgPT4gdm9pZDtcbiAgICBvblByZXZpZXc/OiAodmFsdWU6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFNsaWRlclN0b3JlIHtcbiAgICBpc0FjdGl2ZTogYm9vbGVhbjtcbiAgICBhY3RpdmVWYWx1ZTogbnVtYmVyIHwgbnVsbDtcbiAgICBhY3RpdmVQcm9wczogU2xpZGVyUHJvcHM7XG4gICAgdHJhY2tOb2RlOiBIVE1MRWxlbWVudDtcbiAgICB0aHVtYk5vZGU6IEhUTUxFbGVtZW50O1xuICAgIHdoZWVsVGltZW91dElkOiBudW1iZXI7XG4gICAgd2hlZWxWYWx1ZTogbnVtYmVyIHwgbnVsbDtcbn1cblxuZnVuY3Rpb24gc3RpY2tUb1N0ZXAoeDogbnVtYmVyLCBzdGVwOiBudW1iZXIpIHtcbiAgICBjb25zdCBzID0gTWF0aC5yb3VuZCh4IC8gc3RlcCkgKiBzdGVwO1xuICAgIGNvbnN0IGV4cCA9IE1hdGguZmxvb3IoTWF0aC5sb2cxMChzdGVwKSk7XG4gICAgaWYgKGV4cCA+PSAwKSB7XG4gICAgICAgIGNvbnN0IG0gPSAxMCAqKiBleHA7XG4gICAgICAgIHJldHVybiBNYXRoLnJvdW5kKHMgLyBtKSAqIG07XG4gICAgfVxuICAgIGNvbnN0IG0gPSAxMCAqKiAtZXhwO1xuICAgIHJldHVybiBNYXRoLnJvdW5kKHMgKiBtKSAvIG07XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNsaWRlcihwcm9wczogU2xpZGVyUHJvcHMpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBTbGlkZXJTdG9yZSA9IGNvbnRleHQuc3RvcmU7XG5cbiAgICBzdG9yZS5hY3RpdmVQcm9wcyA9IHByb3BzO1xuXG4gICAgZnVuY3Rpb24gb25Sb290Q3JlYXRlKHJvb3ROb2RlOiBIVE1MRWxlbWVudCkge1xuICAgICAgICByb290Tm9kZS5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgb25Qb2ludGVyRG93biwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgcm9vdE5vZGUuYWRkRXZlbnRMaXN0ZW5lcignd2hlZWwnLCBvbldoZWVsLCB7cGFzc2l2ZTogZmFsc2V9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzYXZlVHJhY2tOb2RlKGVsOiBIVE1MRWxlbWVudCkge1xuICAgICAgICBzdG9yZS50cmFja05vZGUgPSBlbDtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnZXRUcmFja05vZGUoKSB7XG4gICAgICAgIHJldHVybiBzdG9yZS50cmFja05vZGUgYXMgSFRNTEVsZW1lbnQ7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZVRodW1iTm9kZShlbDogSFRNTEVsZW1lbnQpIHtcbiAgICAgICAgc3RvcmUudGh1bWJOb2RlID0gZWw7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZ2V0VGh1bWJOb2RlKCkge1xuICAgICAgICByZXR1cm4gc3RvcmUudGh1bWJOb2RlIGFzIEhUTUxFbGVtZW50O1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uUG9pbnRlckRvd24oc3RhcnRFdnQ6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0FjdGl2ZSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3Qge1xuICAgICAgICAgICAgZ2V0Q2xpZW50WCxcbiAgICAgICAgICAgIHBvaW50ZXJNb3ZlRXZlbnQsXG4gICAgICAgICAgICBwb2ludGVyVXBFdmVudCxcbiAgICAgICAgfSA9ICgoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBpc1RvdWNoRXZlbnQgPVxuICAgICAgICAgICAgICAgIHR5cGVvZiBUb3VjaEV2ZW50ICE9PSAndW5kZWZpbmVkJyAmJlxuICAgICAgICAgICAgICAgIHN0YXJ0RXZ0IGluc3RhbmNlb2YgVG91Y2hFdmVudDtcbiAgICAgICAgICAgIGNvbnN0IHRvdWNoSWQgPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgICAgICAgICA/IChzdGFydEV2dCBhcyBUb3VjaEV2ZW50KS5jaGFuZ2VkVG91Y2hlc1swXS5pZGVudGlmaWVyXG4gICAgICAgICAgICAgICAgOiBudWxsO1xuXG4gICAgICAgICAgICBmdW5jdGlvbiBnZXRUb3VjaChlOiBUb3VjaEV2ZW50KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgZmluZCA9ICh0b3VjaGVzOiBUb3VjaExpc3QpID0+IEFycmF5LmZyb20odG91Y2hlcykuZmluZCgodCkgPT4gdC5pZGVudGlmaWVyID09PSB0b3VjaElkKSE7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZpbmQoZS5jaGFuZ2VkVG91Y2hlcykgfHwgZmluZChlLnRvdWNoZXMpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBmdW5jdGlvbiBnZXRDbGllbnRYKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSB7XG4gICAgICAgICAgICAgICAgY29uc3Qge2NsaWVudFh9ID0gaXNUb3VjaEV2ZW50XG4gICAgICAgICAgICAgICAgICAgID8gZ2V0VG91Y2goZSBhcyBUb3VjaEV2ZW50KVxuICAgICAgICAgICAgICAgICAgICA6IGUgYXMgTW91c2VFdmVudDtcbiAgICAgICAgICAgICAgICByZXR1cm4gY2xpZW50WDtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgY29uc3QgcG9pbnRlck1vdmVFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaG1vdmUnIDogJ21vdXNlbW92ZSc7XG4gICAgICAgICAgICBjb25zdCBwb2ludGVyVXBFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaGVuZCcgOiAnbW91c2V1cCc7XG5cbiAgICAgICAgICAgIHJldHVybiB7Z2V0Q2xpZW50WCwgcG9pbnRlck1vdmVFdmVudCwgcG9pbnRlclVwRXZlbnR9O1xuICAgICAgICB9KSgpO1xuXG4gICAgICAgIGNvbnN0IGR4ID0gKCgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IHRodW1iUmVjdCA9IGdldFRodW1iTm9kZSgpLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICAgICAgY29uc3Qgc3RhcnRDbGllbnRYID0gZ2V0Q2xpZW50WChzdGFydEV2dCk7XG4gICAgICAgICAgICBjb25zdCBpc1RodW1iUHJlc3NlZCA9IHN0YXJ0Q2xpZW50WCA+PSB0aHVtYlJlY3QubGVmdCAmJiBzdGFydENsaWVudFggPD0gdGh1bWJSZWN0LnJpZ2h0O1xuICAgICAgICAgICAgcmV0dXJuIGlzVGh1bWJQcmVzc2VkID8gKHRodW1iUmVjdC5sZWZ0ICsgdGh1bWJSZWN0LndpZHRoIC8gMiAtIHN0YXJ0Q2xpZW50WCkgOiAwO1xuICAgICAgICB9KSgpO1xuXG4gICAgICAgIGZ1bmN0aW9uIGdldEV2ZW50VmFsdWUoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHttaW4sIG1heH0gPSBzdG9yZS5hY3RpdmVQcm9wcztcbiAgICAgICAgICAgIGNvbnN0IGNsaWVudFggPSBnZXRDbGllbnRYKGUpO1xuICAgICAgICAgICAgY29uc3QgcmVjdCA9IGdldFRyYWNrTm9kZSgpLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICAgICAgY29uc3Qgc2NhbGVkID0gc2NhbGUoY2xpZW50WCArIGR4LCByZWN0LmxlZnQsIHJlY3QucmlnaHQsIG1pbiwgbWF4KTtcbiAgICAgICAgICAgIGNvbnN0IGNsYW1wZWQgPSBjbGFtcChzY2FsZWQsIG1pbiwgbWF4KTtcbiAgICAgICAgICAgIHJldHVybiBjbGFtcGVkO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25Qb2ludGVyTW92ZShlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkge1xuICAgICAgICAgICAgY29uc3QgdmFsdWUgPSBnZXRFdmVudFZhbHVlKGUpO1xuICAgICAgICAgICAgc3RvcmUuYWN0aXZlVmFsdWUgPSB2YWx1ZTtcbiAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuXG4gICAgICAgICAgICBjb25zdCB7b25QcmV2aWV3fSA9IHN0b3JlLmFjdGl2ZVByb3BzO1xuICAgICAgICAgICAgb25QcmV2aWV3Py4odmFsdWUpO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25Qb2ludGVyVXAoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgICAgIHVuc3Vic2NyaWJlKCk7XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IGdldEV2ZW50VmFsdWUoZSk7XG4gICAgICAgICAgICBzdG9yZS5pc0FjdGl2ZSA9IGZhbHNlO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICBzdG9yZS5hY3RpdmVWYWx1ZSA9IG51bGw7XG5cbiAgICAgICAgICAgIGNvbnN0IHtvbkNoYW5nZSwgc3RlcH0gPSBzdG9yZS5hY3RpdmVQcm9wcztcbiAgICAgICAgICAgIG9uQ2hhbmdlKHN0aWNrVG9TdGVwKHZhbHVlLCBzdGVwKSk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbktleVByZXNzKGU6IEtleWJvYXJkRXZlbnQpIHtcbiAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcbiAgICAgICAgICAgICAgICB1bnN1YnNjcmliZSgpO1xuICAgICAgICAgICAgICAgIHN0b3JlLmlzQWN0aXZlID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgc3RvcmUuYWN0aXZlVmFsdWUgPSBudWxsO1xuICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gc3Vic2NyaWJlKCkge1xuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlwcmVzcycsIG9uS2V5UHJlc3MsIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiB1bnN1YnNjcmliZSgpIHtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKHBvaW50ZXJNb3ZlRXZlbnQsIG9uUG9pbnRlck1vdmUpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwKTtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlwcmVzcycsIG9uS2V5UHJlc3MpO1xuICAgICAgICB9XG5cbiAgICAgICAgc3Vic2NyaWJlKCk7XG4gICAgICAgIHN0b3JlLmlzQWN0aXZlID0gdHJ1ZTtcbiAgICAgICAgc3RvcmUuYWN0aXZlVmFsdWUgPSBnZXRFdmVudFZhbHVlKHN0YXJ0RXZ0KTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZ2V0VmFsdWUoKSB7XG4gICAgICAgIHJldHVybiBzdG9yZS5hY3RpdmVWYWx1ZSA9PSBudWxsID8gcHJvcHMudmFsdWUgOiBzdG9yZS5hY3RpdmVWYWx1ZTtcbiAgICB9XG5cbiAgICBjb25zdCBwZXJjZW50ID0gc2NhbGUoZ2V0VmFsdWUoKSwgcHJvcHMubWluLCBwcm9wcy5tYXgsIDAsIDEwMCk7XG4gICAgY29uc3QgdGh1bWJQb3NpdGlvblN0eWxlVmFsdWUgPSBgJHtwZXJjZW50fSVgO1xuICAgIGNvbnN0IHNob3VsZEZsaXBUZXh0ID0gcGVyY2VudCA+IDc1O1xuICAgIGNvbnN0IGZvcm1hdHRlZFZhbHVlID0gcHJvcHMuZm9ybWF0VmFsdWUoXG4gICAgICAgIHN0aWNrVG9TdGVwKGdldFZhbHVlKCksIHByb3BzLnN0ZXApXG4gICAgKTtcblxuICAgIGZ1bmN0aW9uIHNjYWxlV2hlZWxEZWx0YShkZWx0YTogbnVtYmVyKSB7XG4gICAgICAgIHJldHVybiBzY2FsZShkZWx0YSwgMCwgLTEwMDAsIDAsIHByb3BzLm1heCAtIHByb3BzLm1pbik7XG4gICAgfVxuXG4gICAgY29uc3QgcmVmcmVzaE9uV2hlZWwgPSB0aHJvdHRsZSgoKSA9PiB7XG4gICAgICAgIHN0b3JlLmFjdGl2ZVZhbHVlID0gc3RpY2tUb1N0ZXAoc3RvcmUud2hlZWxWYWx1ZSEsIHByb3BzLnN0ZXApO1xuICAgICAgICBzdG9yZS53aGVlbFRpbWVvdXRJZCA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHN0b3JlLmFjdGl2ZVZhbHVlICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICBjb25zdCB7b25DaGFuZ2V9ID0gc3RvcmUuYWN0aXZlUHJvcHM7XG4gICAgICAgICAgICAgICAgb25DaGFuZ2Uoc3RvcmUuYWN0aXZlVmFsdWUpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgc3RvcmUuaXNBY3RpdmUgPSBmYWxzZTtcbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZVZhbHVlID0gbnVsbDtcbiAgICAgICAgICAgIHN0b3JlLndoZWVsVmFsdWUgPSBudWxsO1xuICAgICAgICB9LCA0MDApO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9KTtcblxuICAgIGZ1bmN0aW9uIG9uV2hlZWwoZXZlbnQ6IFdoZWVsRXZlbnQpIHtcbiAgICAgICAgaWYgKHN0b3JlLndoZWVsVmFsdWUgPT0gbnVsbCkge1xuICAgICAgICAgICAgc3RvcmUud2hlZWxWYWx1ZSA9IGdldFZhbHVlKCk7XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUuaXNBY3RpdmUgPSB0cnVlO1xuICAgICAgICBjbGVhclRpbWVvdXQoc3RvcmUud2hlZWxUaW1lb3V0SWQpO1xuICAgICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBjb25zdCBhY2N1bXVsYXRlZFZhbHVlID0gc3RvcmUud2hlZWxWYWx1ZSArIHNjYWxlV2hlZWxEZWx0YShldmVudC5kZWx0YVkpO1xuICAgICAgICBzdG9yZS53aGVlbFZhbHVlID0gY2xhbXAoYWNjdW11bGF0ZWRWYWx1ZSwgcHJvcHMubWluLCBwcm9wcy5tYXgpO1xuICAgICAgICByZWZyZXNoT25XaGVlbCgpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz17eydzbGlkZXInOiB0cnVlLCAnc2xpZGVyLS1hY3RpdmUnOiBzdG9yZS5pc0FjdGl2ZX19XG4gICAgICAgICAgICBvbmNyZWF0ZT17b25Sb290Q3JlYXRlfVxuICAgICAgICAgICAgb25tb3VzZWRvd249e29uUG9pbnRlckRvd259XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzbGlkZXJfX3RyYWNrXCJcbiAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZVRyYWNrTm9kZX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNsaWRlcl9fdHJhY2tfX2ZpbGxcIlxuICAgICAgICAgICAgICAgICAgICBzdHlsZT17e3dpZHRoOiB0aHVtYlBvc2l0aW9uU3R5bGVWYWx1ZX19XG4gICAgICAgICAgICAgICAgPjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic2xpZGVyX190aHVtYi13cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJzbGlkZXJfX3RodW1iXCJcbiAgICAgICAgICAgICAgICAgICAgb25jcmVhdGU9e3NhdmVUaHVtYk5vZGV9XG4gICAgICAgICAgICAgICAgICAgIHN0eWxlPXt7bGVmdDogdGh1bWJQb3NpdGlvblN0eWxlVmFsdWV9fVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ3NsaWRlcl9fdGh1bWJfX3ZhbHVlJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnc2xpZGVyX190aHVtYl9fdmFsdWUtLWZsaXAnOiBzaG91bGRGbGlwVGV4dCxcbiAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtmb3JtYXR0ZWRWYWx1ZX1cbiAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic2xpZGVyX192YWx1ZVwiPlxuICAgICAgICAgICAgICAgIHtmb3JtYXR0ZWRWYWx1ZX1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgVGFiUHJvcHMge1xuICAgIGlzQWN0aXZlOiBib29sZWFuO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUYWIoe2lzQWN0aXZlfTogVGFiUHJvcHMsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICBjb25zdCB0YWJDbHMgPSB7XG4gICAgICAgICd0YWItcGFuZWxfX3RhYic6IHRydWUsXG4gICAgICAgICd0YWItcGFuZWxfX3RhYi0tYWN0aXZlJzogaXNBY3RpdmUsXG4gICAgfTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9e3RhYkNsc30+XG4gICAgICAgICAgICB7Y2hpbGRyZW59XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmltcG9ydCBUYWIgZnJvbSAnLi90YWInO1xuXG5pbnRlcmZhY2UgVGFiUGFuZWxQcm9wcyB7XG4gICAgdGFiczoge1xuICAgICAgICBbbmFtZTogc3RyaW5nXTogTWFsZXZpYy5DaGlsZDtcbiAgICB9O1xuICAgIHRhYkxhYmVsczoge1xuICAgICAgICBbbmFtZTogc3RyaW5nXTogc3RyaW5nO1xuICAgIH07XG4gICAgYWN0aXZlVGFiOiBzdHJpbmc7XG4gICAgb25Td2l0Y2hUYWI6IChuYW1lOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRhYlBhbmVsKHByb3BzOiBUYWJQYW5lbFByb3BzKSB7XG4gICAgY29uc3QgdGFic05hbWVzID0gT2JqZWN0LmtleXMocHJvcHMudGFicyk7XG5cbiAgICBmdW5jdGlvbiBpc0FjdGl2ZVRhYihuYW1lOiBzdHJpbmcsIGluZGV4OiBudW1iZXIpIHtcbiAgICAgICAgcmV0dXJuIChuYW1lID09IG51bGxcbiAgICAgICAgICAgID8gaW5kZXggPT09IDBcbiAgICAgICAgICAgIDogbmFtZSA9PT0gcHJvcHMuYWN0aXZlVGFiXG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3QgYnV0dG9ucyA9IHRhYnNOYW1lcy5tYXAoKG5hbWUsIGkpID0+IHtcbiAgICAgICAgY29uc3QgYnRuQ2xzID0ge1xuICAgICAgICAgICAgJ3RhYi1wYW5lbF9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICd0YWItcGFuZWxfX2J1dHRvbi0tYWN0aXZlJzogaXNBY3RpdmVUYWIobmFtZSwgaSksXG4gICAgICAgIH07XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgY2xhc3M9e2J0bkNsc31cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiBwcm9wcy5vblN3aXRjaFRhYihuYW1lKX1cbiAgICAgICAgICAgID57cHJvcHMudGFiTGFiZWxzW25hbWVdfTwvQnV0dG9uPlxuICAgICAgICApO1xuICAgIH0pO1xuXG4gICAgY29uc3QgdGFicyA9IHRhYnNOYW1lcy5tYXAoKG5hbWUsIGkpID0+IChcbiAgICAgICAgPFRhYiBpc0FjdGl2ZT17aXNBY3RpdmVUYWIobmFtZSwgaSl9PlxuICAgICAgICAgICAge3Byb3BzLnRhYnNbbmFtZV19XG4gICAgICAgIDwvVGFiPlxuICAgICkpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz1cInRhYi1wYW5lbFwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInRhYi1wYW5lbF9fYnV0dG9uc1wiPlxuICAgICAgICAgICAgICAgIHtidXR0b25zfVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwidGFiLXBhbmVsX190YWJzXCI+XG4gICAgICAgICAgICAgICAge3RhYnN9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IFRleHRCb3ggZnJvbSAnLi4vdGV4dGJveCc7XG5pbXBvcnQgVmlydHVhbFNjcm9sbCBmcm9tICcuLi92aXJ0dWFsLXNjcm9sbCc7XG5cbmludGVyZmFjZSBUZXh0TGlzdFByb3BzIHtcbiAgICB2YWx1ZXM6IHN0cmluZ1tdO1xuICAgIHBsYWNlaG9sZGVyOiBzdHJpbmc7XG4gICAgaXNGb2N1c2VkPzogYm9vbGVhbjtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBvbkNoYW5nZTogKHZhbHVlczogc3RyaW5nW10pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRleHRMaXN0KHByb3BzOiBUZXh0TGlzdFByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb250ZXh0LnN0b3JlLmluZGljZXMgPSBjb250ZXh0LnN0b3JlLmluZGljZXMgfHwgbmV3IFdlYWtNYXAoKTtcblxuICAgIGZ1bmN0aW9uIG9uVGV4dENoYW5nZShlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkge1xuICAgICAgICBjb25zdCBpbmRleCA9IGNvbnRleHQuc3RvcmUuaW5kaWNlcy5nZXQoZS50YXJnZXQpO1xuICAgICAgICBjb25zdCB2YWx1ZXMgPSBwcm9wcy52YWx1ZXMuc2xpY2UoKTtcbiAgICAgICAgY29uc3QgdmFsdWUgPSBlLnRhcmdldC52YWx1ZS50cmltKCk7XG4gICAgICAgIGlmICh2YWx1ZXMuaW5jbHVkZXModmFsdWUpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoIXZhbHVlKSB7XG4gICAgICAgICAgICB2YWx1ZXMuc3BsaWNlKGluZGV4LCAxKTtcbiAgICAgICAgfSBlbHNlIGlmIChpbmRleCA9PT0gdmFsdWVzLmxlbmd0aCkge1xuICAgICAgICAgICAgdmFsdWVzLnB1c2godmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdmFsdWVzLnNwbGljZShpbmRleCwgMSwgdmFsdWUpO1xuICAgICAgICB9XG5cbiAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWVzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVUZXh0Qm94KHRleHQ6IHN0cmluZywgaW5kZXg6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzYXZlSW5kZXggPSAobm9kZTogRWxlbWVudCkgPT4gY29udGV4dC5zdG9yZS5pbmRpY2VzLnNldChub2RlLCBpbmRleCk7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgIGNsYXNzPVwidGV4dC1saXN0X190ZXh0Ym94XCJcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGV4dH1cbiAgICAgICAgICAgICAgICBvbnJlbmRlcj17c2F2ZUluZGV4fVxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtwcm9wcy5wbGFjZWhvbGRlcn1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgbGV0IHNob3VsZEZvY3VzID0gZmFsc2U7XG5cbiAgICBjb25zdCBub2RlID0gY29udGV4dC5ub2RlO1xuICAgIGNvbnN0IHByZXZQcm9wczogVGV4dExpc3RQcm9wcyB8IG51bGwgPSBjb250ZXh0LnByZXYgPyBjb250ZXh0LnByZXYucHJvcHMgOiBudWxsO1xuICAgIGlmIChub2RlICYmIHByb3BzLmlzRm9jdXNlZCAmJiAoXG4gICAgICAgICFwcmV2UHJvcHMgfHxcbiAgICAgICAgIXByZXZQcm9wcy5pc0ZvY3VzZWQgfHxcbiAgICAgICAgcHJldlByb3BzLnZhbHVlcy5sZW5ndGggPCBwcm9wcy52YWx1ZXMubGVuZ3RoXG4gICAgKSkge1xuICAgICAgICBmb2N1c0xhc3ROb2RlKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZGlkTW91bnQobm9kZTogRWxlbWVudCkge1xuICAgICAgICBjb250ZXh0LnN0b3JlLm5vZGUgPSBub2RlO1xuICAgICAgICBpZiAocHJvcHMuaXNGb2N1c2VkKSB7XG4gICAgICAgICAgICBmb2N1c0xhc3ROb2RlKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb2N1c0xhc3ROb2RlKCkge1xuICAgICAgICBjb25zdCBub2RlID0gY29udGV4dC5zdG9yZS5ub2RlIGFzIEVsZW1lbnQ7XG4gICAgICAgIHNob3VsZEZvY3VzID0gdHJ1ZTtcbiAgICAgICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGlucHV0cyA9IG5vZGUucXVlcnlTZWxlY3RvckFsbCgnLnRleHQtbGlzdF9fdGV4dGJveCcpO1xuICAgICAgICAgICAgY29uc3QgbGFzdCA9IGlucHV0cy5pdGVtKGlucHV0cy5sZW5ndGggLSAxKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgbGFzdC5mb2N1cygpO1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8VmlydHVhbFNjcm9sbFxuICAgICAgICAgICAgcm9vdD17KFxuICAgICAgICAgICAgICAgIDxkaXZcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e1sndGV4dC1saXN0JywgcHJvcHMuY2xhc3NdfVxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17b25UZXh0Q2hhbmdlfVxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17ZGlkTW91bnR9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICl9XG4gICAgICAgICAgICBpdGVtcz17cHJvcHMudmFsdWVzXG4gICAgICAgICAgICAgICAgLm1hcChjcmVhdGVUZXh0Qm94KVxuICAgICAgICAgICAgICAgIC5jb25jYXQoY3JlYXRlVGV4dEJveCgnJywgcHJvcHMudmFsdWVzLmxlbmd0aCkpfVxuICAgICAgICAgICAgc2Nyb2xsVG9JbmRleD17c2hvdWxkRm9jdXMgPyBwcm9wcy52YWx1ZXMubGVuZ3RoIDogLTF9XG4gICAgICAgIC8+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBmdW5jdGlvbiBwYXJzZVRpbWUoJHRpbWU6IHN0cmluZyk6IFtudW1iZXIsIG51bWJlcl0ge1xuICAgIGNvbnN0IHBhcnRzID0gJHRpbWUuc3BsaXQoJzonKS5zbGljZSgwLCAyKTtcbiAgICBjb25zdCBsb3dlcmNhc2VkID0gJHRpbWUudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgaXNBTSA9IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ2FtJykgfHwgbG93ZXJjYXNlZC5lbmRzV2l0aCgnYS5tLicpO1xuICAgIGNvbnN0IGlzUE0gPSBsb3dlcmNhc2VkLmVuZHNXaXRoKCdwbScpIHx8IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ3AubS4nKTtcblxuICAgIGxldCBob3VycyA9IHBhcnRzLmxlbmd0aCA+IDAgPyBwYXJzZUludChwYXJ0c1swXSkgOiAwO1xuICAgIGlmIChpc05hTihob3VycykgfHwgaG91cnMgPiAyMykge1xuICAgICAgICBob3VycyA9IDA7XG4gICAgfVxuICAgIGlmIChpc0FNICYmIGhvdXJzID09PSAxMikge1xuICAgICAgICBob3VycyA9IDA7XG4gICAgfVxuICAgIGlmIChpc1BNICYmIGhvdXJzIDwgMTIpIHtcbiAgICAgICAgaG91cnMgKz0gMTI7XG4gICAgfVxuXG4gICAgbGV0IG1pbnV0ZXMgPSBwYXJ0cy5sZW5ndGggPiAxID8gcGFyc2VJbnQocGFydHNbMV0pIDogMDtcbiAgICBpZiAoaXNOYU4obWludXRlcykgfHwgbWludXRlcyA+IDU5KSB7XG4gICAgICAgIG1pbnV0ZXMgPSAwO1xuICAgIH1cblxuICAgIHJldHVybiBbaG91cnMsIG1pbnV0ZXNdO1xufVxuXG5mdW5jdGlvbiBwYXJzZTI0SFRpbWUodGltZTogc3RyaW5nKTogbnVtYmVyW10ge1xuICAgIHJldHVybiB0aW1lLnNwbGl0KCc6JykubWFwKCh4KSA9PiBwYXJzZUludCh4KSk7XG59XG5cbmZ1bmN0aW9uIGNvbXBhcmVUaW1lKHRpbWUxOiBudW1iZXJbXSwgdGltZTI6IG51bWJlcltdKTogLTEgfCAwIHwgMSB7XG4gICAgaWYgKHRpbWUxWzBdID09PSB0aW1lMlswXSAmJiB0aW1lMVsxXSA9PT0gdGltZTJbMV0pIHtcbiAgICAgICAgcmV0dXJuIDA7XG4gICAgfVxuICAgIGlmICh0aW1lMVswXSA8IHRpbWUyWzBdIHx8ICh0aW1lMVswXSA9PT0gdGltZTJbMF0gJiYgdGltZTFbMV0gPCB0aW1lMlsxXSkpIHtcbiAgICAgICAgcmV0dXJuIC0xO1xuICAgIH1cbiAgICByZXR1cm4gMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5leHRUaW1lSW50ZXJ2YWwodGltZTA6IHN0cmluZywgdGltZTE6IHN0cmluZywgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCkpOiBudW1iZXIgfCBudWxsIHtcbiAgICBjb25zdCBhID0gcGFyc2UyNEhUaW1lKHRpbWUwKTtcbiAgICBjb25zdCBiID0gcGFyc2UyNEhUaW1lKHRpbWUxKTtcbiAgICBjb25zdCB0ID0gW2RhdGUuZ2V0SG91cnMoKSwgZGF0ZS5nZXRNaW51dGVzKCldO1xuXG4gICAgLy8gRW5zdXJlIGEgPD0gYlxuICAgIGlmIChjb21wYXJlVGltZShhLCBiKSA+IDApIHtcbiAgICAgICAgcmV0dXJuIG5leHRUaW1lSW50ZXJ2YWwodGltZTEsIHRpbWUwLCBkYXRlKTtcbiAgICB9XG5cbiAgICBpZiAoY29tcGFyZVRpbWUoYSwgYikgPT09IDApIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgaWYgKGNvbXBhcmVUaW1lKHQsIGEpIDwgMCkge1xuICAgICAgICAvLyB0IDwgYSA8PSBiXG4gICAgICAgIC8vIFNjaGVkdWxlIGZvciB0b2RhdGUgYXQgdGltZSBhXG4gICAgICAgIGRhdGUuc2V0SG91cnMoYVswXSk7XG4gICAgICAgIGRhdGUuc2V0TWludXRlcyhhWzFdKTtcbiAgICAgICAgZGF0ZS5zZXRTZWNvbmRzKDApO1xuICAgICAgICBkYXRlLnNldE1pbGxpc2Vjb25kcygwKTtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpO1xuICAgIH1cblxuICAgIGlmIChjb21wYXJlVGltZSh0LCBiKSA8IDApIHtcbiAgICAgICAgLy8gYSA8PSB0IDwgYlxuICAgICAgICAvLyBTY2hlZHVsZSBmb3IgdG9kYXkgYXQgdGltZSBiXG4gICAgICAgIGRhdGUuc2V0SG91cnMoYlswXSk7XG4gICAgICAgIGRhdGUuc2V0TWludXRlcyhiWzFdKTtcbiAgICAgICAgZGF0ZS5zZXRTZWNvbmRzKDApO1xuICAgICAgICBkYXRlLnNldE1pbGxpc2Vjb25kcygwKTtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpO1xuICAgIH1cblxuICAgIC8vIGEgPD0gYiA8PSB0XG4gICAgLy8gU2NoZWR1bGUgZm9yIHRvbW9ycm93IGF0IHRpbWUgYVxuICAgIHJldHVybiAobmV3IERhdGUoZGF0ZS5nZXRGdWxsWWVhcigpLCBkYXRlLmdldE1vbnRoKCksIGRhdGUuZ2V0RGF0ZSgpICsgMSwgYVswXSwgYVsxXSkpLmdldFRpbWUoKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzSW5UaW1lSW50ZXJ2YWxMb2NhbCh0aW1lMDogc3RyaW5nLCB0aW1lMTogc3RyaW5nLCBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGEgPSBwYXJzZTI0SFRpbWUodGltZTApO1xuICAgIGNvbnN0IGIgPSBwYXJzZTI0SFRpbWUodGltZTEpO1xuICAgIGNvbnN0IHQgPSBbZGF0ZS5nZXRIb3VycygpLCBkYXRlLmdldE1pbnV0ZXMoKV07XG4gICAgaWYgKGNvbXBhcmVUaW1lKGEsIGIpID4gMCkge1xuICAgICAgICByZXR1cm4gY29tcGFyZVRpbWUoYSwgdCkgPD0gMCB8fCBjb21wYXJlVGltZSh0LCBiKSA8IDA7XG4gICAgfVxuICAgIHJldHVybiBjb21wYXJlVGltZShhLCB0KSA8PSAwICYmIGNvbXBhcmVUaW1lKHQsIGIpIDwgMDtcbn1cblxuZnVuY3Rpb24gaXNJblRpbWVJbnRlcnZhbFVUQyh0aW1lMDogbnVtYmVyLCB0aW1lMTogbnVtYmVyLCB0aW1lc3RhbXA6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGlmICh0aW1lMSA8IHRpbWUwKSB7XG4gICAgICAgIHJldHVybiB0aW1lc3RhbXAgPD0gdGltZTEgfHwgdGltZTAgPD0gdGltZXN0YW1wO1xuICAgIH1cbiAgICByZXR1cm4gdGltZTAgPCB0aW1lc3RhbXAgJiYgdGltZXN0YW1wIDwgdGltZTE7XG59XG5cbmludGVyZmFjZSBEdXJhdGlvbiB7XG4gICAgZGF5cz86IG51bWJlcjtcbiAgICBob3Vycz86IG51bWJlcjtcbiAgICBtaW51dGVzPzogbnVtYmVyO1xuICAgIHNlY29uZHM/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXREdXJhdGlvbih0aW1lOiBEdXJhdGlvbik6IG51bWJlciB7XG4gICAgbGV0IGR1cmF0aW9uID0gMDtcbiAgICBpZiAodGltZS5zZWNvbmRzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUuc2Vjb25kcyAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLm1pbnV0ZXMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5taW51dGVzICogNjAgKiAxMDAwO1xuICAgIH1cbiAgICBpZiAodGltZS5ob3Vycykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLmhvdXJzICogNjAgKiA2MCAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLmRheXMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5kYXlzICogMjQgKiA2MCAqIDYwICogMTAwMDtcbiAgICB9XG4gICAgcmV0dXJuIGR1cmF0aW9uO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RHVyYXRpb25Jbk1pbnV0ZXModGltZTogRHVyYXRpb24pOiBudW1iZXIge1xuICAgIHJldHVybiBnZXREdXJhdGlvbih0aW1lKSAvIDEwMDAgLyA2MDtcbn1cblxuZnVuY3Rpb24gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUoXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlLFxuKSB7XG4gICAgY29uc3QgZGVjMzEgPSBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIDAsIDAsIDAsIDAsIDAsIDApO1xuICAgIGNvbnN0IG9uZURheSA9IGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgY29uc3QgZGF5T2ZZZWFyID0gTWF0aC5mbG9vcigoZGF0ZS5nZXRUaW1lKCkgLSBkZWMzMSkgLyBvbmVEYXkpO1xuXG4gICAgY29uc3QgemVuaXRoID0gOTAuODMzMzMzMzMzMzMzMzM7XG4gICAgY29uc3QgRDJSID0gTWF0aC5QSSAvIDE4MDtcbiAgICBjb25zdCBSMkQgPSAxODAgLyBNYXRoLlBJO1xuXG4gICAgLy8gY29udmVydCB0aGUgbG9uZ2l0dWRlIHRvIGhvdXIgdmFsdWUgYW5kIGNhbGN1bGF0ZSBhbiBhcHByb3hpbWF0ZSB0aW1lXG4gICAgY29uc3QgbG5Ib3VyID0gbG9uZ2l0dWRlIC8gMTU7XG5cbiAgICBmdW5jdGlvbiBnZXRUaW1lKGlzU3VucmlzZTogYm9vbGVhbikge1xuICAgICAgICBjb25zdCB0ID0gZGF5T2ZZZWFyICsgKCgoaXNTdW5yaXNlID8gNiA6IDE4KSAtIGxuSG91cikgLyAyNCk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBtZWFuIGFub21hbHlcbiAgICAgICAgY29uc3QgTSA9ICgwLjk4NTYgKiB0KSAtIDMuMjg5O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgdHJ1ZSBsb25naXR1ZGVcbiAgICAgICAgbGV0IEwgPSBNICsgKDEuOTE2ICogTWF0aC5zaW4oTSAqIEQyUikpICsgKDAuMDIwICogTWF0aC5zaW4oMiAqIE0gKiBEMlIpKSArIDI4Mi42MzQ7XG4gICAgICAgIGlmIChMID4gMzYwKSB7XG4gICAgICAgICAgICBMIC09IDM2MDtcbiAgICAgICAgfSBlbHNlIGlmIChMIDwgMCkge1xuICAgICAgICAgICAgTCArPSAzNjA7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIHJpZ2h0IGFzY2Vuc2lvblxuICAgICAgICBsZXQgUkEgPSBSMkQgKiBNYXRoLmF0YW4oMC45MTc2NCAqIE1hdGgudGFuKEwgKiBEMlIpKTtcbiAgICAgICAgaWYgKFJBID4gMzYwKSB7XG4gICAgICAgICAgICBSQSAtPSAzNjA7XG4gICAgICAgIH0gZWxzZSBpZiAoUkEgPCAwKSB7XG4gICAgICAgICAgICBSQSArPSAzNjA7XG4gICAgICAgIH1cblxuICAgICAgICAvLyByaWdodCBhc2NlbnNpb24gdmFsdWUgbmVlZHMgdG8gYmUgaW4gdGhlIHNhbWUgcXVhXG4gICAgICAgIGNvbnN0IExxdWFkcmFudCA9IChNYXRoLmZsb29yKEwgLyAoOTApKSkgKiA5MDtcbiAgICAgICAgY29uc3QgUkFxdWFkcmFudCA9IChNYXRoLmZsb29yKFJBIC8gOTApKSAqIDkwO1xuICAgICAgICBSQSArPSAoTHF1YWRyYW50IC0gUkFxdWFkcmFudCk7XG5cbiAgICAgICAgLy8gcmlnaHQgYXNjZW5zaW9uIHZhbHVlIG5lZWRzIHRvIGJlIGNvbnZlcnRlZCBpbnRvIGhvdXJzXG4gICAgICAgIFJBIC89IDE1O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgZGVjbGluYXRpb25cbiAgICAgICAgY29uc3Qgc2luRGVjID0gMC4zOTc4MiAqIE1hdGguc2luKEwgKiBEMlIpO1xuICAgICAgICBjb25zdCBjb3NEZWMgPSBNYXRoLmNvcyhNYXRoLmFzaW4oc2luRGVjKSk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBsb2NhbCBob3VyIGFuZ2xlXG4gICAgICAgIGNvbnN0IGNvc0ggPSAoTWF0aC5jb3MoemVuaXRoICogRDJSKSAtIChzaW5EZWMgKiBNYXRoLnNpbihsYXRpdHVkZSAqIEQyUikpKSAvIChjb3NEZWMgKiBNYXRoLmNvcyhsYXRpdHVkZSAqIEQyUikpO1xuICAgICAgICBpZiAoY29zSCA+IDEpIHtcbiAgICAgICAgICAgIC8vIGFsd2F5cyBuaWdodFxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICAgICAgICAgIGFsd2F5c05pZ2h0OiB0cnVlLFxuICAgICAgICAgICAgICAgIHRpbWU6IDAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9IGVsc2UgaWYgKGNvc0ggPCAtMSkge1xuICAgICAgICAgICAgLy8gYWx3YXlzIGRheVxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBhbHdheXNEYXk6IHRydWUsXG4gICAgICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgICAgIHRpbWU6IDAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgSCA9IChpc1N1bnJpc2UgPyAoMzYwIC0gUjJEICogTWF0aC5hY29zKGNvc0gpKSA6IChSMkQgKiBNYXRoLmFjb3MoY29zSCkpKSAvIDE1O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSBsb2NhbCBtZWFuIHRpbWUgb2YgcmlzaW5nL3NldHRpbmdcbiAgICAgICAgY29uc3QgVCA9IEggKyBSQSAtICgwLjA2NTcxICogdCkgLSA2LjYyMjtcblxuICAgICAgICAvLyBhZGp1c3QgYmFjayB0byBVVENcbiAgICAgICAgbGV0IFVUID0gVCAtIGxuSG91cjtcbiAgICAgICAgaWYgKFVUID4gMjQpIHtcbiAgICAgICAgICAgIFVUIC09IDI0O1xuICAgICAgICB9IGVsc2UgaWYgKFVUIDwgMCkge1xuICAgICAgICAgICAgVVQgKz0gMjQ7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBjb252ZXJ0IHRvIG1pbGxpc2Vjb25kc1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgICAgIHRpbWU6IE1hdGgucm91bmQoVVQgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSksXG4gICAgICAgIH07XG4gICAgfVxuXG4gICAgY29uc3Qgc3VucmlzZVRpbWUgPSBnZXRUaW1lKHRydWUpO1xuICAgIGNvbnN0IHN1bnNldFRpbWUgPSBnZXRUaW1lKGZhbHNlKTtcblxuICAgIGlmIChzdW5yaXNlVGltZS5hbHdheXNEYXkgfHwgc3Vuc2V0VGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIGFsd2F5c0RheTogdHJ1ZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgICAgIHN1bnJpc2VUaW1lOiAwLFxuICAgICAgICAgICAgc3Vuc2V0VGltZTogMCxcbiAgICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHN1bnJpc2VUaW1lLmFsd2F5c05pZ2h0IHx8IHN1bnNldFRpbWUuYWx3YXlzTmlnaHQpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgICAgICBhbHdheXNOaWdodDogdHJ1ZSxcbiAgICAgICAgICAgIHN1bnJpc2VUaW1lOiAwLFxuICAgICAgICAgICAgc3Vuc2V0VGltZTogMCxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICByZXR1cm4ge1xuICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgIHN1bnJpc2VUaW1lOiBzdW5yaXNlVGltZS50aW1lLFxuICAgICAgICBzdW5zZXRUaW1lOiBzdW5zZXRUaW1lLnRpbWUsXG4gICAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTmlnaHRBdExvY2F0aW9uKFxuICAgIGxhdGl0dWRlOiBudW1iZXIsXG4gICAgbG9uZ2l0dWRlOiBudW1iZXIsXG4gICAgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCksXG4pOiBib29sZWFuIHtcbiAgICBjb25zdCB0aW1lID0gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUobGF0aXR1ZGUsIGxvbmdpdHVkZSwgZGF0ZSk7XG5cbiAgICBpZiAodGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH0gZWxzZSBpZiAodGltZS5hbHdheXNOaWdodCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBjb25zdCBzdW5yaXNlVGltZSA9IHRpbWUuc3VucmlzZVRpbWU7XG4gICAgY29uc3Qgc3Vuc2V0VGltZSA9IHRpbWUuc3Vuc2V0VGltZTtcbiAgICBjb25zdCBjdXJyZW50VGltZSA9IChcbiAgICAgICAgZGF0ZS5nZXRVVENIb3VycygpICogZ2V0RHVyYXRpb24oe2hvdXJzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbnV0ZXMoKSAqIGdldER1cmF0aW9uKHttaW51dGVzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ1NlY29uZHMoKSAqIGdldER1cmF0aW9uKHtzZWNvbmRzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbGxpc2Vjb25kcygpXG4gICAgKTtcblxuICAgIHJldHVybiBpc0luVGltZUludGVydmFsVVRDKHN1bnNldFRpbWUsIHN1bnJpc2VUaW1lLCBjdXJyZW50VGltZSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBuZXh0VGltZUNoYW5nZUF0TG9jYXRpb24oXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSxcbik6IG51bWJlciB7XG4gICAgY29uc3QgdGltZSA9IGdldFN1bnNldFN1bnJpc2VVVENUaW1lKGxhdGl0dWRlLCBsb25naXR1ZGUsIGRhdGUpO1xuXG4gICAgaWYgKHRpbWUuYWx3YXlzRGF5KSB7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKSArIGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgfSBlbHNlIGlmICh0aW1lLmFsd2F5c05pZ2h0KSB7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKSArIGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgfVxuXG4gICAgY29uc3QgW2ZpcnN0VGltZU9uRGF5LCBsYXN0VGltZU9uRGF5XSA9IHRpbWUuc3VucmlzZVRpbWUgPCB0aW1lLnN1bnNldFRpbWUgPyBbdGltZS5zdW5yaXNlVGltZSwgdGltZS5zdW5zZXRUaW1lXSA6IFt0aW1lLnN1bnNldFRpbWUsIHRpbWUuc3VucmlzZVRpbWVdO1xuICAgIGNvbnN0IGN1cnJlbnRUaW1lID0gKFxuICAgICAgICBkYXRlLmdldFVUQ0hvdXJzKCkgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWludXRlcygpICogZ2V0RHVyYXRpb24oe21pbnV0ZXM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDU2Vjb25kcygpICogZ2V0RHVyYXRpb24oe3NlY29uZHM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWlsbGlzZWNvbmRzKClcbiAgICApO1xuXG4gICAgaWYgKGN1cnJlbnRUaW1lIDw9IGZpcnN0VGltZU9uRGF5ISkge1xuICAgICAgICAvLyBUaW1lbGluZTpcbiAgICAgICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgICAgIC8vICBeXG4gICAgICAgIC8vIEN1cnJlbnQgdGltZVxuICAgICAgICByZXR1cm4gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCBkYXRlLmdldFVUQ01vbnRoKCksIGRhdGUuZ2V0VVRDRGF0ZSgpLCAwLCAwLCAwLCBmaXJzdFRpbWVPbkRheSk7XG4gICAgfVxuICAgIGlmIChjdXJyZW50VGltZSA8PSBsYXN0VGltZU9uRGF5ISkge1xuICAgICAgICAvLyBUaW1lbGluZTpcbiAgICAgICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgICAgIC8vICAgICAgICAgICAgICAgICAgICAgIF5cbiAgICAgICAgLy8gICAgICAgICAgICAgICAgIEN1cnJlbnQgdGltZVxuICAgICAgICByZXR1cm4gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCBkYXRlLmdldFVUQ01vbnRoKCksIGRhdGUuZ2V0VVRDRGF0ZSgpLCAwLCAwLCAwLCBsYXN0VGltZU9uRGF5KTtcbiAgICB9XG4gICAgLy8gVGltZWxpbmU6XG4gICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgLy8gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIF5cbiAgICAvLyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIEN1cnJlbnQgdGltZVxuICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCkgKyAxLCAwLCAwLCAwLCBmaXJzdFRpbWVPbkRheSk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge3BhcnNlVGltZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdGltZSc7XG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcblxuaW50ZXJmYWNlIFRpbWVQaWNrZXJQcm9wcyB7XG4gICAgc3RhcnRUaW1lOiBzdHJpbmc7XG4gICAgZW5kVGltZTogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAoW3N0YXJ0LCBlbmRdOiBbc3RyaW5nLCBzdHJpbmddKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiB0b0xvbmcyNEhUaW1lKCR0aW1lOiBzdHJpbmcpIHtcbiAgICBjb25zdCBbaG91cnMsIG1pbnV0ZXNdID0gcGFyc2VUaW1lKCR0aW1lKTtcbiAgICBjb25zdCBoaCA9IGAke2hvdXJzIDwgMTAgPyAnMCcgOiAnJ30ke2hvdXJzfWA7XG4gICAgY29uc3QgbW0gPSBgJHttaW51dGVzIDwgMTAgPyAnMCcgOiAnJ30ke21pbnV0ZXN9YDtcbiAgICByZXR1cm4gYCR7aGh9OiR7bW19YDtcbn1cblxuZnVuY3Rpb24gdG8yNEhUaW1lKCR0aW1lOiBzdHJpbmcpIHtcbiAgICBjb25zdCBbaG91cnMsIG1pbnV0ZXNdID0gcGFyc2VUaW1lKCR0aW1lKTtcbiAgICBjb25zdCBtbSA9IGAke21pbnV0ZXMgPCAxMCA/ICcwJyA6ICcnfSR7bWludXRlc31gO1xuICAgIHJldHVybiBgJHtob3Vyc306JHttbX1gO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUaW1lUmFuZ2VQaWNrZXIocHJvcHM6IFRpbWVQaWNrZXJQcm9wcykge1xuICAgIGZ1bmN0aW9uIG9uU3RhcnRUaW1lQ2hhbmdlKCRzdGFydFRpbWU6IHN0cmluZykge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShbdG8yNEhUaW1lKCRzdGFydFRpbWUpLCBwcm9wcy5lbmRUaW1lXSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25FbmRUaW1lQ2hhbmdlKCRlbmRUaW1lOiBzdHJpbmcpIHtcbiAgICAgICAgcHJvcHMub25DaGFuZ2UoW3Byb3BzLnN0YXJ0VGltZSwgdG8yNEhUaW1lKCRlbmRUaW1lKV0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNldFN0YXJ0VGltZShub2RlOiBIVE1MSW5wdXRFbGVtZW50KSB7XG4gICAgICAgIG5vZGUudmFsdWUgPSB0b0xvbmcyNEhUaW1lKHByb3BzLnN0YXJ0VGltZSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0RW5kVGltZShub2RlOiBIVE1MSW5wdXRFbGVtZW50KSB7XG4gICAgICAgIG5vZGUudmFsdWUgPSB0b0xvbmcyNEhUaW1lKHByb3BzLmVuZFRpbWUpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwidGltZS1yYW5nZS1waWNrZXJcIj5cbiAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQgdGltZS1yYW5nZS1waWNrZXJfX2lucHV0LS1zdGFydFwiXG4gICAgICAgICAgICAgICAgdHlwZT1cInRpbWVcIlxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiMTg6MDBcIlxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtzZXRTdGFydFRpbWV9XG4gICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlKSA9PiBvblN0YXJ0VGltZUNoYW5nZSgoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpfVxuICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgICAgICAgICAgaW5wdXQuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgb25TdGFydFRpbWVDaGFuZ2UoaW5wdXQudmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfX1cblxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQgdGltZS1yYW5nZS1waWNrZXJfX2lucHV0LS1lbmRcIlxuICAgICAgICAgICAgICAgIHR5cGU9XCJ0aW1lXCJcbiAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj1cIjA5OjAwXCJcbiAgICAgICAgICAgICAgICBvbnJlbmRlcj17c2V0RW5kVGltZX1cbiAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGUpID0+IG9uRW5kVGltZUNoYW5nZSgoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpfVxuICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgICAgICAgICAgaW5wdXQuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgb25FbmRUaW1lQ2hhbmdlKGlucHV0LnZhbHVlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB0eXBlIHtDaGlsZH0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgVG9nZ2xlUHJvcHMge1xuICAgIGNoZWNrZWQ6IGJvb2xlYW47XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgbGFiZWxPbjogQ2hpbGQ7XG4gICAgbGFiZWxPZmY6IENoaWxkO1xuICAgIG9uQ2hhbmdlOiAoY2hlY2tlZDogYm9vbGVhbikgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVG9nZ2xlKHByb3BzOiBUb2dnbGVQcm9wcykge1xuICAgIGNvbnN0IHtjaGVja2VkLCBvbkNoYW5nZX0gPSBwcm9wcztcblxuICAgIGNvbnN0IGNscyA9IFtcbiAgICAgICAgJ3RvZ2dsZScsXG4gICAgICAgIGNoZWNrZWQgPyAndG9nZ2xlLS1jaGVja2VkJyA6IG51bGwsXG4gICAgICAgIHByb3BzLmNsYXNzLFxuICAgIF07XG5cbiAgICBjb25zdCBjbHNPbiA9IHtcbiAgICAgICAgJ3RvZ2dsZV9fYnRuJzogdHJ1ZSxcbiAgICAgICAgJ3RvZ2dsZV9fb24nOiB0cnVlLFxuICAgICAgICAndG9nZ2xlX19idG4tLWFjdGl2ZSc6IGNoZWNrZWQsXG4gICAgfTtcblxuICAgIGNvbnN0IGNsc09mZiA9IHtcbiAgICAgICAgJ3RvZ2dsZV9fYnRuJzogdHJ1ZSxcbiAgICAgICAgJ3RvZ2dsZV9fb2ZmJzogdHJ1ZSxcbiAgICAgICAgJ3RvZ2dsZV9fYnRuLS1hY3RpdmUnOiAhY2hlY2tlZCxcbiAgICB9O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e2Nsc30+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPXtjbHNPbn1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXtvbkNoYW5nZSA/ICgpID0+ICFjaGVja2VkICYmIG9uQ2hhbmdlKHRydWUpIDogdW5kZWZpbmVkfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5sYWJlbE9ufVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz17Y2xzT2ZmfVxuICAgICAgICAgICAgICAgIG9uY2xpY2s9e29uQ2hhbmdlID8gKCkgPT4gY2hlY2tlZCAmJiBvbkNoYW5nZShmYWxzZSkgOiB1bmRlZmluZWR9XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAge3Byb3BzLmxhYmVsT2ZmfVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBUcmFja1Byb3BzIHtcbiAgICB2YWx1ZTogbnVtYmVyO1xuICAgIGxhYmVsOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U/OiAodmFsdWU6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVHJhY2socHJvcHM6IFRyYWNrUHJvcHMpIHtcbiAgICBjb25zdCB2YWx1ZVN0eWxlID0geyd3aWR0aCc6IGAke3Byb3BzLnZhbHVlICogMTAwfSVgfTtcbiAgICBjb25zdCBpc0NsaWNrYWJsZSA9IEJvb2xlYW4ocHJvcHMub25DaGFuZ2UpO1xuXG4gICAgZnVuY3Rpb24gb25Nb3VzZURvd24oZTogTW91c2VFdmVudCkge1xuICAgICAgICBjb25zdCB0YXJnZXROb2RlID0gZS5jdXJyZW50VGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgICAgICBjb25zdCB2YWx1ZU5vZGUgPSB0YXJnZXROb2RlLmZpcnN0RWxlbWVudENoaWxkIGFzIEhUTUxFbGVtZW50O1xuICAgICAgICB0YXJnZXROb2RlLmNsYXNzTGlzdC5hZGQoJ3RyYWNrLS1hY3RpdmUnKTtcblxuICAgICAgICBmdW5jdGlvbiBnZXRWYWx1ZShjbGllbnRYOiBudW1iZXIpIHtcbiAgICAgICAgICAgIGNvbnN0IHJlY3QgPSB0YXJnZXROb2RlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICAgICAgcmV0dXJuIChjbGllbnRYIC0gcmVjdC5sZWZ0KSAvIHJlY3Qud2lkdGg7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBzZXRXaWR0aCh2YWx1ZTogbnVtYmVyKSB7XG4gICAgICAgICAgICB2YWx1ZU5vZGUuc3R5bGUud2lkdGggPSBgJHt2YWx1ZSAqIDEwMH0lYDtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIG9uTW91c2VNb3ZlKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlID0gZ2V0VmFsdWUoZS5jbGllbnRYKTtcbiAgICAgICAgICAgIHNldFdpZHRoKHZhbHVlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIG9uTW91c2VVcChlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IGdldFZhbHVlKGUuY2xpZW50WCk7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSEodmFsdWUpO1xuICAgICAgICAgICAgY2xlYW51cCgpO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25LZXlQcmVzcyhlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgICAgICAgICAgc2V0V2lkdGgocHJvcHMudmFsdWUpO1xuICAgICAgICAgICAgICAgIGNsZWFudXAoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIGNsZWFudXAoKSB7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2Vtb3ZlJywgb25Nb3VzZU1vdmUpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNldXAnLCBvbk1vdXNlVXApO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleXByZXNzJywgb25LZXlQcmVzcyk7XG4gICAgICAgICAgICB0YXJnZXROb2RlLmNsYXNzTGlzdC5yZW1vdmUoJ3RyYWNrLS1hY3RpdmUnKTtcbiAgICAgICAgfVxuXG4gICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZW1vdmUnLCBvbk1vdXNlTW92ZSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNldXAnLCBvbk1vdXNlVXAsIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlwcmVzcycsIG9uS2V5UHJlc3MsIHtwYXNzaXZlOiB0cnVlfSk7XG5cbiAgICAgICAgY29uc3QgdmFsdWUgPSBnZXRWYWx1ZShlLmNsaWVudFgpO1xuICAgICAgICBzZXRXaWR0aCh2YWx1ZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ3RyYWNrJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAndHJhY2stLWNsaWNrYWJsZSc6IEJvb2xlYW4ocHJvcHMub25DaGFuZ2UpLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9ubW91c2Vkb3duPXtpc0NsaWNrYWJsZSA/IG9uTW91c2VEb3duIDogdW5kZWZpbmVkfVxuICAgICAgICA+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRyYWNrX192YWx1ZVwiIHN0eWxlPXt2YWx1ZVN0eWxlfT48L3NwYW4+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJ0cmFja19fbGFiZWxcIj5cbiAgICAgICAgICAgICAgICB7cHJvcHMubGFiZWx9XG4gICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICA8L3NwYW4gPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmltcG9ydCBUcmFjayBmcm9tICcuL3RyYWNrJztcblxuaW50ZXJmYWNlIFVwRG93blByb3BzIHtcbiAgICB2YWx1ZTogbnVtYmVyO1xuICAgIG1pbjogbnVtYmVyO1xuICAgIG1heDogbnVtYmVyO1xuICAgIHN0ZXA6IG51bWJlcjtcbiAgICBkZWZhdWx0OiBudW1iZXI7XG4gICAgbmFtZTogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVXBEb3duKHByb3BzOiBVcERvd25Qcm9wcykge1xuICAgIGNvbnN0IGJ1dHRvbkRvd25DbHMgPSB7XG4gICAgICAgICd1cGRvd25fX2J1dHRvbic6IHRydWUsXG4gICAgICAgICd1cGRvd25fX2J1dHRvbi0tZGlzYWJsZWQnOiBwcm9wcy52YWx1ZSA9PT0gcHJvcHMubWluLFxuICAgIH07XG5cbiAgICBjb25zdCBidXR0b25VcENscyA9IHtcbiAgICAgICAgJ3VwZG93bl9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgJ3VwZG93bl9fYnV0dG9uLS1kaXNhYmxlZCc6IHByb3BzLnZhbHVlID09PSBwcm9wcy5tYXgsXG4gICAgfTtcblxuICAgIGZ1bmN0aW9uIG5vcm1hbGl6ZSh4OiBudW1iZXIpIHtcbiAgICAgICAgY29uc3QgcyA9IE1hdGgucm91bmQoeCAvIHByb3BzLnN0ZXApICogcHJvcHMuc3RlcDtcbiAgICAgICAgY29uc3QgZXhwID0gTWF0aC5mbG9vcihNYXRoLmxvZzEwKHByb3BzLnN0ZXApKTtcbiAgICAgICAgaWYgKGV4cCA+PSAwKSB7XG4gICAgICAgICAgICBjb25zdCBtID0gMTAgKiogZXhwO1xuICAgICAgICAgICAgcmV0dXJuIE1hdGgucm91bmQocyAvIG0pICogbTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBtID0gMTAgKiogLWV4cDtcbiAgICAgICAgcmV0dXJuIE1hdGgucm91bmQocyAqIG0pIC8gbTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjbGFtcCh4OiBudW1iZXIpIHtcbiAgICAgICAgcmV0dXJuIE1hdGgubWF4KHByb3BzLm1pbiwgTWF0aC5taW4ocHJvcHMubWF4LCB4KSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25CdXR0b25Eb3duQ2xpY2soKSB7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKGNsYW1wKG5vcm1hbGl6ZShwcm9wcy52YWx1ZSAtIHByb3BzLnN0ZXApKSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25CdXR0b25VcENsaWNrKCkge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShjbGFtcChub3JtYWxpemUocHJvcHMudmFsdWUgKyBwcm9wcy5zdGVwKSkpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uVHJhY2tWYWx1ZUNoYW5nZSh0cmFja1ZhbHVlOiBudW1iZXIpIHtcbiAgICAgICAgcHJvcHMub25DaGFuZ2UoY2xhbXAobm9ybWFsaXplKHRyYWNrVmFsdWUgKiAocHJvcHMubWF4IC0gcHJvcHMubWluKSArIHByb3BzLm1pbikpKTtcbiAgICB9XG5cbiAgICBjb25zdCB0cmFja1ZhbHVlID0gKHByb3BzLnZhbHVlIC0gcHJvcHMubWluKSAvIChwcm9wcy5tYXggLSBwcm9wcy5taW4pO1xuICAgIGNvbnN0IHZhbHVlVGV4dCA9IChwcm9wcy52YWx1ZSA9PT0gcHJvcHMuZGVmYXVsdFxuICAgICAgICA/IGdldExvY2FsTWVzc2FnZSgnb2ZmJykudG9Mb2NhbGVMb3dlckNhc2UoKVxuICAgICAgICA6IHByb3BzLnZhbHVlID4gcHJvcHMuZGVmYXVsdFxuICAgICAgICAgICAgPyBgKyR7bm9ybWFsaXplKHByb3BzLnZhbHVlIC0gcHJvcHMuZGVmYXVsdCl9YFxuICAgICAgICAgICAgOiBgLSR7bm9ybWFsaXplKHByb3BzLmRlZmF1bHQgLSBwcm9wcy52YWx1ZSl9YFxuICAgICk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwidXBkb3duXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwidXBkb3duX19saW5lXCI+XG4gICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz17YnV0dG9uRG93bkNsc30gb25jbGljaz17b25CdXR0b25Eb3duQ2xpY2t9ID5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ1cGRvd25fX2ljb24gdXBkb3duX19pY29uLWRvd25cIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgPFRyYWNrXG4gICAgICAgICAgICAgICAgICAgIHZhbHVlPXt0cmFja1ZhbHVlfVxuICAgICAgICAgICAgICAgICAgICBsYWJlbD17cHJvcHMubmFtZX1cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9e29uVHJhY2tWYWx1ZUNoYW5nZX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9e2J1dHRvblVwQ2xzfSBvbmNsaWNrPXtvbkJ1dHRvblVwQ2xpY2t9ID5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ1cGRvd25fX2ljb24gdXBkb3duX19pY29uLXVwXCI+PC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJ1cGRvd25fX3ZhbHVlLXRleHRcIj5cbiAgICAgICAgICAgICAgICB7dmFsdWVUZXh0fVxuICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBlbnVtIEF1dG9tYXRpb25Nb2RlIHtcbiAgICBOT05FID0gJycsXG4gICAgVElNRSA9ICd0aW1lJyxcbiAgICBTWVNURU0gPSAnc3lzdGVtJyxcbiAgICBMT0NBVElPTiA9ICdsb2NhdGlvbidcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBLZXlib2FyZEljb24oKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8cmVjdCBmaWxsPVwibm9uZVwiIHN0cm9rZT1cInZhcigtLWljb24tY29sb3IsIGN1cnJlbnRDb2xvcilcIiBzdHJva2Utd2lkdGg9XCIxXCIgeD1cIjJcIiB5PVwiNFwiIHdpZHRoPVwiMTJcIiBoZWlnaHQ9XCI4XCIgLz5cbiAgICAgICAgICAgIDxnIHN0cm9rZT1cInZhcigtLWljb24tY29sb3IsIGN1cnJlbnRDb2xvcilcIiBzdHJva2Utd2lkdGg9XCIxXCI+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI0XCIgeTE9XCIxMFwiIHgyPVwiMTJcIiB5Mj1cIjEwXCIgLz5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjRcIiB5MT1cIjZcIiB4Mj1cIjZcIiB5Mj1cIjZcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiN1wiIHkxPVwiNlwiIHgyPVwiOVwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCIxMFwiIHkxPVwiNlwiIHgyPVwiMTJcIiB5Mj1cIjZcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiNS41XCIgeTE9XCI4XCIgeDI9XCI3LjVcIiB5Mj1cIjhcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiOC41XCIgeTE9XCI4XCIgeDI9XCIxMC41XCIgeTI9XCI4XCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBTZXR0aW5nc0ljb25Qcm9wcyB7XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgY29sb3I/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBTZXR0aW5nc0ljb24ocHJvcHM6IFNldHRpbmdzSWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCIgY2xhc3M9e3Byb3BzLmNsYXNzfT5cbiAgICAgICAgICAgIDxkZWZzPlxuICAgICAgICAgICAgICAgIDxwYXRoIGlkPVwiY29nXCIgZD1cIk0tMS4yNSwtNi41IGgyLjUgbDEsMyBoLTQuNSB6XCIgLz5cbiAgICAgICAgICAgIDwvZGVmcz5cbiAgICAgICAgICAgIDxnIHRyYW5zZm9ybT1cInRyYW5zbGF0ZSg4IDgpXCIgZmlsbD17cHJvcHMuY29sb3IgPz8gJ2N1cnJlbnRDb2xvcid9PlxuICAgICAgICAgICAgICAgIDxwYXRoIGQ9XCJNMCwtNSBhNSw1IDAgMCAxIDAsMTAgYTUsNSAwIDAgMSAwLC0xMCB6IE0wLC0zIGEzLDMgMCAwIDAgMCw2IGEzLDMgMCAwIDAgMCwtNiB6XCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDYwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgxMjApXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDE4MClcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoMjQwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgzMDApXCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7aXNOaWdodEF0TG9jYXRpb259IGZyb20gJy4uLy4uL3V0aWxzL3RpbWUnO1xuXG5pbnRlcmZhY2UgU3VuTW9vbkljb25Qcm9wcyB7XG4gICAgZGF0ZTogRGF0ZTtcbiAgICBsYXRpdHVkZTogbnVtYmVyO1xuICAgIGxvbmdpdHVkZTogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gU3VuTW9vbkljb24oe2RhdGUsIGxhdGl0dWRlLCBsb25naXR1ZGV9OiBTdW5Nb29uSWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgaWYgKGxhdGl0dWRlID09IG51bGwgfHwgbG9uZ2l0dWRlID09IG51bGwpIHtcbiAgICAgICAgLy8gcXVlc3Rpb24gbWFyayBpY29uXG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgICAgICA8dGV4dFxuICAgICAgICAgICAgICAgICAgICBmaWxsPVwid2hpdGVcIlxuICAgICAgICAgICAgICAgICAgICBmb250LXNpemU9XCIxNlwiXG4gICAgICAgICAgICAgICAgICAgIGZvbnQtd2VpZ2h0PVwiYm9sZFwiXG4gICAgICAgICAgICAgICAgICAgIHRleHQtYW5jaG9yPVwibWlkZGxlXCJcbiAgICAgICAgICAgICAgICAgICAgeD1cIjhcIlxuICAgICAgICAgICAgICAgICAgICB5PVwiMTRcIlxuICAgICAgICAgICAgICAgID4/PC90ZXh0PlxuICAgICAgICAgICAgPC9zdmc+XG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgaWYgKGlzTmlnaHRBdExvY2F0aW9uKGxhdGl0dWRlLCBsb25naXR1ZGUsIGRhdGUpKSB7XG4gICAgICAgIC8vIG1vb24gaWNvblxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICAgICAgPHBhdGggZmlsbD1cIndoaXRlXCIgc3Ryb2tlPVwibm9uZVwiIGQ9XCJNIDYgMyBRIDEwIDggNiAxMyBRIDEyIDEzIDEyIDggUSAxMiAzIDYgM1wiIC8+XG4gICAgICAgICAgICA8L3N2Zz5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBzdW4gaWNvblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPGNpcmNsZSBmaWxsPVwid2hpdGVcIiBzdHJva2U9XCJub25lXCIgY3g9XCI4XCIgY3k9XCI4XCIgcj1cIjNcIiAvPlxuICAgICAgICAgICAgPGcgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJ3aGl0ZVwiIHN0cm9rZS1saW5lY2FwPVwicm91bmRcIiBzdHJva2Utd2lkdGg9XCIxLjVcIj5cbiAgICAgICAgICAgICAgICB7Li4uKEFycmF5LmZyb20oe2xlbmd0aDogOH0pLm1hcCgoXywgaSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBjeCA9IDg7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGN5ID0gODtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgYW5nbGUgPSBpICogTWF0aC5QSSAvIDQgKyBNYXRoLlBJIC8gODtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgcHQgPSBbNSwgNl0ubWFwKChsKSA9PiBbXG4gICAgICAgICAgICAgICAgICAgICAgICBjeCArIGwgKiBNYXRoLmNvcyhhbmdsZSksXG4gICAgICAgICAgICAgICAgICAgICAgICBjeSArIGwgKiBNYXRoLnNpbihhbmdsZSksXG4gICAgICAgICAgICAgICAgICAgIF0pO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgICAgICAgICAgICAgPGxpbmVcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB4MT17cHRbMF1bMF19XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgeTE9e3B0WzBdWzFdfVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHgyPXtwdFsxXVswXX1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB5Mj17cHRbMV1bMV19XG4gICAgICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgICAgIH0pKX1cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBTeXN0ZW1JY29uKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPHBhdGhcbiAgICAgICAgICAgICAgICBmaWxsPVwid2hpdGVcIlxuICAgICAgICAgICAgICAgIHN0cm9rZT1cIm5vbmVcIlxuICAgICAgICAgICAgICAgIGQ9XCJNMywzIGgxMCB2NyBoLTMgdjIgaDEgdjEgaC02IHYtMSBoMSB2LTIgaC0zIHogTTQuNSw0LjUgdjQgaDcgdi00IHpcIlxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBXYXRjaEljb25Qcm9wcyB7XG4gICAgY29sb3I/OiBzdHJpbmc7XG4gICAgaG91cnM6IG51bWJlcjtcbiAgICBtaW51dGVzOiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBXYXRjaEljb24ocHJvcHM6IFdhdGNoSWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3Qge2hvdXJzLCBtaW51dGVzLCBjb2xvciA9ICd3aGl0ZSd9ID0gcHJvcHM7XG4gICAgY29uc3QgY3ggPSA4O1xuICAgIGNvbnN0IGN5ID0gOC41O1xuICAgIGNvbnN0IGxlbkhvdXIgPSAzO1xuICAgIGNvbnN0IGxlbk1pbnV0ZSA9IDQ7XG4gICAgY29uc3QgY2xvY2tSID0gNS41O1xuICAgIGNvbnN0IGJ0blNpemUgPSAyO1xuICAgIGNvbnN0IGJ0blBhZCA9IDEuNTtcbiAgICBjb25zdCBhaCA9ICgoaG91cnMgPiAxMSA/IGhvdXJzIC0gMTIgOiBob3VycykgKyBtaW51dGVzIC8gNjApIC8gMTIgKiBNYXRoLlBJICogMjtcbiAgICBjb25zdCBhbSA9IG1pbnV0ZXMgLyA2MCAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IGh4ID0gY3ggKyBsZW5Ib3VyICogTWF0aC5zaW4oYWgpO1xuICAgIGNvbnN0IGh5ID0gY3kgLSBsZW5Ib3VyICogTWF0aC5jb3MoYWgpO1xuICAgIGNvbnN0IG14ID0gY3ggKyBsZW5NaW51dGUgKiBNYXRoLnNpbihhbSk7XG4gICAgY29uc3QgbXkgPSBjeSAtIGxlbk1pbnV0ZSAqIE1hdGguY29zKGFtKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPGNpcmNsZSBmaWxsPVwibm9uZVwiIHN0cm9rZT17Y29sb3J9IHN0cm9rZS13aWR0aD1cIjEuNVwiIGN4PXtjeH0gY3k9e2N5fSByPXtjbG9ja1J9IC8+XG4gICAgICAgICAgICA8bGluZSBzdHJva2U9e2NvbG9yfSBzdHJva2Utd2lkdGg9XCIxLjVcIiB4MT17Y3h9IHkxPXtjeX0geDI9e2h4fSB5Mj17aHl9IC8+XG4gICAgICAgICAgICA8bGluZSBzdHJva2U9e2NvbG9yfSBzdHJva2Utd2lkdGg9XCIxLjVcIiBvcGFjaXR5PVwiMC42N1wiIHgxPXtjeH0geTE9e2N5fSB4Mj17bXh9IHkyPXtteX0gLz5cbiAgICAgICAgICAgIHtbMzAsIC0zMF0ubWFwKChhbmdsZSkgPT4ge1xuICAgICAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgICAgICAgIDxwYXRoXG4gICAgICAgICAgICAgICAgICAgICAgICBmaWxsPXtjb2xvcn1cbiAgICAgICAgICAgICAgICAgICAgICAgIHRyYW5zZm9ybT17YHJvdGF0ZSgke2FuZ2xlfSlgfVxuICAgICAgICAgICAgICAgICAgICAgICAgdHJhbnNmb3JtLW9yaWdpbj17YCR7Y3h9ICR7Y3l9YH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGQ9e2BNJHtjeCAtIGJ0blNpemV9LCR7Y3kgLSBjbG9ja1IgLSBidG5QYWR9IGEke2J0blNpemV9LCR7YnRuU2l6ZX0gMCAwIDEgJHsyICogYnRuU2l6ZX0sMCB6YH0gLz5cbiAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgfSl9XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0F1dG9tYXRpb25Nb2RlfSBmcm9tICcuLi8uLi8uLi91dGlscy9hdXRvbWF0aW9uJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBNdWx0aVN3aXRjaH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtTdW5Nb29uSWNvbiwgU3lzdGVtSWNvbiwgV2F0Y2hJY29ufSBmcm9tICcuLi8uLi9pY29ucyc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEFwcFN3aXRjaChwcm9wczogVmlld1Byb3BzKSB7XG4gICAgY29uc3QgaXNPbiA9IHByb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlZCA9PT0gdHJ1ZSAmJiAhcHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLmVuYWJsZWQ7XG4gICAgY29uc3QgaXNPZmYgPSBwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZWQgPT09IGZhbHNlICYmICFwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBpc0F1dG9tYXRpb24gPSBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBpc1RpbWVBdXRvbWF0aW9uID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlRJTUU7XG4gICAgY29uc3QgaXNMb2NhdGlvbkF1dG9tYXRpb24gPSBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuTE9DQVRJT047XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcblxuICAgIC8vIFRPRE86IFJlcGxhY2UgbWVzc2FnZXMgd2l0aCBzb21lIElEcy5cbiAgICBjb25zdCB2YWx1ZXMgPSBbXG4gICAgICAgIGdldExvY2FsTWVzc2FnZSgnb24nKSxcbiAgICAgICAgJ0F1dG8nLFxuICAgICAgICBnZXRMb2NhbE1lc3NhZ2UoJ29mZicpLFxuICAgIF07XG4gICAgY29uc3QgdmFsdWUgPSBpc09uID8gdmFsdWVzWzBdIDogaXNPZmYgPyB2YWx1ZXNbMl0gOiB2YWx1ZXNbMV07XG5cbiAgICBmdW5jdGlvbiBvblN3aXRjaENoYW5nZSh2OiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgaW5kZXggPSB2YWx1ZXMuaW5kZXhPZih2KTtcbiAgICAgICAgaWYgKGluZGV4ID09PSAwKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBlbmFibGVkOiB0cnVlLFxuICAgICAgICAgICAgICAgIGF1dG9tYXRpb246IHsuLi4gcHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57ZW5hYmxlZDogZmFsc2V9fSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2UgaWYgKGluZGV4ID09PSAyKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBlbmFibGVkOiBmYWxzZSxcbiAgICAgICAgICAgICAgICBhdXRvbWF0aW9uOiAgey4uLiBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLntlbmFibGVkOiBmYWxzZX19LFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSBpZiAoaW5kZXggPT09IDEpIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGF1dG9tYXRpb246IHsuLi4gcHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57bW9kZTogQXV0b21hdGlvbk1vZGUuU1lTVEVNLCBlbmFibGVkOiB0cnVlfX0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGRlc2NyaXB0aW9uVGV4dCA9IGlzT24gP1xuICAgICAgICAnRXh0ZW5zaW9uIGlzIGVuYWJsZWQnIDpcbiAgICAgICAgaXNPZmYgP1xuICAgICAgICAgICAgJ0V4dGVuc2lvbiBpcyBkaXNhYmxlZCcgOlxuICAgICAgICAgICAgaXNUaW1lQXV0b21hdGlvbiA/XG4gICAgICAgICAgICAgICAgJ1N3aXRjaGVzIGFjY29yZGluZyB0byBzcGVjaWZpZWQgdGltZScgOlxuICAgICAgICAgICAgICAgIGlzTG9jYXRpb25BdXRvbWF0aW9uID9cbiAgICAgICAgICAgICAgICAgICAgJ1N3aXRjaGVkIGFjY29yZGluZyB0byBsb2NhdGlvbicgOlxuICAgICAgICAgICAgICAgICAgICAnU3dpdGNoZXMgYWNjb3JkaW5nIHRvIHN5c3RlbSBkYXJrIG1vZGUnO1xuICAgIGNvbnN0IGRlc2NyaXB0aW9uID0gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnYXBwLXN3aXRjaF9fZGVzY3JpcHRpb24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICdhcHAtc3dpdGNoX19kZXNjcmlwdGlvbi0tb24nOiBwcm9wcy5kYXRhLmlzRW5hYmxlZCxcbiAgICAgICAgICAgICAgICAnYXBwLXN3aXRjaF9fZGVzY3JpcHRpb24tLW9mZic6ICFwcm9wcy5kYXRhLmlzRW5hYmxlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIHtkZXNjcmlwdGlvblRleHR9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cCBjbGFzcz1cImFwcC1zd2l0Y2hcIj5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8TXVsdGlTd2l0Y2hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhcHAtc3dpdGNoX19jb250cm9sXCJcbiAgICAgICAgICAgICAgICAgICAgb3B0aW9ucz17dmFsdWVzfVxuICAgICAgICAgICAgICAgICAgICB2YWx1ZT17dmFsdWV9XG4gICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtvblN3aXRjaENoYW5nZX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdhcHAtc3dpdGNoX190aW1lJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnYXBwLXN3aXRjaF9fdGltZS0tYWN0aXZlJzogaXNBdXRvbWF0aW9uLFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICAgICAgeyhpc1RpbWVBdXRvbWF0aW9uXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgPyA8V2F0Y2hJY29uIGhvdXJzPXtub3cuZ2V0SG91cnMoKX0gbWludXRlcz17bm93LmdldE1pbnV0ZXMoKX0gLz5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA6IChpc0xvY2F0aW9uQXV0b21hdGlvblxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA/ICg8U3VuTW9vbkljb24gZGF0ZT17bm93fSBsYXRpdHVkZT17cHJvcHMuZGF0YS5zZXR0aW5ncy5sb2NhdGlvbi5sYXRpdHVkZSF9IGxvbmdpdHVkZT17cHJvcHMuZGF0YS5zZXR0aW5ncy5sb2NhdGlvbi5sb25naXR1ZGUhfSAvPilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgOiA8U3lzdGVtSWNvbiAvPikpfVxuICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9NdWx0aVN3aXRjaD5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIHtkZXNjcmlwdGlvbn1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtDb250cm9sR3JvdXB9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gSGVscEdyb3VwKCkge1xuICAgIHJldHVybiBudWxsO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIGNhY2hlZEZhY3Rvcnk8SywgVj4oZmFjdG9yeTogKGtleTogSykgPT4gViwgc2l6ZTogbnVtYmVyKTogKGtleTogSykgPT4gViB7XG4gICAgY29uc3QgY2FjaGUgPSBuZXcgTWFwPEssIFY+KCk7XG5cbiAgICByZXR1cm4gKGtleTogSykgPT4ge1xuICAgICAgICBpZiAoY2FjaGUuaGFzKGtleSkpIHtcbiAgICAgICAgICAgIHJldHVybiBjYWNoZS5nZXQoa2V5KSE7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgdmFsdWUgPSBmYWN0b3J5KGtleSk7XG4gICAgICAgIGNhY2hlLnNldChrZXksIHZhbHVlKTtcbiAgICAgICAgaWYgKGNhY2hlLnNpemUgPiBzaXplKSB7XG4gICAgICAgICAgICBjb25zdCBmaXJzdCA9IGNhY2hlLmtleXMoKS5uZXh0KCkudmFsdWU7XG4gICAgICAgICAgICBjYWNoZS5kZWxldGUoZmlyc3QpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9O1xufVxuIiwiaW1wb3J0IHR5cGUge1VzZXJTZXR0aW5ncywgVGFiSW5mb30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge2NhY2hlZEZhY3Rvcnl9IGZyb20gJy4vY2FjaGUnO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcblxubGV0IGFuY2hvcjogSFRNTEFuY2hvckVsZW1lbnQ7XG5cbmV4cG9ydCBjb25zdCBwYXJzZWRVUkxDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBVUkw+KCk7XG5cbmZ1bmN0aW9uIGZpeEJhc2VVUkwoJHVybDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoIWFuY2hvcikge1xuICAgICAgICBhbmNob3IgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgfVxuICAgIGFuY2hvci5ocmVmID0gJHVybDtcbiAgICByZXR1cm4gYW5jaG9yLmhyZWY7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVVSTCgkdXJsOiBzdHJpbmcsICRiYXNlOiBzdHJpbmcgfCBudWxsID0gbnVsbCk6IFVSTCB7XG4gICAgY29uc3Qga2V5ID0gYCR7JHVybH0keyRiYXNlID8gYDskeyRiYXNlfWAgOiAnJ31gO1xuICAgIGlmIChwYXJzZWRVUkxDYWNoZS5oYXMoa2V5KSkge1xuICAgICAgICByZXR1cm4gcGFyc2VkVVJMQ2FjaGUuZ2V0KGtleSkhO1xuICAgIH1cbiAgICBpZiAoJGJhc2UpIHtcbiAgICAgICAgY29uc3QgcGFyc2VkVVJMID0gbmV3IFVSTCgkdXJsLCBmaXhCYXNlVVJMKCRiYXNlKSk7XG4gICAgICAgIHBhcnNlZFVSTENhY2hlLnNldChrZXksIHBhcnNlZFVSTCk7XG4gICAgICAgIHJldHVybiBwYXJzZWRVUkw7XG4gICAgfVxuICAgIGNvbnN0IHBhcnNlZFVSTCA9IG5ldyBVUkwoZml4QmFzZVVSTCgkdXJsKSk7XG4gICAgcGFyc2VkVVJMQ2FjaGUuc2V0KCR1cmwsIHBhcnNlZFVSTCk7XG4gICAgcmV0dXJuIHBhcnNlZFVSTDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFic29sdXRlVVJMKCRiYXNlOiBzdHJpbmcsICRyZWxhdGl2ZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoJHJlbGF0aXZlLm1hdGNoKC9eZGF0YVxcXFw/XFw6LykpIHtcbiAgICAgICAgcmV0dXJuICRyZWxhdGl2ZTtcbiAgICB9XG4gICAgLy8gQ2hlY2sgaWYgcmVsYXRpdmUgc3RhcnRzIHdpdGggYC8vaG9zdG5hbWUuLi5gLlxuICAgIC8vIFdlIGhhdmUgdG8gYWRkIGEgcHJvdG9jb2wgdG8gbWFrZSBpdCBhYnNvbHV0ZS5cbiAgICBpZiAoL15cXC9cXC8vLnRlc3QoJHJlbGF0aXZlKSkge1xuICAgICAgICByZXR1cm4gYCR7bG9jYXRpb24ucHJvdG9jb2x9JHskcmVsYXRpdmV9YDtcbiAgICB9XG4gICAgY29uc3QgYiA9IHBhcnNlVVJMKCRiYXNlKTtcbiAgICBjb25zdCBhID0gcGFyc2VVUkwoJHJlbGF0aXZlLCBiLmhyZWYpO1xuICAgIHJldHVybiBhLmhyZWY7XG59XG5cbi8vIENoZWNrIGlmIGFueSByZWxhdGl2ZSBVUkwgaXMgb24gdGhlIHdpbmRvdy5sb2NhdGlvbjtcbi8vIFNvIHRoYXQgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHdvdWxkIHJldHVybiB0cnVlIG9uIGh0dHBzOi8vZHVjay5jb20vXG4vLyBCdXQgaHR0cHM6Ly9kdWNrLmNvbS9zdHlsZXMvZXh0LmNzcyB3b3VsZCByZXR1cm4gZmFsc2Ugb24gaHR0cHM6Ly9kdWNrLmNvbS9cbi8vIFZpc2EgdmVyc2EgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHNob3VsZCByZXR1cm4gZmFzbGUgb24gaHR0cHM6Ly9kdWNrLmNvbS9zZWFyY2gvXG4vLyBXZSdyZSBjaGVja2luZyBpZiBhbnkgcmVsYXRpdmUgdmFsdWUgd2l0aGluIGV4dC5jc3MgY291bGQgcG90ZW50aWFsbHkgbm90IGJlIG9uIHRoZSBzYW1lIHBhdGguXG5leHBvcnQgZnVuY3Rpb24gaXNSZWxhdGl2ZUhyZWZPbkFic29sdXRlUGF0aChocmVmOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaHJlZi5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBjb25zdCB1cmwgPSBwYXJzZVVSTChocmVmKTtcblxuICAgIGlmICh1cmwucHJvdG9jb2wgIT09IGxvY2F0aW9uLnByb3RvY29sKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHVybC5ob3N0bmFtZSAhPT0gbG9jYXRpb24uaG9zdG5hbWUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAodXJsLnBvcnQgIT09IGxvY2F0aW9uLnBvcnQpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvLyBOb3cgY2hlY2sgaWYgdGhlIHBhdGggaXMgb24gdGhlIHNhbWUgcGF0aCBhcyB0aGUgYmFzZVxuICAgIC8vIFdlIGRvIHRoaXMgYnkgZ2V0dGluZyB0aGUgcGF0aG5hbWUgdXAgdW50aWwgdGhlIGxhc3Qgc2xhc2guXG4gICAgcmV0dXJuIHVybC5wYXRobmFtZSA9PT0gbG9jYXRpb24ucGF0aG5hbWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRVUkxIb3N0T3JQcm90b2NvbCgkdXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IHVybCA9IG5ldyBVUkwoJHVybCk7XG4gICAgaWYgKHVybC5ob3N0KSB7XG4gICAgICAgIHJldHVybiB1cmwuaG9zdDtcbiAgICB9IGVsc2UgaWYgKHVybC5wcm90b2NvbCA9PT0gJ2ZpbGU6Jykge1xuICAgICAgICByZXR1cm4gdXJsLnBhdGhuYW1lO1xuICAgIH1cbiAgICByZXR1cm4gdXJsLnByb3RvY29sO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZVVSTFBhdHRlcm5zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgICByZXR1cm4gYS5sb2NhbGVDb21wYXJlKGIpO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgaGFzIGEgbWF0Y2ggaW4gVVJMIHRlbXBsYXRlIGxpc3QuXG4gKiBAcGFyYW0gdXJsIFNpdGUgVVJMLlxuICogQHBhcmFtbGlzdCBMaXN0IHRvIHNlYXJjaCBpbnRvLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxJbkxpc3QodXJsOiBzdHJpbmcsIGxpc3Q6IHN0cmluZ1tdKTogYm9vbGVhbiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsaXN0Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmIChpc1VSTE1hdGNoZWQodXJsLCBsaXN0W2ldKSkge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgbWF0Y2hlcyB0aGUgdGVtcGxhdGUuXG4gKiBAcGFyYW0gdXJsIFVSTC5cbiAqIEBwYXJhbSB1cmxUZW1wbGF0ZSBVUkwgdGVtcGxhdGUgKFwiZ29vZ2xlLipcIiwgXCJ5b3V0dWJlLmNvbVwiIGV0YykuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTE1hdGNoZWQodXJsOiBzdHJpbmcsIHVybFRlbXBsYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaXNSZWdFeHAodXJsVGVtcGxhdGUpKSB7XG4gICAgICAgIGNvbnN0IHJlZ2V4cCA9IGNyZWF0ZVJlZ0V4cCh1cmxUZW1wbGF0ZSk7XG4gICAgICAgIHJldHVybiByZWdleHAgPyByZWdleHAudGVzdCh1cmwpIDogZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaFVSTFBhdHRlcm4odXJsLCB1cmxUZW1wbGF0ZSk7XG59XG5cbmNvbnN0IFVSTF9DQUNIRV9TSVpFID0gMzI7XG5jb25zdCBwcmVwYXJlVVJMID0gY2FjaGVkRmFjdG9yeSgodXJsOiBzdHJpbmcpID0+IHtcbiAgICBsZXQgcGFyc2VkOiBVUkw7XG4gICAgdHJ5IHtcbiAgICAgICAgcGFyc2VkID0gbmV3IFVSTCh1cmwpO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3Qge2hvc3RuYW1lLCBwYXRobmFtZSwgcHJvdG9jb2wsIHBvcnR9ID0gcGFyc2VkO1xuICAgIGNvbnN0IGhvc3RQYXJ0cyA9IGhvc3RuYW1lLnNwbGl0KCcuJykucmV2ZXJzZSgpO1xuICAgIGNvbnN0IHBhdGhQYXJ0cyA9IHBhdGhuYW1lLnNwbGl0KCcvJykuc2xpY2UoMSk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cbiAgICByZXR1cm4ge1xuICAgICAgICBob3N0UGFydHMsXG4gICAgICAgIHBhdGhQYXJ0cyxcbiAgICAgICAgcG9ydCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9DQUNIRV9TSVpFKTtcblxuY29uc3QgVVJMX01BVENIX0NBQ0hFX1NJWkUgPSAzMiAqIDEwMjQ7XG5jb25zdCBwcmVwYXJlUGF0dGVybiA9IGNhY2hlZEZhY3RvcnkoKHBhdHRlcm46IHN0cmluZykgPT4ge1xuICAgIGlmICghcGF0dGVybikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBleGFjdFN0YXJ0ID0gcGF0dGVybi5zdGFydHNXaXRoKCdeJyk7XG4gICAgY29uc3QgZXhhY3RFbmQgPSBwYXR0ZXJuLmVuZHNXaXRoKCckJyk7XG4gICAgaWYgKGV4YWN0U3RhcnQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAoZXhhY3RFbmQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDAsIHBhdHRlcm4ubGVuZ3RoIC0gMSk7XG4gICAgfVxuXG4gICAgbGV0IHByb3RvY29sID0gJyc7XG4gICAgY29uc3QgcHJvdG9jb2xJbmRleCA9IHBhdHRlcm4uaW5kZXhPZignOi8vJyk7XG4gICAgaWYgKHByb3RvY29sSW5kZXggPiAwKSB7XG4gICAgICAgIHByb3RvY29sID0gcGF0dGVybi5zdWJzdHJpbmcoMCwgcHJvdG9jb2xJbmRleCArIDEpO1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcocHJvdG9jb2xJbmRleCArIDMpO1xuICAgIH1cblxuICAgIGNvbnN0IHNsYXNoSW5kZXggPSBwYXR0ZXJuLmluZGV4T2YoJy8nKTtcbiAgICBjb25zdCBob3N0ID0gc2xhc2hJbmRleCA8IDAgPyBwYXR0ZXJuIDogcGF0dGVybi5zdWJzdHJpbmcoMCwgc2xhc2hJbmRleCk7XG5cbiAgICBsZXQgaG9zdE5hbWUgPSBob3N0O1xuXG4gICAgbGV0IGlzSVB2NiA9IGZhbHNlO1xuICAgIGxldCBpcFY2RW5kID0gLTE7XG4gICAgaWYgKGhvc3Quc3RhcnRzV2l0aCgnWycpKSB7XG4gICAgICAgIGlwVjZFbmQgPSBob3N0LmluZGV4T2YoJ10nKTtcbiAgICAgICAgaWYgKGlwVjZFbmQgPiAwKSB7XG4gICAgICAgICAgICBpc0lQdjYgPSB0cnVlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgbGV0IHBvcnQgPSAnKic7XG4gICAgY29uc3QgcG9ydEluZGV4ID0gaG9zdC5sYXN0SW5kZXhPZignOicpO1xuICAgIGlmIChwb3J0SW5kZXggPj0gMCAmJiAoIWlzSVB2NiB8fCBpcFY2RW5kIDwgcG9ydEluZGV4KSkge1xuICAgICAgICBob3N0TmFtZSA9IGhvc3Quc3Vic3RyaW5nKDAsIHBvcnRJbmRleCk7XG4gICAgICAgIHBvcnQgPSBob3N0LnN1YnN0cmluZyhwb3J0SW5kZXggKyAxKTtcbiAgICB9XG5cbiAgICBpZiAoaXNJUHY2KSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBpcFY2VVJMID0gbmV3IFVSTChgaHR0cDovLyR7aG9zdE5hbWV9YCk7XG4gICAgICAgICAgICBob3N0TmFtZSA9IGlwVjZVUkwuaG9zdG5hbWU7XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgaG9zdFBhcnRzID0gaG9zdE5hbWUuc3BsaXQoJy4nKS5yZXZlcnNlKCk7XG5cbiAgICBjb25zdCBwYXRoID0gc2xhc2hJbmRleCA8IDAgPyAnJyA6IHBhdHRlcm4uc3Vic3RyaW5nKHNsYXNoSW5kZXggKyAxKTtcbiAgICBjb25zdCBwYXRoUGFydHMgPSBwYXRoLnNwbGl0KCcvJyk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIGhvc3RQYXJ0cyxcbiAgICAgICAgcGF0aFBhcnRzLFxuICAgICAgICBwb3J0LFxuICAgICAgICBleGFjdFN0YXJ0LFxuICAgICAgICBleGFjdEVuZCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9NQVRDSF9DQUNIRV9TSVpFKTtcblxuZnVuY3Rpb24gbWF0Y2hVUkxQYXR0ZXJuKHVybDogc3RyaW5nLCBwYXR0ZXJuOiBzdHJpbmcpIHtcbiAgICBjb25zdCB1ID0gcHJlcGFyZVVSTCh1cmwpO1xuICAgIGNvbnN0IHAgPSBwcmVwYXJlUGF0dGVybihwYXR0ZXJuKTtcblxuICAgIGlmIChcbiAgICAgICAgISh1ICYmIHApXG4gICAgICAgIHx8IChwLmhvc3RQYXJ0cy5sZW5ndGggPiB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0U3RhcnQgJiYgcC5ob3N0UGFydHMubGVuZ3RoICE9PSB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0RW5kICYmIHAucGF0aFBhcnRzLmxlbmd0aCAhPT0gdS5wYXRoUGFydHMubGVuZ3RoKVxuICAgICAgICB8fCAocC5wb3J0ICE9PSAnKicgJiYgcC5wb3J0ICE9PSB1LnBvcnQpXG4gICAgICAgIHx8IChwLnByb3RvY29sICYmIHAucHJvdG9jb2wgIT09IHUucHJvdG9jb2wpXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAuaG9zdFBhcnRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHBIb3N0UGFydCA9IHAuaG9zdFBhcnRzW2ldO1xuICAgICAgICBjb25zdCB1SG9zdFBhcnQgPSB1Lmhvc3RQYXJ0c1tpXTtcbiAgICAgICAgaWYgKHBIb3N0UGFydCAhPT0gJyonICYmIHBIb3N0UGFydCAhPT0gdUhvc3RQYXJ0KSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoXG4gICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA+PSAyXG4gICAgICAgICYmIHAuaG9zdFBhcnRzLmF0KC0xKSAhPT0gJyonXG4gICAgICAgICYmIChcbiAgICAgICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA8IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgIHx8IChcbiAgICAgICAgICAgICAgICBwLmhvc3RQYXJ0cy5sZW5ndGggPT09IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgICAgICAmJiB1Lmhvc3RQYXJ0cy5hdCgtMSkgIT09ICd3d3cnXG4gICAgICAgICAgICApXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIGlmIChwLnBhdGhQYXJ0cy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKHAucGF0aFBhcnRzLmxlbmd0aCA+IHUucGF0aFBhcnRzLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwLnBhdGhQYXJ0cy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBwUGF0aFBhcnQgPSBwLnBhdGhQYXJ0c1tpXTtcbiAgICAgICAgY29uc3QgdVBhdGhQYXJ0ID0gdS5wYXRoUGFydHNbaV07XG4gICAgICAgIGlmIChwUGF0aFBhcnQgIT09ICcqJyAmJiBwUGF0aFBhcnQgIT09IHVQYXRoUGFydCkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmZ1bmN0aW9uIGlzUmVnRXhwKHBhdHRlcm46IHN0cmluZykge1xuICAgIHJldHVybiBwYXR0ZXJuLnN0YXJ0c1dpdGgoJy8nKSAmJiBwYXR0ZXJuLmVuZHNXaXRoKCcvJykgJiYgcGF0dGVybi5sZW5ndGggPiAyO1xufVxuXG5jb25zdCBSRUdFWFBfQ0FDSEVfU0laRSA9IDEwMjQ7XG5jb25zdCBjcmVhdGVSZWdFeHAgPSBjYWNoZWRGYWN0b3J5KChwYXR0ZXJuOiBzdHJpbmcpID0+IHtcbiAgICBpZiAocGF0dGVybi5zdGFydHNXaXRoKCcvJykpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAocGF0dGVybi5lbmRzV2l0aCgnLycpKSB7XG4gICAgICAgIHBhdHRlcm4gPSBwYXR0ZXJuLnN1YnN0cmluZygwLCBwYXR0ZXJuLmxlbmd0aCAtIDEpO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgICByZXR1cm4gbmV3IFJlZ0V4cChwYXR0ZXJuKTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxufSwgUkVHRVhQX0NBQ0hFX1NJWkUpO1xuXG5leHBvcnQgZnVuY3Rpb24gaXNQREYodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICB0cnkge1xuICAgICAgICBjb25zdCB7aG9zdG5hbWUsIHBhdGhuYW1lfSA9IG5ldyBVUkwodXJsKTtcbiAgICAgICAgaWYgKHBhdGhuYW1lLmluY2x1ZGVzKCcucGRmJykpIHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goLyh3aWtpcGVkaWF8d2lraW1lZGlhKVxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC8uKlxcL1thLXpdK1xcOlteXFw6XFwvXStcXC5wZGYvaSkpIHx8XG4gICAgICAgICAgICAgICAgKGhvc3RuYW1lLm1hdGNoKC90aW1ldHJhdmVsXFwubWVtZW50b3dlYlxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC9yZWNvbnN0cnVjdC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSkgfHxcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goL2Ryb3Bib3hcXC5jb20kL2kpICYmIHBhdGhuYW1lLm1hdGNoKC9eXFwvc1xcLy9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSlcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChwYXRobmFtZS5lbmRzV2l0aCgnLnBkZicpKSB7XG4gICAgICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBhdGhuYW1lLmxlbmd0aDsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHBhdGhuYW1lW2ldID09PSAnPScpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgfSBlbHNlIGlmIChwYXRobmFtZVtpXSA9PT0gJy8nKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgICAvLyBEbyBub3RoaW5nXG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzVVJMRW5hYmxlZCh1cmw6IHN0cmluZywgdXNlclNldHRpbmdzOiBVc2VyU2V0dGluZ3MsIHtpc1Byb3RlY3RlZCwgaXNJbkRhcmtMaXN0LCBpc0RhcmtUaGVtZURldGVjdGVkfTogUGFydGlhbDxUYWJJbmZvPiwgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcyA9IHRydWUpOiBib29sZWFuIHtcbiAgICBpZiAoaXNMb2NhbEZpbGUodXJsKSAmJiAhaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzcykge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChpc1Byb3RlY3RlZCAmJiAhdXNlclNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgLy8gT25seSBVUkwncyB3aXRoIGVtYWlscyBhcmUgZ2V0dGluZyBoZXJlIG9uIHRodW5kZXJiaXJkXG4gICAgLy8gU28gd2UgY2FuIHNraXAgdGhlIGNoZWNrcyBhbmQganVzdCByZXR1cm4gdHJ1ZS5cbiAgICBpZiAoX19USFVOREVSQklSRF9fKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBpZiAoaXNQREYodXJsKSkge1xuICAgICAgICByZXR1cm4gdXNlclNldHRpbmdzLmVuYWJsZUZvclBERjtcbiAgICB9XG4gICAgY29uc3QgaXNVUkxJbkRpc2FibGVkTGlzdCA9IGlzVVJMSW5MaXN0KHVybCwgdXNlclNldHRpbmdzLmRpc2FibGVkRm9yKTtcbiAgICBjb25zdCBpc1VSTEluRW5hYmxlZExpc3QgPSBpc1VSTEluTGlzdCh1cmwsIHVzZXJTZXR0aW5ncy5lbmFibGVkRm9yKTtcblxuICAgIGlmICghdXNlclNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHQpIHtcbiAgICAgICAgcmV0dXJuIGlzVVJMSW5FbmFibGVkTGlzdDtcbiAgICB9XG4gICAgaWYgKGlzVVJMSW5FbmFibGVkTGlzdCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKGlzSW5EYXJrTGlzdCB8fCAodXNlclNldHRpbmdzLmRldGVjdERhcmtUaGVtZSAmJiBpc0RhcmtUaGVtZURldGVjdGVkKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiAhaXNVUkxJbkRpc2FibGVkTGlzdDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW4oY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gL15bYS16MC05XFwuXFwtXSskL2kudGVzdChjYW5kaWRhdGUpICYmIGNhbmRpZGF0ZS5pbmRleE9mKCcuLicpID09PSAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZChjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmICghY2FuZGlkYXRlLmluY2x1ZGVzKCcqJykgfHwgIS9eW2EtejAtOVxcLlxcLVxcKl0rJC9pLnRlc3QoY2FuZGlkYXRlKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IGxhYmVscyA9IGNhbmRpZGF0ZS5zcGxpdCgnLicpO1xuICAgIGZvciAoY29uc3QgbGFiZWwgb2YgbGFiZWxzKSB7XG4gICAgICAgIGlmIChsYWJlbCAhPT0gJyonICYmICEvXlthLXowLTlcXC1dKyQvaS50ZXN0KGxhYmVsKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZnVsbHlRdWFsaWZpZWREb21haW5NYXRjaGVzV2lsZGNhcmQod2lsZGNhcmQ6IHN0cmluZywgY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBjb25zdCB3aWxkY2FyZExhYmVscyA9IHdpbGRjYXJkLnRvTG93ZXJDYXNlKCkuc3BsaXQoJy4nKTtcbiAgICBjb25zdCBjYW5kaWRhdGVMYWJlbHMgPSBjYW5kaWRhdGUudG9Mb3dlckNhc2UoKS5zcGxpdCgnLicpO1xuICAgIGlmIChjYW5kaWRhdGVMYWJlbHMubGVuZ3RoIDwgd2lsZGNhcmRMYWJlbHMubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgd2hpbGUgKHdpbGRjYXJkTGFiZWxzLmxlbmd0aCkge1xuICAgICAgICBjb25zdCB3aWxkY2FyZExhYmVsID0gd2lsZGNhcmRMYWJlbHMucG9wKCk7XG4gICAgICAgIGNvbnN0IGNhbmRpZGF0ZUxhYmVsID0gY2FuZGlkYXRlTGFiZWxzLnBvcCgpO1xuICAgICAgICBpZiAod2lsZGNhcmRMYWJlbCAhPT0gJyonICYmIHdpbGRjYXJkTGFiZWwgIT09IGNhbmRpZGF0ZUxhYmVsKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0xvY2FsRmlsZSh1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBCb29sZWFuKHVybCkgJiYgdXJsLnN0YXJ0c1dpdGgoJ2ZpbGU6Ly8vJyk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBDaGVja21hcmtJY29uKHtpc0NoZWNrZWR9OiB7aXNDaGVja2VkOiBib29sZWFufSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCA4IDhcIj5cbiAgICAgICAgICAgIDxwYXRoXG4gICAgICAgICAgICAgICAgZD17KGlzQ2hlY2tlZCA/XG4gICAgICAgICAgICAgICAgICAgICdNMSw0IGwyLDIgbDQsLTQgdjEgbC00LDQgbC0yLC0yIFonIDpcbiAgICAgICAgICAgICAgICAgICAgJ00yLDIgbDQsNCB2MSBsLTQsLTQgWiBNMiw2IGw0LC00IHYxIGwtNCw0IFonXG4gICAgICAgICAgICAgICAgKX0gLz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtFeHRXcmFwcGVyfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldFVSTEhvc3RPclByb3RvY29sLCBpc1VSTEVuYWJsZWQsIGlzUERGfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IENoZWNrbWFya0ljb24gZnJvbSAnLi9jaGVja21hcmstaWNvbic7XG5cbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gZ2V0U2l0ZVRvZ2dsZURhdGEocHJvcHM6IEV4dFdyYXBwZXIpIHtcbiAgICBjb25zdCB7ZGF0YSwgYWN0aW9uc30gPSBwcm9wcztcbiAgICBjb25zdCB0YWIgPSBkYXRhLmFjdGl2ZVRhYjtcblxuICAgIGZ1bmN0aW9uIG9uU2l0ZVRvZ2dsZUNsaWNrKCkge1xuICAgICAgICBpZiAocGRmKSB7XG4gICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVGb3JQREY6ICFkYXRhLnNldHRpbmdzLmVuYWJsZUZvclBERn0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgYWN0aW9ucy50b2dnbGVBY3RpdmVUYWIoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHBkZiA9IGlzUERGKHRhYi51cmwpO1xuICAgIGNvbnN0IHRvZ2dsZUhhc0VmZmVjdCA9IChcbiAgICAgICAgZGF0YS5zZXR0aW5ncy5lbmFibGVGb3JQcm90ZWN0ZWRQYWdlcyB8fFxuICAgICAgICAoIXRhYi5pc1Byb3RlY3RlZCAmJiAhcGRmKSB8fFxuICAgICAgICB0YWIuaXNJbmplY3RlZFxuICAgICk7XG4gICAgY29uc3QgaXNTaXRlRW5hYmxlZDogYm9vbGVhbiA9IGlzVVJMRW5hYmxlZCh0YWIudXJsLCBkYXRhLnNldHRpbmdzLCB0YWIsIGRhdGEuaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcykgJiYgQm9vbGVhbih0YWIuaXNJbmplY3RlZCk7XG4gICAgY29uc3QgaG9zdCA9IGdldFVSTEhvc3RPclByb3RvY29sKHRhYi51cmwpO1xuICAgIGNvbnN0IGRpc3BsYXlIb3N0ID0gaG9zdC5zdGFydHNXaXRoKCd3d3cuJykgPyBob3N0LnN1YnN0cmluZyg0KSA6IGhvc3Q7XG5cbiAgICBjb25zdCB1cmxUZXh0ID0gcGRmID8gJ1BERicgOiBkaXNwbGF5SG9zdFxuICAgICAgICAuc3BsaXQoJy4nKVxuICAgICAgICAucmVkdWNlPHN0cmluZ1tdPigoZWxlbWVudHMsIHBhcnQsIGkpID0+IGVsZW1lbnRzLmNvbmNhdChcbiAgICAgICAgICAgIGkgPiAwID8gPHdiciAvPiA6IG51bGwsXG4gICAgICAgICAgICBgJHtpID4gMCA/ICcuJyA6ICcnfSR7cGFydH1gXG4gICAgICAgICksIFtdKTtcblxuICAgIHJldHVybiB7dXJsVGV4dCwgb25TaXRlVG9nZ2xlQ2xpY2ssIHRvZ2dsZUhhc0VmZmVjdCwgaXNTaXRlRW5hYmxlZH07XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNpdGVUb2dnbGVCdXR0b24ocHJvcHM6IEV4dFdyYXBwZXIpIHtcbiAgICBjb25zdCB7dXJsVGV4dCwgb25TaXRlVG9nZ2xlQ2xpY2ssIHRvZ2dsZUhhc0VmZmVjdCwgaXNTaXRlRW5hYmxlZH0gPSBnZXRTaXRlVG9nZ2xlRGF0YShwcm9wcyk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdzaXRlLXRvZ2dsZSc6IHRydWUsXG4gICAgICAgICAgICAgICAgJ3NpdGUtdG9nZ2xlLS1hY3RpdmUnOiBpc1NpdGVFbmFibGVkLFxuICAgICAgICAgICAgICAgICdzaXRlLXRvZ2dsZS0tZGlzYWJsZWQnOiBfX1RIVU5ERVJCSVJEX18gfHwgIXRvZ2dsZUhhc0VmZmVjdCxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmNsaWNrPXtvblNpdGVUb2dnbGVDbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJzaXRlLXRvZ2dsZV9fbWFya1wiPjxDaGVja21hcmtJY29uIGlzQ2hlY2tlZD17aXNTaXRlRW5hYmxlZH0gLz48L3NwYW4+XG4gICAgICAgICAgICB7JyAnfVxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJzaXRlLXRvZ2dsZV9fdXJsXCIgPnt1cmxUZXh0fTwvc3Bhbj5cbiAgICAgICAgPC9CdXR0b24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7aXNDaHJvbWl1bX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtpc1VSTEVuYWJsZWQsIGlzUERGLCBpc0xvY2FsRmlsZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7Q29udHJvbEdyb3VwfSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQgU2l0ZVRvZ2dsZSBmcm9tICcuLi9jb21wb25lbnRzL3NpdGUtdG9nZ2xlJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2l0ZVRvZ2dsZUdyb3VwKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCB0YWIgPSBwcm9wcy5kYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBpc1BhZ2VFbmFibGVkID0gaXNVUkxFbmFibGVkKHRhYi51cmwsIHByb3BzLmRhdGEuc2V0dGluZ3MsIHRhYiwgcHJvcHMuZGF0YS5pc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKTtcbiAgICBjb25zdCBpc0ZpbGUgPSBpc0Nocm9taXVtICYmIGlzTG9jYWxGaWxlKHRhYi51cmwpO1xuICAgIGNvbnN0IHtpc0RhcmtUaGVtZURldGVjdGVkLCBpc1Byb3RlY3RlZCwgaXNJbkRhcmtMaXN0fSA9IHRhYjtcbiAgICBsZXQgZGVzY3JpcHRpb25UZXh0ID0gJyc7XG5cbiAgICBpZiAoaXNGaWxlICYmICFwcm9wcy5kYXRhLmlzQWxsb3dlZEZpbGVTY2hlbWVBY2Nlc3MpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gZ2V0TG9jYWxNZXNzYWdlKCdsb2NhbF9maWxlc19mb3JiaWRkZW4nKTtcbiAgICB9IGVsc2UgaWYgKGlzUERGKHRhYi51cmwpKSB7XG4gICAgICAgIGRlc2NyaXB0aW9uVGV4dCA9IGlzUGFnZUVuYWJsZWQgPyAnRW5hYmxlZCBmb3IgUERGIGZpbGVzJyA6ICdEaXNhYmxlZCBmb3IgUERGIGZpbGVzJztcbiAgICB9IGVsc2UgaWYgKGlzRGFya1RoZW1lRGV0ZWN0ZWQpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gJ0RhcmsgdGhlbWUgZGV0ZWN0ZWQgb24gcGFnZSc7XG4gICAgfSBlbHNlIGlmIChpc1BhZ2VFbmFibGVkKSB7XG4gICAgICAgIGRlc2NyaXB0aW9uVGV4dCA9ICdFbmFibGVkIGZvciBjdXJyZW50IHdlYnNpdGUnO1xuICAgIH0gZWxzZSBpZiAoaXNQcm90ZWN0ZWQpIHtcbiAgICAgICAgZGVzY3JpcHRpb25UZXh0ID0gZ2V0TG9jYWxNZXNzYWdlKCdwYWdlX3Byb3RlY3RlZCcpO1xuICAgIH0gZWxzZSBpZiAoaXNJbkRhcmtMaXN0KSB7XG4gICAgICAgIGRlc2NyaXB0aW9uVGV4dCA9IGdldExvY2FsTWVzc2FnZSgncGFnZV9pbl9kYXJrX2xpc3QnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBkZXNjcmlwdGlvblRleHQgPSAnRGlzYWJsZWQgZm9yIGN1cnJlbnQgd2Vic2l0ZSc7XG4gICAgfVxuXG4gICAgY29uc3QgZGVzY3JpcHRpb24gPSAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdzaXRlLXRvZ2dsZS1ncm91cF9fZGVzY3JpcHRpb24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICdzaXRlLXRvZ2dsZS1ncm91cF9fZGVzY3JpcHRpb24tLW9uJzogaXNQYWdlRW5hYmxlZCxcbiAgICAgICAgICAgICAgICAnc2l0ZS10b2dnbGUtZ3JvdXBfX2Rlc2NyaXB0aW9uLS1vZmYnOiAhaXNQYWdlRW5hYmxlZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgID57ZGVzY3JpcHRpb25UZXh0fTwvc3Bhbj5cbiAgICApO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cCBjbGFzcz1cInNpdGUtdG9nZ2xlLWdyb3VwXCI+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJzaXRlLXRvZ2dsZS1ncm91cF9fY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxTaXRlVG9nZ2xlIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIHtkZXNjcmlwdGlvbn1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGhlbWVDb250cm9sKHByb3BzOiB7bGFiZWw6IE1hbGV2aWMuQ2hpbGR9LCBjb250cm9sczogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aGVtZS1jb250cm9sXCI+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJ0aGVtZS1jb250cm9sX19sYWJlbFwiPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5sYWJlbH1cbiAgICAgICAgICAgIDwvbGFiZWw+XG4gICAgICAgICAgICB7Y29udHJvbHN9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtDb2xvclBpY2tlcn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbnR5cGUgQmdDb2xvclZhbHVlID0gJ2F1dG8nIHwgc3RyaW5nO1xuXG5pbnRlcmZhY2UgQmdDb2xvckVkaXRvclByb3BzIHtcbiAgICB2YWx1ZTogQmdDb2xvclZhbHVlO1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IEJnQ29sb3JWYWx1ZSkgPT4gdm9pZDtcbiAgICBjYW5SZXNldDogYm9vbGVhbjtcbiAgICBvblJlc2V0OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCYWNrZ3JvdW5kQ29sb3JFZGl0b3IocHJvcHM6IEJnQ29sb3JFZGl0b3JQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJCYWNrZ3JvdW5kXCI+XG4gICAgICAgICAgICA8Q29sb3JQaWNrZXJcbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIGNhblJlc2V0PXtwcm9wcy5jYW5SZXNldH1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXtwcm9wcy5vblJlc2V0fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBmdW5jdGlvbiBmb3JtYXRQZXJjZW50KHY6IG51bWJlcik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke3Z9JWA7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge1NsaWRlcn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQge2Zvcm1hdFBlcmNlbnR9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQnJpZ2h0bmVzcyhwcm9wczoge3ZhbHVlOiBudW1iZXI7IG9uQ2hhbmdlOiAodjogbnVtYmVyKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9e2dldExvY2FsTWVzc2FnZSgnYnJpZ2h0bmVzcycpfT5cbiAgICAgICAgICAgIDxTbGlkZXJcbiAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgbWluPXs1MH1cbiAgICAgICAgICAgICAgICBtYXg9ezE1MH1cbiAgICAgICAgICAgICAgICBzdGVwPXsxfVxuICAgICAgICAgICAgICAgIGZvcm1hdFZhbHVlPXtmb3JtYXRQZXJjZW50fVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0Ryb3BEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuaW50ZXJmYWNlIENvbG9yU2NoZW1lRHJvcERvd25Qcm9wcyB7XG4gICAgc2VsZWN0ZWQ6IHN0cmluZztcbiAgICB2YWx1ZXM6IEFycmF5PHtpZDogc3RyaW5nOyBjb250ZW50OiBzdHJpbmd9PjtcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIENvbG9yU2NoZW1lRHJvcERvd24ocHJvcHM6IENvbG9yU2NoZW1lRHJvcERvd25Qcm9wcykge1xuICAgIGZ1bmN0aW9uIG9uQ29sb3JTY2hlbWVDaGFuZ2UodmFsdWU6IHN0cmluZykge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIkNvbG9yIFNjaGVtZVwiPlxuICAgICAgICAgICAgPERyb3BEb3duXG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3Byb3BzLnNlbGVjdGVkfVxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e3Byb3BzLnZhbHVlc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25Db2xvclNjaGVtZUNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge1NsaWRlcn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQge2Zvcm1hdFBlcmNlbnR9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQ29udHJhc3QocHJvcHM6IHt2YWx1ZTogbnVtYmVyOyBvbkNoYW5nZTogKHY6IG51bWJlcikgPT4gdm9pZH0pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPXtnZXRMb2NhbE1lc3NhZ2UoJ2NvbnRyYXN0Jyl9PlxuICAgICAgICAgICAgPFNsaWRlclxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBtaW49ezUwfVxuICAgICAgICAgICAgICAgIG1heD17MTUwfVxuICAgICAgICAgICAgICAgIHN0ZXA9ezF9XG4gICAgICAgICAgICAgICAgZm9ybWF0VmFsdWU9e2Zvcm1hdFBlcmNlbnR9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHMsIE1lc3NhZ2VDU3RvVUksIE1lc3NhZ2VVSXRvQ1N9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TWVzc2FnZVR5cGVDU3RvVUksIE1lc3NhZ2VUeXBlVUl0b0NTfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9tZXNzYWdlJztcbmltcG9ydCB7Z2V0VVJMSG9zdE9yUHJvdG9jb2x9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge0J1dHRvbn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtzYXZlRmlsZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMnO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fRklSRUZPWF9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gRXhwb3J0VGhlbWUoe2RhdGF9OiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBkb2N1bWVudElkID0gZGF0YS5hY3RpdmVUYWIuZG9jdW1lbnRJZCE7XG4gICAgY29uc3QgdGFiSWQgPSBkYXRhLmFjdGl2ZVRhYi5pZDtcbiAgICBjb25zdCBsaXN0ZW5lciA9ICh7dHlwZSwgZGF0YX06IE1lc3NhZ2VDU3RvVUksIHNlbmRlcjogY2hyb21lLnJ1bnRpbWUuTWVzc2FnZVNlbmRlcikgPT4ge1xuICAgICAgICBpZiAodHlwZSA9PT0gTWVzc2FnZVR5cGVDU3RvVUkuRVhQT1JUX0NTU19SRVNQT05TRSAmJiBzZW5kZXIudGFiICYmIHNlbmRlci50YWIuaWQgPT09IHRhYklkICYmIChcbiAgICAgICAgICAgIF9fQ0hST01JVU1fTVYzX18gPyBzZW5kZXIuZG9jdW1lbnRJZCA9PT0gZG9jdW1lbnRJZCA6XG4gICAgICAgICAgICAgICAgKF9fQ0hST01JVU1fTVYyX18gPyAoIXNlbmRlci5kb2N1bWVudElkIHx8IHNlbmRlci5kb2N1bWVudElkID09PSBkb2N1bWVudElkKSA6XG4gICAgICAgICAgICAgICAgICAgICgoX19GSVJFRk9YX01WMl9fIHx8IF9fVEhVTkRFUkJJUkRfXykgPyAoIShzZW5kZXIgYXMgYW55KS5jb250ZXh0SWQgfHwgKHNlbmRlciBhcyBhbnkpLmNvbnRleHRJZCA9PT0gZG9jdW1lbnRJZCkgOiB0cnVlKSlcbiAgICAgICAgKSkge1xuICAgICAgICAgICAgY29uc3QgdXJsID0gZ2V0VVJMSG9zdE9yUHJvdG9jb2woc2VuZGVyLnRhYiEudXJsISkucmVwbGFjZSgvW15hLXowLTFcXC1dL2csICctJyk7XG4gICAgICAgICAgICBzYXZlRmlsZShgRGFya3l5LSR7dXJsfS5jc3NgLCBkYXRhKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLm9uTWVzc2FnZS5yZW1vdmVMaXN0ZW5lcihsaXN0ZW5lcik7XG4gICAgICAgIH1cbiAgICB9O1xuXG4gICAgYXN5bmMgZnVuY3Rpb24gZXhwb3J0Q1NTKCkge1xuICAgICAgICBpZiAoIWRhdGEuYWN0aXZlVGFiIHx8ICFkYXRhLmFjdGl2ZVRhYi5pZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS5ydW50aW1lLm9uTWVzc2FnZS5hZGRMaXN0ZW5lcihsaXN0ZW5lcik7XG4gICAgICAgIC8vIEhlcmUgd2UgdXNlIGJvdGggZnJhbWVJZCBhbmQgZG9jdW1lbnRJZCBqdXN0IGluIGNhc2UgcGFnZSBoYWQgYWxyZWFkeSBzdGFydGVkIG5hdmlnYXRpb24gYXdheVxuICAgICAgICBjaHJvbWUudGFicy5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0NTPihkYXRhLmFjdGl2ZVRhYi5pZCwge3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0NTLkVYUE9SVF9DU1N9LCAoX19DSFJPTUlVTV9NVjNfXyB8fCBfX0NIUk9NSVVNX01WMl9fICYmIGRvY3VtZW50SWQpID8ge2ZyYW1lSWQ6IDAsIGRvY3VtZW50SWR9IDoge2ZyYW1lSWQ6IDB9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICBvbmNsaWNrPXtleHBvcnRDU1N9XG4gICAgICAgICAgICBjbGFzcz1cImV4cG9ydC10aGVtZS1idXR0b25cIlxuICAgICAgICA+XG4gICAgICAgICAgICBFeHBvcnQgRHluYW1pYyBUaGVtZVxuICAgICAgICA8L0J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1RoZW1lfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge1NlbGVjdH0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmludGVyZmFjZSBGb250UGlja2VyUHJvcHMge1xuICAgIHRoZW1lOiBUaGVtZTtcbiAgICBmb250czogc3RyaW5nW107XG4gICAgb25DaGFuZ2U6IChmb250OiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEZvbnRQaWNrZXIocHJvcHM6IEZvbnRQaWNrZXJQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJGb250IG5hbWVcIj5cbiAgICAgICAgICAgIDxTZWxlY3RcbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnZm9udC1waWNrZXInOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAnZm9udC1waWNrZXItLWRpc2FibGVkJzogIXByb3BzLnRoZW1lLnVzZUZvbnQsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudGhlbWUuZm9udEZhbWlseX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgb3B0aW9ucz17cHJvcHMuZm9udHMucmVkdWNlKChtYXAsIGZvbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgbWFwW2ZvbnRdID0gKFxuICAgICAgICAgICAgICAgICAgICAgICAgPGRpdiBzdHlsZT17eydmb250LWZhbWlseSc6IGZvbnR9fT5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB7Zm9udH1cbiAgICAgICAgICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gbWFwO1xuICAgICAgICAgICAgICAgIH0sIHt9IGFzIHtbZm9udDogc3RyaW5nXTogTWFsZXZpYy5TcGVjfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtTbGlkZXJ9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IHtmb3JtYXRQZXJjZW50fSBmcm9tICcuL2Zvcm1hdCc7XG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEdyYXlzY2FsZShwcm9wczoge3ZhbHVlOiBudW1iZXI7IG9uQ2hhbmdlOiAodjogbnVtYmVyKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9e2dldExvY2FsTWVzc2FnZSgnZ3JheXNjYWxlJyl9PlxuICAgICAgICAgICAgPFNsaWRlclxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBtaW49ezB9XG4gICAgICAgICAgICAgICAgbWF4PXsxMDB9XG4gICAgICAgICAgICAgICAgc3RlcD17MX1cbiAgICAgICAgICAgICAgICBmb3JtYXRWYWx1ZT17Zm9ybWF0UGVyY2VudH1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtEcm9wRG93bn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEltbWVkaWF0ZU1vZGlmeShwcm9wczoge3ZhbHVlOiBib29sZWFuOyBvbkNoYW5nZTogKHZhbHVlOiBib29sZWFuKSA9PiB2b2lkfSkge1xuICAgIGNvbnN0IG9wdGlvbnMgPSBbe2lkOiB0cnVlLCBjb250ZW50OiAnWWVzJ30sIHtpZDogZmFsc2UsIGNvbnRlbnQ6ICdObyd9XTtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiSW1tZWRpYXRlIG1vZGlmeVwiPlxuICAgICAgICAgICAgPERyb3BEb3duXG4gICAgICAgICAgICAgICAgb3B0aW9ucz17b3B0aW9uc31cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBlbnVtIFRoZW1lRW5naW5lIHtcbiAgICBjc3NGaWx0ZXIgPSAnY3NzRmlsdGVyJyxcbiAgICBzdmdGaWx0ZXIgPSAnc3ZnRmlsdGVyJyxcbiAgICBzdGF0aWNUaGVtZSA9ICdzdGF0aWNUaGVtZScsXG4gICAgZHluYW1pY1RoZW1lID0gJ2R5bmFtaWNUaGVtZSdcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7VGhlbWVFbmdpbmV9IGZyb20gJy4uLy4uLy4uLy4uL2dlbmVyYXRvcnMvdGhlbWUtZW5naW5lcyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge0Ryb3BEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQge29wZW5FeHRlbnNpb25QYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTW9kZShwcm9wczoge21vZGU6IFRoZW1lRW5naW5lOyBvbkNoYW5nZTogKG1vZGU6IFRoZW1lRW5naW5lKSA9PiB2b2lkfSkge1xuICAgIGFzeW5jIGZ1bmN0aW9uIG9wZW5DU1NFZGl0b3IoKSB7XG4gICAgICAgIGF3YWl0IG9wZW5FeHRlbnNpb25QYWdlKCdzdHlsZXNoZWV0LWVkaXRvcicpO1xuICAgIH1cblxuICAgIGNvbnN0IG1vZGVzID0gW1xuICAgICAgICB7aWQ6IFRoZW1lRW5naW5lLmR5bmFtaWNUaGVtZSwgY29udGVudDogZ2V0TG9jYWxNZXNzYWdlKCdlbmdpbmVfZHluYW1pYycpfSxcbiAgICAgICAge2lkOiBUaGVtZUVuZ2luZS5jc3NGaWx0ZXIsIGNvbnRlbnQ6IGdldExvY2FsTWVzc2FnZSgnZW5naW5lX2ZpbHRlcicpfSxcbiAgICAgICAge2lkOiBUaGVtZUVuZ2luZS5zdmdGaWx0ZXIsIGNvbnRlbnQ6IGdldExvY2FsTWVzc2FnZSgnZW5naW5lX2ZpbHRlcl9wbHVzJyl9LFxuICAgICAgICB7aWQ6IFRoZW1lRW5naW5lLnN0YXRpY1RoZW1lLCBjb250ZW50OiBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9zdGF0aWMnKX0sXG4gICAgXTtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiTW9kZVwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGUtY29udHJvbC1jb250YWluZXJcIj5cbiAgICAgICAgICAgICAgICA8RHJvcERvd25cbiAgICAgICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e21vZGVzLmZpbmQoKG0pID0+IG0uaWQgPT09IHByb3BzLm1vZGUpIS5pZH1cbiAgICAgICAgICAgICAgICAgICAgb3B0aW9ucz17bW9kZXN9XG4gICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnc3RhdGljLWVkaXQtYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICdzdGF0aWMtZWRpdC1idXR0b24tLWhpZGRlbic6IHByb3BzLm1vZGUgIT09IFRoZW1lRW5naW5lLnN0YXRpY1RoZW1lLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtvcGVuQ1NTRWRpdG9yfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7ZXh0ZW5kVGhlbWVEZWZhdWx0c30gZnJvbSAnQHBsdXMvZGVmYXVsdHMnO1xuaW1wb3J0IHR5cGUge1RoZW1lLCBVc2VyU2V0dGluZ3N9IGZyb20gJy4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMnO1xuaW1wb3J0IHtBdXRvbWF0aW9uTW9kZX0gZnJvbSAnLi91dGlscy9hdXRvbWF0aW9uJztcbmltcG9ydCB0eXBlIHtQYXJzZWRDb2xvclNjaGVtZUNvbmZpZ30gZnJvbSAnLi91dGlscy9jb2xvcnNjaGVtZS1wYXJzZXInO1xuaW1wb3J0IHtpc01hY09TLCBpc1dpbmRvd3MsIGlzQ1NTQ29sb3JTY2hlbWVQcm9wU3VwcG9ydGVkLCBpc0VkZ2UsIGlzTW9iaWxlfSBmcm9tICcuL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ09MT1JTID0ge1xuICAgIGRhcmtTY2hlbWU6IHtcbiAgICAgICAgYmFja2dyb3VuZDogJyMxODFhMWInLFxuICAgICAgICB0ZXh0OiAnI2U4ZTZlMycsXG4gICAgfSxcbiAgICBsaWdodFNjaGVtZToge1xuICAgICAgICBiYWNrZ3JvdW5kOiAnI2RjZGFkNycsXG4gICAgICAgIHRleHQ6ICcjMTgxYTFiJyxcbiAgICB9LFxufTtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfVEhFTUU6IFRoZW1lID0ge1xuICAgIG1vZGU6IDEsXG4gICAgYnJpZ2h0bmVzczogMTAwLFxuICAgIGNvbnRyYXN0OiAxMDAsXG4gICAgZ3JheXNjYWxlOiAwLFxuICAgIHNlcGlhOiAwLFxuICAgIHVzZUZvbnQ6IGZhbHNlLFxuICAgIGZvbnRGYW1pbHk6IGlzTWFjT1MgPyAnSGVsdmV0aWNhIE5ldWUnIDogaXNXaW5kb3dzID8gJ1NlZ29lIFVJJyA6ICdPcGVuIFNhbnMnLFxuICAgIHRleHRTdHJva2U6IDAsXG4gICAgZW5naW5lOiBUaGVtZUVuZ2luZS5keW5hbWljVGhlbWUsXG4gICAgc3R5bGVzaGVldDogJycsXG4gICAgZGFya1NjaGVtZUJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS5iYWNrZ3JvdW5kLFxuICAgIGRhcmtTY2hlbWVUZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUudGV4dCxcbiAgICBsaWdodFNjaGVtZUJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUuYmFja2dyb3VuZCxcbiAgICBsaWdodFNjaGVtZVRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUudGV4dCxcbiAgICBzY3JvbGxiYXJDb2xvcjogJycsXG4gICAgc2VsZWN0aW9uQ29sb3I6ICdhdXRvJyxcbiAgICBzdHlsZVN5c3RlbUNvbnRyb2xzOiBfX0NIUk9NSVVNX01WM19fID8gZmFsc2UgOiAhaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQsXG4gICAgbGlnaHRDb2xvclNjaGVtZTogJ0RlZmF1bHQnLFxuICAgIGRhcmtDb2xvclNjaGVtZTogJ0RlZmF1bHQnLFxuICAgIGltbWVkaWF0ZU1vZGlmeTogZmFsc2UsXG59O1xuXG5pZiAoX19QTFVTX18pIHtcbiAgICBleHRlbmRUaGVtZURlZmF1bHRzKERFRkFVTFRfVEhFTUUpO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9DT0xPUlNDSEVNRTogUGFyc2VkQ29sb3JTY2hlbWVDb25maWcgPSB7XG4gICAgbGlnaHQ6IHtcbiAgICAgICAgRGVmYXVsdDoge1xuICAgICAgICAgICAgYmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS5iYWNrZ3JvdW5kLFxuICAgICAgICAgICAgdGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS50ZXh0LFxuICAgICAgICB9LFxuICAgIH0sXG4gICAgZGFyazoge1xuICAgICAgICBEZWZhdWx0OiB7XG4gICAgICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUuYmFja2dyb3VuZCxcbiAgICAgICAgICAgIHRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS50ZXh0LFxuICAgICAgICB9LFxuICAgIH0sXG59O1xuXG5jb25zdCBmaWx0ZXJNb2RlU2l0ZXMgPSBbXG4gICAgJyoub2ZmaWNlYXBwcy5saXZlLmNvbScsXG4gICAgJyouc2hhcmVwb2ludC5jb20nLFxuICAgICdkb2NzLmdvb2dsZS5jb20nLFxuICAgICdvbmVkcml2ZS5saXZlLmNvbScsXG5dO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogVXNlclNldHRpbmdzID0ge1xuICAgIHNjaGVtZVZlcnNpb246IDAsXG4gICAgZW5hYmxlZDogdHJ1ZSxcbiAgICBmZXRjaE5ld3M6IHRydWUsXG4gICAgdGhlbWU6IERFRkFVTFRfVEhFTUUsXG4gICAgcHJlc2V0czogW10sXG4gICAgY3VzdG9tVGhlbWVzOiBmaWx0ZXJNb2RlU2l0ZXMubWFwKCh1cmwpID0+IHtcbiAgICAgICAgY29uc3QgZW5naW5lOiBUaGVtZUVuZ2luZSA9IFRoZW1lRW5naW5lLmNzc0ZpbHRlcjtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIHVybDogW3VybF0sXG4gICAgICAgICAgICB0aGVtZTogey4uLkRFRkFVTFRfVEhFTUUsIGVuZ2luZX0sXG4gICAgICAgICAgICBidWlsdEluOiB0cnVlLFxuICAgICAgICB9O1xuICAgIH0pLFxuICAgIGVuYWJsZWRCeURlZmF1bHQ6IHRydWUsXG4gICAgZW5hYmxlZEZvcjogW10sXG4gICAgZGlzYWJsZWRGb3I6IFtdLFxuICAgIGNoYW5nZUJyb3dzZXJUaGVtZTogZmFsc2UsXG4gICAgc3luY1NldHRpbmdzOiB0cnVlLFxuICAgIHN5bmNTaXRlc0ZpeGVzOiBmYWxzZSxcbiAgICBhdXRvbWF0aW9uOiB7XG4gICAgICAgIGVuYWJsZWQ6IGlzRWRnZSAmJiBpc01vYmlsZSA/IHRydWUgOiBmYWxzZSxcbiAgICAgICAgbW9kZTogaXNFZGdlICYmIGlzTW9iaWxlID8gQXV0b21hdGlvbk1vZGUuU1lTVEVNIDogQXV0b21hdGlvbk1vZGUuTk9ORSxcbiAgICAgICAgYmVoYXZpb3I6ICdPbk9mZicsXG4gICAgfSxcbiAgICB0aW1lOiB7XG4gICAgICAgIGFjdGl2YXRpb246ICcxODowMCcsXG4gICAgICAgIGRlYWN0aXZhdGlvbjogJzk6MDAnLFxuICAgIH0sXG4gICAgbG9jYXRpb246IHtcbiAgICAgICAgbGF0aXR1ZGU6IG51bGwsXG4gICAgICAgIGxvbmdpdHVkZTogbnVsbCxcbiAgICB9LFxuICAgIHByZXZpZXdOZXdEZXNpZ246IGZhbHNlLFxuICAgIHByZXZpZXdOZXdlc3REZXNpZ246IGZhbHNlLFxuICAgIGVuYWJsZUZvclBERjogdHJ1ZSxcbiAgICBlbmFibGVGb3JQcm90ZWN0ZWRQYWdlczogZmFsc2UsXG4gICAgZW5hYmxlQ29udGV4dE1lbnVzOiBmYWxzZSxcbiAgICBkZXRlY3REYXJrVGhlbWU6IHRydWUsXG59O1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtERUZBVUxUX1NFVFRJTkdTfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZhdWx0cyc7XG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0NvbnRyb2xHcm91cCwgUmVzZXRCdXR0b259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUmVzZXRCdXR0b25Hcm91cChwcm9wczogVmlld1Byb3BzKSB7XG4gICAgZnVuY3Rpb24gcmVzZXQoKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuc2V0VGhlbWUoREVGQVVMVF9TRVRUSU5HUy50aGVtZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8UmVzZXRCdXR0b24gb25DbGljaz17cmVzZXR9PlxuICAgICAgICAgICAgICAgICAgICBSZXNldCB0byBkZWZhdWx0c1xuICAgICAgICAgICAgICAgIDwvUmVzZXRCdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBSZXN0b3JlIGN1cnJlbnQgdGhlbWUgdmFsdWVzIHRvIGRlZmF1bHRzXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7RHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBTY2hlbWUocHJvcHM6IHtpc0Rhcms6IGJvb2xlYW47IG9uQ2hhbmdlOiAoZGFyazogYm9vbGVhbikgPT4gdm9pZH0pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiU2NoZW1lXCI+XG4gICAgICAgICAgICA8RHJvcERvd25cbiAgICAgICAgICAgICAgICBzZWxlY3RlZD17cHJvcHMuaXNEYXJrfVxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e1tcbiAgICAgICAgICAgICAgICAgICAge2lkOiB0cnVlLCBjb250ZW50OiBnZXRMb2NhbE1lc3NhZ2UoJ2RhcmsnKX0sXG4gICAgICAgICAgICAgICAgICAgIHtpZDogZmFsc2UsIGNvbnRlbnQ6IGdldExvY2FsTWVzc2FnZSgnbGlnaHQnKX0sXG4gICAgICAgICAgICAgICAgXX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17cHJvcHMub25DaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtDb2xvckRyb3BEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxudHlwZSBTY3JvbGxiYXJDb2xvclZhbHVlID0gJycgfCAnYXV0bycgfCBzdHJpbmc7XG5cbmludGVyZmFjZSBTY3JvbGxiYXJFZGl0b3JQcm9wcyB7XG4gICAgdmFsdWU6IFNjcm9sbGJhckNvbG9yVmFsdWU7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogU2Nyb2xsYmFyQ29sb3JWYWx1ZSkgPT4gdm9pZDtcbiAgICBvblJlc2V0OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBTY3JvbGxiYXJFZGl0b3IocHJvcHM6IFNjcm9sbGJhckVkaXRvclByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD1cIlNjcm9sbGJhclwiPlxuICAgICAgICAgICAgPENvbG9yRHJvcERvd25cbiAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgY29sb3JTdWdnZXN0aW9uPXsnIzk1OTc5OSd9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9e3Byb3BzLm9uUmVzZXR9XG4gICAgICAgICAgICAgICAgaGFzQXV0b09wdGlvblxuICAgICAgICAgICAgICAgIGhhc0RlZmF1bHRPcHRpb25cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0NvbG9yRHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG50eXBlIFNlbGVjdGlvbkNvbG9yVmFsdWUgPSAnJyB8ICdhdXRvJyB8IHN0cmluZztcblxuaW50ZXJmYWNlIFNlbGVjdGlvbkVkaXRvclByb3BzIHtcbiAgICB2YWx1ZTogU2VsZWN0aW9uQ29sb3JWYWx1ZTtcbiAgICBvbkNoYW5nZTogKHZhbHVlOiBTZWxlY3Rpb25Db2xvclZhbHVlKSA9PiB2b2lkO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNlbGVjdGlvbkNvbG9yRWRpdG9yKHByb3BzOiBTZWxlY3Rpb25FZGl0b3JQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJTZWxlY3Rpb25cIj5cbiAgICAgICAgICAgIDxDb2xvckRyb3BEb3duXG4gICAgICAgICAgICAgICAgdmFsdWU9e3Byb3BzLnZhbHVlfVxuICAgICAgICAgICAgICAgIGNvbG9yU3VnZ2VzdGlvbj17JyMwMDVjY2MnfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXtwcm9wcy5vblJlc2V0fVxuICAgICAgICAgICAgICAgIGhhc0F1dG9PcHRpb25cbiAgICAgICAgICAgICAgICBoYXNEZWZhdWx0T3B0aW9uXG4gICAgICAgICAgICAvPlxuICAgICAgICA8L1RoZW1lQ29udHJvbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtTbGlkZXJ9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IHtmb3JtYXRQZXJjZW50fSBmcm9tICcuL2Zvcm1hdCc7XG5pbXBvcnQgVGhlbWVDb250cm9sIGZyb20gJy4vdGhlbWUtY29udHJvbCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNlcGlhKHByb3BzOiB7dmFsdWU6IG51bWJlcjsgb25DaGFuZ2U6ICh2OiBudW1iZXIpID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPFRoZW1lQ29udHJvbCBsYWJlbD17Z2V0TG9jYWxNZXNzYWdlKCdzZXBpYScpfT5cbiAgICAgICAgICAgIDxTbGlkZXJcbiAgICAgICAgICAgICAgICB2YWx1ZT17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgbWluPXswfVxuICAgICAgICAgICAgICAgIG1heD17MTAwfVxuICAgICAgICAgICAgICAgIHN0ZXA9ezF9XG4gICAgICAgICAgICAgICAgZm9ybWF0VmFsdWU9e2Zvcm1hdFBlcmNlbnR9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7RHJvcERvd259IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW1wb3J0IFRoZW1lQ29udHJvbCBmcm9tICcuL3RoZW1lLWNvbnRyb2wnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBTdHlsZVN5c3RlbUNvbnRyb2xzKHByb3BzOiB7dmFsdWU6IGJvb2xlYW47IG9uQ2hhbmdlOiAodmFsdWU6IGJvb2xlYW4pID0+IHZvaWR9KSB7XG4gICAgY29uc3Qgb3B0aW9ucyA9IFt7aWQ6IHRydWUsIGNvbnRlbnQ6ICdZZXMnfSwge2lkOiBmYWxzZSwgY29udGVudDogJ05vJ31dO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJTdHlsZSBzeXN0ZW0gY29udHJvbHNcIj5cbiAgICAgICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e29wdGlvbnN9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIHNlbGVjdGVkPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0NvbG9yUGlja2VyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxudHlwZSBUZXh0Q29sb3JWYWx1ZSA9ICdhdXRvJyB8IHN0cmluZztcblxuaW50ZXJmYWNlIFRleHRDb2xvckVkaXRvclByb3BzIHtcbiAgICB2YWx1ZTogVGV4dENvbG9yVmFsdWU7XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogVGV4dENvbG9yVmFsdWUpID0+IHZvaWQ7XG4gICAgY2FuUmVzZXQ6IGJvb2xlYW47XG4gICAgb25SZXNldDogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dENvbG9yRWRpdG9yKHByb3BzOiBUZXh0Q29sb3JFZGl0b3JQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJUZXh0XCI+XG4gICAgICAgICAgICA8Q29sb3JQaWNrZXJcbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMudmFsdWV9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIGNhblJlc2V0PXtwcm9wcy5jYW5SZXNldH1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXtwcm9wcy5vblJlc2V0fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9UaGVtZUNvbnRyb2w+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7U2xpZGVyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dFN0cm9rZShwcm9wczoge3ZhbHVlOiBudW1iZXI7IG9uQ2hhbmdlOiAodjogbnVtYmVyKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxUaGVtZUNvbnRyb2wgbGFiZWw9XCJUZXh0IHN0cm9rZVwiPlxuICAgICAgICAgICAgPFNsaWRlclxuICAgICAgICAgICAgICAgIHZhbHVlPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgICAgICBtaW49ezB9XG4gICAgICAgICAgICAgICAgbWF4PXsxfVxuICAgICAgICAgICAgICAgIHN0ZXA9ezAuMX1cbiAgICAgICAgICAgICAgICBmb3JtYXRWYWx1ZT17U3RyaW5nfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXtwcm9wcy5vbkNoYW5nZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0Ryb3BEb3dufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBUaGVtZUNvbnRyb2wgZnJvbSAnLi90aGVtZS1jb250cm9sJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVXNlRm9udChwcm9wczoge3ZhbHVlOiBib29sZWFuOyBvbkNoYW5nZTogKHZhbHVlOiBib29sZWFuKSA9PiB2b2lkfSkge1xuICAgIGNvbnN0IG9wdGlvbnMgPSBbe2lkOiB0cnVlLCBjb250ZW50OiAnWWVzJ30sIHtpZDogZmFsc2UsIGNvbnRlbnQ6ICdObyd9XTtcbiAgICByZXR1cm4gKFxuICAgICAgICA8VGhlbWVDb250cm9sIGxhYmVsPVwiQ2hhbmdlIGZvbnRcIj5cbiAgICAgICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgICAgIG9wdGlvbnM9e29wdGlvbnN9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e3Byb3BzLm9uQ2hhbmdlfVxuICAgICAgICAgICAgICAgIHNlbGVjdGVkPXtwcm9wcy52YWx1ZX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvVGhlbWVDb250cm9sPlxuICAgICk7XG59XG4iLCJmdW5jdGlvbiBoZXhpZnkobnVtYmVyOiBudW1iZXIpOiBzdHJpbmcge1xuICAgIHJldHVybiAoKG51bWJlciA8IDE2ID8gJzAnIDogJycpICsgbnVtYmVyLnRvU3RyaW5nKDE2KSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZVVJRCgpOiBzdHJpbmcge1xuICAgIGlmICgncmFuZG9tVVVJRCcgaW4gY3J5cHRvKSB7XG4gICAgICAgIGNvbnN0IHV1aWQgPSBjcnlwdG8ucmFuZG9tVVVJRCgpO1xuICAgICAgICByZXR1cm4gdXVpZC5zdWJzdHJpbmcoMCwgOCkgKyB1dWlkLnN1YnN0cmluZyg5LCAxMykgKyB1dWlkLnN1YnN0cmluZygxNCwgMTgpICsgdXVpZC5zdWJzdHJpbmcoMTksIDIzKSArIHV1aWQuc3Vic3RyaW5nKDI0KTtcbiAgICB9XG5cbiAgICBpZiAoJ2dldFJhbmRvbVZhbHVlcycgaW4gY3J5cHRvKSB7XG4gICAgICAgIHJldHVybiBBcnJheS5mcm9tKChjcnlwdG8gYXMgQ3J5cHRvKS5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQ4QXJyYXkoMTYpKSkubWFwKCh4KSA9PiBoZXhpZnkoeCkpLmpvaW4oJycpO1xuICAgIH1cblxuICAgIHJldHVybiBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAyICoqIDU1KS50b1N0cmluZygzNik7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtUaGVtZVByZXNldCwgVmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dlbmVyYXRlVUlEfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91aWQnO1xuaW1wb3J0IHtpc1VSTEluTGlzdCwgaXNVUkxNYXRjaGVkLCBnZXRVUkxIb3N0T3JQcm90b2NvbH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7RHJvcERvd24sIE1lc3NhZ2VCb3h9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB0eXBlIHtEcm9wRG93bk9wdGlvbn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMvZHJvcGRvd24nO1xuXG5pbnRlcmZhY2UgUHJlc2V0SXRlbVN0b3JlIHtcbiAgICBpc0NvbmZpcm1hdGlvblZpc2libGU6IGJvb2xlYW47XG59XG5cbmZ1bmN0aW9uIFByZXNldEl0ZW0ocHJvcHM6IFZpZXdQcm9wcyAmIHtwcmVzZXQ6IFRoZW1lUHJlc2V0fSkge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmU6IFByZXNldEl0ZW1TdG9yZSA9IGNvbnRleHQuc3RvcmU7XG5cbiAgICBmdW5jdGlvbiBvblJlbW92ZUNsaWNrKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgc3RvcmUuaXNDb25maXJtYXRpb25WaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25Db25maXJtUmVtb3ZlQ2xpY2soKSB7XG4gICAgICAgIGNvbnN0IGZpbHRlcmVkID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLmZpbHRlcigocCkgPT4gcC5pZCAhPT0gcHJvcHMucHJlc2V0LmlkKTtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7cHJlc2V0czogZmlsdGVyZWR9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkNhbmNlbFJlbW92ZUNsaWNrKCkge1xuICAgICAgICBzdG9yZS5pc0NvbmZpcm1hdGlvblZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29uc3QgY29uZmlybWF0aW9uID0gc3RvcmUuaXNDb25maXJtYXRpb25WaXNpYmxlID8gKFxuICAgICAgICA8TWVzc2FnZUJveFxuICAgICAgICAgICAgY2FwdGlvbj17YEFyZSB5b3Ugc3VyZSB5b3Ugd2FudCB0byByZW1vdmUgJHtwcm9wcy5wcmVzZXQubmFtZX0/YH1cbiAgICAgICAgICAgIG9uT0s9e29uQ29uZmlybVJlbW92ZUNsaWNrfVxuICAgICAgICAgICAgb25DYW5jZWw9e29uQ2FuY2VsUmVtb3ZlQ2xpY2t9XG4gICAgICAgIC8+XG4gICAgKSA6IG51bGw7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cInRoZW1lLXByZXNldC1waWNrZXJfX3ByZXNldFwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aGVtZS1wcmVzZXQtcGlja2VyX19wcmVzZXRfX25hbWVcIj57cHJvcHMucHJlc2V0Lm5hbWV9PC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aGVtZS1wcmVzZXQtcGlja2VyX19wcmVzZXRfX3JlbW92ZS1idXR0b25cIiBvbmNsaWNrPXtvblJlbW92ZUNsaWNrfT48L3NwYW4+XG4gICAgICAgICAgICB7Y29uZmlybWF0aW9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuY29uc3QgTUFYX0FMTE9XRURfUFJFU0VUUyA9IDM7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFByZXNldFBpY2tlcihwcm9wczogVmlld1Byb3BzKSB7XG4gICAgY29uc3QgdGFiID0gcHJvcHMuZGF0YS5hY3RpdmVUYWI7XG4gICAgY29uc3QgaG9zdCA9IGdldFVSTEhvc3RPclByb3RvY29sKHRhYi51cmwpO1xuICAgIGNvbnN0IHByZXNldCA9IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5maW5kKFxuICAgICAgICAoe3VybHN9KSA9PiBpc1VSTEluTGlzdCh0YWIudXJsLCB1cmxzKVxuICAgICk7XG4gICAgY29uc3QgY3VzdG9tID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZChcbiAgICAgICAgKHt1cmx9KSA9PiBpc1VSTEluTGlzdCh0YWIudXJsLCB1cmwpXG4gICAgKTtcblxuICAgIGNvbnN0IHNlbGVjdGVkUHJlc2V0SWQgPSBjdXN0b20gPyAnY3VzdG9tJyA6IHByZXNldCA/IHByZXNldC5pZCA6ICdkZWZhdWx0JztcblxuICAgIGNvbnN0IGRlZmF1bHRPcHRpb24gPSB7aWQ6ICdkZWZhdWx0JywgY29udGVudDogJ1RoZW1lIGZvciBhbGwgd2Vic2l0ZXMnfTtcbiAgICBjb25zdCBhZGROZXdQcmVzZXRPcHRpb24gPSBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMubGVuZ3RoIDwgTUFYX0FMTE9XRURfUFJFU0VUUyA/XG4gICAgICAgIHtpZDogJ2FkZC1wcmVzZXQnLCBjb250ZW50OiAnXFx1ZmYwYiBDcmVhdGUgbmV3IHRoZW1lJ30gOlxuICAgICAgICBudWxsO1xuICAgIGNvbnN0IHVzZXJQcmVzZXRzT3B0aW9ucyA9IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5tYXAoKHByZXNldCkgPT4ge1xuICAgICAgICBpZiAocHJlc2V0LmlkID09PSBzZWxlY3RlZFByZXNldElkKSB7XG4gICAgICAgICAgICByZXR1cm4ge2lkOiBwcmVzZXQuaWQsIGNvbnRlbnQ6IHByZXNldC5uYW1lfTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgaWQ6IHByZXNldC5pZCxcbiAgICAgICAgICAgIGNvbnRlbnQ6IDxQcmVzZXRJdGVtIHsuLi5wcm9wc30gcHJlc2V0PXtwcmVzZXR9IC8+LFxuICAgICAgICB9O1xuICAgIH0pO1xuICAgIGNvbnN0IGN1c3RvbVNpdGVQcmVzZXRPcHRpb24gPSB7XG4gICAgICAgIGlkOiAnY3VzdG9tJyxcbiAgICAgICAgY29udGVudDogYCR7c2VsZWN0ZWRQcmVzZXRJZCA9PT0gJ2N1c3RvbScgPyAnXFx1MjYwNScgOiAnXFx1MjYwNid9IFRoZW1lIGZvciAke2hvc3R9YCxcbiAgICB9O1xuXG4gICAgY29uc3QgZHJvcGRvd25PcHRpb25zID0gW1xuICAgICAgICBkZWZhdWx0T3B0aW9uLFxuICAgICAgICAuLi51c2VyUHJlc2V0c09wdGlvbnMsXG4gICAgICAgIGFkZE5ld1ByZXNldE9wdGlvbixcbiAgICAgICAgY3VzdG9tU2l0ZVByZXNldE9wdGlvbixcbiAgICBdLmZpbHRlcihCb29sZWFuKSBhcyBBcnJheTxEcm9wRG93bk9wdGlvbjxzdHJpbmc+PjtcblxuICAgIGZ1bmN0aW9uIG9uUHJlc2V0Q2hhbmdlKGlkOiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgZmlsdGVyZWRDdXN0b21UaGVtZXMgPSBwcm9wcy5kYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5maWx0ZXIoKHt1cmx9KSA9PiAhaXNVUkxJbkxpc3QodGFiLnVybCwgdXJsKSk7XG4gICAgICAgIGNvbnN0IGZpbHRlcmVkUHJlc2V0cyA9IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5tYXAoKHByZXNldCkgPT4ge1xuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICAuLi5wcmVzZXQsXG4gICAgICAgICAgICAgICAgdXJsczogcHJlc2V0LnVybHMuZmlsdGVyKCh0ZW1wbGF0ZSkgPT4gIWlzVVJMTWF0Y2hlZCh0YWIudXJsLCB0ZW1wbGF0ZSkpLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgfSk7XG4gICAgICAgIGlmIChpZCA9PT0gJ2RlZmF1bHQnKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBjdXN0b21UaGVtZXM6IGZpbHRlcmVkQ3VzdG9tVGhlbWVzLFxuICAgICAgICAgICAgICAgIHByZXNldHM6IGZpbHRlcmVkUHJlc2V0cyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2UgaWYgKGlkID09PSAnY3VzdG9tJykge1xuICAgICAgICAgICAgY29uc3QgZXh0ZW5kZWQgPSBmaWx0ZXJlZEN1c3RvbVRoZW1lcy5jb25jYXQoe1xuICAgICAgICAgICAgICAgIHVybDogW2hvc3RdLFxuICAgICAgICAgICAgICAgIHRoZW1lOiB7Li4ucHJvcHMuZGF0YS5zZXR0aW5ncy50aGVtZX0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGN1c3RvbVRoZW1lczogZXh0ZW5kZWQsXG4gICAgICAgICAgICAgICAgcHJlc2V0czogZmlsdGVyZWRQcmVzZXRzLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSBpZiAoaWQgPT09ICdhZGQtcHJlc2V0Jykge1xuICAgICAgICAgICAgbGV0IG5ld1ByZXNldE5hbWU6IHN0cmluZztcbiAgICAgICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cy5sZW5ndGg7IGkrKykge1xuICAgICAgICAgICAgICAgIG5ld1ByZXNldE5hbWUgPSBgVGhlbWUgJHtpICsgMX1gO1xuICAgICAgICAgICAgICAgIGlmIChwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMuZXZlcnkoKHApID0+IHAubmFtZSAhPT0gbmV3UHJlc2V0TmFtZSkpIHtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBjb25zdCBleHRlbmRlZCA9IGZpbHRlcmVkUHJlc2V0cy5jb25jYXQoe1xuICAgICAgICAgICAgICAgIGlkOiBgcHJlc2V0LSR7Z2VuZXJhdGVVSUQoKX1gLFxuICAgICAgICAgICAgICAgIG5hbWU6IG5ld1ByZXNldE5hbWUhLFxuICAgICAgICAgICAgICAgIHVybHM6IFtob3N0XSxcbiAgICAgICAgICAgICAgICB0aGVtZTogey4uLnByb3BzLmRhdGEuc2V0dGluZ3MudGhlbWV9LFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBjdXN0b21UaGVtZXM6IGZpbHRlcmVkQ3VzdG9tVGhlbWVzLFxuICAgICAgICAgICAgICAgIHByZXNldHM6IGV4dGVuZGVkLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBjaG9zZW5QcmVzZXRJZCA9IGlkO1xuICAgICAgICAgICAgY29uc3QgZXh0ZW5kZWQgPSBmaWx0ZXJlZFByZXNldHMubWFwKChwcmVzZXQpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAocHJlc2V0LmlkID09PSBjaG9zZW5QcmVzZXRJZCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgLi4ucHJlc2V0LFxuICAgICAgICAgICAgICAgICAgICAgICAgdXJsczogcHJlc2V0LnVybHMuY29uY2F0KGhvc3QpLFxuICAgICAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gcHJlc2V0O1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBjdXN0b21UaGVtZXM6IGZpbHRlcmVkQ3VzdG9tVGhlbWVzLFxuICAgICAgICAgICAgICAgIHByZXNldHM6IGV4dGVuZGVkLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8RHJvcERvd25cbiAgICAgICAgICAgIGNsYXNzPVwidGhlbWUtcHJlc2V0LXBpY2tlclwiXG4gICAgICAgICAgICBzZWxlY3RlZD17c2VsZWN0ZWRQcmVzZXRJZH1cbiAgICAgICAgICAgIG9wdGlvbnM9e2Ryb3Bkb3duT3B0aW9uc31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvblByZXNldENoYW5nZX1cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHR5cGUge1RoZW1lLCBWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aXNVUkxJbkxpc3R9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3VybCc7XG5cbmludGVyZmFjZSBUaGVtZVByZXNldHMge1xuICAgIHRoZW1lOiBUaGVtZTtcbiAgICBjaGFuZ2U6IChjb25maWc6IFBhcnRpYWw8VGhlbWU+KSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0Q3VycmVudFRoZW1lUHJlc2V0KHByb3BzOiBWaWV3UHJvcHMpOiBUaGVtZVByZXNldHMge1xuICAgIGNvbnN0IGN1c3RvbSA9IHByb3BzLmRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzLmZpbmQoXG4gICAgICAgICh7dXJsfSkgPT4gaXNVUkxJbkxpc3QocHJvcHMuZGF0YS5hY3RpdmVUYWIudXJsLCB1cmwpXG4gICAgKTtcbiAgICBjb25zdCBwcmVzZXQgPSBjdXN0b20gPyBudWxsIDogcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmVzZXRzLmZpbmQoXG4gICAgICAgICh7dXJsc30pID0+IGlzVVJMSW5MaXN0KHByb3BzLmRhdGEuYWN0aXZlVGFiLnVybCwgdXJscylcbiAgICApO1xuICAgIGxldCB0aGVtZSA9IGN1c3RvbSA/XG4gICAgICAgIGN1c3RvbS50aGVtZSA6XG4gICAgICAgIHByZXNldCA/XG4gICAgICAgICAgICBwcmVzZXQudGhlbWUgOlxuICAgICAgICAgICAgcHJvcHMuZGF0YS5zZXR0aW5ncy50aGVtZTtcbiAgICBpZiAocHJvcHMuZGF0YS5mb3JjZWRTY2hlbWUpIHtcbiAgICAgICAgY29uc3QgbW9kZSA9IHByb3BzLmRhdGEuZm9yY2VkU2NoZW1lID09PSAnZGFyaycgPyAxIDogMDtcbiAgICAgICAgdGhlbWUgPSB7Li4udGhlbWUsIG1vZGV9O1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNldFRoZW1lKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pIHtcbiAgICAgICAgaWYgKGN1c3RvbSkge1xuICAgICAgICAgICAgY3VzdG9tLnRoZW1lID0gey4uLmN1c3RvbS50aGVtZSwgLi4uY29uZmlnfTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGN1c3RvbVRoZW1lczogcHJvcHMuZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIGlmIChwcmVzZXQpIHtcbiAgICAgICAgICAgIHByZXNldC50aGVtZSA9IHsuLi5wcmVzZXQudGhlbWUsIC4uLmNvbmZpZ307XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBwcmVzZXRzOiBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuc2V0VGhlbWUoY29uZmlnKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoXG4gICAgICAgICAgICBjb25maWcubW9kZSAhPSBudWxsICYmXG4gICAgICAgICAgICBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uYmVoYXZpb3IgPT09ICdTY2hlbWUnXG4gICAgICAgICkge1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgYXV0b21hdGlvbjogey4uLnByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbiwgLi4ue2VuYWJsZWQ6IGZhbHNlfX0sXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIHRoZW1lLFxuICAgICAgICBjaGFuZ2U6IHNldFRoZW1lLFxuICAgIH07XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7VGhlbWUsIFZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7QnJpZ2h0bmVzcywgQ29udHJhc3QsIFNjaGVtZSwgTW9kZX0gZnJvbSAnLi4vdGhlbWUvY29udHJvbHMnO1xuaW1wb3J0IFRoZW1lUHJlc2V0UGlja2VyIGZyb20gJy4uL3RoZW1lL3ByZXNldC1waWNrZXInO1xuaW1wb3J0IHtnZXRDdXJyZW50VGhlbWVQcmVzZXR9IGZyb20gJy4uL3RoZW1lL3V0aWxzJztcblxuZnVuY3Rpb24gVGhlbWVDb250cm9scyhwcm9wczoge3RoZW1lOiBUaGVtZTsgb25DaGFuZ2U6ICh0aGVtZTogUGFydGlhbDxUaGVtZT4pID0+IHZvaWR9KSB7XG4gICAgY29uc3Qge3RoZW1lLCBvbkNoYW5nZX0gPSBwcm9wcztcbiAgICByZXR1cm4gKFxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm0tc2VjdGlvbiBtLXRoZW1lLWNvbnRyb2xzXCI+XG4gICAgICAgICAgICA8QnJpZ2h0bmVzc1xuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5icmlnaHRuZXNzfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodikgPT4gb25DaGFuZ2Uoe2JyaWdodG5lc3M6IHZ9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8Q29udHJhc3RcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuY29udHJhc3R9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBvbkNoYW5nZSh7Y29udHJhc3Q6IHZ9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2NoZW1lXG4gICAgICAgICAgICAgICAgaXNEYXJrPXt0aGVtZS5tb2RlID09PSAxfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoaXNEYXJrKSA9PiBvbkNoYW5nZSh7bW9kZTogaXNEYXJrID8gMSA6IDB9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8TW9kZVxuICAgICAgICAgICAgICAgIG1vZGU9e3RoZW1lLmVuZ2luZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KG1vZGUpID0+IG9uQ2hhbmdlKHtlbmdpbmU6IG1vZGV9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvc2VjdGlvbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUaGVtZUdyb3VwKHByb3BzOiBWaWV3UHJvcHMgJiB7b25UaGVtZU5hdkNsaWNrOiAoKSA9PiB2b2lkfSkge1xuICAgIGNvbnN0IHByZXNldCA9IGdldEN1cnJlbnRUaGVtZVByZXNldChwcm9wcyk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwidGhlbWUtZ3JvdXBcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJ0aGVtZS1ncm91cF9fcHJlc2V0cy13cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgPFRoZW1lUHJlc2V0UGlja2VyIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInRoZW1lLWdyb3VwX19jb250cm9scy13cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgPFRoZW1lQ29udHJvbHNcbiAgICAgICAgICAgICAgICAgICAgdGhlbWU9e3ByZXNldC50aGVtZX1cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9e3ByZXNldC5jaGFuZ2V9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwidGhlbWUtZ3JvdXBfX21vcmUtYnV0dG9uXCIgb25jbGljaz17cHJvcHMub25UaGVtZU5hdkNsaWNrfT5cbiAgICAgICAgICAgICAgICAgICAgU2VlIGFsbCBvcHRpb25zXG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cInRoZW1lLWdyb3VwX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgIENvbmZpZ3VyZSB0aGVtZVxuICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TmF2QnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmltcG9ydCBBcHBTd2l0Y2ggZnJvbSAnLi9hcHAtc3dpdGNoJztcbmltcG9ydCBIZWxwR3JvdXAgZnJvbSAnLi9oZWxwJztcbmltcG9ydCBTaXRlVG9nZ2xlR3JvdXAgZnJvbSAnLi9zaXRlLXRvZ2dsZSc7XG5pbXBvcnQgVGhlbWVHcm91cCBmcm9tICcuL3RoZW1lLWdyb3VwJztcblxuZnVuY3Rpb24gU3dpdGNoR3JvdXAocHJvcHM6IFZpZXdQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxBcnJheT5cbiAgICAgICAgICAgIDxBcHBTd2l0Y2ggey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgPFNpdGVUb2dnbGVHcm91cCB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDwvQXJyYXk+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gU2V0dGluZ3NOYXZCdXR0b24ocHJvcHM6IHtvbkNsaWNrOiAoKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxOYXZCdXR0b24gb25DbGljaz17cHJvcHMub25DbGlja30+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNldHRpbmdzLWJ1dHRvbi1pY29uXCIgLz5cbiAgICAgICAgICAgIFNldHRpbmdzXG4gICAgICAgIDwvTmF2QnV0dG9uPlxuICAgICk7XG59XG5cbnR5cGUgTWFpblBhZ2VQcm9wcyA9IFZpZXdQcm9wcyAmIHtcbiAgICBvblRoZW1lTmF2Q2xpY2s6ICgpID0+IHZvaWQ7XG4gICAgb25TZXR0aW5nc05hdkNsaWNrOiAoKSA9PiB2b2lkO1xufTtcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTWFpblBhZ2UocHJvcHM6IE1haW5QYWdlUHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8QXJyYXk+XG4gICAgICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm0tc2VjdGlvblwiPlxuICAgICAgICAgICAgICAgIDxTd2l0Y2hHcm91cCB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICA8L3NlY3Rpb24+XG4gICAgICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm0tc2VjdGlvblwiPlxuICAgICAgICAgICAgICAgIDxUaGVtZUdyb3VwIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvc2VjdGlvbj5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPFNldHRpbmdzTmF2QnV0dG9uIG9uQ2xpY2s9e3Byb3BzLm9uU2V0dGluZ3NOYXZDbGlja30gLz5cbiAgICAgICAgICAgICAgICA8SGVscEdyb3VwIC8+XG4gICAgICAgICAgICA8L3NlY3Rpb24+XG4gICAgICAgIDwvQXJyYXk+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge05ld3MsIFZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXREdXJhdGlvbn0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdGltZSc7XG5cbmZ1bmN0aW9uIGlzRnJlc2gobjogTmV3cykge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IG5vdyA9IERhdGUubm93KCk7XG4gICAgICAgIGNvbnN0IGRhdGUgPSAobmV3IERhdGUobi5kYXRlKSkuZ2V0VGltZSgpO1xuICAgICAgICByZXR1cm4gKG5vdyAtIGRhdGUpIDwgZ2V0RHVyYXRpb24oe2RheXM6IDMwfSk7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59XG5cbmZ1bmN0aW9uIE5ld3NMaW5rKHByb3BzOiB7bmV3czogTmV3czsgaXNTbWFsbD86IGJvb2xlYW47IG9uQ2xpY2s/OiAoKSA9PiB2b2lkfSkge1xuICAgIGNvbnN0IHtuZXdzfSA9IHByb3BzO1xuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXZcbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ25ld3Mtc2VjdGlvbl9fbmV3cyc6IHRydWUsXG4gICAgICAgICAgICAgICAgJ25ld3Mtc2VjdGlvbl9fbmV3cy0taGlnaGxpZ2h0JzogIW5ld3MucmVhZCAmJiBpc0ZyZXNoKG5ld3MpLFxuICAgICAgICAgICAgICAgICduZXdzLXNlY3Rpb25fX25ld3MtLWhhcy1pY29uJzogbmV3cy5pY29uLFxuICAgICAgICAgICAgICAgICduZXdzLXNlY3Rpb25fX25ld3MtLXNtYWxsJzogcHJvcHMuaXNTbWFsbCxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmNsaWNrPXtwcm9wcy5vbkNsaWNrfVxuICAgICAgICA+XG4gICAgICAgICAgICB7bmV3cy5pY29uID9cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cIm5ld3Mtc2VjdGlvbl9fbmV3c19faWNvblwiXG4gICAgICAgICAgICAgICAgICAgIHN0eWxlPXt7J2JhY2tncm91bmQtaW1hZ2UnOiBgdXJsKCcke25ld3MuaWNvbn0nKWB9fVxuICAgICAgICAgICAgICAgID48L3NwYW4+XG4gICAgICAgICAgICAgICAgOiBudWxsfVxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJuZXdzLXNlY3Rpb25fX25ld3NfX3RleHRcIj57bmV3cy5oZWFkbGluZX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE5ld3NTZWN0aW9uKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlID0gY29udGV4dC5nZXRTdG9yZSh7XG4gICAgICAgIGV4cGFuZGVkOiBmYWxzZSxcbiAgICAgICAgZGlkTmV3c1NsaWRlSW46IGZhbHNlLFxuICAgIH0pO1xuICAgIGNvbnN0IHtleHBhbmRlZCwgZGlkTmV3c1NsaWRlSW59ID0gc3RvcmU7XG5cbiAgICBjb25zdCBuZXdzID0gcHJvcHMuZGF0YS5uZXdzO1xuICAgIGNvbnN0IGxhdGVzdCA9IG5ld3MgJiYgbmV3cy5sZW5ndGggPiAwID8gbmV3c1swXSA6IG51bGw7XG5cbiAgICBmdW5jdGlvbiBtYXJrTGF0ZXN0QXNSZWFkKCkge1xuICAgICAgICBpZiAobGF0ZXN0KSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLm1hcmtOZXdzQXNSZWFkKFtsYXRlc3QuaWRdKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIHRvZ2dsZU5ld3MoKSB7XG4gICAgICAgIGlmIChleHBhbmRlZCkge1xuICAgICAgICAgICAgbWFya0xhdGVzdEFzUmVhZCgpO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmV4cGFuZGVkID0gIWV4cGFuZGVkO1xuICAgICAgICBzdG9yZS5kaWROZXdzU2xpZGVJbiA9IGRpZE5ld3NTbGlkZUluIHx8ICFzdG9yZS5leHBhbmRlZDtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29udGV4dC5vblJlbmRlcigoKSA9PiB7XG4gICAgICAgIGlmIChsYXRlc3QgJiYgIWxhdGVzdC5yZWFkICYmICFzdG9yZS5leHBhbmRlZCAmJiAhc3RvcmUuZGlkTmV3c1NsaWRlSW4pIHtcbiAgICAgICAgICAgIHNldFRpbWVvdXQodG9nZ2xlTmV3cywgNzUwKTtcbiAgICAgICAgfVxuICAgIH0pO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz17eyduZXdzLXNlY3Rpb24nOiB0cnVlLCAnbmV3cy1zZWN0aW9uLS1leHBhbmRlZCc6IGV4cGFuZGVkfX0+XG4gICAgICAgICAgICB7bGF0ZXN0ID8gPE5ld3NMaW5rIGlzU21hbGwgbmV3cz17bGF0ZXN0fSBvbkNsaWNrPXttYXJrTGF0ZXN0QXNSZWFkfSAvPiA6IG51bGx9XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibmV3cy1zZWN0aW9uX19wb3BvdmVyXCI+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm5ld3Mtc2VjdGlvbl9fcG9wb3Zlcl9fdG9wXCI+XG4gICAgICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJuZXdzLXNlY3Rpb25fX3RpdGxlXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICBXaGF0J3MgTmV3XG4gICAgICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiByb2xlPVwiYnV0dG9uXCIgY2xhc3M9XCJuZXdzLXNlY3Rpb25fX2Nsb3NlXCIgb25jbGljaz17dG9nZ2xlTmV3c30+4pyVPC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgIHtsYXRlc3QgPyA8TmV3c0xpbmsgbmV3cz17bGF0ZXN0fSBvbkNsaWNrPXttYXJrTGF0ZXN0QXNSZWFkfSAvPiA6IG51bGx9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7QnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmludGVyZmFjZSBQYWdlUHJvcHMge1xuICAgIGlkOiBzdHJpbmc7XG4gICAgYWN0aXZlPzogYm9vbGVhbjtcbiAgICBmaXJzdD86IGJvb2xlYW47XG4gICAgb25CYWNrQnV0dG9uQ2xpY2s/OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gUGFnZShwcm9wczogUGFnZVByb3BzLCBjb250ZW50OiBNYWxldmljLlNwZWMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPXt7J3BhZ2UnOiB0cnVlLCAncGFnZS0tYWN0aXZlJzogcHJvcHMuYWN0aXZlfX0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwicGFnZV9fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIHtjb250ZW50fVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICB7cHJvcHMuZmlyc3QgPyBudWxsIDogKFxuICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJwYWdlX19iYWNrLWJ1dHRvblwiIG9uY2xpY2s9e3Byb3BzLm9uQmFja0J1dHRvbkNsaWNrfT5cbiAgICAgICAgICAgICAgICAgICAgQmFja1xuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgKX1cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuaW50ZXJmYWNlIFBhZ2VWaWV3ZXJQcm9wcyB7XG4gICAgYWN0aXZlUGFnZTogc3RyaW5nO1xuICAgIG9uQmFja0J1dHRvbkNsaWNrOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gUGFnZVZpZXdlcihcbiAgICBwcm9wczogUGFnZVZpZXdlclByb3BzLFxuICAgIC4uLnBhZ2VzOiBBcnJheTxNYWxldmljLkNvbXBvbmVudFNwZWM8UGFnZVByb3BzPj5cbikge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJwYWdlLXZpZXdlclwiPlxuICAgICAgICAgICAge3BhZ2VzLm1hcCgocGFnZVNwZWMsIGkpID0+IHtcbiAgICAgICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgICAgICAuLi5wYWdlU3BlYyxcbiAgICAgICAgICAgICAgICAgICAgcHJvcHM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIC4uLnBhZ2VTcGVjLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICAgICAgYWN0aXZlOiBwcm9wcy5hY3RpdmVQYWdlID09PSBwYWdlU3BlYy5wcm9wcy5pZCxcbiAgICAgICAgICAgICAgICAgICAgICAgIGZpcnN0OiBpID09PSAwLFxuICAgICAgICAgICAgICAgICAgICAgICAgb25CYWNrQnV0dG9uQ2xpY2s6IHByb3BzLm9uQmFja0J1dHRvbkNsaWNrLFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIH0gYXMgTWFsZXZpYy5Db21wb25lbnRTcGVjPFBhZ2VQcm9wcz47XG4gICAgICAgICAgICB9KX1cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW50ZXJmYWNlIENvbGxhcHNpYmxlUGFuZWxTdG9yZSB7XG4gICAgYWN0aXZlR3JvdXA6IHN0cmluZztcbn1cblxuZnVuY3Rpb24gQ29sbGFwc2libGVQYW5lbCh7fSwgLi4uZ3JvdXBzOiBBcnJheTxNYWxldmljLkNvbXBvbmVudFNwZWM8Q29sbGFwc2libGVHcm91cFByb3BzPj4pIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBDb2xsYXBzaWJsZVBhbmVsU3RvcmUgPSBjb250ZXh0LnN0b3JlO1xuICAgIGlmIChzdG9yZS5hY3RpdmVHcm91cCA9PSBudWxsKSB7XG4gICAgICAgIHN0b3JlLmFjdGl2ZUdyb3VwID0gZ3JvdXBzWzBdLnByb3BzLmlkO1xuICAgIH1cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwiY29sbGFwc2libGUtcGFuZWxcIj5cbiAgICAgICAgICAgIHsuLi5ncm91cHMubWFwKChzcGVjLCBpKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgYWN0aXZlSW5kZXggPSBncm91cHMuZmluZEluZGV4KChnKSA9PiBzdG9yZS5hY3RpdmVHcm91cCA9PT0gZy5wcm9wcy5pZCk7XG4gICAgICAgICAgICAgICAgY29uc3QgY29sbGFwc2VkID0gaSAhPT0gYWN0aXZlSW5kZXg7XG4gICAgICAgICAgICAgICAgY29uc3QgY29sbGFwc2VUb3AgPSBpIDwgYWN0aXZlSW5kZXg7XG4gICAgICAgICAgICAgICAgY29uc3QgY29sbGFwc2VCb3R0b20gPSBpID4gYWN0aXZlSW5kZXg7XG4gICAgICAgICAgICAgICAgY29uc3Qgb25FeHBhbmQgPSAoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUdyb3VwID0gc3BlYy5wcm9wcy5pZDtcbiAgICAgICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgIC4uLnNwZWMsXG4gICAgICAgICAgICAgICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAuLi5zcGVjLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICAgICAgY29sbGFwc2VkLFxuICAgICAgICAgICAgICAgICAgICAgICAgY29sbGFwc2VCb3R0b20sXG4gICAgICAgICAgICAgICAgICAgICAgICBjb2xsYXBzZVRvcCxcbiAgICAgICAgICAgICAgICAgICAgICAgIG9uRXhwYW5kLFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICB9KX1cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuaW50ZXJmYWNlIENvbGxhcHNpYmxlR3JvdXBQcm9wcyB7XG4gICAgaWQ6IHN0cmluZztcbiAgICBsYWJlbDogc3RyaW5nO1xuICAgIGNvbGxhcHNlZD86IGJvb2xlYW47XG4gICAgY29sbGFwc2VCb3R0b20/OiBib29sZWFuO1xuICAgIGNvbGxhcHNlVG9wPzogYm9vbGVhbjtcbiAgICBvbkV4cGFuZD86ICgpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIEdyb3VwKHByb3BzOiBDb2xsYXBzaWJsZUdyb3VwUHJvcHMsIGNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGQpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2XG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXAnOiB0cnVlLFxuICAgICAgICAgICAgICAgICdjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXAtLWNvbGxhcHNlZCc6IHByb3BzLmNvbGxhcHNlZCxcbiAgICAgICAgICAgICAgICAnY29sbGFwc2libGUtcGFuZWxfX2dyb3VwLS1jb2xsYXBzZS10b3AnOiBwcm9wcy5jb2xsYXBzZVRvcCxcbiAgICAgICAgICAgICAgICAnY29sbGFwc2libGUtcGFuZWxfX2dyb3VwLS1jb2xsYXBzZS1ib3R0b20nOiBwcm9wcy5jb2xsYXBzZUJvdHRvbSxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjb2xsYXBzaWJsZS1wYW5lbF9fZ3JvdXBfX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICB7Y29udGVudH1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPHNwYW4gcm9sZT1cImJ1dHRvblwiIGNsYXNzPVwiY29sbGFwc2libGUtcGFuZWxfX2dyb3VwX19leHBhbmQtYnV0dG9uXCIgb25jbGljaz17cHJvcHMub25FeHBhbmR9PlxuICAgICAgICAgICAgICAgIHtwcm9wcy5sYWJlbH1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihDb2xsYXBzaWJsZVBhbmVsLCB7R3JvdXB9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7REVGQVVMVF9TRVRUSU5HUywgREVGQVVMVF9USEVNRSwgREVGQVVMVF9DT0xPUlN9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtUaGVtZSwgVmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge1RoZW1lRW5naW5lfSBmcm9tICcuLi8uLi8uLi8uLi9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMnO1xuaW1wb3J0IHR5cGUge1BhcnNlZENvbG9yU2NoZW1lQ29uZmlnfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9jb2xvcnNjaGVtZS1wYXJzZXInO1xuaW1wb3J0IHtpc1VSTEVuYWJsZWQsIGlzVVJMSW5MaXN0fSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtcbiAgICBCYWNrZ3JvdW5kQ29sb3IsXG4gICAgQnJpZ2h0bmVzcyxcbiAgICBDb2xvclNjaGVtZURyb3BEb3duLFxuICAgIENvbnRyYXN0LFxuICAgIEV4cG9ydFRoZW1lLFxuICAgIEZvbnRQaWNrZXIsXG4gICAgR3JheXNjYWxlLFxuICAgIEltbWVkaWF0ZU1vZGlmeSxcbiAgICBNb2RlLFxuICAgIFJlc2V0QnV0dG9uLFxuICAgIFNjaGVtZSxcbiAgICBTY3JvbGxiYXIsXG4gICAgU2VsZWN0aW9uQ29sb3JFZGl0b3IsXG4gICAgU2VwaWEsXG4gICAgU3R5bGVTeXN0ZW1Db250cm9scyxcbiAgICBUZXh0Q29sb3IsXG4gICAgVGV4dFN0cm9rZSxcbiAgICBVc2VGb250LFxufSBmcm9tICcuLi9jb250cm9scyc7XG5pbXBvcnQgVGhlbWVQcmVzZXRQaWNrZXIgZnJvbSAnLi4vcHJlc2V0LXBpY2tlcic7XG5pbXBvcnQge2dldEN1cnJlbnRUaGVtZVByZXNldH0gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbXBvcnQgQ29sbGFwc2libGUgZnJvbSAnLi9jb2xsYXBzaWJsZS1wYW5lbCc7XG5cbmludGVyZmFjZSBUaGVtZUdyb3VwUHJvcHMge1xuICAgIHRoZW1lOiBUaGVtZTtcbiAgICBjaGFuZ2U6ICh0aGVtZTogUGFydGlhbDxUaGVtZT4pID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIE1haW5Hcm91cCh7dGhlbWUsIGNoYW5nZX06IFRoZW1lR3JvdXBQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxBcnJheT5cbiAgICAgICAgICAgIDxCcmlnaHRuZXNzXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmJyaWdodG5lc3N9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe2JyaWdodG5lc3M6IHZ9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8Q29udHJhc3RcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuY29udHJhc3R9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe2NvbnRyYXN0OiB2fSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFNlcGlhXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLnNlcGlhfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodikgPT4gY2hhbmdlKHtzZXBpYTogdn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxHcmF5c2NhbGVcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuZ3JheXNjYWxlfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodikgPT4gY2hhbmdlKHtncmF5c2NhbGU6IHZ9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2NoZW1lXG4gICAgICAgICAgICAgICAgaXNEYXJrPXt0aGVtZS5tb2RlID09PSAxfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoaXNEYXJrKSA9PiBjaGFuZ2Uoe21vZGU6IGlzRGFyayA/IDEgOiAwfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPE1vZGVcbiAgICAgICAgICAgICAgICBtb2RlPXt0aGVtZS5lbmdpbmV9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhtb2RlKSA9PiBjaGFuZ2Uoe2VuZ2luZTogbW9kZX0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9BcnJheT5cbiAgICApO1xufVxuXG5pbnRlcmZhY2UgQ29sb3JzR3JvdXBQcm9wcyBleHRlbmRzIFRoZW1lR3JvdXBQcm9wcyB7XG4gICAgY29sb3JTY2hlbWVzOiBQYXJzZWRDb2xvclNjaGVtZUNvbmZpZztcbn1cblxuZnVuY3Rpb24gQ29sb3JzR3JvdXAoe3RoZW1lLCBjaGFuZ2UsIGNvbG9yU2NoZW1lc306IENvbG9yc0dyb3VwUHJvcHMpIHtcbiAgICBjb25zdCBpc0RhcmtTY2hlbWUgPSB0aGVtZS5tb2RlID09PSAxO1xuICAgIGNvbnN0IGNzUHJvcDoga2V5b2YgVGhlbWUgPSBpc0RhcmtTY2hlbWUgPyAnZGFya0NvbG9yU2NoZW1lJyA6ICdsaWdodENvbG9yU2NoZW1lJztcbiAgICBjb25zdCBiZ1Byb3A6IGtleW9mIFRoZW1lID0gaXNEYXJrU2NoZW1lID8gJ2RhcmtTY2hlbWVCYWNrZ3JvdW5kQ29sb3InIDogJ2xpZ2h0U2NoZW1lQmFja2dyb3VuZENvbG9yJztcbiAgICBjb25zdCBmZ1Byb3A6IGtleW9mIFRoZW1lID0gaXNEYXJrU2NoZW1lID8gJ2RhcmtTY2hlbWVUZXh0Q29sb3InIDogJ2xpZ2h0U2NoZW1lVGV4dENvbG9yJztcbiAgICBjb25zdCBkZWZhdWx0U2NoZW1lQ29sb3JzID0gaXNEYXJrU2NoZW1lID8gREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZSA6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lO1xuICAgIGNvbnN0IGRlZmF1bHRNYXRyaXhWYWx1ZXM6IFBhcnRpYWw8VGhlbWU+ID0ge2JyaWdodG5lc3M6IERFRkFVTFRfVEhFTUUuYnJpZ2h0bmVzcywgY29udHJhc3Q6IERFRkFVTFRfVEhFTUUuY29udHJhc3QsIHNlcGlhOiBERUZBVUxUX1RIRU1FLnNlcGlhLCBncmF5c2NhbGU6IERFRkFVTFRfVEhFTUUuZ3JheXNjYWxlfTtcbiAgICBjb25zdCBjdXJyZW50Q29sb3JTY2hlbWUgPSBpc0RhcmtTY2hlbWUgPyB0aGVtZS5kYXJrQ29sb3JTY2hlbWUgOiB0aGVtZS5saWdodENvbG9yU2NoZW1lO1xuICAgIGNvbnN0IGN1cnJlbnRTY2hlbWVDb2xvcnMgPSBpc0RhcmtTY2hlbWUgPyBjb2xvclNjaGVtZXMuZGFyayA6IGNvbG9yU2NoZW1lcy5saWdodDtcbiAgICBjb25zdCBzb3J0ZWRDb2xvclNjaGVtZVZhbHVlczogQXJyYXk8e2lkOiBzdHJpbmc7IGNvbnRlbnQ6IHN0cmluZ30+ID0gT2JqZWN0LmtleXMoY3VycmVudFNjaGVtZUNvbG9ycylcbiAgICAgICAgLnNvcnQoKGEsIGIpID0+IGEubG9jYWxlQ29tcGFyZShiKSlcbiAgICAgICAgLm1hcCgodmFsdWUpID0+IHtcbiAgICAgICAgICAgIHJldHVybiB7aWQ6IHZhbHVlLCBjb250ZW50OiB2YWx1ZX07XG4gICAgICAgIH0pO1xuXG4gICAgZnVuY3Rpb24gb25Db2xvclNjaGVtZUNoYW5nZShuZXdDb2xvcjogc3RyaW5nKSB7XG4gICAgICAgIGNoYW5nZSh7W2NzUHJvcF06IG5ld0NvbG9yfSk7XG4gICAgICAgIGNoYW5nZSh7W2JnUHJvcF06IGN1cnJlbnRTY2hlbWVDb2xvcnNbbmV3Q29sb3JdLmJhY2tncm91bmRDb2xvcn0pO1xuICAgICAgICBjaGFuZ2Uoe1tmZ1Byb3BdOiBjdXJyZW50U2NoZW1lQ29sb3JzW25ld0NvbG9yXS50ZXh0Q29sb3J9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8QXJyYXk+XG4gICAgICAgICAgICA8QmFja2dyb3VuZENvbG9yXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lW2JnUHJvcF0gPT09ICdhdXRvJyA/IGRlZmF1bHRTY2hlbWVDb2xvcnMuYmFja2dyb3VuZCA6IHRoZW1lW2JnUHJvcF19XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe1tiZ1Byb3BdOiB2LCAuLi5kZWZhdWx0TWF0cml4VmFsdWVzLCBbY3NQcm9wXTogJ0RlZmF1bHQnfSl9XG4gICAgICAgICAgICAgICAgY2FuUmVzZXQ9e3RoZW1lW2JnUHJvcF0gIT09IGRlZmF1bHRTY2hlbWVDb2xvcnMuYmFja2dyb3VuZH1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXsoKSA9PiBjaGFuZ2Uoe1tiZ1Byb3BdOiBERUZBVUxUX1NFVFRJTkdTLnRoZW1lW2JnUHJvcF0sIFtjc1Byb3BdOiAnRGVmYXVsdCd9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8VGV4dENvbG9yXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lW2ZnUHJvcF0gPT09ICdhdXRvJyA/IGRlZmF1bHRTY2hlbWVDb2xvcnMudGV4dCA6IHRoZW1lW2ZnUHJvcF19XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe1tmZ1Byb3BdOiB2LCAuLi5kZWZhdWx0TWF0cml4VmFsdWVzLCBbY3NQcm9wXTogJ0RlZmF1bHQnfSl9XG4gICAgICAgICAgICAgICAgY2FuUmVzZXQ9e3RoZW1lW2ZnUHJvcF0gIT09IGRlZmF1bHRTY2hlbWVDb2xvcnMudGV4dH1cbiAgICAgICAgICAgICAgICBvblJlc2V0PXsoKSA9PiBjaGFuZ2Uoe1tmZ1Byb3BdOiBERUZBVUxUX1NFVFRJTkdTLnRoZW1lW2ZnUHJvcF0sIFtjc1Byb3BdOiAnRGVmYXVsdCd9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2Nyb2xsYmFyXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLnNjcm9sbGJhckNvbG9yfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodikgPT4gY2hhbmdlKHtzY3JvbGxiYXJDb2xvcjogdn0pfVxuICAgICAgICAgICAgICAgIG9uUmVzZXQ9eygpID0+IGNoYW5nZSh7c2Nyb2xsYmFyQ29sb3I6IERFRkFVTFRfU0VUVElOR1MudGhlbWUuc2Nyb2xsYmFyQ29sb3J9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8U2VsZWN0aW9uQ29sb3JFZGl0b3JcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUuc2VsZWN0aW9uQ29sb3J9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2KSA9PiBjaGFuZ2Uoe3NlbGVjdGlvbkNvbG9yOiB2fSl9XG4gICAgICAgICAgICAgICAgb25SZXNldD17KCkgPT4gY2hhbmdlKHtzZWxlY3Rpb25Db2xvcjogREVGQVVMVF9TRVRUSU5HUy50aGVtZS5zZWxlY3Rpb25Db2xvcn0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxDb2xvclNjaGVtZURyb3BEb3duXG4gICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e2N1cnJlbnRDb2xvclNjaGVtZX1cbiAgICAgICAgICAgICAgICB2YWx1ZXM9e3NvcnRlZENvbG9yU2NoZW1lVmFsdWVzfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodikgPT4gb25Db2xvclNjaGVtZUNoYW5nZSh2KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvQXJyYXk+XG4gICAgKTtcbn1cblxuaW50ZXJmYWNlIEZvbnRHcm91cHNQcm9wcyBleHRlbmRzIFRoZW1lR3JvdXBQcm9wcyB7XG4gICAgZm9udHM6IHN0cmluZ1tdO1xuICAgIHZpZXdQcm9wczogVmlld1Byb3BzO1xufVxuXG5mdW5jdGlvbiBGb250R3JvdXAoe3RoZW1lLCBmb250cywgdmlld1Byb3BzLCBjaGFuZ2V9OiBGb250R3JvdXBzUHJvcHMpIHtcbiAgICBjb25zdCB7c2V0dGluZ3MsIGFjdGl2ZVRhYiwgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzc30gPSB2aWV3UHJvcHMuZGF0YTtcbiAgICBjb25zdCB7aXNEYXJrVGhlbWVEZXRlY3RlZCwgaXNJbkRhcmtMaXN0LCBpc0luamVjdGVkLCBpc1Byb3RlY3RlZH0gPSBhY3RpdmVUYWI7XG5cbiAgICBjb25zdCBjdXN0b20gPSBzZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZCgoY3VzdG9tKSA9PiBpc1VSTEluTGlzdChhY3RpdmVUYWIudXJsLCBjdXN0b20udXJsKSk7XG4gICAgY29uc3QgZW5naW5lID0gY3VzdG9tID8gY3VzdG9tLnRoZW1lLmVuZ2luZSA6IHNldHRpbmdzLnRoZW1lLmVuZ2luZTtcbiAgICBjb25zdCBjYW5FeHBvcnRUaGVtZSA9IGVuZ2luZSA9PT0gVGhlbWVFbmdpbmUuZHluYW1pY1RoZW1lICYmIGFjdGl2ZVRhYi5pZFxuICAgICAgICAmJiAhaXNEYXJrVGhlbWVEZXRlY3RlZCAmJiAhaXNJbkRhcmtMaXN0ICYmICFpc1Byb3RlY3RlZCAmJiBpc0luamVjdGVkICE9PSBmYWxzZVxuICAgICAgICAmJiBpc1VSTEVuYWJsZWQoYWN0aXZlVGFiLnVybCwgc2V0dGluZ3MsIGFjdGl2ZVRhYiwgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzcyk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8QXJyYXk+XG4gICAgICAgICAgICA8VXNlRm9udFxuICAgICAgICAgICAgICAgIHZhbHVlPXt0aGVtZS51c2VGb250fVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodXNlRm9udCkgPT4gY2hhbmdlKHt1c2VGb250fSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPEZvbnRQaWNrZXJcbiAgICAgICAgICAgICAgICB0aGVtZT17dGhlbWV9XG4gICAgICAgICAgICAgICAgZm9udHM9e2ZvbnRzfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoZm9udEZhbWlseSkgPT4gY2hhbmdlKHtmb250RmFtaWx5fSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFRleHRTdHJva2VcbiAgICAgICAgICAgICAgICB2YWx1ZT17dGhlbWUudGV4dFN0cm9rZX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHRleHRTdHJva2UpID0+IGNoYW5nZSh7dGV4dFN0cm9rZX0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxTdHlsZVN5c3RlbUNvbnRyb2xzXG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLnN0eWxlU3lzdGVtQ29udHJvbHN9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhzdHlsZVN5c3RlbUNvbnRyb2xzKSA9PiBjaGFuZ2Uoe3N0eWxlU3lzdGVtQ29udHJvbHN9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8SW1tZWRpYXRlTW9kaWZ5XG4gICAgICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmltbWVkaWF0ZU1vZGlmeX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KGltbWVkaWF0ZU1vZGlmeSkgPT4gY2hhbmdlKHtpbW1lZGlhdGVNb2RpZnl9KX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICB7Y2FuRXhwb3J0VGhlbWUgPyA8RXhwb3J0VGhlbWUgey4uLnZpZXdQcm9wc30gLz4gOiBudWxsfVxuICAgICAgICA8L0FycmF5PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRoZW1lUGFnZShwcm9wczogVmlld1Byb3BzKSB7XG4gICAgY29uc3Qge3RoZW1lLCBjaGFuZ2V9ID0gZ2V0Q3VycmVudFRoZW1lUHJlc2V0KHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwibS1zZWN0aW9uIHRoZW1lLXBhZ2VcIj5cbiAgICAgICAgICAgIDxUaGVtZVByZXNldFBpY2tlciB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICA8Q29sbGFwc2libGU+XG4gICAgICAgICAgICAgICAgPENvbGxhcHNpYmxlLkdyb3VwIGlkPVwibWFpblwiIGxhYmVsPVwiQnJpZ2h0bmVzcywgY29udHJhc3QsIG1vZGVcIj5cbiAgICAgICAgICAgICAgICAgICAgPE1haW5Hcm91cCB0aGVtZT17dGhlbWV9IGNoYW5nZT17Y2hhbmdlfSAvPlxuICAgICAgICAgICAgICAgIDwvQ29sbGFwc2libGUuR3JvdXA+XG4gICAgICAgICAgICAgICAgPENvbGxhcHNpYmxlLkdyb3VwIGlkPVwiY29sb3JzXCIgbGFiZWw9XCJDb2xvcnNcIj5cbiAgICAgICAgICAgICAgICAgICAgPENvbG9yc0dyb3VwIHRoZW1lPXt0aGVtZX0gY2hhbmdlPXtjaGFuZ2V9IGNvbG9yU2NoZW1lcz17cHJvcHMuZGF0YS5jb2xvclNjaGVtZX0gLz5cbiAgICAgICAgICAgICAgICA8L0NvbGxhcHNpYmxlLkdyb3VwPlxuICAgICAgICAgICAgICAgIDxDb2xsYXBzaWJsZS5Hcm91cCBpZD1cImZvbnRcIiBsYWJlbD1cIkZvbnQgJiBtb3JlXCI+XG4gICAgICAgICAgICAgICAgICAgIDxGb250R3JvdXAgdGhlbWU9e3RoZW1lfSBmb250cz17cHJvcHMuZm9udHMhfSB2aWV3UHJvcHM9e3Byb3BzfSBjaGFuZ2U9e2NoYW5nZX0gLz5cbiAgICAgICAgICAgICAgICA8L0NvbGxhcHNpYmxlLkdyb3VwPlxuICAgICAgICAgICAgPC9Db2xsYXBzaWJsZT5cbiAgICAgICAgICAgIDxSZXNldEJ1dHRvbiB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDwvc2VjdGlvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2lzTW9iaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge092ZXJsYXl9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7b3BlbkV4dGVuc2lvblBhZ2V9IGZyb20gJy4uLy4uL3V0aWxzJztcbmltcG9ydCBNYWluUGFnZSBmcm9tICcuLi9tYWluLXBhZ2UnO1xuaW1wb3J0IE5ld3NTZWN0aW9uIGZyb20gJy4uL25ld3Mtc2VjdGlvbic7XG5pbXBvcnQge1BhZ2UsIFBhZ2VWaWV3ZXJ9IGZyb20gJy4uL3BhZ2Utdmlld2VyJztcbmltcG9ydCBUaGVtZVBhZ2UgZnJvbSAnLi4vdGhlbWUvcGFnZSc7XG5cbmludGVyZmFjZSBJbmRleFN0b3JlIHtcbiAgICBhY3RpdmVQYWdlOiBQYWdlSWQ7XG59XG5cbmZ1bmN0aW9uIExvZ28oKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJtLWxvZ29cIj5cbiAgICAgICAgICAgIERhcmt5eVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxudHlwZSBQYWdlSWQgPSAoXG4gICAgJ21haW4nXG4gICAgfCAndGhlbWUnXG4gICAgfCAnc2V0dGluZ3MnXG4gICAgfCAnc2l0ZS1saXN0J1xuICAgIHwgJ2F1dG9tYXRpb24nXG4gICAgfCAnbWFuYWdlLXNldHRpbmdzJ1xuKTtcblxubGV0IHBvcHN0YXRlOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcbmlzTW9iaWxlICYmIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb3BzdGF0ZScsICgpID0+IHBvcHN0YXRlICYmIHBvcHN0YXRlKCksIHtwYXNzaXZlOiB0cnVlfSk7XG5cbmZ1bmN0aW9uIFBhZ2VzKHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBJbmRleFN0b3JlID0gY29udGV4dC5zdG9yZTtcbiAgICBpZiAoc3RvcmUuYWN0aXZlUGFnZSA9PSBudWxsKSB7XG4gICAgICAgIHN0b3JlLmFjdGl2ZVBhZ2UgPSAnbWFpbic7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25UaGVtZU5hdkNsaWNrKCkge1xuICAgICAgICBpc01vYmlsZSAmJiBoaXN0b3J5LnB1c2hTdGF0ZSh1bmRlZmluZWQsICcnKTtcbiAgICAgICAgc3RvcmUuYWN0aXZlUGFnZSA9ICd0aGVtZSc7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU2V0dGluZ3NOYXZDbGljaygpIHtcbiAgICAgICAgb3BlbkV4dGVuc2lvblBhZ2UoJ29wdGlvbnMnKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnb0JhY2soKSB7XG4gICAgICAgIGNvbnN0IGFjdGl2ZVBhZ2UgPSBzdG9yZS5hY3RpdmVQYWdlO1xuICAgICAgICBjb25zdCBzZXR0aW5nc1BhZ2VTdWJwYWdlczogUGFnZUlkW10gPSBbJ2F1dG9tYXRpb24nLCAnbWFuYWdlLXNldHRpbmdzJywgJ3NpdGUtbGlzdCddO1xuICAgICAgICBpZiAoc2V0dGluZ3NQYWdlU3VicGFnZXMuaW5jbHVkZXMoYWN0aXZlUGFnZSkpIHtcbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZVBhZ2UgPSAnc2V0dGluZ3MnO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgc3RvcmUuYWN0aXZlUGFnZSA9ICdtYWluJztcbiAgICAgICAgfVxuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBwb3BzdGF0ZSA9IGdvQmFjaztcblxuICAgIGZ1bmN0aW9uIG9uQmFja0NsaWNrKCkge1xuICAgICAgICBpZiAoaXNNb2JpbGUpIHtcbiAgICAgICAgICAgIGhpc3RvcnkuYmFjaygpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZ29CYWNrKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8UGFnZVZpZXdlclxuICAgICAgICAgICAgYWN0aXZlUGFnZT17c3RvcmUuYWN0aXZlUGFnZX1cbiAgICAgICAgICAgIG9uQmFja0J1dHRvbkNsaWNrPXtvbkJhY2tDbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPFBhZ2UgaWQ9XCJtYWluXCI+XG4gICAgICAgICAgICAgICAgPE1haW5QYWdlXG4gICAgICAgICAgICAgICAgICAgIHsuLi5wcm9wc31cbiAgICAgICAgICAgICAgICAgICAgb25UaGVtZU5hdkNsaWNrPXtvblRoZW1lTmF2Q2xpY2t9XG4gICAgICAgICAgICAgICAgICAgIG9uU2V0dGluZ3NOYXZDbGljaz17b25TZXR0aW5nc05hdkNsaWNrfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8L1BhZ2U+XG4gICAgICAgICAgICA8UGFnZSBpZD1cInRoZW1lXCI+XG4gICAgICAgICAgICAgICAgPFRoZW1lUGFnZSB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICA8L1BhZ2U+XG5cbiAgICAgICAgPC9QYWdlVmlld2VyPlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIERvbmF0ZUdyb3VwKCkge1xuICAgIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCb2R5KHByb3BzOiBWaWV3UHJvcHMpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnRleHQub25DcmVhdGUoKCkgPT4ge1xuICAgICAgICBpZiAoaXNNb2JpbGUpIHtcbiAgICAgICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdjb250ZXh0bWVudScsICh7cHJldmVudERlZmF1bHR9KSA9PiBwcmV2ZW50RGVmYXVsdCgpKTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIGNvbnRleHQub25SZW1vdmUoKCkgPT4ge1xuICAgICAgICBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LnJlbW92ZSgncHJldmlldycpO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJvZHk+XG4gICAgICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm0tc2VjdGlvblwiPlxuICAgICAgICAgICAgICAgIDxMb2dvIC8+XG4gICAgICAgICAgICA8L3NlY3Rpb24+XG4gICAgICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm0tc2VjdGlvbiBwYWdlcy1zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPFBhZ2VzIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgIDwvc2VjdGlvbj5cbiAgICAgICAgICAgIDxOZXdzU2VjdGlvbiB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICA8T3ZlcmxheSAvPlxuICAgICAgICA8L2JvZHk+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtFeHRXcmFwcGVyfSBmcm9tICcuLi8uLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2dldFVSTEhvc3RPclByb3RvY29sLCBpc1VSTEluTGlzdH0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvdXJsJztcbmltcG9ydCB7QnV0dG9ufSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBDdXN0b21TZXR0aW5nc1RvZ2dsZSh7ZGF0YSwgYWN0aW9uc306IEV4dFdyYXBwZXIpIHtcbiAgICBjb25zdCB0YWIgPSBkYXRhLmFjdGl2ZVRhYjtcbiAgICBjb25zdCBob3N0ID0gZ2V0VVJMSG9zdE9yUHJvdG9jb2wodGFiLnVybCk7XG5cbiAgICBjb25zdCBpc0N1c3RvbSA9IGRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzLnNvbWUoKHt1cmx9KSA9PiBpc1VSTEluTGlzdCh0YWIudXJsLCB1cmwpKTtcblxuICAgIGNvbnN0IHVybFRleHQgPSBob3N0XG4gICAgICAgIC5zcGxpdCgnLicpXG4gICAgICAgIC5yZWR1Y2U8c3RyaW5nW10+KChlbGVtZW50cywgcGFydCwgaSkgPT4gZWxlbWVudHMuY29uY2F0KFxuICAgICAgICAgICAgPHdiciAvPixcbiAgICAgICAgICAgIGAke2kgPiAwID8gJy4nIDogJyd9JHtwYXJ0fWBcbiAgICAgICAgKSwgW10pO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnY3VzdG9tLXNldHRpbmdzLXRvZ2dsZSc6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2N1c3RvbS1zZXR0aW5ncy10b2dnbGUtLWNoZWNrZWQnOiBpc0N1c3RvbSxcbiAgICAgICAgICAgICAgICAnY3VzdG9tLXNldHRpbmdzLXRvZ2dsZS0tZGlzYWJsZWQnOiBfX1RIVU5ERVJCSVJEX18gfHwgdGFiLmlzUHJvdGVjdGVkLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9uY2xpY2s9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGlzQ3VzdG9tKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGZpbHRlcmVkID0gZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmlsdGVyKCh7dXJsfSkgPT4gIWlzVVJMSW5MaXN0KHRhYi51cmwsIHVybCkpO1xuICAgICAgICAgICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtjdXN0b21UaGVtZXM6IGZpbHRlcmVkfSk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZXh0ZW5kZWQgPSBkYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcy5jb25jYXQoe1xuICAgICAgICAgICAgICAgICAgICAgICAgdXJsOiBbaG9zdF0sXG4gICAgICAgICAgICAgICAgICAgICAgICB0aGVtZTogey4uLmRhdGEuc2V0dGluZ3MudGhlbWV9LFxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7Y3VzdG9tVGhlbWVzOiBleHRlbmRlZH0pO1xuICAgICAgICAgICAgICAgICAgICAoZS5jdXJyZW50VGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbGFzc0xpc3QuYWRkKCdjdXN0b20tc2V0dGluZ3MtdG9nZ2xlLS1jaGVja2VkJyk7IC8vIFNwZWVkLXVwIHJlYWN0aW9uXG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjdXN0b20tc2V0dGluZ3MtdG9nZ2xlX193cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnb25seV9mb3InKX0gPHNwYW4gY2xhc3M9XCJjdXN0b20tc2V0dGluZ3MtdG9nZ2xlX191cmxcIiA+e3VybFRleHR9PC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L0J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtCdXR0b24sIFRvZ2dsZX0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuXG5pbnRlcmZhY2UgTW9kZVRvZ2dsZVByb3BzIHtcbiAgICBtb2RlOiBudW1iZXI7XG4gICAgb25DaGFuZ2U6IChtb2RlOiBudW1iZXIpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1vZGVUb2dnbGUoe21vZGUsIG9uQ2hhbmdlfTogTW9kZVRvZ2dsZVByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGUtdG9nZ2xlXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kZS10b2dnbGVfX2xpbmVcIj5cbiAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7J21vZGUtdG9nZ2xlX19idXR0b24tLWFjdGl2ZSc6IG1vZGUgPT09IDF9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiBvbkNoYW5nZSgxKX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaWNvbiBpY29uLS1kYXJrLW1vZGVcIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgPFRvZ2dsZVxuICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXttb2RlID09PSAxfVxuICAgICAgICAgICAgICAgICAgICBsYWJlbE9uPXtnZXRMb2NhbE1lc3NhZ2UoJ2RhcmsnKX1cbiAgICAgICAgICAgICAgICAgICAgbGFiZWxPZmY9e2dldExvY2FsTWVzc2FnZSgnbGlnaHQnKX1cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhjaGVja2VkKSA9PiBvbkNoYW5nZShjaGVja2VkID8gMSA6IDApfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17eydtb2RlLXRvZ2dsZV9fYnV0dG9uLS1hY3RpdmUnOiBtb2RlID09PSAwfX1cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17KCkgPT4gb25DaGFuZ2UoMCl9XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImljb24gaWNvbi0tbGlnaHQtbW9kZVwiPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGxhYmVsIGNsYXNzPVwibW9kZS10b2dnbGVfX2xhYmVsXCI+e2dldExvY2FsTWVzc2FnZSgnbW9kZScpfTwvbGFiZWw+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7RXh0V3JhcHBlciwgVGhlbWV9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7aXNVUkxJbkxpc3R9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge1VwRG93bn0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IEN1c3RvbVNldHRpbmdzVG9nZ2xlIGZyb20gJy4uL2N1c3RvbS1zZXR0aW5ncy10b2dnbGUnO1xuXG5pbXBvcnQgTW9kZVRvZ2dsZSBmcm9tICcuL21vZGUtdG9nZ2xlJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gRmlsdGVyU2V0dGluZ3Moe2RhdGEsIGFjdGlvbnN9OiBFeHRXcmFwcGVyLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgY29uc3QgY3VzdG9tID0gZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZCgoe3VybH0pID0+IGlzVVJMSW5MaXN0KGRhdGEuYWN0aXZlVGFiLnVybCwgdXJsKSk7XG4gICAgY29uc3QgdGhlbWUgPSBjdXN0b20gPyBjdXN0b20udGhlbWUgOiBkYXRhLnNldHRpbmdzLnRoZW1lO1xuXG4gICAgZnVuY3Rpb24gc2V0Q29uZmlnKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pIHtcbiAgICAgICAgaWYgKGN1c3RvbSkge1xuICAgICAgICAgICAgY3VzdG9tLnRoZW1lID0gey4uLmN1c3RvbS50aGVtZSwgLi4uY29uZmlnfTtcbiAgICAgICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2N1c3RvbVRoZW1lczogZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXN9KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGFjdGlvbnMuc2V0VGhlbWUoY29uZmlnKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGJyaWdodG5lc3MgPSAoXG4gICAgICAgIDxVcERvd25cbiAgICAgICAgICAgIHZhbHVlPXt0aGVtZS5icmlnaHRuZXNzfVxuICAgICAgICAgICAgbWluPXs1MH1cbiAgICAgICAgICAgIG1heD17MTUwfVxuICAgICAgICAgICAgc3RlcD17NX1cbiAgICAgICAgICAgIGRlZmF1bHQ9ezEwMH1cbiAgICAgICAgICAgIG5hbWU9e2dldExvY2FsTWVzc2FnZSgnYnJpZ2h0bmVzcycpfVxuICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gc2V0Q29uZmlnKHticmlnaHRuZXNzOiB2YWx1ZX0pfVxuICAgICAgICAvPlxuICAgICk7XG5cbiAgICBjb25zdCBjb250cmFzdCA9IChcbiAgICAgICAgPFVwRG93blxuICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmNvbnRyYXN0fVxuICAgICAgICAgICAgbWluPXs1MH1cbiAgICAgICAgICAgIG1heD17MTUwfVxuICAgICAgICAgICAgc3RlcD17NX1cbiAgICAgICAgICAgIGRlZmF1bHQ9ezEwMH1cbiAgICAgICAgICAgIG5hbWU9e2dldExvY2FsTWVzc2FnZSgnY29udHJhc3QnKX1cbiAgICAgICAgICAgIG9uQ2hhbmdlPXsodmFsdWUpID0+IHNldENvbmZpZyh7Y29udHJhc3Q6IHZhbHVlfSl9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IGdyYXlzY2FsZSA9IChcbiAgICAgICAgPFVwRG93blxuICAgICAgICAgICAgdmFsdWU9e3RoZW1lLmdyYXlzY2FsZX1cbiAgICAgICAgICAgIG1pbj17MH1cbiAgICAgICAgICAgIG1heD17MTAwfVxuICAgICAgICAgICAgc3RlcD17NX1cbiAgICAgICAgICAgIGRlZmF1bHQ9ezB9XG4gICAgICAgICAgICBuYW1lPXtnZXRMb2NhbE1lc3NhZ2UoJ2dyYXlzY2FsZScpfVxuICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gc2V0Q29uZmlnKHtncmF5c2NhbGU6IHZhbHVlfSl9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IHNlcGlhID0gKFxuICAgICAgICA8VXBEb3duXG4gICAgICAgICAgICB2YWx1ZT17dGhlbWUuc2VwaWF9XG4gICAgICAgICAgICBtaW49ezB9XG4gICAgICAgICAgICBtYXg9ezEwMH1cbiAgICAgICAgICAgIHN0ZXA9ezV9XG4gICAgICAgICAgICBkZWZhdWx0PXswfVxuICAgICAgICAgICAgbmFtZT17Z2V0TG9jYWxNZXNzYWdlKCdzZXBpYScpfVxuICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gc2V0Q29uZmlnKHtzZXBpYTogdmFsdWV9KX1cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJmaWx0ZXItc2V0dGluZ3NcIj5cbiAgICAgICAgICAgIDxNb2RlVG9nZ2xlIG1vZGU9e3RoZW1lLm1vZGV9IG9uQ2hhbmdlPXsobW9kZSkgPT4gc2V0Q29uZmlnKHttb2RlfSl9IC8+XG4gICAgICAgICAgICB7YnJpZ2h0bmVzc31cbiAgICAgICAgICAgIHtjb250cmFzdH1cbiAgICAgICAgICAgIHtzZXBpYX1cbiAgICAgICAgICAgIHtncmF5c2NhbGV9XG4gICAgICAgICAgICA8Q3VzdG9tU2V0dGluZ3NUb2dnbGUgZGF0YT17ZGF0YX0gYWN0aW9ucz17YWN0aW9uc30gLz5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJmaWx0ZXItc2V0dGluZ3NfX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW59XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7RXh0V3JhcHBlcn0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtCdXR0b24sIENoZWNrQm94LCBTaG9ydGN1dH0gZnJvbSAnLi4vLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtLZXlib2FyZEljb259IGZyb20gJy4uLy4uLy4uL2ljb25zJztcblxudHlwZSBNb3JlU2l0ZVNldHRpbmdzUHJvcHMgPSBFeHRXcmFwcGVyICYge1xuICAgIGlzRXhwYW5kZWQ6IGJvb2xlYW47XG4gICAgb25DbG9zZTogKCkgPT4gdm9pZDtcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1vcmVTaXRlU2V0dGluZ3Moe2RhdGEsIGFjdGlvbnMsIGlzRXhwYW5kZWQsIG9uQ2xvc2V9OiBNb3JlU2l0ZVNldHRpbmdzUHJvcHMpIHtcbiAgICBmdW5jdGlvbiB0b2dnbGVFbmFibGVkQnlEZWZhdWx0KCkge1xuICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVkQnlEZWZhdWx0OiAhZGF0YS5zZXR0aW5ncy5lbmFibGVkQnlEZWZhdWx0fSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlRGV0ZWN0RGFya1RoZW1lKCkge1xuICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtkZXRlY3REYXJrVGhlbWU6ICFkYXRhLnNldHRpbmdzLmRldGVjdERhcmtUaGVtZX0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXZcbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zaXRlLXNldHRpbmdzJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzLS1leHBhbmRlZCc6IGlzRXhwYW5kZWQsXG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX190b3BcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fdG9wX190ZXh0XCI+e2dldExvY2FsTWVzc2FnZSgnc2l0ZV90b2dnbGUnKX08L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3RvcF9fY2xvc2VcIiByb2xlPVwiYnV0dG9uXCIgb25jbGljaz17b25DbG9zZX0+4pyVPC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAgPGRpdlxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17W1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fbGluZScsXG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19lbmFibGVkLWJ5LWRlZmF1bHQnLFxuICAgICAgICAgICAgICAgICAgICBdfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPENoZWNrQm94XG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZW5hYmxlZC1ieS1kZWZhdWx0X19jaGVja2JveFwiXG4gICAgICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtkYXRhLnNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHR9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17dG9nZ2xlRW5hYmxlZEJ5RGVmYXVsdH1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19lbmFibGVkLWJ5LWRlZmF1bHRfX2J1dHRvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fZW5hYmxlZC1ieS1kZWZhdWx0X19idXR0b24tLWFjdGl2ZSc6IGRhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCxcbiAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXt0b2dnbGVFbmFibGVkQnlEZWZhdWx0fVxuICAgICAgICAgICAgICAgICAgICA+e2dldExvY2FsTWVzc2FnZSgnZW5hYmxlZF9ieV9kZWZhdWx0Jyl9PC9CdXR0b24+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ2VuYWJsZV9mb3JfYWxsX3NpdGVzX2J5X2RlZmF1bHQnKX1cbiAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz17W1xuICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19saW5lJyxcbiAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGV0ZWN0LWRhcmstdGhlbWUnLFxuICAgICAgICAgICAgICAgIF19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19kZXRlY3QtZGFyay10aGVtZV9fY2hlY2tib3hcIlxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17ZGF0YS5zZXR0aW5ncy5kZXRlY3REYXJrVGhlbWV9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17dG9nZ2xlRGV0ZWN0RGFya1RoZW1lfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2RldGVjdC1kYXJrLXRoZW1lX19idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2RldGVjdC1kYXJrLXRoZW1lX19idXR0b24tLWFjdGl2ZSc6IGRhdGEuc2V0dGluZ3MuZGV0ZWN0RGFya1RoZW1lLFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e3RvZ2dsZURldGVjdERhcmtUaGVtZX1cbiAgICAgICAgICAgICAgICAgICAgPntnZXRMb2NhbE1lc3NhZ2UoJ2RldGVjdF9kYXJrX3RoZW1lJyl9PC9CdXR0b24+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ2RldGVjdF93ZWJzaXRlX2RhcmtfdGhlbWUnKX1cbiAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0LXdyYXBwZXInOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc2hvcnRjdXQtd3JhcHBlci0tc2V0JzogZGF0YS5zaG9ydGN1dHNbJ3RvZ2dsZSddLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPFNob3J0Y3V0XG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0JzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zaG9ydGN1dC0tc2V0JzogZGF0YS5zaG9ydGN1dHNbJ3RvZ2dsZSddLFxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbW1hbmROYW1lPVwiYWRkU2l0ZVwiXG4gICAgICAgICAgICAgICAgICAgICAgICBzaG9ydGN1dHM9e2RhdGEuc2hvcnRjdXRzfVxuICAgICAgICAgICAgICAgICAgICAgICAgdGV4dFRlbXBsYXRlPXsoaG90a2V5KSA9PiAoaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgPyBob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA6IGdldExvY2FsTWVzc2FnZSgnY2xpY2tfdG9fc2V0X3Nob3J0Y3V0JylcbiAgICAgICAgICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvblNldFNob3J0Y3V0PXsoc2hvcnRjdXQpID0+IGFjdGlvbnMuc2V0U2hvcnRjdXQoJ2FkZFNpdGUnLCBzaG9ydGN1dCl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxLZXlib2FyZEljb24gLz5cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3dlYnNpdGVfdG9nZ2xlX3Nob3J0Y3V0Jyl9XG4gICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7QXV0b21hdGlvbiwgRXh0V3JhcHBlcn0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtBdXRvbWF0aW9uTW9kZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvYXV0b21hdGlvbic7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge2lzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneX0gZnJvbSAnLi4vLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtCdXR0b24sIENoZWNrQm94LCBTaG9ydGN1dCwgVGV4dEJveCwgVGltZVJhbmdlUGlja2VyfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQge0tleWJvYXJkSWNvbn0gZnJvbSAnLi4vLi4vLi4vaWNvbnMnO1xuXG50eXBlIE1vcmVUb2dnbGVTZXR0aW5nc1Byb3BzID0gRXh0V3JhcHBlciAmIHtcbiAgICBpc0V4cGFuZGVkOiBib29sZWFuO1xuICAgIG9uQ2xvc2U6ICgpID0+IHZvaWQ7XG59O1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNb3JlVG9nZ2xlU2V0dGluZ3Moe2RhdGEsIGFjdGlvbnMsIGlzRXhwYW5kZWQsIG9uQ2xvc2V9OiBNb3JlVG9nZ2xlU2V0dGluZ3NQcm9wcykge1xuICAgIGNvbnN0IGlzU3lzdGVtQXV0b21hdGlvbiA9IGRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5tb2RlID09PSBBdXRvbWF0aW9uTW9kZS5TWVNURU07XG4gICAgY29uc3QgbG9jYXRpb25TZXR0aW5ncyA9IGRhdGEuc2V0dGluZ3MubG9jYXRpb247XG4gICAgY29uc3QgdmFsdWVzID0ge1xuICAgICAgICAnbGF0aXR1ZGUnOiB7XG4gICAgICAgICAgICBtaW46IC05MCxcbiAgICAgICAgICAgIG1heDogOTAsXG4gICAgICAgIH0sXG4gICAgICAgICdsb25naXR1ZGUnOiB7XG4gICAgICAgICAgICBtaW46IC0xODAsXG4gICAgICAgICAgICBtYXg6IDE4MCxcbiAgICAgICAgfSxcbiAgICB9O1xuXG4gICAgZnVuY3Rpb24gZ2V0TG9jYXRpb25TdHJpbmcobG9jYXRpb246IG51bWJlciB8IG51bGwpIHtcbiAgICAgICAgaWYgKGxvY2F0aW9uID09IG51bGwpIHtcbiAgICAgICAgICAgIHJldHVybiAnJztcbiAgICAgICAgfVxuXG4gICAgICAgIHJldHVybiBgJHtsb2NhdGlvbn3CsGA7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gbG9jYXRpb25DaGFuZ2VkKGlucHV0RWxlbWVudDogSFRNTElucHV0RWxlbWVudCwgbmV3VmFsdWU6IHN0cmluZywgdHlwZTogJ2xhdGl0dWRlJyB8ICdsb25naXR1ZGUnKSB7XG4gICAgICAgIGlmIChuZXdWYWx1ZS50cmltKCkgPT09ICcnKSB7XG4gICAgICAgICAgICBpbnB1dEVsZW1lbnQudmFsdWUgPSAnJztcblxuICAgICAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgbG9jYXRpb246IHtcbiAgICAgICAgICAgICAgICAgICAgLi4ubG9jYXRpb25TZXR0aW5ncyxcbiAgICAgICAgICAgICAgICAgICAgW3R5cGVdOiBudWxsLFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9KTtcblxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgbWluOiBudW1iZXIgPSB2YWx1ZXNbdHlwZV0ubWluO1xuICAgICAgICBjb25zdCBtYXg6IG51bWJlciA9IHZhbHVlc1t0eXBlXS5tYXg7XG5cbiAgICAgICAgbmV3VmFsdWUgPSBuZXdWYWx1ZS5yZXBsYWNlKCcsJywgJy4nKS5yZXBsYWNlKCfCsCcsICcnKTtcblxuICAgICAgICBsZXQgbnVtID0gTnVtYmVyKG5ld1ZhbHVlKTtcbiAgICAgICAgaWYgKGlzTmFOKG51bSkpIHtcbiAgICAgICAgICAgIG51bSA9IDA7XG4gICAgICAgIH0gZWxzZSBpZiAobnVtID4gbWF4KSB7XG4gICAgICAgICAgICBudW0gPSBtYXg7XG4gICAgICAgIH0gZWxzZSBpZiAobnVtIDwgbWluKSB7XG4gICAgICAgICAgICBudW0gPSBtaW47XG4gICAgICAgIH1cblxuICAgICAgICBpbnB1dEVsZW1lbnQudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhudW0pO1xuXG4gICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgbG9jYXRpb246IHtcbiAgICAgICAgICAgICAgICAuLi5sb2NhdGlvblNldHRpbmdzLFxuICAgICAgICAgICAgICAgIFt0eXBlXTogbnVtLFxuICAgICAgICAgICAgfSxcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY2hhbmdlQXV0b21hdGlvbk1vZGUobW9kZTogQXV0b21hdGlvblsnbW9kZSddKSB7XG4gICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2F1dG9tYXRpb246IHsuLi5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLnttb2RlLCBlbmFibGVkOiBCb29sZWFuKG1vZGUpfX19KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2XG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtdG9nZ2xlLXNldHRpbmdzJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzLS1leHBhbmRlZCc6IGlzRXhwYW5kZWQsXG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX190b3BcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fdG9wX190ZXh0XCI+e2dldExvY2FsTWVzc2FnZSgnYXV0b21hdGlvbicpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fdG9wX19jbG9zZVwiIHJvbGU9XCJidXR0b25cIiBvbmNsaWNrPXtvbkNsb3NlfT7inJU8L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19saW5lXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17ZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlRJTUV9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShlLnRhcmdldC5jaGVja2VkID8gQXV0b21hdGlvbk1vZGUuVElNRSA6IEF1dG9tYXRpb25Nb2RlLk5PTkUpfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8VGltZVJhbmdlUGlja2VyXG4gICAgICAgICAgICAgICAgICAgICAgICBzdGFydFRpbWU9e2RhdGEuc2V0dGluZ3MudGltZS5hY3RpdmF0aW9ufVxuICAgICAgICAgICAgICAgICAgICAgICAgZW5kVGltZT17ZGF0YS5zZXR0aW5ncy50aW1lLmRlYWN0aXZhdGlvbn1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoW3N0YXJ0LCBlbmRdKSA9PiBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHt0aW1lOiB7YWN0aXZhdGlvbjogc3RhcnQsIGRlYWN0aXZhdGlvbjogZW5kfX0pfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgIDxwIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdzZXRfYWN0aXZlX2hvdXJzJyl9XG4gICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xpbmUgaGVhZGVyX19tb3JlLXNldHRpbmdzX19sb2NhdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgICAgIGNoZWNrZWQ9e2RhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5tb2RlID09PSBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTn1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IGNoYW5nZUF1dG9tYXRpb25Nb2RlKGUudGFyZ2V0LmNoZWNrZWQgPyBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTiA6IEF1dG9tYXRpb25Nb2RlLk5PTkUpfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xvY2F0aW9uX19sYXRpdHVkZVwiXG4gICAgICAgICAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj17Z2V0TG9jYWxNZXNzYWdlKCdsYXRpdHVkZScpfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gbG9jYXRpb25DaGFuZ2VkKGUudGFyZ2V0LCBlLnRhcmdldC52YWx1ZSwgJ2xhdGl0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IG5vZGUudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvblNldHRpbmdzLmxhdGl0dWRlKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzX19sb2NhdGlvbl9fbG9uZ2l0dWRlXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtnZXRMb2NhbE1lc3NhZ2UoJ2xvbmdpdHVkZScpfVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlKSA9PiBsb2NhdGlvbkNoYW5nZWQoZS50YXJnZXQsIGUudGFyZ2V0LnZhbHVlLCAnbG9uZ2l0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IG5vZGUudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvblNldHRpbmdzLmxvbmdpdHVkZSl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmtleXByZXNzPXsoZSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xvY2F0aW9uLWRlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3NldF9sb2NhdGlvbicpfVxuICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPXtbXG4gICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2xpbmUnLFxuICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zeXN0ZW0tZGFyay1tb2RlJyxcbiAgICAgICAgICAgICAgICBdfVxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgPENoZWNrQm94XG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fc3lzdGVtLWRhcmstbW9kZV9fY2hlY2tib3hcIlxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17aXNTeXN0ZW1BdXRvbWF0aW9ufVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gY2hhbmdlQXV0b21hdGlvbk1vZGUoZS50YXJnZXQuY2hlY2tlZCA/IEF1dG9tYXRpb25Nb2RlLlNZU1RFTSA6IEF1dG9tYXRpb25Nb2RlLk5PTkUpfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3N5c3RlbS1kYXJrLW1vZGVfX2J1dHRvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc3lzdGVtLWRhcmstbW9kZV9fYnV0dG9uLS1hY3RpdmUnOiBpc1N5c3RlbUF1dG9tYXRpb24sXG4gICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAgICAgb25jbGljaz17KCkgPT4gY2hhbmdlQXV0b21hdGlvbk1vZGUoaXNTeXN0ZW1BdXRvbWF0aW9uID8gQXV0b21hdGlvbk1vZGUuTk9ORSA6IEF1dG9tYXRpb25Nb2RlLlNZU1RFTSl9XG4gICAgICAgICAgICAgICAgICAgID57Z2V0TG9jYWxNZXNzYWdlKCdzeXN0ZW1fZGFya19tb2RlJyl9PC9CdXR0b24+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGVfZGVzY3JpcHRpb24nKX1cbiAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgeyFpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPyBudWxsIDpcbiAgICAgICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3dhcm5pbmdcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGVfY2hyb21pdW1fd2FybmluZycpfVxuICAgICAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zaG9ydGN1dC13cmFwcGVyJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3NfX3Nob3J0Y3V0LXdyYXBwZXItLXNldCc6IGRhdGEuc2hvcnRjdXRzWyd0b2dnbGUnXSxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxTaG9ydGN1dFxuICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19tb3JlLXNldHRpbmdzX19zaG9ydGN1dCc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5nc19fc2hvcnRjdXQtLXNldCc6IGRhdGEuc2hvcnRjdXRzWyd0b2dnbGUnXSxcbiAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgICAgICBjb21tYW5kTmFtZT1cInRvZ2dsZVwiXG4gICAgICAgICAgICAgICAgICAgICAgICBzaG9ydGN1dHM9e2RhdGEuc2hvcnRjdXRzfVxuICAgICAgICAgICAgICAgICAgICAgICAgdGV4dFRlbXBsYXRlPXsoaG90a2V5KSA9PiAoaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgPyBob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA6IGdldExvY2FsTWVzc2FnZSgnY2xpY2tfdG9fc2V0X3Nob3J0Y3V0JylcbiAgICAgICAgICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvblNldFNob3J0Y3V0PXsoc2hvcnRjdXQpID0+IGFjdGlvbnMuc2V0U2hvcnRjdXQoJ3RvZ2dsZScsIHNob3J0Y3V0KX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICAgICAgPEtleWJvYXJkSWNvbiAvPlxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImhlYWRlcl9fbW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnZXh0ZW5zaW9uX3RvZ2dsZV9zaG9ydGN1dCcpfVxuICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0V4dGVuc2lvbkRhdGEsIEV4dFdyYXBwZXJ9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtpc0Nocm9taXVtfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge2lzTG9jYWxGaWxlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtUb2dnbGV9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7U2V0dGluZ3NJY29uLCBTdW5Nb29uSWNvbiwgU3lzdGVtSWNvbiwgV2F0Y2hJY29ufSBmcm9tICcuLi8uLi8uLi9pY29ucyc7XG5pbXBvcnQgU2l0ZVRvZ2dsZSBmcm9tICcuLi9zaXRlLXRvZ2dsZSc7XG5cbmltcG9ydCBNb3JlTmV3SGlnaGxpZ2h0IGZyb20gJy4vbW9yZS1uZXctaGlnaGxpZ2h0JztcbmltcG9ydCBNb3JlU2l0ZVNldHRpbmdzIGZyb20gJy4vbW9yZS1zaXRlLXNldHRpbmdzJztcbmltcG9ydCBNb3JlVG9nZ2xlU2V0dGluZ3MgZnJvbSAnLi9tb3JlLXRvZ2dsZS1zZXR0aW5ncyc7XG5cblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG50eXBlIEhlYWRlclByb3BzID0gRXh0V3JhcHBlciAmIHtcbiAgICBvbk1vcmVTaXRlU2V0dGluZ3NDbGljazogKCkgPT4gdm9pZDtcbiAgICBvbk1vcmVUb2dnbGVTZXR0aW5nc0NsaWNrOiAoKSA9PiB2b2lkO1xufTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldEF1dG9tYXRpb25NZXNzYWdlKHByb3BzOiB7ZGF0YTogRXh0ZW5zaW9uRGF0YX0pIHtcbiAgICBjb25zdCB7ZGF0YX0gPSBwcm9wcztcbiAgICBjb25zdCBpc0F1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBpc1RpbWVBdXRvbWF0aW9uID0gZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlRJTUU7XG4gICAgY29uc3QgaXNMb2NhdGlvbkF1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuTE9DQVRJT047XG4gICAgcmV0dXJuIGlzQXV0b21hdGlvblxuICAgICAgICA/IChcbiAgICAgICAgICAgIGlzVGltZUF1dG9tYXRpb25cbiAgICAgICAgICAgICAgICA/IChkYXRhLmlzRW5hYmxlZCA/IGdldExvY2FsTWVzc2FnZSgnYXV0b19uaWdodF90aW1lJykgOiBnZXRMb2NhbE1lc3NhZ2UoJ2F1dG9fZGF5X3RpbWUnKSlcbiAgICAgICAgICAgICAgICA6IGlzTG9jYXRpb25BdXRvbWF0aW9uXG4gICAgICAgICAgICAgICAgICAgID8gZGF0YS5pc0VuYWJsZWQgPyBnZXRMb2NhbE1lc3NhZ2UoJ2F1dG9fbmlnaHRfYXRfbG9jYXRpb24nKSA6IGdldExvY2FsTWVzc2FnZSgnYXV0b19kYXlfYXRfbG9jYXRpb24nKVxuICAgICAgICAgICAgICAgICAgICA6IGRhdGEuaXNFbmFibGVkID8gZ2V0TG9jYWxNZXNzYWdlKCdhdXRvX3N5c3RlbV9pc19kYXJrJykgOiBnZXRMb2NhbE1lc3NhZ2UoJ2F1dG9fc3lzdGVtX2lzX2xpZ2h0JylcbiAgICAgICAgKVxuICAgICAgICA6IGdldExvY2FsTWVzc2FnZSgnY29uZmlndXJlX2F1dG9tYXRpb24nKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRvZ2dsZUV4dGVuc2lvbihwcm9wczogRXh0V3JhcHBlciwgZW5hYmxlZDogYm9vbGVhbikge1xuICAgIGNvbnN0IHtkYXRhLCBhY3Rpb25zfSA9IHByb3BzO1xuICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICBlbmFibGVkLFxuICAgICAgICBhdXRvbWF0aW9uOiB7Li4uZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57ZW5hYmxlZDogZmFsc2V9fSxcbiAgICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFNpdGVUb2dnbGVNZXNzYWdlKHByb3BzOiBFeHRXcmFwcGVyKSB7XG4gICAgY29uc3Qge2RhdGF9ID0gcHJvcHM7XG4gICAgY29uc3QgdGFiID0gZGF0YS5hY3RpdmVUYWI7XG4gICAgY29uc3QgaXNGaWxlID0gaXNDaHJvbWl1bSAmJiBpc0xvY2FsRmlsZSh0YWIudXJsKTtcblxuICAgIGNvbnN0IGlzUHJvdGVjdGVkID0gIWlzRmlsZSAmJiAoKCFfX0NIUk9NSVVNX01WM19fICYmICF0YWIuaXNJbmplY3RlZCkgfHwgdGFiLmlzUHJvdGVjdGVkKTtcblxuICAgIHJldHVybiBpc1Byb3RlY3RlZCA/XG4gICAgICAgIGdldExvY2FsTWVzc2FnZSgncGFnZV9wcm90ZWN0ZWQnKVxuICAgICAgICA6IGlzRmlsZSAmJiAhZGF0YS5pc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzID9cbiAgICAgICAgICAgIGdldExvY2FsTWVzc2FnZSgnbG9jYWxfZmlsZXNfZm9yYmlkZGVuJylcbiAgICAgICAgICAgIDogdGFiLmlzSW5EYXJrTGlzdCA/XG4gICAgICAgICAgICAgICAgZ2V0TG9jYWxNZXNzYWdlKCdwYWdlX2luX2RhcmtfbGlzdCcpXG4gICAgICAgICAgICAgICAgOiB0YWIuaXNEYXJrVGhlbWVEZXRlY3RlZCA/XG4gICAgICAgICAgICAgICAgICAgIGdldExvY2FsTWVzc2FnZSgnZGFya190aGVtZV9kZXRlY3RlZCcpXG4gICAgICAgICAgICAgICAgICAgIDogZ2V0TG9jYWxNZXNzYWdlKCdjb25maWd1cmVfc2l0ZV90b2dnbGUnKTtcbn1cblxuZnVuY3Rpb24gSGVhZGVyKHByb3BzOiBIZWFkZXJQcm9wcykge1xuICAgIGNvbnN0IHtkYXRhLCBhY3Rpb25zLCBvbk1vcmVTaXRlU2V0dGluZ3NDbGljaywgb25Nb3JlVG9nZ2xlU2V0dGluZ3NDbGlja30gPSBwcm9wcztcblxuICAgIGZ1bmN0aW9uIHRvZ2dsZUFwcChlbmFibGVkOiBib29sZWFuKSB7XG4gICAgICAgIHRvZ2dsZUV4dGVuc2lvbihwcm9wcywgZW5hYmxlZCk7XG4gICAgfVxuXG4gICAgY29uc3QgdGFiID0gZGF0YS5hY3RpdmVUYWI7XG4gICAgY29uc3QgaXNGaWxlID0gaXNDaHJvbWl1bSAmJiBpc0xvY2FsRmlsZSh0YWIudXJsKTtcbiAgICBjb25zdCBpc0F1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBpc1RpbWVBdXRvbWF0aW9uID0gZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlRJTUU7XG4gICAgY29uc3QgaXNMb2NhdGlvbkF1dG9tYXRpb24gPSBkYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuTE9DQVRJT047XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcblxuICAgIGNvbnN0IGF1dG9tYXRpb25NZXNzYWdlID0gZ2V0QXV0b21hdGlvbk1lc3NhZ2Uoe2RhdGF9KTtcblxuICAgIGNvbnN0IGlzUHJvdGVjdGVkID0gIWlzRmlsZSAmJiAoKCFfX0NIUk9NSVVNX01WM19fICYmICF0YWIuaXNJbmplY3RlZCkgfHwgdGFiLmlzUHJvdGVjdGVkKTtcbiAgICBjb25zdCBpc1Byb3RlY3RlZEZpbGUgPSBpc0ZpbGUgJiYgIWRhdGEuaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcztcbiAgICBjb25zdCBpc1NpdGVFbmFibGVkID0gIShpc1Byb3RlY3RlZCB8fCBpc1Byb3RlY3RlZEZpbGUgfHwgdGFiLmlzSW5EYXJrTGlzdCk7XG5cbiAgICBjb25zdCBzaXRlVG9nZ2xlTWVzc2FnZSA9IGdldFNpdGVUb2dnbGVNZXNzYWdlKHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxoZWFkZXIgY2xhc3M9XCJoZWFkZXJcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaGVhZGVyX19sb2dvXCI+XG4gICAgICAgICAgICAgICAgRGFya3l5XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaGVhZGVyX19jb250cm9sIGhlYWRlcl9fc2l0ZS10b2dnbGVcIj5cbiAgICAgICAgICAgICAgICA8U2l0ZVRvZ2dsZVxuICAgICAgICAgICAgICAgICAgICBkYXRhPXtkYXRhfVxuICAgICAgICAgICAgICAgICAgICBhY3Rpb25zPXthY3Rpb25zfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MtYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgICAgICdoZWFkZXJfX21vcmUtc2V0dGluZ3MtYnV0dG9uLS1vZmYnOiAhaXNTaXRlRW5hYmxlZCxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17b25Nb3JlU2l0ZVNldHRpbmdzQ2xpY2t9XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICA8U2V0dGluZ3NJY29uIGNsYXNzPVwiaGVhZGVyX19tb3JlLXNldHRpbmdzLWJ1dHRvbl9faWNvblwiIC8+XG4gICAgICAgICAgICAgICAgICAgIHtzaXRlVG9nZ2xlTWVzc2FnZX1cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJoZWFkZXJfX2NvbnRyb2wgaGVhZGVyX19hcHAtdG9nZ2xlXCI+XG4gICAgICAgICAgICAgICAgPFRvZ2dsZSBjaGVja2VkPXtkYXRhLmlzRW5hYmxlZH0gbGFiZWxPbj17Z2V0TG9jYWxNZXNzYWdlKCdvbicpfSBsYWJlbE9mZj17Z2V0TG9jYWxNZXNzYWdlKCdvZmYnKX0gb25DaGFuZ2U9e3RvZ2dsZUFwcH0gLz5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5ncy1idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fbW9yZS1zZXR0aW5ncy1idXR0b24tLW9mZic6ICFkYXRhLmlzRW5hYmxlZCxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17b25Nb3JlVG9nZ2xlU2V0dGluZ3NDbGlja31cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIDxTZXR0aW5nc0ljb24gY2xhc3M9XCJoZWFkZXJfX21vcmUtc2V0dGluZ3MtYnV0dG9uX19pY29uXCIgLz5cbiAgICAgICAgICAgICAgICAgICAge2F1dG9tYXRpb25NZXNzYWdlfVxuICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2hlYWRlcl9fYXBwLXRvZ2dsZV9fdGltZSc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnaGVhZGVyX19hcHAtdG9nZ2xlX190aW1lLS1hY3RpdmUnOiBpc0F1dG9tYXRpb24sXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICB7KGlzVGltZUF1dG9tYXRpb25cbiAgICAgICAgICAgICAgICAgICAgICAgID8gPFdhdGNoSWNvbiBob3Vycz17bm93LmdldEhvdXJzKCl9IG1pbnV0ZXM9e25vdy5nZXRNaW51dGVzKCl9IC8+XG4gICAgICAgICAgICAgICAgICAgICAgICA6IChpc0xvY2F0aW9uQXV0b21hdGlvblxuICAgICAgICAgICAgICAgICAgICAgICAgICAgID8gKDxTdW5Nb29uSWNvbiBkYXRlPXtub3d9IGxhdGl0dWRlPXtkYXRhLnNldHRpbmdzLmxvY2F0aW9uLmxhdGl0dWRlIX0gbG9uZ2l0dWRlPXtkYXRhLnNldHRpbmdzLmxvY2F0aW9uLmxvbmdpdHVkZSF9IC8+KVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogPFN5c3RlbUljb24gLz4pKX1cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9oZWFkZXI+XG4gICAgKTtcbn1cblxuZXhwb3J0IHtcbiAgICBIZWFkZXIsXG4gICAgTW9yZU5ld0hpZ2hsaWdodCxcbiAgICBNb3JlU2l0ZVNldHRpbmdzLFxuICAgIE1vcmVUb2dnbGVTZXR0aW5ncywgLy8gVE9ETzogSW1wbGVtZW50IHBvcnRhbHMgdG8gcGxhY2UgZWxlbWVudHMgaW50byA8Ym9keT4uXG59O1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuaW1wb3J0IHt3aXRoU3RhdGUsIHVzZVN0YXRlfSBmcm9tICdtYWxldmljL3N0YXRlJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuXG5cbmludGVyZmFjZSBMb2FkZXJQcm9wcyB7XG4gICAgY29tcGxldGU6IGJvb2xlYW47XG59XG5cbmludGVyZmFjZSBMb2FkZXJTdGF0ZSB7XG4gICAgZmluaXNoZWQ6IGJvb2xlYW47XG4gICAgZXJyb3JPY2N1cmVkOiBib29sZWFuO1xufVxuXG5mdW5jdGlvbiBMb2FkZXIoe2NvbXBsZXRlID0gZmFsc2V9OiBMb2FkZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qge3N0YXRlLCBzZXRTdGF0ZX0gPSB1c2VTdGF0ZTxMb2FkZXJTdGF0ZT4oe2ZpbmlzaGVkOiBmYWxzZSwgZXJyb3JPY2N1cmVkOiBmYWxzZX0pO1xuXG4gICAgLy8gQWRkIGEgc2V0VGltZW91dCBmb3IgMyBzZWNvbmRzKGluIHdoaWNoIHRoZSBVSSBzaG91bGQgYmUgbG9hZGVkIGFscmVhZHkpXG4gICAgLy8gYWZ0ZXIgdGhlIDMgc2Vjb25kcyBzaG93IGEgZ2VuZXJpYyBlcnJvciBtZXNzYWdlIHRoYXQgdGhlIFVJIGNvdWxkbid0IGJlIGxvYWRlZC5cbiAgICBpZiAoIXN0YXRlLmVycm9yT2NjdXJlZCAmJiAhY29tcGxldGUpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5sb2FkZXJUaW1lb3V0SUQgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgICAgIHNldFN0YXRlKHtlcnJvck9jY3VyZWQ6IHRydWV9KTtcbiAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB9LCAzMDAwKTtcbiAgICB9XG4gICAgaWYgKGNvbXBsZXRlKSB7XG4gICAgICAgIGNsZWFyVGltZW91dChjb250ZXh0LnN0b3JlLmxvYWRlclRpbWVvdXRJRCk7XG4gICAgfVxuXG4gICAgY29uc3QgbGFiZWxNZXNzYWdlID0gc3RhdGUuZXJyb3JPY2N1cmVkID8gXCJBIHVua25vd24gZXJyb3IgaGFzIG9jY3VyZWQsIHRoZSBVSSBjb3VsZG4ndCBiZSBsb2FkZWRcIiA6IGdldExvY2FsTWVzc2FnZSgnbG9hZGluZ19wbGVhc2Vfd2FpdCcpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdlxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnbG9hZGVyJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnbG9hZGVyLS1jb21wbGV0ZSc6IGNvbXBsZXRlLFxuICAgICAgICAgICAgICAgICdsb2FkZXItLXRyYW5zaXRpb24tZW5kJzogc3RhdGUuZmluaXNoZWQsXG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb250cmFuc2l0aW9uZW5kPXsoKSA9PiBzZXRTdGF0ZSh7ZmluaXNoZWQ6IHRydWV9KX1cbiAgICAgICAgPlxuICAgICAgICAgICAgPGxhYmVsIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2xvYWRlcl9fbWVzc2FnZSc6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2xvYWRlcl9fZXJyb3InOiBzdGF0ZS5lcnJvck9jY3VyZWQsXG4gICAgICAgICAgICB9fT57bGFiZWxNZXNzYWdlfTwvbGFiZWw+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IHdpdGhTdGF0ZShMb2FkZXIpO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi4vLi4vLi4vLi4vZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7TXVsdGlTd2l0Y2h9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7b3BlbkV4dGVuc2lvblBhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzJztcblxuY29uc3QgZW5naW5lTmFtZXM6IEFycmF5PFtUaGVtZUVuZ2luZSwgc3RyaW5nXT4gPSBbXG4gICAgW1RoZW1lRW5naW5lLmR5bmFtaWNUaGVtZSwgZ2V0TG9jYWxNZXNzYWdlKCdlbmdpbmVfZHluYW1pYycpXSxcbiAgICBbVGhlbWVFbmdpbmUuY3NzRmlsdGVyLCBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9maWx0ZXInKV0sXG4gICAgW1RoZW1lRW5naW5lLnN2Z0ZpbHRlciwgZ2V0TG9jYWxNZXNzYWdlKCdlbmdpbmVfZmlsdGVyX3BsdXMnKV0sXG4gICAgW1RoZW1lRW5naW5lLnN0YXRpY1RoZW1lLCBnZXRMb2NhbE1lc3NhZ2UoJ2VuZ2luZV9zdGF0aWMnKV0sXG5dO1xuXG5pbnRlcmZhY2UgRW5naW5lU3dpdGNoUHJvcHMge1xuICAgIGVuZ2luZTogVGhlbWVFbmdpbmU7XG4gICAgb25DaGFuZ2U6IChlbmdpbmU6IFRoZW1lRW5naW5lKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiBvcGVuQ1NTRWRpdG9yKCkge1xuICAgIG9wZW5FeHRlbnNpb25QYWdlKCdzdHlsZXNoZWV0LWVkaXRvcicpO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBFbmdpbmVTd2l0Y2goe2VuZ2luZSwgb25DaGFuZ2V9OiBFbmdpbmVTd2l0Y2hQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmdpbmUtc3dpdGNoXCI+XG4gICAgICAgICAgICA8TXVsdGlTd2l0Y2hcbiAgICAgICAgICAgICAgICB2YWx1ZT17ZW5naW5lTmFtZXMuZmluZCgoW2NvZGVdKSA9PiBjb2RlID09PSBlbmdpbmUpIVsxXX1cbiAgICAgICAgICAgICAgICBvcHRpb25zPXtlbmdpbmVOYW1lcy5tYXAoKFssIG5hbWVdKSA9PiBuYW1lKX1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PiBvbkNoYW5nZShlbmdpbmVOYW1lcy5maW5kKChbLCBuYW1lXSkgPT4gbmFtZSA9PT0gdmFsdWUpIVswXSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnZW5naW5lLXN3aXRjaF9fY3NzLWVkaXQtYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgJ2VuZ2luZS1zd2l0Y2hfX2Nzcy1lZGl0LWJ1dHRvbl9hY3RpdmUnOiBlbmdpbmUgPT09IFRoZW1lRW5naW5lLnN0YXRpY1RoZW1lLFxuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgb25jbGljaz17b3BlbkNTU0VkaXRvcn1cbiAgICAgICAgICAgID48L3NwYW4+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJlbmdpbmUtc3dpdGNoX19kZXNjcmlwdGlvblwiPntnZXRMb2NhbE1lc3NhZ2UoJ3RoZW1lX2dlbmVyYXRpb25fbW9kZScpfTwvbGFiZWw+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7VGhlbWV9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Q2hlY2tCb3gsIFVwRG93biwgU2VsZWN0fSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5cbmludGVyZmFjZSBGb250U2V0dGluZ3NQcm9wcyB7XG4gICAgY29uZmlnOiBUaGVtZTtcbiAgICBmb250czogc3RyaW5nW107XG4gICAgb25DaGFuZ2U6IChjb25maWc6IFBhcnRpYWw8VGhlbWU+KSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBGb250U2V0dGluZ3Moe2NvbmZpZywgZm9udHMsIG9uQ2hhbmdlfTogRm9udFNldHRpbmdzUHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImZvbnQtc2V0dGluZ3NcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJmb250LXNldHRpbmdzX19mb250LXNlbGVjdC1jb250YWluZXJcIj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZm9udC1zZXR0aW5nc19fZm9udC1zZWxlY3QtY29udGFpbmVyX19saW5lXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17Y29uZmlnLnVzZUZvbnR9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBvbkNoYW5nZSh7dXNlRm9udDogZS50YXJnZXQuY2hlY2tlZH0pfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgICAgICA8U2VsZWN0XG4gICAgICAgICAgICAgICAgICAgICAgICB2YWx1ZT17Y29uZmlnLmZvbnRGYW1pbHl9XG4gICAgICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHZhbHVlKSA9PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlKHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZm9udEZhbWlseTogdmFsdWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHVzZUZvbnQ6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9wdGlvbnM9e2ZvbnRzLnJlZHVjZSgobWFwLCBmb250KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgbWFwW2ZvbnRdID0gKFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA8ZGl2IHN0eWxlPXt7J2ZvbnQtZmFtaWx5JzogZm9udH19PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAge2ZvbnR9XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG1hcDtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0sIHt9IGFzIHtbZm9udDogc3RyaW5nXTogTWFsZXZpYy5TcGVjfSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgICAgPGxhYmVsIGNsYXNzPVwiZm9udC1zZXR0aW5nc19fZm9udC1zZWxlY3QtY29udGFpbmVyX19sYWJlbFwiPlxuICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdzZWxlY3RfZm9udCcpfVxuICAgICAgICAgICAgICAgIDwvbGFiZWw+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxVcERvd25cbiAgICAgICAgICAgICAgICB2YWx1ZT17Y29uZmlnLnRleHRTdHJva2V9XG4gICAgICAgICAgICAgICAgbWluPXswfVxuICAgICAgICAgICAgICAgIG1heD17MX1cbiAgICAgICAgICAgICAgICBzdGVwPXswLjF9XG4gICAgICAgICAgICAgICAgZGVmYXVsdD17MH1cbiAgICAgICAgICAgICAgICBuYW1lPXtnZXRMb2NhbE1lc3NhZ2UoJ3RleHRfc3Ryb2tlJyl9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZSkgPT4gb25DaGFuZ2Uoe3RleHRTdHJva2U6IHZhbHVlfSl9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NlY3Rpb24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtFeHRXcmFwcGVyLCBUaGVtZX0gZnJvbSAnLi4vLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7aXNVUkxJbkxpc3R9IGZyb20gJy4uLy4uLy4uLy4uL3V0aWxzL3VybCc7XG5pbXBvcnQge0J1dHRvbiwgVG9nZ2xlfSBmcm9tICcuLi8uLi8uLi9jb250cm9scyc7XG5pbXBvcnQge1NldHRpbmdzSWNvbn0gZnJvbSAnLi4vLi4vLi4vaWNvbnMnO1xuaW1wb3J0IHtvcGVuRXh0ZW5zaW9uUGFnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMnO1xuaW1wb3J0IEN1c3RvbVNldHRpbmdzVG9nZ2xlIGZyb20gJy4uL2N1c3RvbS1zZXR0aW5ncy10b2dnbGUnO1xuaW1wb3J0IEVuZ2luZVN3aXRjaCBmcm9tICcuLi9lbmdpbmUtc3dpdGNoJztcbmltcG9ydCBGb250U2V0dGluZ3MgZnJvbSAnLi4vZm9udC1zZXR0aW5ncyc7XG5cbmFzeW5jIGZ1bmN0aW9uIG9wZW5TZXR0aW5ncygpIHtcbiAgICBhd2FpdCBvcGVuRXh0ZW5zaW9uUGFnZSgnb3B0aW9ucycpO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNb3JlU2V0dGluZ3Moe2RhdGEsIGFjdGlvbnMsIGZvbnRzfTogRXh0V3JhcHBlciAmIHtmb250czogc3RyaW5nW119KSB7XG4gICAgY29uc3QgdGFiID0gZGF0YS5hY3RpdmVUYWI7XG4gICAgY29uc3QgY3VzdG9tID0gZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZCgoe3VybH0pID0+IGlzVVJMSW5MaXN0KHRhYi51cmwsIHVybCkpO1xuICAgIGNvbnN0IHRoZW1lID0gY3VzdG9tID8gY3VzdG9tLnRoZW1lIDogZGF0YS5zZXR0aW5ncy50aGVtZTtcblxuICAgIGZ1bmN0aW9uIHNldENvbmZpZyhjb25maWc6IFBhcnRpYWw8VGhlbWU+KSB7XG4gICAgICAgIGlmIChjdXN0b20pIHtcbiAgICAgICAgICAgIGN1c3RvbS50aGVtZSA9IHsuLi5jdXN0b20udGhlbWUsIC4uLmNvbmZpZ307XG4gICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtjdXN0b21UaGVtZXM6IGRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBhY3Rpb25zLnNldFRoZW1lKGNvbmZpZyk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPEZvbnRTZXR0aW5ncyBjb25maWc9e3RoZW1lfSBmb250cz17Zm9udHN9IG9uQ2hhbmdlPXtzZXRDb25maWd9IC8+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPEVuZ2luZVN3aXRjaCBlbmdpbmU9e3RoZW1lLmVuZ2luZX0gb25DaGFuZ2U9eyhlbmdpbmUpID0+IHNldENvbmZpZyh7ZW5naW5lfSl9IC8+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPEN1c3RvbVNldHRpbmdzVG9nZ2xlIGRhdGE9e2RhdGF9IGFjdGlvbnM9e2FjdGlvbnN9IC8+XG4gICAgICAgICAgICAgICAge3RhYi5pc1Byb3RlY3RlZCA/IChcbiAgICAgICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvbiBtb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvbi0td2FybmluZ1wiPlxuICAgICAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgncGFnZV9wcm90ZWN0ZWQnKS5yZXBsYWNlKC9cXG4vZywgJyAnKX1cbiAgICAgICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgICAgICkgOiB0YWIuaXNJbkRhcmtMaXN0ID8gKFxuICAgICAgICAgICAgICAgICAgICA8cCBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uIG1vcmUtc2V0dGluZ3NfX2Rlc2NyaXB0aW9uLS13YXJuaW5nXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdwYWdlX2luX2RhcmtfbGlzdCcpLnJlcGxhY2UoL1xcbi9nLCAnICcpfVxuICAgICAgICAgICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICAgICAgKSA6IChcbiAgICAgICAgICAgICAgICAgICAgPHAgY2xhc3M9XCJtb3JlLXNldHRpbmdzX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnb25seV9mb3JfZGVzY3JpcHRpb24nKX1cbiAgICAgICAgICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIHtpc0ZpcmVmb3ggPyAoXG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICAgICAgPFRvZ2dsZVxuICAgICAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17ZGF0YS5zZXR0aW5ncy5jaGFuZ2VCcm93c2VyVGhlbWV9XG4gICAgICAgICAgICAgICAgICAgICAgICBsYWJlbE9uPXtnZXRMb2NhbE1lc3NhZ2UoJ2N1c3RvbV9icm93c2VyX3RoZW1lX29uJyl9XG4gICAgICAgICAgICAgICAgICAgICAgICBsYWJlbE9mZj17Z2V0TG9jYWxNZXNzYWdlKCdjdXN0b21fYnJvd3Nlcl90aGVtZV9vZmYnKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoY2hlY2tlZCkgPT4gYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7Y2hhbmdlQnJvd3NlclRoZW1lOiBjaGVja2VkfSl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgICAgIDxwIGNsYXNzPVwibW9yZS1zZXR0aW5nc19fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ2NoYW5nZV9icm93c2VyX3RoZW1lJyl9XG4gICAgICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICkgOiBudWxsfVxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vcmUtc2V0dGluZ3NfX3NlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIG9uY2xpY2s9e29wZW5TZXR0aW5nc30gY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZXR0aW5ncy1idXR0b25cIj5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZXR0aW5ncy1idXR0b25fX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibW9yZS1zZXR0aW5nc19fc2V0dGluZ3MtYnV0dG9uX19pY29uXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgPFNldHRpbmdzSWNvbiAvPlxuICAgICAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb3JlLXNldHRpbmdzX19zZXR0aW5ncy1idXR0b25fX3RleHRcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdhbGxfc2V0dGluZ3MnKX1cbiAgICAgICAgICAgICAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvc2VjdGlvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0V4dFdyYXBwZXJ9IGZyb20gJy4uLy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7VG9nZ2xlLCBUZXh0TGlzdCwgU2hvcnRjdXR9IGZyb20gJy4uLy4uLy4uL2NvbnRyb2xzJztcblxuaW50ZXJmYWNlIFNpdGVMaXN0U2V0dGluZ3NQcm9wcyBleHRlbmRzIEV4dFdyYXBwZXIge1xuICAgIGlzRm9jdXNlZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2l0ZUxpc3RTZXR0aW5ncyh7ZGF0YSwgYWN0aW9ucywgaXNGb2N1c2VkfTogU2l0ZUxpc3RTZXR0aW5nc1Byb3BzKSB7XG4gICAgZnVuY3Rpb24gaXNTaXRlVXJsVmFsaWQodmFsdWU6IHN0cmluZykge1xuICAgICAgICByZXR1cm4gL14oW15cXC5cXHNdKz9cXC4/KSskLy50ZXN0KHZhbHVlKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cInNpdGUtbGlzdC1zZXR0aW5nc1wiPlxuICAgICAgICAgICAgPFRvZ2dsZVxuICAgICAgICAgICAgICAgIGNsYXNzPVwic2l0ZS1saXN0LXNldHRpbmdzX190b2dnbGVcIlxuICAgICAgICAgICAgICAgIGNoZWNrZWQ9eyFkYXRhLnNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHR9XG4gICAgICAgICAgICAgICAgbGFiZWxPbj17Z2V0TG9jYWxNZXNzYWdlKCdpbnZlcnRfbGlzdGVkX29ubHknKX1cbiAgICAgICAgICAgICAgICBsYWJlbE9mZj17Z2V0TG9jYWxNZXNzYWdlKCdub3RfaW52ZXJ0X2xpc3RlZCcpfVxuICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsodmFsdWUpID0+IGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRCeURlZmF1bHQ6ICF2YWx1ZX0pfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxUZXh0TGlzdFxuICAgICAgICAgICAgICAgIGNsYXNzPVwic2l0ZS1saXN0LXNldHRpbmdzX190ZXh0LWxpc3RcIlxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiZ29vZ2xlLmNvbS9tYXBzXCJcbiAgICAgICAgICAgICAgICB2YWx1ZXM9e2RhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCA/IGRhdGEuc2V0dGluZ3MuZGlzYWJsZWRGb3IgOiBkYXRhLnNldHRpbmdzLmVuYWJsZWRGb3J9XG4gICAgICAgICAgICAgICAgaXNGb2N1c2VkPXtpc0ZvY3VzZWR9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9eyh2YWx1ZXMpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3Qgc2l0ZUxpc3QgPSB2YWx1ZXMuZmlsdGVyKGlzU2l0ZVVybFZhbGlkKTtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgY2hhbmdlcyA9IGRhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdFxuICAgICAgICAgICAgICAgICAgICAgICAgPyB7ZGlzYWJsZWRGb3I6IHNpdGVMaXN0fVxuICAgICAgICAgICAgICAgICAgICAgICAgOiB7ZW5hYmxlZEZvcjogc2l0ZUxpc3R9O1xuICAgICAgICAgICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKGNoYW5nZXMpO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFNob3J0Y3V0XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzaXRlLWxpc3Qtc2V0dGluZ3NfX3Nob3J0Y3V0XCJcbiAgICAgICAgICAgICAgICBjb21tYW5kTmFtZT1cImFkZFNpdGVcIlxuICAgICAgICAgICAgICAgIHNob3J0Y3V0cz17ZGF0YS5zaG9ydGN1dHN9XG4gICAgICAgICAgICAgICAgdGV4dFRlbXBsYXRlPXsoaG90a2V5KSA9PiAoaG90a2V5XG4gICAgICAgICAgICAgICAgICAgID8gYCR7Z2V0TG9jYWxNZXNzYWdlKCdhZGRfc2l0ZV90b19saXN0Jyl9OiAke2hvdGtleX1gXG4gICAgICAgICAgICAgICAgICAgIDogZ2V0TG9jYWxNZXNzYWdlKCdzZXR1cF9hZGRfc2l0ZV9ob3RrZXknKVxuICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICAgICAgb25TZXRTaG9ydGN1dD17KHNob3J0Y3V0KSA9PiBhY3Rpb25zLnNldFNob3J0Y3V0KCdhZGRTaXRlJywgc2hvcnRjdXQpfVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5pbXBvcnQge3dpdGhGb3Jtc30gZnJvbSAnbWFsZXZpYy9mb3Jtcyc7XG5pbXBvcnQge3dpdGhTdGF0ZSwgdXNlU3RhdGV9IGZyb20gJ21hbGV2aWMvc3RhdGUnO1xuXG5pbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0ZW5zaW9uQWN0aW9uc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtpc01vYmlsZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtUYWJQYW5lbH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtjb21wb3NlfSBmcm9tICcuLi8uLi91dGlscyc7XG5pbXBvcnQgTmV3Qm9keSBmcm9tICcuLi9ib2R5JztcblxuaW1wb3J0IEZpbHRlclNldHRpbmdzIGZyb20gJy4vZmlsdGVyLXNldHRpbmdzJztcbmltcG9ydCB7SGVhZGVyLCBNb3JlU2l0ZVNldHRpbmdzLCBNb3JlVG9nZ2xlU2V0dGluZ3N9IGZyb20gJy4vaGVhZGVyJztcbmltcG9ydCBMb2FkZXIgZnJvbSAnLi9sb2FkZXInO1xuaW1wb3J0IE1vcmVTZXR0aW5ncyBmcm9tICcuL21vcmUtc2V0dGluZ3MnO1xuaW1wb3J0IFNpdGVMaXN0U2V0dGluZ3MgZnJvbSAnLi9zaXRlLWxpc3Qtc2V0dGluZ3MnO1xuXG5cbmltcG9ydCB7UGx1c0JvZHksIGFjdGl2YXRlfSBmcm9tICdAcGx1cy9wb3B1cC9wbHVzLWJvZHknO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBCb2R5UHJvcHMge1xuICAgIGRhdGE6IEV4dGVuc2lvbkRhdGE7XG4gICAgYWN0aW9uczogRXh0ZW5zaW9uQWN0aW9ucztcbn1cblxuaW50ZXJmYWNlIEJvZHlTdGF0ZSB7XG4gICAgYWN0aXZlVGFiOiBzdHJpbmc7XG4gICAgbW9yZVNpdGVTZXR0aW5nc09wZW46IGJvb2xlYW47XG4gICAgbW9yZVRvZ2dsZVNldHRpbmdzT3BlbjogYm9vbGVhbjtcbiAgICBuZXdUb2dnbGVNZW51c0hpZ2hsaWdodEhpZGRlbjogYm9vbGVhbjtcbn1cblxuZnVuY3Rpb24gQm9keShwcm9wczogQm9keVByb3BzICYge2ZvbnRzOiBzdHJpbmdbXX0gJiB7aW5zdGFsbGF0aW9uOiB7ZGF0ZTogbnVtYmVyOyB2ZXJzaW9uOiBzdHJpbmd9fSkge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qge3N0YXRlLCBzZXRTdGF0ZX0gPSB1c2VTdGF0ZTxCb2R5U3RhdGU+KHtcbiAgICAgICAgYWN0aXZlVGFiOiAnRmlsdGVyJyxcbiAgICAgICAgbW9yZVNpdGVTZXR0aW5nc09wZW46IGZhbHNlLFxuICAgICAgICBtb3JlVG9nZ2xlU2V0dGluZ3NPcGVuOiBmYWxzZSxcbiAgICAgICAgbmV3VG9nZ2xlTWVudXNIaWdobGlnaHRIaWRkZW46IGZhbHNlLFxuICAgIH0pO1xuXG4gICAgaWYgKCFwcm9wcy5kYXRhLmlzUmVhZHkpIHtcbiAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgIDxib2R5PlxuICAgICAgICAgICAgICAgIDxMb2FkZXIgY29tcGxldGU9e2ZhbHNlfSAvPlxuICAgICAgICAgICAgPC9ib2R5PlxuICAgICAgICApO1xuICAgIH1cblxuICAgIGNvbnN0IHYgPSBwcm9wcy5pbnN0YWxsYXRpb24/LnZlcnNpb24/LnNwbGl0KCcuJykubWFwKChwKSA9PiBwYXJzZUludChwKSk7XG4gICAgY29uc3QgbiA9IHYgJiYgdi5sZW5ndGggPj0gMyA/ICh2WzBdICogMWU2ICsgdlsxXSAqIDFlMyArIHZbMl0pIDogMDtcblxuICAgIGlmIChcbiAgICAgICAgX19QTFVTX18gJiYgKFxuICAgICAgICAgICAgcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmV2aWV3TmV3ZXN0RGVzaWduIHx8IChpc01vYmlsZSAmJiBuICYmIG4gPj0gNDAwOTA5MylcbiAgICAgICAgKVxuICAgICkge1xuICAgICAgICByZXR1cm4gPFBsdXNCb2R5IHsuLi5wcm9wc30gZm9udHM9e3Byb3BzLmZvbnRzfSAvPjtcbiAgICB9XG5cbiAgICBpZiAoaXNNb2JpbGUgfHwgcHJvcHMuZGF0YS5zZXR0aW5ncy5wcmV2aWV3TmV3RGVzaWduKSB7XG4gICAgICAgIHJldHVybiA8TmV3Qm9keSB7Li4ucHJvcHN9IGZvbnRzPXtwcm9wcy5mb250c30gLz47XG4gICAgfVxuXG5cbiAgICBmdW5jdGlvbiB0b2dnbGVNb3JlU2l0ZVNldHRpbmdzKCkge1xuICAgICAgICBzZXRTdGF0ZSh7bW9yZVNpdGVTZXR0aW5nc09wZW46ICFzdGF0ZS5tb3JlU2l0ZVNldHRpbmdzT3BlbiwgbW9yZVRvZ2dsZVNldHRpbmdzT3BlbjogZmFsc2UsIG5ld1RvZ2dsZU1lbnVzSGlnaGxpZ2h0SGlkZGVuOiB0cnVlfSk7XG4gICAgICAgIGlmIChwcm9wcy5kYXRhLnVpSGlnaGxpZ2h0cy5pbmNsdWRlcygnbmV3LXRvZ2dsZS1tZW51cycpKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmhpZGVIaWdobGlnaHRzKFsnbmV3LXRvZ2dsZS1tZW51cyddKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIHRvZ2dsZU1vcmVUb2dnbGVTZXR0aW5ncygpIHtcbiAgICAgICAgc2V0U3RhdGUoe21vcmVUb2dnbGVTZXR0aW5nc09wZW46ICFzdGF0ZS5tb3JlVG9nZ2xlU2V0dGluZ3NPcGVuLCBtb3JlU2l0ZVNldHRpbmdzT3BlbjogZmFsc2UsIG5ld1RvZ2dsZU1lbnVzSGlnaGxpZ2h0SGlkZGVuOiB0cnVlfSk7XG4gICAgICAgIGlmIChwcm9wcy5kYXRhLnVpSGlnaGxpZ2h0cy5pbmNsdWRlcygnbmV3LXRvZ2dsZS1tZW51cycpKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmhpZGVIaWdobGlnaHRzKFsnbmV3LXRvZ2dsZS1tZW51cyddKTtcbiAgICAgICAgfVxuICAgIH1cblxuXG4gICAgY29uc3QgZmlsdGVyVGFiID0gPEZpbHRlclNldHRpbmdzIGRhdGE9e3Byb3BzLmRhdGF9IGFjdGlvbnM9e3Byb3BzLmFjdGlvbnN9PlxuICAgIDwvRmlsdGVyU2V0dGluZ3M+O1xuXG4gICAgY29uc3QgbW9yZVRhYiA9IDxNb3JlU2V0dGluZ3MgZGF0YT17cHJvcHMuZGF0YX0gYWN0aW9ucz17cHJvcHMuYWN0aW9uc30gZm9udHM9e3Byb3BzLmZvbnRzfSAvPjtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxib2R5XG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdleHQtZGlzYWJsZWQnOiAhcHJvcHMuZGF0YS5pc0VuYWJsZWQsXG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICA8TG9hZGVyIGNvbXBsZXRlIC8+XG5cbiAgICAgICAgICAgIDxIZWFkZXJcbiAgICAgICAgICAgICAgICBkYXRhPXtwcm9wcy5kYXRhfVxuICAgICAgICAgICAgICAgIGFjdGlvbnM9e3Byb3BzLmFjdGlvbnN9XG4gICAgICAgICAgICAgICAgb25Nb3JlU2l0ZVNldHRpbmdzQ2xpY2s9e3RvZ2dsZU1vcmVTaXRlU2V0dGluZ3N9XG4gICAgICAgICAgICAgICAgb25Nb3JlVG9nZ2xlU2V0dGluZ3NDbGljaz17dG9nZ2xlTW9yZVRvZ2dsZVNldHRpbmdzfVxuICAgICAgICAgICAgLz5cblxuICAgICAgICAgICAgPFRhYlBhbmVsXG4gICAgICAgICAgICAgICAgYWN0aXZlVGFiPXtzdGF0ZS5hY3RpdmVUYWJ9XG4gICAgICAgICAgICAgICAgb25Td2l0Y2hUYWI9eyh0YWIpID0+IHNldFN0YXRlKHthY3RpdmVUYWI6IHRhYn0pfVxuICAgICAgICAgICAgICAgIHRhYnM9e19fVEhVTkRFUkJJUkRfXyA/IHtcbiAgICAgICAgICAgICAgICAgICAgJ0ZpbHRlcic6IGZpbHRlclRhYixcbiAgICAgICAgICAgICAgICAgICAgJ01vcmUnOiBtb3JlVGFiLFxuICAgICAgICAgICAgICAgIH0gOiB7XG4gICAgICAgICAgICAgICAgICAgICdGaWx0ZXInOiBmaWx0ZXJUYWIsXG4gICAgICAgICAgICAgICAgICAgICdTaXRlIGxpc3QnOiAoXG4gICAgICAgICAgICAgICAgICAgICAgICA8U2l0ZUxpc3RTZXR0aW5ncyBkYXRhPXtwcm9wcy5kYXRhfSBhY3Rpb25zPXtwcm9wcy5hY3Rpb25zfSBpc0ZvY3VzZWQ9e3N0YXRlLmFjdGl2ZVRhYiA9PT0gJ1NpdGUgbGlzdCd9IC8+XG4gICAgICAgICAgICAgICAgICAgICksXG4gICAgICAgICAgICAgICAgICAgICdNb3JlJzogbW9yZVRhYixcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIHRhYkxhYmVscz17e1xuICAgICAgICAgICAgICAgICAgICAnRmlsdGVyJzogZ2V0TG9jYWxNZXNzYWdlKCdmaWx0ZXInKSxcbiAgICAgICAgICAgICAgICAgICAgJ1NpdGUgbGlzdCc6IGdldExvY2FsTWVzc2FnZSgnc2l0ZV9saXN0JyksXG4gICAgICAgICAgICAgICAgICAgICdNb3JlJzogZ2V0TG9jYWxNZXNzYWdlKCdtb3JlJyksXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG5cbiAgICAgICAgICAgIDxNb3JlU2l0ZVNldHRpbmdzXG4gICAgICAgICAgICAgICAgZGF0YT17cHJvcHMuZGF0YX1cbiAgICAgICAgICAgICAgICBhY3Rpb25zPXtwcm9wcy5hY3Rpb25zfVxuICAgICAgICAgICAgICAgIGlzRXhwYW5kZWQ9e3N0YXRlLm1vcmVTaXRlU2V0dGluZ3NPcGVufVxuICAgICAgICAgICAgICAgIG9uQ2xvc2U9e3RvZ2dsZU1vcmVTaXRlU2V0dGluZ3N9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPE1vcmVUb2dnbGVTZXR0aW5nc1xuICAgICAgICAgICAgICAgIGRhdGE9e3Byb3BzLmRhdGF9XG4gICAgICAgICAgICAgICAgYWN0aW9ucz17cHJvcHMuYWN0aW9uc31cbiAgICAgICAgICAgICAgICBpc0V4cGFuZGVkPXtzdGF0ZS5tb3JlVG9nZ2xlU2V0dGluZ3NPcGVufVxuICAgICAgICAgICAgICAgIG9uQ2xvc2U9e3RvZ2dsZU1vcmVUb2dnbGVTZXR0aW5nc31cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvYm9keT5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjb21wb3NlKEJvZHksIHdpdGhTdGF0ZSwgd2l0aEZvcm1zKTtcbiIsImRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gZml4Tm90Q2xvc2luZ1BvcHVwT25OYXZpZ2F0aW9uKCk6IHZvaWQge1xuICAgIC8vIFRoaXMgZXZlbnQgbGlzdGVuZXIgbXVzdCBub3QgYmUgcGFzc2l2ZSBzaW5jZSBpdCBjYWxscyBlLnByZXZlbnREZWZhdWx0KClcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmIChlLmRlZmF1bHRQcmV2ZW50ZWQgfHwgZS5idXR0b24gPT09IDIpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBsZXQgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICAgIHdoaWxlICh0YXJnZXQgJiYgISh0YXJnZXQgaW5zdGFuY2VvZiBIVE1MQW5jaG9yRWxlbWVudCkpIHtcbiAgICAgICAgICAgIHRhcmdldCA9IHRhcmdldC5wYXJlbnRFbGVtZW50ITtcbiAgICAgICAgfVxuICAgICAgICBpZiAodGFyZ2V0ICYmIHRhcmdldC5oYXNBdHRyaWJ1dGUoJ2hyZWYnKSkge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuY3JlYXRlKHt1cmw6IHRhcmdldC5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSF9KTtcbiAgICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICAgIGlmICghX19USFVOREVSQklSRF9fKSB7XG4gICAgICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9KTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge3N5bmN9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge0V4dGVuc2lvbkRhdGEsIEV4dGVuc2lvbkFjdGlvbnMsIERlYnVnTWVzc2FnZUJHdG9DUywgRGVidWdNZXNzYWdlQkd0b1VJfSBmcm9tICcuLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0RlYnVnTWVzc2FnZVR5cGVCR3RvVUl9IGZyb20gJy4uLy4uL3V0aWxzL21lc3NhZ2UnO1xuaW1wb3J0IHtpc01vYmlsZSwgaXNGaXJlZm94fSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQgQ29ubmVjdG9yIGZyb20gJy4uL2Nvbm5lY3QvY29ubmVjdG9yJztcbmltcG9ydCB7Z2V0Rm9udExpc3QsIHNhdmVGaWxlfSBmcm9tICcuLi91dGlscyc7XG5cbmltcG9ydCBCb2R5IGZyb20gJy4vY29tcG9uZW50cy9ib2R5JztcbmltcG9ydCB7Zml4Tm90Q2xvc2luZ1BvcHVwT25OYXZpZ2F0aW9ufSBmcm9tICcuL3V0aWxzL2lzc3Vlcyc7XG5pbXBvcnQge2luaXRBbHRVSSwgc2hvdWxkVXNlQWx0VUl9IGZyb20gJ0BwbHVzL3BvcHVwL3BsdXMtYm9keSc7XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmZ1bmN0aW9uIHJlbmRlckJvZHkoZGF0YTogRXh0ZW5zaW9uRGF0YSwgZm9udHM6IHN0cmluZ1tdLCBpbnN0YWxsYXRpb246IHtkYXRlOiBudW1iZXI7IHZlcnNpb246IHN0cmluZ30sIGFjdGlvbnM6IEV4dGVuc2lvbkFjdGlvbnMpIHtcbiAgICBpZiAoZGF0YS5zZXR0aW5ncy5wcmV2aWV3TmV3RGVzaWduKSB7XG4gICAgICAgIGlmICghZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsYXNzTGlzdC5jb250YWlucygncHJldmlldycpKSB7XG4gICAgICAgICAgICBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LmFkZCgncHJldmlldycpO1xuICAgICAgICB9XG4gICAgfSBlbHNlIGlmIChkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LmNvbnRhaW5zKCdwcmV2aWV3JykpIHtcbiAgICAgICAgZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsYXNzTGlzdC5yZW1vdmUoJ3ByZXZpZXcnKTtcbiAgICB9XG5cbiAgICBpZiAoZGF0YS5uZXdzICYmIGRhdGEubmV3cy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGNvbnN0IGxhdGVzdCA9IGRhdGEubmV3c1swXTtcbiAgICAgICAgaWYgKGxhdGVzdCAmJiAhbGF0ZXN0LmRpc3BsYXllZCkge1xuICAgICAgICAgICAgYWN0aW9ucy5tYXJrTmV3c0FzRGlzcGxheWVkKFtsYXRlc3QuaWRdKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHN5bmMoZG9jdW1lbnQuYm9keSwgKFxuICAgICAgICA8Qm9keSBkYXRhPXtkYXRhfSBhY3Rpb25zPXthY3Rpb25zfSBmb250cz17Zm9udHN9IGluc3RhbGxhdGlvbj17aW5zdGFsbGF0aW9ufSAvPlxuICAgICkpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBnZXRJbnN0YWxsYXRpb25EYXRhKCkge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZTxhbnk+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldCh7aW5zdGFsbGF0aW9uOiB7fX0sIChkYXRhKSA9PiB7XG4gICAgICAgICAgICBpZiAoZGF0YT8uaW5zdGFsbGF0aW9uPy52ZXJzaW9uKSB7XG4gICAgICAgICAgICAgICAgcmVzb2x2ZShkYXRhLmluc3RhbGxhdGlvbik7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIHJlc29sdmUoe30pO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICB9KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKSB7XG4gICAgaWYgKF9fUExVU19fICYmIHNob3VsZFVzZUFsdFVJKCkpIHtcbiAgICAgICAgcmV0dXJuIGF3YWl0IGluaXRBbHRVSSgpO1xuICAgIH1cblxuICAgIGNvbnN0IGNvbm5lY3RvciA9IG5ldyBDb25uZWN0b3IoKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigndW5sb2FkJywgKCkgPT4gY29ubmVjdG9yLmRpc2Nvbm5lY3QoKSk7XG5cbiAgICBjb25zdCBbZGF0YSwgZm9udHMsIGluc3RhbGxhdGlvbl0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICAgIGNvbm5lY3Rvci5nZXREYXRhKCksXG4gICAgICAgIGdldEZvbnRMaXN0KCksXG4gICAgICAgIGdldEluc3RhbGxhdGlvbkRhdGEoKSxcbiAgICBdKTtcbiAgICByZW5kZXJCb2R5KGRhdGEsIGZvbnRzLCBpbnN0YWxsYXRpb24sIGNvbm5lY3Rvcik7XG4gICAgY29ubmVjdG9yLnN1YnNjcmliZVRvQ2hhbmdlcygoZGF0YSkgPT4gcmVuZGVyQm9keShkYXRhLCBmb250cywgaW5zdGFsbGF0aW9uLCBjb25uZWN0b3IpKTtcbn1cblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2xvYWQnLCBzdGFydCk7XG5cbmRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGFzc0xpc3QudG9nZ2xlKCdtb2JpbGUnLCBpc01vYmlsZSk7XG5kb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LnRvZ2dsZSgnZmlyZWZveCcsIGlzRmlyZWZveCk7XG5cbmlmIChpc0ZpcmVmb3gpIHtcbiAgICBmaXhOb3RDbG9zaW5nUG9wdXBPbk5hdmlnYXRpb24oKTtcbn1cblxuZGVjbGFyZSBjb25zdCBfX0RFQlVHX186IGJvb2xlYW47XG5pZiAoX19ERUJVR19fKSB7XG4gICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKCh7dHlwZX06IERlYnVnTWVzc2FnZUJHdG9DUyB8IERlYnVnTWVzc2FnZUJHdG9VSSkgPT4ge1xuICAgICAgICBpZiAodHlwZSA9PT0gRGVidWdNZXNzYWdlVHlwZUJHdG9VSS5DU1NfVVBEQVRFKSB7XG4gICAgICAgICAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdsaW5rW3JlbD1cInN0eWxlc2hlZXRcIl0nKS5mb3JFYWNoKChsaW5rOiBIVE1MTGlua0VsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCB1cmwgPSBsaW5rLmhyZWY7XG4gICAgICAgICAgICAgICAgbGluay5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgICAgICAgICAgY29uc3QgbmV3TGluayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xpbmsnKTtcbiAgICAgICAgICAgICAgICBuZXdMaW5rLnJlbCA9ICdzdHlsZXNoZWV0JztcbiAgICAgICAgICAgICAgICBuZXdMaW5rLmhyZWYgPSB1cmwucmVwbGFjZSgvXFw/LiokLywgYD9ub2NhY2hlPSR7RGF0ZS5ub3coKX1gKTtcbiAgICAgICAgICAgICAgICBsaW5rLnBhcmVudEVsZW1lbnQhLmluc2VydEJlZm9yZShuZXdMaW5rLCBsaW5rKTtcbiAgICAgICAgICAgICAgICBsaW5rLnJlbW92ZSgpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAodHlwZSA9PT0gRGVidWdNZXNzYWdlVHlwZUJHdG9VSS5VUERBVEUpIHtcbiAgICAgICAgICAgIGxvY2F0aW9uLnJlbG9hZCgpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5pZiAoX19URVNUX18pIHtcbiAgICBjb25zdCBzb2NrZXQgPSBuZXcgV2ViU29ja2V0KGB3czovL2xvY2FsaG9zdDo4ODk0YCk7XG4gICAgc29ja2V0Lm9ub3BlbiA9IGFzeW5jICgpID0+IHtcbiAgICAgICAgc29ja2V0LnNlbmQoSlNPTi5zdHJpbmdpZnkoe1xuICAgICAgICAgICAgZGF0YToge1xuICAgICAgICAgICAgICAgIHR5cGU6ICdwb3B1cCcsXG4gICAgICAgICAgICAgICAgdXVpZDogYHJlYWR5LSR7ZG9jdW1lbnQubG9jYXRpb24ucGF0aG5hbWV9YCxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBpZDogbnVsbCxcbiAgICAgICAgfSkpO1xuICAgIH07XG4gICAgc29ja2V0Lm9ubWVzc2FnZSA9IChlKSA9PiB7XG4gICAgICAgIGNvbnN0IHJlc3BvbmQgPSAobWVzc2FnZToge2lkPzogbnVtYmVyOyBkYXRhPzogYW55OyBlcnJvcj86IHN0cmluZ30pID0+IHNvY2tldC5zZW5kKEpTT04uc3RyaW5naWZ5KG1lc3NhZ2UpKTtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IG1lc3NhZ2U6IHt0eXBlOiBzdHJpbmc7IGlkOiBudW1iZXI7IGRhdGE6IGFueX0gPSBKU09OLnBhcnNlKGUuZGF0YSk7XG4gICAgICAgICAgICBjb25zdCB7dHlwZSwgaWQsIGRhdGF9ID0gbWVzc2FnZTtcbiAgICAgICAgICAgIHN3aXRjaCAodHlwZSkge1xuICAgICAgICAgICAgICAgIGNhc2UgJ3BvcHVwLWNsaWNrJzoge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGUgcmVxdWlyZWQgZWxlbWVudCBtYXkgbm90IGV4aXN0IHlldFxuICAgICAgICAgICAgICAgICAgICBjb25zdCBjaGVjayA9ICgpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGVsZW1lbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoZGF0YSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZWxlbWVudCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGVsZW1lbnQuY2xpY2soKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXNwb25kKHtpZH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXF1ZXN0SWRsZUNhbGxiYWNrKGNoZWNrLCB7dGltZW91dDogNTAwfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH07XG5cbiAgICAgICAgICAgICAgICAgICAgY2hlY2soKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgJ3BvcHVwLWV4aXN0cyc6IHtcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhlIHJlcXVpcmVkIGVsZW1lbnQgbWF5IG5vdCBleGlzdCB5ZXRcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgY2hlY2sgPSAoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBlbGVtZW50OiBIVE1MRWxlbWVudCB8IG51bGwgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKGRhdGEpO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGVsZW1lbnQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXNwb25kKHtpZCwgZGF0YTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXF1ZXN0SWRsZUNhbGxiYWNrKGNoZWNrLCB7dGltZW91dDogNTAwfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH07XG5cbiAgICAgICAgICAgICAgICAgICAgY2hlY2soKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgJ3BvcHVwLXNhdmVGaWxlJzoge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB7bmFtZSwgY29udGVudH0gPSBkYXRhO1xuICAgICAgICAgICAgICAgICAgICBzYXZlRmlsZShuYW1lLCBjb250ZW50KTtcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCh7aWR9KTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICAgICAgcmVzcG9uZCh7ZXJyb3I6IFN0cmluZyhlcnIpfSk7XG4gICAgICAgIH1cbiAgICB9O1xufVxuIl0sIm5hbWVzIjpbIm0iLCJjbGFzc2VzIiwicmVuZGVyIiwidGhyb3R0bGUiLCJnZXRDb250ZXh0IiwiQ29sb3JQaWNrZXIiLCJPdmVybGF5IiwiUmVzZXRCdXR0b24iLCJDb250cm9sR3JvdXAiLCJTaXRlVG9nZ2xlIiwiU2VsZWN0IiwiVGhlbWVQcmVzZXRQaWNrZXIiLCJOYXZCdXR0b24iLCJCYWNrZ3JvdW5kQ29sb3IiLCJUZXh0Q29sb3IiLCJTY3JvbGxiYXIiLCJCb2R5IiwiU2hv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LENBQUMsQ0FBQztJQUMzQixJQUFBLFFBQVEsQ0FBQyxDQUFDLE1BQU07SUFDWixRQUFBLEtBQUssQ0FBQztZQUNOLEtBQUssQ0FBQyxFQUFFO0lBQ0osWUFBQSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLFFBQVEsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQSxFQUFHLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQSxDQUFFLEVBQUUsRUFBRSxDQUFDLENBQUM7SUFDdEUsWUFBQSxNQUFNLENBQUMsR0FBRyxDQUFDLENBQUMsTUFBTSxLQUFLLENBQUMsR0FBRyxDQUFDLElBQUksUUFBUSxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsQ0FBRSxFQUFFLEVBQUUsQ0FBQyxHQUFHLEdBQUcsQ0FBQztnQkFDckUsT0FBTyxFQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQztZQUN2QjtJQUNBLFFBQUEsS0FBSyxDQUFDO1lBQ04sS0FBSyxDQUFDLEVBQUU7SUFDSixZQUFBLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLEtBQUssUUFBUSxDQUFDLENBQUMsQ0FBQyxTQUFTLENBQUMsQ0FBQyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsQ0FBQztJQUMzRSxZQUFBLE1BQU0sQ0FBQyxHQUFHLENBQUMsQ0FBQyxNQUFNLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxRQUFRLENBQUMsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEVBQUUsRUFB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QUFFLEtBQUssRUFBRSxZQUFZLEVBQUUsU0FBUyxDQUFDO0lBQ2hELElBQUEsU0FBUyxDQUFDLGtCQUFrQixDQUFDLENBQUMsSUFBSSxLQUFLLFVBQVUsQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFLFlBQVksRUFBRSxTQUFTLENBQUMsQ0FBQztJQUM1RjtJQUVBLE1BQU0sQ0FBQyxnQkFBZ0IsQ0FBQyxNQUFNLEVBQUUsS0FBSyxDQUFDO0lBRXRDLFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxRQUFRLEVBQUUsUUFBUSxDQUFDO0lBQzdELFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxTQUFTLEVBQUUsU0FBUyxDQUFDO0lBRWhEO0lBQ1gsSUFBQSw4QkFBOEIsRUFBRTtJQUNwQztJQUdlO0lBQ1gsSUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFNBQVMsQ0FBQyxXQUFXLENBQUMsQ0FBQyxFQUFDLElBQUksRUFBMEMsS0FBSTtJQUNyRixRQUFBLElBQUksSUFBSSxLQUFLLHNCQUFzQixDQUFDLFVBQVUsRUFBRTtnQkFDNUMsUUFBUSxDQUFDLGdCQUFnQixDQUFDLHdCQUF3QixDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBcUIsS0FBSTtJQUNsRixnQkFBQSxNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsSUFBSTtJQUNyQixnQkFBQSxJQUFJLENBQUMsUUFBUSxHQUFHLElBQUk7b0JBQ3BCLE1BQU0sT0FBTyxHQUFHLFFBQVEsQ0FBQyxhQUFhLENBQUMsTUFBTSxDQUFDO0lBQzlDLGdCQUFBLE9BQU8sQ0FBQyxHQUFHLEdBQUcsWUFBWTtJQUMxQixnQkFBQSxPQUFPLENBQUMsSUFBSSxHQUFHLEdBQUcsQ0FBQyxPQUFPLENBQUMsT0FBTyxFQUFFLENBQUEsU0FBQSxFQUFZLElBQUksQ0FBQyxHQUFHLEVBQUUsQ0FBQSxDQUFFLENBQUM7b0JBQzdELElBQUksQ0FBQyxhQUFjLENBQUMsWUFBWSxDQUFDLE9BQU8sRUFBRSxJQUFJLENBQUM7b0JBQy9DLElBQUksQ0FBQyxNQUFNLEVBQUU7SUFDakIsWUFBQSxDQUFDLENBQUM7WUFDTjtJQUVBLFFBQUEsSUFBSSxJQUFJLEtBQUssc0JBQXNCLENBQUMsTUFBTSxFQUFFO2dCQUN4QyxRQUFRLENBQUMsTUFBTSxFQUFFO1lBQ3JCO0lBQ0osSUFBQSxDQUFDLENBQUM7SUFDTjs7Ozs7OyIsInhfZ29vZ2xlX2lnbm9yZUxpc3QiOlswLDEsNiw3XX0=
