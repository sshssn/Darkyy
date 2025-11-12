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

    class Connector {
        changeSubscribers;
        constructor() {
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
        onChangesReceived = ({ type, data }) => {
            if (type === MessageTypeBGtoUI.CHANGES) {
                this.changeSubscribers.forEach((callback) => callback(data));
            }
        };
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
    function openFile(options, callback) {
        const input = document.createElement('input');
        input.type = 'file';
        input.style.display = 'none';
        if (options.extensions && options.extensions.length > 0) {
            input.accept = options.extensions.map((ext) => `.${ext}`).join(',');
        }
        const reader = new FileReader();
        reader.onloadend = () => callback(reader.result);
        input.onchange = () => {
            if (input.files[0]) {
                reader.readAsText(input.files[0]);
                document.body.removeChild(input);
            }
        };
        document.body.appendChild(input);
        input.click();
    }
    function saveFile(name, content) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([content]));
        a.download = name;
        a.click();
    }
    function throttle(callback) {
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
        const onPointerMove = throttle((e) => {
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
    // TODO(Anton): There must be a better way to do this
    // This function ping-pongs a message to possible DevTools popups.
    // This function should have reasonable performance since it sends
    // messages only to popups and not regular windows.
    async function getExtensionPageTabMV3() {
        return new Promise((resolve) => {
            chrome.windows.getAll({
                populate: true,
                windowTypes: ['popup'],
            }, (w) => {
                const responses = [];
                let found = false;
                for (const window of w) {
                    const response = chrome.tabs.sendMessage(window.tabs[0].id, 'getExtensionPageTabMV3_ping', { frameId: 0 });
                    response.then((response) => {
                        if (response === 'getExtensionPageTabMV3_pong') {
                            found = true;
                            resolve(window.tabs[0]);
                        }
                    });
                    responses.push(response);
                }
                Promise.all(responses).then(() => !found && resolve(null));
            });
        });
    }
    async function getExtensionPageTab(url) {
        {
            return getExtensionPageTabMV3();
        }
    }
    async function openExtensionPage(page) {
        const url = chrome.runtime.getURL(`/ui/${page}/index.html`);
        if (isMobile || page === 'options') {
            const extensionPageTab = await getExtensionPageTab();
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
            const extensionPageTab = await getExtensionPageTab();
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

    function CheckButton(props) {
        return (m$1(ControlGroup$1, { class: "check-button" },
            m$1(ControlGroup$1.Control, null,
                m$1(CheckBox, { class: "check-button__checkbox", checked: props.checked, onchange: (e) => props.onChange(e.target.checked) }, props.label)),
            m$1(ControlGroup$1.Description, { class: "check-button__description" }, props.description)));
    }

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
        precendce;
        execMethod;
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
    Object.assign(ColorPicker, { focus: focusColorPicker });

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

    function getLocalMessage(messageName) {
        return chrome.i18n.getMessage(messageName) || messageName;
    }

    function AdvancedIcon() {
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("defs", null,
                m$1("path", { id: "cog", d: "M-1.25,-6.5 h2.5 l1,3 h-4.5 z" }),
                m$1("g", { id: "cogwheel" },
                    m$1("path", { d: "M0,-5 a5,5 0 0 1 0,10 a5,5 0 0 1 0,-10 z M0,-3 a3,3 0 0 0 0,6 a3,3 0 0 0 0,-6 z" }),
                    m$1("use", { href: "#cog" }),
                    m$1("use", { href: "#cog", transform: "rotate(60)" }),
                    m$1("use", { href: "#cog", transform: "rotate(120)" }),
                    m$1("use", { href: "#cog", transform: "rotate(180)" }),
                    m$1("use", { href: "#cog", transform: "rotate(240)" }),
                    m$1("use", { href: "#cog", transform: "rotate(300)" }))),
            m$1("g", { fill: "currentColor" },
                m$1("use", { href: "#cogwheel", transform: "translate(8 4) scale(0.5)" }),
                m$1("use", { href: "#cogwheel", transform: "translate(4 11) scale(0.5)" }),
                m$1("use", { href: "#cogwheel", transform: "translate(12 11) scale(0.5)" }))));
    }

    function DeleteIcon() {
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("path", { fill: "currentColor", d: "M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z" }),
            m$1("path", { fill: "currentColor", "fill-rule": "evenodd", d: "M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z" })));
    }

    function HelpIcon() {
        return (m$1("svg", { viewBox: "0 0 16 16" },
            m$1("circle", { fill: "none", stroke: "currentColor", "stroke-width": "1", cx: "8", cy: "8", r: "7" }),
            m$1("text", { fill: "currentColor", x: "8", y: "12", "text-anchor": "middle", "font-size": "12", "font-weight": "bold" }, "?")));
    }

    function KeyIcon(props) {
        return (m$1("svg", { viewBox: "-8 -8 16 16", class: props.class },
            m$1("g", { stroke: props.color ?? 'currentColor', "stroke-width": "2" },
                m$1("circle", { r: "3", cx: "-4", cy: "0" }),
                m$1("path", { d: "M-1,0 h6 v3" }),
                m$1("path", { d: "M4,0 v2.5" }))));
    }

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

    function ListIcon() {
        return m$1("svg", { viewBox: "-1 -1 10 10" },
            m$1("path", { d: "M0,0 h1 v1 h-1 z m2,0 h6 v1 h-6 z m-2,3.25 h1 v1 h-1 z m2,0 h6 v1 h-6 z m-2,3.25 h1 v1 h-1 z m2,0 h6 v1 h-6 z", fill: "currentColor" }));
    }

    function SettingsIcon(props) {
        return (m$1("svg", { viewBox: "0 0 16 16", class: props.class },
            m$1("defs", null,
                m$1("path", { id: "cog", d: "M-1.25,-6.5 h2.5 l1,3 h-4.5 z" })),
            m$1("g", { transform: "translate(8 8)", fill: props.color ?? 'currentColor' },
                m$1("path", { d: "M0,-5 a5,5 0 0 1 0,10 a5,5 0 0 1 0,-10 z M0,-3 a3,3 0 0 0 0,6 a3,3 0 0 0 0,-6 z" }),
                m$1("use", { href: "#cog" }),
                m$1("use", { href: "#cog", transform: "rotate(60)" }),
                m$1("use", { href: "#cog", transform: "rotate(120)" }),
                m$1("use", { href: "#cog", transform: "rotate(180)" }),
                m$1("use", { href: "#cog", transform: "rotate(240)" }),
                m$1("use", { href: "#cog", transform: "rotate(300)" }))));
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

    let appVersion;
    function AppVersion() {
        if (!appVersion) {
            appVersion = chrome.runtime.getManifest().version;
        }
        return (m$1("label", { class: "darkreader-version" },
            getLocalMessage('version'),
            " ",
            appVersion));
    }

    function AboutTab(props) {
        return m$1("div", { class: "settings-tab about-tab" },
            m$1(AppVersion, null));
    }

    function ActivationTab(props) {
        const context = getComponentContext();
        const store = context.getStore({
            emailTextElement: null,
            keyTextElement: null,
            errorMessage: '',
            checking: false,
        });
        if (!props.data.uiHighlights.includes('anniversary')) {
            return (m$1("div", { class: {
                    'settings-tab': true,
                    'activation-tab': true,
                } },
                m$1("div", { class: "activation__success-message" }, "Activation was successful"),
                m$1(ControlGroup$1, null,
                    m$1(ControlGroup$1.Control, { class: "activation__reset-control" },
                        m$1(Button, { class: "activation__reset-control__button", onclick: () => {
                                store.checking = true;
                                store.errorMessage = '';
                                context.refresh();
                                props.actions.resetActivation();
                                store.checking = false;
                            } }, "Reset"))),
                m$1("div", { class: "activation__thumb-up" },
                    m$1("img", { src: "../assets/images/darkreader-thumb-up.svg" }))));
        }
        const activate = () => {
            if (store.checking) {
                return;
            }
            const email = store.emailTextElement?.value.trim() ?? '';
            const key = store.keyTextElement?.value.trim() ?? '';
            store.errorMessage = '';
            store.checking = true;
            context.refresh();
            props.actions.startActivation(email, key);
            store.errorMessage = 'Please check your email and key';
            store.checking = false;
        };
        return m$1("div", { class: {
                'settings-tab': true,
                'activation-tab': true,
                'activation-tab--checking': store.checking,
            } },
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "activation__email-control" },
                    m$1(TextBox, { class: "activation__email-control__text", placeholder: "example@gmail.com", onchange: (e) => e.target.value, oncreate: (node) => {
                            store.emailTextElement = node;
                        }, onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                store.keyTextElement?.focus();
                            }
                        } })),
                m$1(ControlGroup$1.Description, null, "Email")),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "activation__key-control" },
                    m$1(TextBox, { class: "activation__key-control__text", placeholder: "XXXX-XXXX-XXXX-XXXX", onchange: (e) => e.target.value, oncreate: (node) => {
                            store.keyTextElement = node;
                        }, onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                store.keyTextElement?.blur();
                                activate();
                            }
                        } })),
                m$1(ControlGroup$1.Description, null, "Code")),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "activation__activate-control" },
                    m$1(Button, { class: "activation__activate-control__button", onclick: activate }, "Activate")),
                m$1(ControlGroup$1.Description, null, "Activate the code")),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, null,
                    m$1("div", { class: "activation__error" }, store.errorMessage))));
    }

    function ContextMenus(props) {
        function onContextMenusChange(checked) {
            if (checked) {
                // We have to request permissions in foreground context in response to user action.
                // 'contextMenus' permission is granted automatically without any permission prompts.
                chrome.permissions.request({ permissions: ['contextMenus'] }, (hasPermission) => {
                    if (hasPermission) {
                        props.actions.changeSettings({ enableContextMenus: true });
                    }
                    else {
                        // This branch is never actually taken.
                        // Permission request was declined, we can not use context menus
                        // TODO: toggle back off
                        console.warn('User declined contextMenus permission prompt.');
                    }
                });
            }
            else {
                props.actions.changeSettings({ enableContextMenus: false });
            }
        }
        return isMobile ? null : (m$1(CheckButton, { checked: props.data.settings.enableContextMenus, label: "Use context menus", description: props.data.settings.enableContextMenus ?
                'Context menu integration is enabled' :
                'Context menu integration is disabled', onChange: onContextMenusChange }));
    }

    async function openDevTools() {
        await openExtensionPage('devtools');
    }
    function DevTools() {
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(ResetButton$1, { onClick: openDevTools, class: "advanced__dev-tools-button" },
                    "\uD83D\uDEE0 ",
                    getLocalMessage('open_dev_tools'))),
            m$1(ControlGroup$1.Description, null, "Make a fix for a website")));
    }

    function EnableForProtectedPages(props) {
        function onEnableForProtectedPages(value) {
            props.actions.changeSettings({ enableForProtectedPages: value });
        }
        return (m$1(CheckButton, { checked: props.data.settings.enableForProtectedPages, onChange: onEnableForProtectedPages, label: 'Enable on restricted pages', description: props.data.settings.enableForProtectedPages ?
                'You should enable it in browser flags too' :
                'Disabled for web store and other pages' }));
    }

    function ExportSettings(props) {
        function exportSettings() {
            saveFile('Dark-Reader-Settings.json', JSON.stringify(props.data.settings, null, 4));
        }
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(Button, { onclick: exportSettings, class: "advanced__export-settings-button" }, "Export Settings")),
            m$1(ControlGroup$1.Description, null, "Save settings to a JSON file")));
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
        styleSystemControls: false ,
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

    function ImportSettings(props) {
        const context = getComponentContext();
        function showDialog(caption) {
            context.store.caption = caption;
            context.store.isDialogVisible = true;
            context.refresh();
        }
        function hideDialog() {
            context.store.isDialogVisible = false;
            context.refresh();
        }
        const dialog = context && context.store.isDialogVisible ? (m$1(MessageBox, { caption: context.store.caption, onOK: hideDialog, onCancel: hideDialog, hideCancel: true })) : null;
        function showWarningDialog() {
            context.store.isWarningDialogVisible = true;
            context.refresh();
        }
        function hideWarningDialog() {
            context.store.isWarningDialogVisible = false;
            context.refresh();
        }
        const warningDialog = context.store.isWarningDialogVisible ? (m$1(MessageBox, { caption: "Warning! Your current settings will be overwritten. Click OK to proceed.", onOK: importSettings, onCancel: hideWarningDialog })) : null;
        function importSettings() {
            openFile({ extensions: ['json'] }, (result) => {
                try {
                    const content = JSON.parse(result);
                    const { settings, errors } = validateSettings(content);
                    const count = errors.length;
                    if (count) {
                        console.error('Could not validate imported settings', errors, result, content);
                        showDialog(`The given file has incorrect JSON: ${count > 1 ? `${count} errors, including ${errors[0]}` : errors[0]}`);
                        return;
                    }
                    props.actions.changeSettings(settings);
                    showDialog('Settings imported');
                }
                catch (err) {
                    console.error(err);
                    showDialog('Failed to read file');
                }
            });
        }
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(Button, { onclick: showWarningDialog, class: "advanced__import-settings-button" },
                    "Import Settings",
                    dialog,
                    warningDialog)),
            m$1(ControlGroup$1.Description, null, "Open settings from a JSON file")));
    }

    function ResetSettings(props) {
        const context = getComponentContext();
        function showDialog() {
            context.store.isDialogVisible = true;
            context.refresh();
        }
        function hideDialog() {
            context.store.isDialogVisible = false;
            context.refresh();
        }
        function reset() {
            context.store.isDialogVisible = false;
            props.actions.changeSettings(DEFAULT_SETTINGS);
        }
        const dialog = context.store.isDialogVisible ? (m$1(MessageBox, { caption: "Are you sure you want to remove all your settings? You cannot restore them later", onOK: reset, onCancel: hideDialog })) : null;
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(ResetButton, { onClick: showDialog },
                    "Reset settings",
                    dialog)),
            m$1(ControlGroup$1.Description, null, "Restore settings to defaults")));
    }

    function SyncConfig(props) {
        function syncConfig(syncSitesFixes) {
            props.actions.changeSettings({ syncSitesFixes });
            props.actions.loadConfig({ local: !syncSitesFixes });
        }
        return (m$1(CheckButton, { checked: props.data.settings.syncSitesFixes, label: "Synchronize sites fixes", description: "Load the latest sites fixes from a remote server", onChange: syncConfig }));
    }

    function SyncSettings(props) {
        function onSyncSettingsChange(checked) {
            props.actions.changeSettings({ syncSettings: checked });
        }
        return (m$1(CheckButton, { checked: props.data.settings.syncSettings, label: "Enable settings sync", description: props.data.settings.syncSettings ?
                'Synchronized across devices' :
                'Not synchronized across devices', onChange: onSyncSettingsChange }));
    }

    function AdvancedTab(props) {
        return m$1("div", { class: "settings-tab" },
            m$1(SyncSettings, { ...props }),
            m$1(SyncConfig, { ...props }),
            m$1(EnableForProtectedPages, { ...props }),
            m$1(ContextMenus, { ...props }),
            m$1(ImportSettings, { ...props }),
            m$1(ExportSettings, { ...props }),
            m$1(ResetSettings, { ...props }),
            m$1(DevTools, null));
    }

    function AutomationTab(props) {
        const isSystemAutomation = props.data.settings.automation.mode === AutomationMode.SYSTEM && props.data.settings.automation.enabled;
        const locationSettings = props.data.settings.location;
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
                props.actions.changeSettings({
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
            props.actions.changeSettings({
                location: {
                    ...locationSettings,
                    [type]: num,
                },
            });
        }
        function changeAutomationMode(mode) {
            props.actions.changeSettings({ automation: { ...props.data.settings.automation, ...{ mode, enabled: Boolean(mode) } } });
        }
        function changeAutomationBehavior(behavior) {
            props.actions.changeSettings({ automation: { ...props.data.settings.automation, ...{ behavior } } });
        }
        return m$1("div", { class: "settings-tab" },
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "automation__time-picker-control" },
                    m$1(CheckBox, { checked: props.data.settings.automation.mode === AutomationMode.TIME, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.TIME : AutomationMode.NONE) }),
                    m$1(TimeRangePicker, { startTime: props.data.settings.time.activation, endTime: props.data.settings.time.deactivation, onChange: ([start, end]) => props.actions.changeSettings({ time: { activation: start, deactivation: end } }) })),
                m$1(ControlGroup$1.Description, null, getLocalMessage('set_active_hours'))),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "automation__location-control" },
                    m$1(CheckBox, { checked: props.data.settings.automation.mode === AutomationMode.LOCATION, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.LOCATION : AutomationMode.NONE) }),
                    m$1(TextBox, { class: "automation__location-control__latitude", placeholder: getLocalMessage('latitude'), onchange: (e) => locationChanged(e.target, e.target.value, 'latitude'), oncreate: (node) => node.value = getLocationString(locationSettings.latitude), onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                e.target.blur();
                            }
                        } }),
                    m$1(TextBox, { class: "automation__location-control__longitude", placeholder: getLocalMessage('longitude'), onchange: (e) => locationChanged(e.target, e.target.value, 'longitude'), oncreate: (node) => node.value = getLocationString(locationSettings.longitude), onkeypress: (e) => {
                            if (e.key === 'Enter') {
                                e.target.blur();
                            }
                        } })),
                m$1(ControlGroup$1.Description, null, getLocalMessage('set_location'))),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "automation__system-control" },
                    m$1(CheckBox, { class: "automation__system-control__checkbox", checked: isSystemAutomation, onchange: (e) => changeAutomationMode(e.target.checked ? AutomationMode.SYSTEM : AutomationMode.NONE) }),
                    m$1(Button, { class: {
                            'automation__system-control__button': true,
                            'automation__system-control__button--active': isSystemAutomation,
                        }, onclick: () => {
                            {
                                chrome.runtime.sendMessage({
                                    type: MessageTypeUItoBG.COLOR_SCHEME_CHANGE,
                                    data: { isDark: matchMedia('(prefers-color-scheme: dark)').matches },
                                });
                            }
                            changeAutomationMode(isSystemAutomation ? AutomationMode.NONE : AutomationMode.SYSTEM);
                        } }, getLocalMessage('system_dark_mode'))),
                m$1(ControlGroup$1.Description, null,
                    getLocalMessage('system_dark_mode_description'),
                    !isMatchMediaChangeEventListenerBuggy ? null :
                        [m$1("br", null), getLocalMessage('system_dark_mode_chromium_warning')])),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "automation__behavior" },
                    m$1(DropDown, { onChange: (selected) => changeAutomationBehavior(selected), selected: props.data.settings.automation.behavior, options: [
                            { id: 'OnOff', content: 'Toggle on/off' },
                            { id: 'Scheme', content: 'Toggle dark/light' },
                        ] })),
                m$1(ControlGroup$1.Description, null, "Automation behavior")));
    }

    function DetectDarkTheme(props) {
        function onDetectDarkThemeChange(checked) {
            props.actions.changeSettings({ detectDarkTheme: checked });
        }
        return (m$1(CheckButton, { checked: props.data.settings.detectDarkTheme, label: "Detect dark theme", description: props.data.settings.detectDarkTheme ?
                `Will not override website's dark theme` :
                `Will override website's dark theme`, onChange: onDetectDarkThemeChange }));
    }

    function EnabledByDefault(props) {
        function onEnabledByDefaultChange(checked) {
            props.actions.changeSettings({ enabledByDefault: checked });
        }
        return (m$1(CheckButton, { checked: props.data.settings.enabledByDefault, label: "Enable by default", description: props.data.settings.enabledByDefault ?
                'Enabled on all websites by default' :
                'Disabled on all websites by default', onChange: onEnabledByDefaultChange }));
    }

    function EnableForPDF(props) {
        function onInvertPDFChange(checked) {
            props.actions.changeSettings({ enableForPDF: checked });
        }
        return (m$1(CheckButton, { checked: props.data.settings.enableForPDF, label: "Enable for PDF files", description: props.data.settings.enableForPDF ?
                'Enabled for PDF documents' :
                'Disabled for PDF documents', onChange: onInvertPDFChange }));
    }

    function GeneralTab(props) {
        return m$1("div", { class: "settings-tab" },
            m$1(EnabledByDefault, { ...props }),
            m$1(DetectDarkTheme, { ...props }),
            m$1(EnableForPDF, { ...props }),
            null);
    }

    function HotkeysTab(props) {
        const { data, actions } = props;
        return m$1("div", { class: "settings-tab" },
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, null,
                    m$1(ShortcutLink, { class: "hotkeys__control", commandName: "toggle", shortcuts: data.shortcuts, textTemplate: (hotkey) => (hotkey
                            ? hotkey
                            : getLocalMessage('click_to_set_shortcut')), onSetShortcut: (shortcut) => actions.setShortcut('toggle', shortcut) })),
                m$1(ControlGroup$1.Description, null, "Enable/disable the extension")),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, null,
                    m$1(ShortcutLink, { class: "hotkeys__control", commandName: "addSite", shortcuts: data.shortcuts, textTemplate: (hotkey) => (hotkey
                            ? hotkey
                            : getLocalMessage('click_to_set_shortcut')), onSetShortcut: (shortcut) => actions.setShortcut('addSite', shortcut) })),
                m$1(ControlGroup$1.Description, null, "Toggle the current website")));
    }

    function ClearSiteList(props) {
        const context = getComponentContext();
        const store = context.getStore({ isDialogVisible: false });
        function showDialog() {
            store.isDialogVisible = true;
            context.refresh();
        }
        function hideDialog() {
            store.isDialogVisible = false;
            context.refresh();
        }
        function reset() {
            store.isDialogVisible = false;
            props.actions.changeSettings({ enabledFor: [], disabledFor: [] });
        }
        const dialog = store.isDialogVisible ? (m$1(MessageBox, { caption: "Are you sure you want to remove all your sites from the list? You cannot restore them later", onOK: reset, onCancel: hideDialog })) : null;
        return (m$1(ControlGroup$1, null,
            m$1(ControlGroup$1.Control, null,
                m$1(Button, { onclick: showDialog, class: "clear-site-list-button" },
                    m$1("span", { class: "clear-site-list-button__content" },
                        m$1("span", { class: "clear-site-list-button__icon" },
                            m$1(DeleteIcon, null)),
                        "Clear site list"),
                    dialog)),
            m$1(ControlGroup$1.Description, null, "Remove all sites from the list")));
    }

    function SiteList(props) {
        const context = getComponentContext();
        const store = context.store;
        if (!context.prev) {
            store.indices = new WeakMap();
            store.shouldFocusAtIndex = -1;
            store.wasVisible = false;
        }
        context.onRender((node) => {
            const isVisible = node.clientWidth > 0;
            const { wasVisible } = store;
            store.wasVisible = isVisible;
            if (!wasVisible && isVisible) {
                store.shouldFocusAtIndex = props.siteList.length;
                context.refresh();
            }
        });
        function onTextChange(e) {
            const index = store.indices.get(e.target);
            const values = props.siteList.slice();
            const value = e.target.value.trim();
            if (values.includes(value)) {
                return;
            }
            if (!value) {
                values.splice(index, 1);
                store.shouldFocusAtIndex = index;
            }
            else if (index === values.length) {
                values.push(value);
                store.shouldFocusAtIndex = index + 1;
            }
            else {
                values.splice(index, 1, value);
                store.shouldFocusAtIndex = index + 1;
            }
            props.onChange(values);
        }
        function removeValue(event) {
            const previousSibling = event.target.previousSibling;
            const index = store.indices.get(previousSibling);
            const filtered = props.siteList.slice();
            filtered.splice(index, 1);
            store.shouldFocusAtIndex = index;
            props.onChange(filtered);
        }
        function createTextBox(text, index) {
            const onRender = (node) => {
                store.indices.set(node, index);
                if (store.shouldFocusAtIndex === index) {
                    store.shouldFocusAtIndex = -1;
                    node.focus();
                }
            };
            return (m$1("div", { class: "site-list__item" },
                m$1(TextBox, { class: "site-list__textbox", value: text, onrender: onRender, placeholder: "google.com/maps" }),
                text ? m$1("span", { class: "site-list__item__remove", role: "button", onclick: removeValue }) : null));
        }
        const virtualScroll = m$1(VirtualScroll, { root: (m$1("div", { class: "site-list__v-scroll-root", onchange: onTextChange })), items: props.siteList
                .map((site, index) => createTextBox(site, index))
                .concat(createTextBox('', props.siteList.length)), scrollToIndex: store.shouldFocusAtIndex });
        return (m$1(ControlGroup$1, { class: "site-list-group" },
            m$1(ControlGroup$1.Control, { class: "site-list-group__control" },
                m$1("div", { class: "site-list" }, virtualScroll)),
            m$1(ControlGroup$1.Description, { class: "site-list-group__description" }, "Type in the domain name and press Enter")));
    }

    function SiteListTab(props) {
        const { settings } = props.data;
        const { enabledByDefault } = settings;
        function onSiteListChange(sites) {
            const changes = enabledByDefault
                ? { disabledFor: sites }
                : { enabledFor: sites };
            props.actions.changeSettings(changes);
        }
        const label = enabledByDefault ?
            'Disable on these websites' :
            'Enable on these websites';
        const sites = enabledByDefault
            ? settings.disabledFor
            : settings.enabledFor;
        return m$1("div", { class: "settings-tab site-list-tab" },
            m$1("label", { class: "site-list-tab__label" }, label),
            m$1(SiteList, { siteList: sites, onChange: onSiteListChange }),
            m$1(ClearSiteList, { ...props }));
    }

    function TabPanel(props, ...children) {
        const { activeTabId } = props;
        function createTabButton(tabSpec) {
            const { id, label, icon, iconClass = '' } = tabSpec.props;
            function onClick() {
                props.onTabChange(id);
            }
            return m$1(Button, { class: {
                    'settings-tab-panel__button': true,
                    'settings-tab-panel__button--active': activeTabId === id,
                }, onclick: tabSpec.props.onClick ?? onClick },
                m$1("span", { class: {
                        'settings-tab-panel__button__icon': true,
                        [iconClass]: Boolean(iconClass),
                    } }, icon),
                label);
        }
        return (m$1("div", { class: { 'settings-tab-panel': true, 'settings-tab-panel--vertical': props.isVertical } },
            m$1("div", { class: "settings-tab-panel__buttons" }, ...children.map(createTabButton)),
            m$1("div", { class: "settings-tab-panel__tabs" }, ...children.map((child) => {
                const { id } = child.props;
                const spec = {
                    ...child,
                    props: {
                        ...child.props,
                        isActive: id === activeTabId,
                    },
                };
                return spec;
            }))));
    }
    function Tab(props, ...children) {
        return (m$1("div", { class: {
                'settings-tab-panel__tab': true,
                'settings-tab-panel__tab--active': props.isActive,
            } }, props.isActive ? children : null));
    }
    var TabPanel$1 = Object.assign(TabPanel, { Tab });

    function Body(props) {
        const context = getComponentContext();
        const store = context.getStore({ activeTabId: 'general' });
        function onSettingsTabChange(tabId) {
            store.activeTabId = tabId;
            context.refresh();
        }
        const now = new Date();
        const autoIcon = m$1(WatchIcon, { hours: now.getHours(), minutes: now.getMinutes(), color: "currentColor" });
        return (m$1("body", null,
            m$1("header", null,
                m$1("img", { id: "logo", src: "../assets/images/darkreader-type.svg", alt: "Darkyy" }),
                m$1("h1", { id: "title" }, "Settings")),
            m$1(TabPanel$1, { activeTabId: store.activeTabId, onTabChange: onSettingsTabChange },
                m$1(TabPanel$1.Tab, { id: "general", label: "General", icon: m$1(SettingsIcon, null), iconClass: "settings-icon-general" },
                    m$1(GeneralTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "site-list", label: "Site List", icon: m$1(ListIcon, null), iconClass: "settings-icon-list" },
                    m$1(SiteListTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "automation", label: "Automation", icon: autoIcon, iconClass: "settings-icon-auto" },
                    m$1(AutomationTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "hotkeys", label: "Hotkeys", icon: m$1(KeyboardIcon, null), iconClass: "settings-icon-hotkeys" },
                    m$1(HotkeysTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "activation", label: "Activation", icon: m$1(KeyIcon, null), iconClass: "settings-icon-activation" },
                    m$1(ActivationTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "advanced", label: "Advanced", icon: m$1(AdvancedIcon, null), iconClass: "settings-icon-advanced" },
                    m$1(AdvancedTab, { ...props })),
                m$1(TabPanel$1.Tab, { id: "about", label: "About", icon: m$1(HelpIcon, null), iconClass: "settings-icon-about" },
                    m$1(AboutTab, { ...props }))),
            m$1(Overlay$1, null)));
    }

    function renderBody(data, actions) {
        sync(document.body, m$1(Body, { data: data, actions: actions }));
    }
    async function start() {
        const connector = new Connector();
        window.addEventListener('unload', () => connector.disconnect(), { passive: true });
        const data = await connector.getData();
        renderBody(data, connector);
        connector.subscribeToChanges(async (newData) => {
            renderBody(newData, connector);
        });
    }
    document.documentElement.classList.toggle('mobile', isMobile);
    document.documentElement.classList.toggle('firefox', isFirefox);
    start();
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
    {
        // See getExtensionPageTabMV3() for explanation of what it is
        chrome.runtime.onMessage.addListener((message, _, sendResponse) => {
            if (message === 'getExtensionPageTabMV3_ping') {
                sendResponse('getExtensionPageTabMV3_pong');
            }
        });
    }

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9idXR0b24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NoZWNrYm94L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb250cm9sLWdyb3VwL2NvbnRyb2wtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NoZWNrLWJ1dHRvbi9jaGVjay1idXR0b24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgtZXZhbC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9tZWRpYS1xdWVyeS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90ZXh0LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2NvbG9yLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHRib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2hzYi1waWNrZXIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbG9yLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvZHJvcGRvd24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL292ZXJsYXkvaW5kZXgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbWVzc2FnZS1ib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL25hdi1idXR0b24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3Jlc2V0LWJ1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdmlydHVhbC1zY3JvbGwvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3Nob3J0Y3V0L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90aW1lLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RpbWUtcmFuZ2UtcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9sb2NhbGVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2FkdmFuY2VkLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2RlbGV0ZS1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9oZWxwLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2tleS1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9rZXlib2FyZC1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9saXN0LWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL3NldHRpbmdzLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL3dhdGNoLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvYWJvdXQvdmVyc2lvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hYm91dC9hYm91dC10YWIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvYWN0aXZhdGlvbi9hY3RpdmF0aW9uLXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9jb250ZXh0LW1lbnVzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2RldnRvb2xzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2VuYWJsZS1mb3ItcHJvdGVjdGVkLXBhZ2VzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2V4cG9ydC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2F1dG9tYXRpb24udHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZGVmYXVsdHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdmFsaWRhdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2ltcG9ydC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9yZXNldC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9zeW5jLWNvbmZpZy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9zeW5jLXNldHRpbmdzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2FkdmFuY2VkLXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hdXRvbWF0aW9uL2F1dG9tYXRpb24tdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2dlbmVyYWwvZGV0ZWN0LWRhcmstdGhlbWUudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvZ2VuZXJhbC9lbmFibGVkLWJ5LWRlZmF1bHQudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvZ2VuZXJhbC9lbmFibGVkLWZvci1wZGYudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvZ2VuZXJhbC9nZW5lcmFsLXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9ob3RrZXlzL2hvdGtleXMtdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL3NpdGUtbGlzdC9jbGVhci1zaXRlLWxpc3QudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvc2l0ZS1saXN0L3NpdGUtbGlzdC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9zaXRlLWxpc3Qvc2l0ZS1saXN0LXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy90YWItcGFuZWwvdGFiLXBhbmVsLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2JvZHkvYm9keS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9pbmRleC50c3giXSwic291cmNlc0NvbnRlbnQiOlsiLyogbWFsZXZpY0AwLjIwLjIgLSBBdWcgMTAsIDIwMjQgKi9cbmZ1bmN0aW9uIG0odGFnT3JDb21wb25lbnQsIHByb3BzLCAuLi5jaGlsZHJlbikge1xuICAgIHByb3BzID0gcHJvcHMgfHwge307XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgY29uc3QgdGFnID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IHRhZywgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29uc3QgY29tcG9uZW50ID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IGNvbXBvbmVudCwgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5zdXBwb3J0ZWQgc3BlYyB0eXBlJyk7XG59XG5cbmV4cG9ydCB7IG0gfTtcbiIsIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5mdW5jdGlvbiBjcmVhdGVQbHVnaW5zU3RvcmUoKSB7XG4gICAgY29uc3QgcGx1Z2lucyA9IFtdO1xuICAgIHJldHVybiB7XG4gICAgICAgIGFkZChwbHVnaW4pIHtcbiAgICAgICAgICAgIHBsdWdpbnMucHVzaChwbHVnaW4pO1xuICAgICAgICAgICAgcmV0dXJuIHRoaXM7XG4gICAgICAgIH0sXG4gICAgICAgIGFwcGx5KHByb3BzKSB7XG4gICAgICAgICAgICBsZXQgcmVzdWx0O1xuICAgICAgICAgICAgbGV0IHBsdWdpbjtcbiAgICAgICAgICAgIGNvbnN0IHVzZWRQbHVnaW5zID0gbmV3IFNldCgpO1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBwbHVnaW4gPSBwbHVnaW5zW2ldO1xuICAgICAgICAgICAgICAgIGlmICh1c2VkUGx1Z2lucy5oYXMocGx1Z2luKSkge1xuICAgICAgICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gcGx1Z2luKHByb3BzKTtcbiAgICAgICAgICAgICAgICBpZiAocmVzdWx0ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgdXNlZFBsdWdpbnMuYWRkKHBsdWdpbik7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfSxcbiAgICAgICAgZGVsZXRlKHBsdWdpbikge1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBpZiAocGx1Z2luc1tpXSA9PT0gcGx1Z2luKSB7XG4gICAgICAgICAgICAgICAgICAgIHBsdWdpbnMuc3BsaWNlKGksIDEpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gdGhpcztcbiAgICAgICAgfSxcbiAgICAgICAgZW1wdHkoKSB7XG4gICAgICAgICAgICByZXR1cm4gcGx1Z2lucy5sZW5ndGggPT09IDA7XG4gICAgICAgIH0sXG4gICAgfTtcbn1cbmZ1bmN0aW9uIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCBpdGVyYXRvcikge1xuICAgIHBhaXJzXG4gICAgICAgIC5maWx0ZXIoKFtrZXldKSA9PiB0eXBlW2tleV0pXG4gICAgICAgIC5mb3JFYWNoKChba2V5LCBwbHVnaW5zXSkgPT4ge1xuICAgICAgICByZXR1cm4gdHlwZVtrZXldLmZvckVhY2goKHBsdWdpbikgPT4gaXRlcmF0b3IocGx1Z2lucywgcGx1Z2luKSk7XG4gICAgfSk7XG59XG5mdW5jdGlvbiBhZGRDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzKSB7XG4gICAgaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIChwbHVnaW5zLCBwbHVnaW4pID0+IHBsdWdpbnMuYWRkKHBsdWdpbikpO1xufVxuZnVuY3Rpb24gZGVsZXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycykge1xuICAgIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCAocGx1Z2lucywgcGx1Z2luKSA9PiBwbHVnaW5zLmRlbGV0ZShwbHVnaW4pKTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVBsdWdpbnNBUEkoa2V5KSB7XG4gICAgY29uc3QgYXBpID0ge1xuICAgICAgICBhZGQodHlwZSwgcGx1Z2luKSB7XG4gICAgICAgICAgICBpZiAoIXR5cGVba2V5XSkge1xuICAgICAgICAgICAgICAgIHR5cGVba2V5XSA9IFtdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdHlwZVtrZXldLnB1c2gocGx1Z2luKTtcbiAgICAgICAgICAgIHJldHVybiBhcGk7XG4gICAgICAgIH0sXG4gICAgfTtcbiAgICByZXR1cm4gYXBpO1xufVxuXG5jb25zdCBYSFRNTF9OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sJztcbmNvbnN0IFNWR19OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc7XG5cbmNvbnN0IFBMVUdJTlNfQ1JFQVRFX0VMRU1FTlQgPSBTeW1ib2woKTtcbmNvbnN0IHBsdWdpbnNDcmVhdGVFbGVtZW50ID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBjcmVhdGVFbGVtZW50KHNwZWMsIHBhcmVudCkge1xuICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNDcmVhdGVFbGVtZW50LmFwcGx5KHsgc3BlYywgcGFyZW50IH0pO1xuICAgIGlmIChyZXN1bHQpIHtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gc3BlYy50eXBlO1xuICAgIGlmICh0YWcgPT09ICdzdmcnKSB7XG4gICAgICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHX05TLCAnc3ZnJyk7XG4gICAgfVxuICAgIGNvbnN0IG5hbWVzcGFjZSA9IHBhcmVudC5uYW1lc3BhY2VVUkk7XG4gICAgaWYgKG5hbWVzcGFjZSA9PT0gWEhUTUxfTlMgfHwgbmFtZXNwYWNlID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQodGFnKTtcbiAgICB9XG4gICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhuYW1lc3BhY2UsIHRhZyk7XG59XG5cbmZ1bmN0aW9uIGNsYXNzZXMoLi4uYXJncykge1xuICAgIGNvbnN0IGNsYXNzZXMgPSBbXTtcbiAgICBjb25zdCBwcm9jZXNzID0gKGMpID0+IHtcbiAgICAgICAgaWYgKCFjKVxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICBpZiAodHlwZW9mIGMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goYyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoQXJyYXkuaXNBcnJheShjKSkge1xuICAgICAgICAgICAgYy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHR5cGVvZiBjID09PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKC4uLk9iamVjdC5rZXlzKGMpLmZpbHRlcigoa2V5KSA9PiBCb29sZWFuKGNba2V5XSkpKTtcbiAgICAgICAgfVxuICAgIH07XG4gICAgYXJncy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgIHJldHVybiBjbGFzc2VzLmpvaW4oJyAnKTtcbn1cbmZ1bmN0aW9uIHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSB7XG4gICAgaWYgKCR2YWx1ZSAhPSBudWxsICYmICR2YWx1ZSAhPT0gJycpIHtcbiAgICAgICAgbGV0IHZhbHVlID0gU3RyaW5nKCR2YWx1ZSk7XG4gICAgICAgIGxldCBpbXBvcnRhbnQgPSAnJztcbiAgICAgICAgaWYgKHZhbHVlLmVuZHNXaXRoKCchaW1wb3J0YW50JykpIHtcbiAgICAgICAgICAgIHZhbHVlID0gdmFsdWUuc3Vic3RyaW5nKDAsIHZhbHVlLmxlbmd0aCAtIDEwKTtcbiAgICAgICAgICAgIGltcG9ydGFudCA9ICdpbXBvcnRhbnQnO1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQuc3R5bGUuc2V0UHJvcGVydHkocHJvcCwgdmFsdWUsIGltcG9ydGFudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBlbGVtZW50LnN0eWxlLnJlbW92ZVByb3BlcnR5KHByb3ApO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gaXNPYmplY3QodmFsdWUpIHtcbiAgICByZXR1cm4gdmFsdWUgIT0gbnVsbCAmJiB0eXBlb2YgdmFsdWUgPT09ICdvYmplY3QnO1xufVxuXG5jb25zdCBldmVudExpc3RlbmVycyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiBhZGRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGxldCBsaXN0ZW5lcnM7XG4gICAgaWYgKGV2ZW50TGlzdGVuZXJzLmhhcyhlbGVtZW50KSkge1xuICAgICAgICBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBsaXN0ZW5lcnMgPSBuZXcgTWFwKCk7XG4gICAgICAgIGV2ZW50TGlzdGVuZXJzLnNldChlbGVtZW50LCBsaXN0ZW5lcnMpO1xuICAgIH1cbiAgICBpZiAobGlzdGVuZXJzLmdldChldmVudCkgIT09IGxpc3RlbmVyKSB7XG4gICAgICAgIGlmIChsaXN0ZW5lcnMuaGFzKGV2ZW50KSkge1xuICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxlbWVudC5hZGRFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgICAgIGxpc3RlbmVycy5zZXQoZXZlbnQsIGxpc3RlbmVyKTtcbiAgICB9XG59XG5mdW5jdGlvbiByZW1vdmVFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50KSB7XG4gICAgaWYgKCFldmVudExpc3RlbmVycy5oYXMoZWxlbWVudCkpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgbGlzdGVuZXJzLmRlbGV0ZShldmVudCk7XG59XG5cbmZ1bmN0aW9uIHNldENsYXNzT2JqZWN0KGVsZW1lbnQsIGNsYXNzT2JqKSB7XG4gICAgY29uc3QgY2xzID0gQXJyYXkuaXNBcnJheShjbGFzc09iailcbiAgICAgICAgPyBjbGFzc2VzKC4uLmNsYXNzT2JqKVxuICAgICAgICA6IGNsYXNzZXMoY2xhc3NPYmopO1xuICAgIGlmIChjbHMpIHtcbiAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgY2xzKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdjbGFzcycpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIG1lcmdlVmFsdWVzKG9iaiwgb2xkKSB7XG4gICAgY29uc3QgdmFsdWVzID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG5ld1Byb3BzID0gbmV3IFNldChPYmplY3Qua2V5cyhvYmopKTtcbiAgICBjb25zdCBvbGRQcm9wcyA9IE9iamVjdC5rZXlzKG9sZCk7XG4gICAgb2xkUHJvcHNcbiAgICAgICAgLmZpbHRlcigocHJvcCkgPT4gIW5ld1Byb3BzLmhhcyhwcm9wKSlcbiAgICAgICAgLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgbnVsbCkpO1xuICAgIG5ld1Byb3BzLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgb2JqW3Byb3BdKSk7XG4gICAgcmV0dXJuIHZhbHVlcztcbn1cbmZ1bmN0aW9uIHNldFN0eWxlT2JqZWN0KGVsZW1lbnQsIHN0eWxlT2JqLCBwcmV2KSB7XG4gICAgbGV0IHByZXZPYmo7XG4gICAgaWYgKGlzT2JqZWN0KHByZXYpKSB7XG4gICAgICAgIHByZXZPYmogPSBwcmV2O1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcHJldk9iaiA9IHt9O1xuICAgICAgICBlbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgnc3R5bGUnKTtcbiAgICB9XG4gICAgY29uc3QgZGVjbGFyYXRpb25zID0gbWVyZ2VWYWx1ZXMoc3R5bGVPYmosIHByZXZPYmopO1xuICAgIGRlY2xhcmF0aW9ucy5mb3JFYWNoKCgkdmFsdWUsIHByb3ApID0+IHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSk7XG59XG5mdW5jdGlvbiBzZXRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGlmICh0eXBlb2YgbGlzdGVuZXIgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgYWRkRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgbGlzdGVuZXIpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcmVtb3ZlRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCk7XG4gICAgfVxufVxuY29uc3Qgc3BlY2lhbEF0dHJzID0gbmV3IFNldChbXG4gICAgJ2tleScsXG4gICAgJ29uY3JlYXRlJyxcbiAgICAnb251cGRhdGUnLFxuICAgICdvbnJlbmRlcicsXG4gICAgJ29ucmVtb3ZlJyxcbl0pO1xuY29uc3QgUExVR0lOU19TRVRfQVRUUklCVVRFID0gU3ltYm9sKCk7XG5jb25zdCBwbHVnaW5zU2V0QXR0cmlidXRlID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBnZXRQcm9wZXJ0eVZhbHVlKG9iaiwgcHJvcCkge1xuICAgIHJldHVybiBvYmogJiYgb2JqLmhhc093blByb3BlcnR5KHByb3ApID8gb2JqW3Byb3BdIDogbnVsbDtcbn1cbmZ1bmN0aW9uIHN5bmNBdHRycyhlbGVtZW50LCBhdHRycywgcHJldikge1xuICAgIGNvbnN0IHZhbHVlcyA9IG1lcmdlVmFsdWVzKGF0dHJzLCBwcmV2IHx8IHt9KTtcbiAgICB2YWx1ZXMuZm9yRWFjaCgodmFsdWUsIGF0dHIpID0+IHtcbiAgICAgICAgaWYgKCFwbHVnaW5zU2V0QXR0cmlidXRlLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNTZXRBdHRyaWJ1dGUuYXBwbHkoe1xuICAgICAgICAgICAgICAgIGVsZW1lbnQsXG4gICAgICAgICAgICAgICAgYXR0cixcbiAgICAgICAgICAgICAgICB2YWx1ZSxcbiAgICAgICAgICAgICAgICBnZXQgcHJldigpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGdldFByb3BlcnR5VmFsdWUocHJldiwgYXR0cik7XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgaWYgKHJlc3VsdCAhPSBudWxsKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChhdHRyID09PSAnY2xhc3MnICYmIGlzT2JqZWN0KHZhbHVlKSkge1xuICAgICAgICAgICAgc2V0Q2xhc3NPYmplY3QoZWxlbWVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKGF0dHIgPT09ICdzdHlsZScgJiYgaXNPYmplY3QodmFsdWUpKSB7XG4gICAgICAgICAgICBjb25zdCBwcmV2VmFsdWUgPSBnZXRQcm9wZXJ0eVZhbHVlKHByZXYsIGF0dHIpO1xuICAgICAgICAgICAgc2V0U3R5bGVPYmplY3QoZWxlbWVudCwgdmFsdWUsIHByZXZWYWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoYXR0ci5zdGFydHNXaXRoKCdvbicpKSB7XG4gICAgICAgICAgICBjb25zdCBldmVudCA9IGF0dHIuc3Vic3RyaW5nKDIpO1xuICAgICAgICAgICAgc2V0RXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHNwZWNpYWxBdHRycy5oYXMoYXR0cikpIDtcbiAgICAgICAgZWxzZSBpZiAodmFsdWUgPT0gbnVsbCB8fCB2YWx1ZSA9PT0gZmFsc2UpIHtcbiAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKGF0dHIpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoYXR0ciwgdmFsdWUgPT09IHRydWUgPyAnJyA6IFN0cmluZyh2YWx1ZSkpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG5cbmNsYXNzIExpbmtlZExpc3Qge1xuICAgIGNvbnN0cnVjdG9yKC4uLml0ZW1zKSB7XG4gICAgICAgIHRoaXMubmV4dHMgPSBuZXcgV2Vha01hcCgpO1xuICAgICAgICB0aGlzLnByZXZzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgdGhpcy5maXJzdCA9IG51bGw7XG4gICAgICAgIHRoaXMubGFzdCA9IG51bGw7XG4gICAgICAgIGl0ZW1zLmZvckVhY2goKGl0ZW0pID0+IHRoaXMucHVzaChpdGVtKSk7XG4gICAgfVxuICAgIGVtcHR5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5maXJzdCA9PSBudWxsO1xuICAgIH1cbiAgICBwdXNoKGl0ZW0pIHtcbiAgICAgICAgaWYgKHRoaXMuZW1wdHkoKSkge1xuICAgICAgICAgICAgdGhpcy5maXJzdCA9IGl0ZW07XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5uZXh0cy5zZXQodGhpcy5sYXN0LCBpdGVtKTtcbiAgICAgICAgICAgIHRoaXMucHJldnMuc2V0KGl0ZW0sIHRoaXMubGFzdCk7XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgfVxuICAgIGluc2VydEJlZm9yZShuZXdJdGVtLCByZWZJdGVtKSB7XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLmJlZm9yZShyZWZJdGVtKTtcbiAgICAgICAgdGhpcy5wcmV2cy5zZXQobmV3SXRlbSwgcHJldik7XG4gICAgICAgIHRoaXMubmV4dHMuc2V0KG5ld0l0ZW0sIHJlZkl0ZW0pO1xuICAgICAgICB0aGlzLnByZXZzLnNldChyZWZJdGVtLCBuZXdJdGVtKTtcbiAgICAgICAgcHJldiAmJiB0aGlzLm5leHRzLnNldChwcmV2LCBuZXdJdGVtKTtcbiAgICAgICAgcmVmSXRlbSA9PT0gdGhpcy5maXJzdCAmJiAodGhpcy5maXJzdCA9IG5ld0l0ZW0pO1xuICAgIH1cbiAgICBkZWxldGUoaXRlbSkge1xuICAgICAgICBjb25zdCBwcmV2ID0gdGhpcy5iZWZvcmUoaXRlbSk7XG4gICAgICAgIGNvbnN0IG5leHQgPSB0aGlzLmFmdGVyKGl0ZW0pO1xuICAgICAgICBwcmV2ICYmIHRoaXMubmV4dHMuc2V0KHByZXYsIG5leHQpO1xuICAgICAgICBuZXh0ICYmIHRoaXMucHJldnMuc2V0KG5leHQsIHByZXYpO1xuICAgICAgICBpdGVtID09PSB0aGlzLmZpcnN0ICYmICh0aGlzLmZpcnN0ID0gbmV4dCk7XG4gICAgICAgIGl0ZW0gPT09IHRoaXMubGFzdCAmJiAodGhpcy5sYXN0ID0gcHJldik7XG4gICAgfVxuICAgIGJlZm9yZShpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZXZzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBhZnRlcihpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLm5leHRzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBsb29wKGl0ZXJhdG9yKSB7XG4gICAgICAgIGlmICh0aGlzLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBsZXQgY3VycmVudCA9IHRoaXMuZmlyc3Q7XG4gICAgICAgIGRvIHtcbiAgICAgICAgICAgIGlmIChpdGVyYXRvcihjdXJyZW50KSkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9IHdoaWxlICgoY3VycmVudCA9IHRoaXMuYWZ0ZXIoY3VycmVudCkpKTtcbiAgICB9XG4gICAgY29weSgpIHtcbiAgICAgICAgY29uc3QgbGlzdCA9IG5ldyBMaW5rZWRMaXN0KCk7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgbGlzdC5wdXNoKGl0ZW0pO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIGxpc3Q7XG4gICAgfVxuICAgIGZvckVhY2goaXRlcmF0b3IpIHtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBpdGVyYXRvcihpdGVtKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZpbmQoaXRlcmF0b3IpIHtcbiAgICAgICAgbGV0IHJlc3VsdCA9IG51bGw7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgaWYgKGl0ZXJhdG9yKGl0ZW0pKSB7XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gaXRlbTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIG1hcChpdGVyYXRvcikge1xuICAgICAgICBjb25zdCByZXN1bHRzID0gW107XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgcmVzdWx0cy5wdXNoKGl0ZXJhdG9yKGl0ZW0pKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHRzO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gbWF0Y2hDaGlsZHJlbih2bm9kZSwgb2xkKSB7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW4gPSBvbGQuY2hpbGRyZW4oKTtcbiAgICBjb25zdCBvbGRDaGlsZHJlbkJ5S2V5ID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG9sZENoaWxkcmVuV2l0aG91dEtleSA9IFtdO1xuICAgIG9sZENoaWxkcmVuLmZvckVhY2goKHYpID0+IHtcbiAgICAgICAgY29uc3Qga2V5ID0gdi5rZXkoKTtcbiAgICAgICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgICAgICBvbGRDaGlsZHJlbldpdGhvdXRLZXkucHVzaCh2KTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIG9sZENoaWxkcmVuQnlLZXkuc2V0KGtleSwgdik7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICBjb25zdCBjaGlsZHJlbiA9IHZub2RlLmNoaWxkcmVuKCk7XG4gICAgY29uc3QgbWF0Y2hlcyA9IFtdO1xuICAgIGNvbnN0IHVubWF0Y2hlZCA9IG5ldyBTZXQob2xkQ2hpbGRyZW4pO1xuICAgIGNvbnN0IGtleXMgPSBuZXcgU2V0KCk7XG4gICAgY2hpbGRyZW4uZm9yRWFjaCgodikgPT4ge1xuICAgICAgICBsZXQgbWF0Y2ggPSBudWxsO1xuICAgICAgICBsZXQgZ3Vlc3MgPSBudWxsO1xuICAgICAgICBjb25zdCBrZXkgPSB2LmtleSgpO1xuICAgICAgICBpZiAoa2V5ICE9IG51bGwpIHtcbiAgICAgICAgICAgIGlmIChrZXlzLmhhcyhrZXkpKSB7XG4gICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdEdXBsaWNhdGUga2V5Jyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBrZXlzLmFkZChrZXkpO1xuICAgICAgICAgICAgaWYgKG9sZENoaWxkcmVuQnlLZXkuaGFzKGtleSkpIHtcbiAgICAgICAgICAgICAgICBndWVzcyA9IG9sZENoaWxkcmVuQnlLZXkuZ2V0KGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAob2xkQ2hpbGRyZW5XaXRob3V0S2V5Lmxlbmd0aCA+IDApIHtcbiAgICAgICAgICAgIGd1ZXNzID0gb2xkQ2hpbGRyZW5XaXRob3V0S2V5LnNoaWZ0KCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHYubWF0Y2hlcyhndWVzcykpIHtcbiAgICAgICAgICAgIG1hdGNoID0gZ3Vlc3M7XG4gICAgICAgIH1cbiAgICAgICAgbWF0Y2hlcy5wdXNoKFt2LCBtYXRjaF0pO1xuICAgICAgICBpZiAobWF0Y2gpIHtcbiAgICAgICAgICAgIHVubWF0Y2hlZC5kZWxldGUobWF0Y2gpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIHsgbWF0Y2hlcywgdW5tYXRjaGVkIH07XG59XG5cbmZ1bmN0aW9uIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSkge1xuICAgIGNvbnN0IGRpZE1hdGNoID0gdm5vZGUgJiYgb2xkICYmIHZub2RlLm1hdGNoZXMob2xkKTtcbiAgICBpZiAoZGlkTWF0Y2ggJiYgdm5vZGUucGFyZW50KCkgPT09IG9sZC5wYXJlbnQoKSkge1xuICAgICAgICB2ZG9tLnJlcGxhY2VWTm9kZShvbGQsIHZub2RlKTtcbiAgICB9XG4gICAgZWxzZSBpZiAodm5vZGUpIHtcbiAgICAgICAgdmRvbS5hZGRWTm9kZSh2bm9kZSk7XG4gICAgfVxuICAgIGNvbnN0IGNvbnRleHQgPSB2ZG9tLmdldFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgY29uc3Qgb2xkQ29udGV4dCA9IHZkb20uZ2V0Vk5vZGVDb250ZXh0KG9sZCk7XG4gICAgaWYgKG9sZCAmJiAhZGlkTWF0Y2gpIHtcbiAgICAgICAgb2xkLmRldGFjaChvbGRDb250ZXh0KTtcbiAgICAgICAgb2xkLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZShudWxsLCB2LCB2ZG9tKSk7XG4gICAgICAgIG9sZC5kZXRhY2hlZChvbGRDb250ZXh0KTtcbiAgICB9XG4gICAgaWYgKHZub2RlICYmICFkaWRNYXRjaCkge1xuICAgICAgICB2bm9kZS5hdHRhY2goY29udGV4dCk7XG4gICAgICAgIHZub2RlLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZSh2LCBudWxsLCB2ZG9tKSk7XG4gICAgICAgIHZub2RlLmF0dGFjaGVkKGNvbnRleHQpO1xuICAgIH1cbiAgICBpZiAoZGlkTWF0Y2gpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gdm5vZGUudXBkYXRlKG9sZCwgY29udGV4dCk7XG4gICAgICAgIGlmIChyZXN1bHQgIT09IHZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIGNvbnN0IHsgbWF0Y2hlcywgdW5tYXRjaGVkIH0gPSBtYXRjaENoaWxkcmVuKHZub2RlLCBvbGQpO1xuICAgICAgICAgICAgdW5tYXRjaGVkLmZvckVhY2goKHYpID0+IGV4ZWN1dGUobnVsbCwgdiwgdmRvbSkpO1xuICAgICAgICAgICAgbWF0Y2hlcy5mb3JFYWNoKChbdiwgb10pID0+IGV4ZWN1dGUodiwgbywgdmRvbSkpO1xuICAgICAgICAgICAgdm5vZGUudXBkYXRlZChjb250ZXh0KTtcbiAgICAgICAgfVxuICAgIH1cbn1cblxuZnVuY3Rpb24gbSh0YWdPckNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKSB7XG4gICAgcHJvcHMgPSBwcm9wcyB8fCB7fTtcbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgICBjb25zdCB0YWcgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogdGFnLCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb25zdCBjb21wb25lbnQgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogY29tcG9uZW50LCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbnN1cHBvcnRlZCBzcGVjIHR5cGUnKTtcbn1cbmZ1bmN0aW9uIGlzU3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzT2JqZWN0KHgpICYmIHgudHlwZSAhPSBudWxsICYmIHgubm9kZVR5cGUgPT0gbnVsbDtcbn1cbmZ1bmN0aW9uIGlzTm9kZVNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ3N0cmluZyc7XG59XG5mdW5jdGlvbiBpc0NvbXBvbmVudFNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ2Z1bmN0aW9uJztcbn1cblxuY2xhc3MgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihwYXJlbnQpIHtcbiAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHBhcmVudDtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcGFyZW50KHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZSkge1xuICAgICAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHZub2RlO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0aGlzLnBhcmVudFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkgeyB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZShvbGQsIGNvbnRleHQpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIGRldGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkgeyB9XG59XG5mdW5jdGlvbiBub2RlTWF0Y2hlc1NwZWMobm9kZSwgc3BlYykge1xuICAgIHJldHVybiAobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQgJiZcbiAgICAgICAgKChub2RlLm5hbWVzcGFjZVVSSSA9PT0gWEhUTUxfTlMgJiZcbiAgICAgICAgICAgIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKCkpIHx8XG4gICAgICAgICAgICAobm9kZS5uYW1lc3BhY2VVUkkgIT09IFhIVE1MX05TICYmIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lKSkpO1xufVxuY29uc3QgcmVmaW5lZEVsZW1lbnRzID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIHZkb20pIHtcbiAgICBsZXQgcmVmaW5lZDtcbiAgICBpZiAocmVmaW5lZEVsZW1lbnRzLmhhcyh2ZG9tKSkge1xuICAgICAgICByZWZpbmVkID0gcmVmaW5lZEVsZW1lbnRzLmdldCh2ZG9tKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHJlZmluZWQgPSBuZXcgV2Vha1NldCgpO1xuICAgICAgICByZWZpbmVkRWxlbWVudHMuc2V0KHZkb20sIHJlZmluZWQpO1xuICAgIH1cbiAgICByZWZpbmVkLmFkZChlbGVtZW50KTtcbn1cbmZ1bmN0aW9uIGlzRWxlbWVudFJlZmluZWQoZWxlbWVudCwgdmRvbSkge1xuICAgIHJldHVybiByZWZpbmVkRWxlbWVudHMuaGFzKHZkb20pICYmIHJlZmluZWRFbGVtZW50cy5nZXQodmRvbSkuaGFzKGVsZW1lbnQpO1xufVxuY2xhc3MgRWxlbWVudFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihzcGVjLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5zcGVjID0gc3BlYztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgRWxlbWVudFZOb2RlICYmIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdFbGVtZW50KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gY29udGV4dC5wYXJlbnQ7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gY29udGV4dC5ub2RlO1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgaWYgKG5vZGVNYXRjaGVzU3BlYyhleGlzdGluZywgdGhpcy5zcGVjKSkge1xuICAgICAgICAgICAgZWxlbWVudCA9IGV4aXN0aW5nO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKCFpc0VsZW1lbnRSZWZpbmVkKHBhcmVudCwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKHBhcmVudCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHNpYmxpbmcgPSBjb250ZXh0LnNpYmxpbmc7XG4gICAgICAgICAgICBjb25zdCBndWVzcyA9IHNpYmxpbmdcbiAgICAgICAgICAgICAgICA/IHNpYmxpbmcubmV4dEVsZW1lbnRTaWJsaW5nXG4gICAgICAgICAgICAgICAgOiBwYXJlbnQuZmlyc3RFbGVtZW50Q2hpbGQ7XG4gICAgICAgICAgICBpZiAoZ3Vlc3MgJiYgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykpIHtcbiAgICAgICAgICAgICAgICBpZiAobm9kZU1hdGNoZXNTcGVjKGd1ZXNzLCB0aGlzLnNwZWMpKSB7XG4gICAgICAgICAgICAgICAgICAgIGVsZW1lbnQgPSBndWVzcztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudC5yZW1vdmVDaGlsZChndWVzcyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiBlbGVtZW50O1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmdldEV4aXN0aW5nRWxlbWVudChjb250ZXh0KTtcbiAgICAgICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gZXhpc3Rpbmc7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gY3JlYXRlRWxlbWVudCh0aGlzLnNwZWMsIGNvbnRleHQucGFyZW50KTtcbiAgICAgICAgICAgIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIGNvbnRleHQudmRvbSk7XG4gICAgICAgIH1cbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgbnVsbCk7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCB0aGlzLnNwZWMuY2hpbGRyZW4sIHRoaXMsIGZhbHNlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICBjb25zdCBlbGVtZW50ID0gcHJldkNvbnRleHQubm9kZTtcbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgcHJldi5zcGVjLnByb3BzKTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIHRoaXMuc3BlYy5jaGlsZHJlbiwgdGhpcywgZmFsc2UpO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb25jcmVhdGUsIG9ucmVuZGVyIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbmNyZWF0ZSkge1xuICAgICAgICAgICAgb25jcmVhdGUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAob25yZW5kZXIpIHtcbiAgICAgICAgICAgIG9ucmVuZGVyKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9ucmVtb3ZlIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbnJlbW92ZSkge1xuICAgICAgICAgICAgb25yZW1vdmUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbnVwZGF0ZSwgb25yZW5kZXIgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9udXBkYXRlKSB7XG4gICAgICAgICAgICBvbnVwZGF0ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvbnJlbmRlcikge1xuICAgICAgICAgICAgb25yZW5kZXIoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbmNvbnN0IHN5bWJvbHMgPSB7XG4gICAgQ1JFQVRFRDogU3ltYm9sKCksXG4gICAgUkVNT1ZFRDogU3ltYm9sKCksXG4gICAgVVBEQVRFRDogU3ltYm9sKCksXG4gICAgUkVOREVSRUQ6IFN5bWJvbCgpLFxuICAgIEFDVElWRTogU3ltYm9sKCksXG4gICAgREVGQVVMVFNfQVNTSUdORUQ6IFN5bWJvbCgpLFxufTtcbmNvbnN0IGRvbVBsdWdpbnMgPSBbXG4gICAgW1BMVUdJTlNfQ1JFQVRFX0VMRU1FTlQsIHBsdWdpbnNDcmVhdGVFbGVtZW50XSxcbiAgICBbUExVR0lOU19TRVRfQVRUUklCVVRFLCBwbHVnaW5zU2V0QXR0cmlidXRlXSxcbl07XG5jbGFzcyBDb21wb25lbnRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Ioc3BlYywgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgICAgICB0aGlzLnByZXYgPSBudWxsO1xuICAgICAgICB0aGlzLnN0b3JlID0ge307XG4gICAgICAgIHRoaXMuc3RvcmVbc3ltYm9scy5BQ1RJVkVdID0gdGhpcztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgQ29tcG9uZW50Vk5vZGUgJiZcbiAgICAgICAgICAgIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY3JlYXRlQ29udGV4dChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50IH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCB7IHNwZWMsIHByZXYsIHN0b3JlIH0gPSB0aGlzO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgc3BlYyxcbiAgICAgICAgICAgIHByZXYsXG4gICAgICAgICAgICBzdG9yZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHBhcmVudCxcbiAgICAgICAgICAgIG9uQ3JlYXRlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLkNSRUFURURdID0gZm4pLFxuICAgICAgICAgICAgb25VcGRhdGU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuVVBEQVRFRF0gPSBmbiksXG4gICAgICAgICAgICBvblJlbW92ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5SRU1PVkVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uUmVuZGVyOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlJFTkRFUkVEXSA9IGZuKSxcbiAgICAgICAgICAgIHJlZnJlc2g6ICgpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBhY3RpdmVWTm9kZSA9IHN0b3JlW3N5bWJvbHMuQUNUSVZFXTtcbiAgICAgICAgICAgICAgICBhY3RpdmVWTm9kZS5yZWZyZXNoKGNvbnRleHQpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGxlYXZlOiAoKSA9PiBjb250ZXh0LnZkb20uTEVBVkUsXG4gICAgICAgICAgICBnZXRTdG9yZTogKGRlZmF1bHRzKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGRlZmF1bHRzICYmICFzdG9yZVtzeW1ib2xzLkRFRkFVTFRTX0FTU0lHTkVEXSkge1xuICAgICAgICAgICAgICAgICAgICBPYmplY3QuZW50cmllcyhkZWZhdWx0cykuZm9yRWFjaCgoW3Byb3AsIHZhbHVlXSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmVbcHJvcF0gPSB2YWx1ZTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlW3N5bWJvbHMuREVGQVVMVFNfQVNTSUdORURdID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmV0dXJuIHN0b3JlO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICB9XG4gICAgdW5ib3goY29udGV4dCkge1xuICAgICAgICBjb25zdCBDb21wb25lbnQgPSB0aGlzLnNwZWMudHlwZTtcbiAgICAgICAgY29uc3QgcHJvcHMgPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGNvbnN0IGNoaWxkcmVuID0gdGhpcy5zcGVjLmNoaWxkcmVuO1xuICAgICAgICB0aGlzLmxvY2sgPSB0cnVlO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IENvbXBvbmVudFZOb2RlLmNvbnRleHQ7XG4gICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSB0aGlzLmNyZWF0ZUNvbnRleHQoY29udGV4dCk7XG4gICAgICAgIGxldCB1bmJveGVkID0gbnVsbDtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIHVuYm94ZWQgPSBDb21wb25lbnQocHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICAgICAgfVxuICAgICAgICBmaW5hbGx5IHtcbiAgICAgICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBwcmV2Q29udGV4dDtcbiAgICAgICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB1bmJveGVkO1xuICAgIH1cbiAgICByZWZyZXNoKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKHRoaXMubG9jaykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdDYWxsaW5nIHJlZnJlc2ggZHVyaW5nIHVuYm94aW5nIGNhdXNlcyBpbmZpbml0ZSBsb29wJyk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5wcmV2ID0gdGhpcy5zcGVjO1xuICAgICAgICBjb25zdCBsYXRlc3RDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dCh0aGlzKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3gobGF0ZXN0Q29udGV4dCk7XG4gICAgICAgIGlmICh1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBwcmV2Q2hpbGQgPSB0aGlzLmNoaWxkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUodW5ib3hlZCwgdGhpcyk7XG4gICAgICAgIGNvbnRleHQudmRvbS5leGVjdXRlKHRoaXMuY2hpbGQsIHByZXZDaGlsZCk7XG4gICAgICAgIHRoaXMudXBkYXRlZChjb250ZXh0KTtcbiAgICB9XG4gICAgYWRkUGx1Z2lucygpIHtcbiAgICAgICAgYWRkQ29tcG9uZW50UGx1Z2lucyh0aGlzLnNwZWMudHlwZSwgZG9tUGx1Z2lucyk7XG4gICAgfVxuICAgIGRlbGV0ZVBsdWdpbnMoKSB7XG4gICAgICAgIGRlbGV0ZUNvbXBvbmVudFBsdWdpbnModGhpcy5zcGVjLnR5cGUsIGRvbVBsdWdpbnMpO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLmFkZFBsdWdpbnMoKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3goY29udGV4dCk7XG4gICAgICAgIGNvbnN0IGNoaWxkU3BlYyA9IHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSA/IG51bGwgOiB1bmJveGVkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUoY2hpbGRTcGVjLCB0aGlzKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5zdG9yZSA9IHByZXYuc3RvcmU7XG4gICAgICAgIHRoaXMucHJldiA9IHByZXYuc3BlYztcbiAgICAgICAgdGhpcy5zdG9yZVtzeW1ib2xzLkFDVElWRV0gPSB0aGlzO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIHRoaXMuYWRkUGx1Z2lucygpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChwcmV2Q29udGV4dCk7XG4gICAgICAgIGxldCByZXN1bHQgPSBudWxsO1xuICAgICAgICBpZiAodW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFKSB7XG4gICAgICAgICAgICByZXN1bHQgPSB1bmJveGVkO1xuICAgICAgICAgICAgdGhpcy5jaGlsZCA9IHByZXYuY2hpbGQ7XG4gICAgICAgICAgICBjb250ZXh0LnZkb20uYWRvcHRWTm9kZSh0aGlzLmNoaWxkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZSh1bmJveGVkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBoYW5kbGUoZXZlbnQsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZm4gPSB0aGlzLnN0b3JlW2V2ZW50XTtcbiAgICAgICAgaWYgKGZuKSB7XG4gICAgICAgICAgICBjb25zdCBub2RlcyA9IGNvbnRleHQubm9kZXMubGVuZ3RoID09PSAwID8gW251bGxdIDogY29udGV4dC5ub2RlcztcbiAgICAgICAgICAgIGZuKC4uLm5vZGVzKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuZGVsZXRlUGx1Z2lucygpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLkNSRUFURUQsIGNvbnRleHQpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTkRFUkVELCBjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTU9WRUQsIGNvbnRleHQpO1xuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5kZWxldGVQbHVnaW5zKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuVVBEQVRFRCwgY29udGV4dCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVOREVSRUQsIGNvbnRleHQpO1xuICAgIH1cbn1cbkNvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBudWxsO1xuZnVuY3Rpb24gZ2V0Q29tcG9uZW50Q29udGV4dCgpIHtcbiAgICByZXR1cm4gQ29tcG9uZW50Vk5vZGUuY29udGV4dDtcbn1cbmNsYXNzIFRleHRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IodGV4dCwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMudGV4dCA9IHRleHQ7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgVGV4dFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdOb2RlKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQgfSA9IGNvbnRleHQ7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoY29udGV4dC5ub2RlIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICAgICAgbm9kZSA9IGNvbnRleHQubm9kZTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmICghaXNFbGVtZW50UmVmaW5lZChwYXJlbnQsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChwYXJlbnQpKSB7XG4gICAgICAgICAgICBjb25zdCBzaWJsaW5nID0gY29udGV4dC5zaWJsaW5nO1xuICAgICAgICAgICAgY29uc3QgZ3Vlc3MgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgaWYgKGd1ZXNzICYmXG4gICAgICAgICAgICAgICAgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykgJiZcbiAgICAgICAgICAgICAgICBndWVzcyBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgICAgICAgICBub2RlID0gZ3Vlc3M7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG5vZGU7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZXRFeGlzdGluZ05vZGUoY29udGV4dCk7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgIG5vZGUgPSBleGlzdGluZztcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSB0aGlzLnRleHQ7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBub2RlID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUodGhpcy50ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUobm9kZSwgdGhpcyk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgY29uc3QgeyBub2RlIH0gPSBwcmV2Q29udGV4dDtcbiAgICAgICAgaWYgKHRoaXMudGV4dCAhPT0gcHJldi50ZXh0KSB7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gdGhpcy50ZXh0O1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShub2RlLCB0aGlzKTtcbiAgICB9XG59XG5jbGFzcyBJbmxpbmVGdW5jdGlvblZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihmbiwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMuZm4gPSBmbjtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBJbmxpbmVGdW5jdGlvblZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY2FsbChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGZuID0gdGhpcy5mbjtcbiAgICAgICAgY29uc3QgaW5saW5lRm5Db250ZXh0ID0ge1xuICAgICAgICAgICAgcGFyZW50OiBjb250ZXh0LnBhcmVudCxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gZm4oaW5saW5lRm5Db250ZXh0KTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHJlc3VsdCwgdGhpcyk7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuY2FsbChjb250ZXh0KTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICB0aGlzLmNhbGwocHJldkNvbnRleHQpO1xuICAgIH1cbn1cbmNsYXNzIE51bGxWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBOdWxsVk5vZGU7XG4gICAgfVxufVxuY2xhc3MgRE9NVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKG5vZGUsIGNoaWxkU3BlY3MsIHBhcmVudCwgaXNOYXRpdmUpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5ub2RlID0gbm9kZTtcbiAgICAgICAgdGhpcy5jaGlsZFNwZWNzID0gY2hpbGRTcGVjcztcbiAgICAgICAgdGhpcy5pc05hdGl2ZSA9IGlzTmF0aXZlO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIERPTVZOb2RlICYmIHRoaXMubm9kZSA9PT0gb3RoZXIubm9kZTtcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuY2hpbGRTcGVjcy5tYXAoKHNwZWMpID0+IGNyZWF0ZVZOb2RlKHNwZWMsIHRoaXMpKTtcbiAgICB9XG4gICAgaW5zZXJ0Tm9kZShjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50LCBzaWJsaW5nIH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCBzaG91bGRJbnNlcnQgPSAhKHBhcmVudCA9PT0gdGhpcy5ub2RlLnBhcmVudEVsZW1lbnQgJiZcbiAgICAgICAgICAgIHNpYmxpbmcgPT09IHRoaXMubm9kZS5wcmV2aW91c1NpYmxpbmcpO1xuICAgICAgICBpZiAoc2hvdWxkSW5zZXJ0KSB7XG4gICAgICAgICAgICBjb25zdCB0YXJnZXQgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgcGFyZW50Lmluc2VydEJlZm9yZSh0aGlzLm5vZGUsIHRhcmdldCk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgY29udGV4dC5wYXJlbnQucmVtb3ZlQ2hpbGQodGhpcy5ub2RlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgY2xlYW51cERPTUNoaWxkcmVuKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZWxlbWVudCA9IHRoaXMubm9kZTtcbiAgICAgICAgZm9yIChsZXQgY3VycmVudCA9IGVsZW1lbnQubGFzdENoaWxkOyBjdXJyZW50ICE9IG51bGw7KSB7XG4gICAgICAgICAgICBpZiAoY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcHJldiA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQ2hpbGQoY3VycmVudCk7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IHByZXY7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmVmaW5lKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKCF0aGlzLmlzTmF0aXZlKSB7XG4gICAgICAgICAgICB0aGlzLmNsZWFudXBET01DaGlsZHJlbihjb250ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbGVtZW50ID0gdGhpcy5ub2RlO1xuICAgICAgICBtYXJrRWxlbWVudEFzUmVmaW5lZChlbGVtZW50LCBjb250ZXh0LnZkb20pO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgbm9kZSB9ID0gdGhpcztcbiAgICAgICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50ICYmXG4gICAgICAgICAgICAhaXNFbGVtZW50UmVmaW5lZChub2RlLCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkpIHtcbiAgICAgICAgICAgIHRoaXMucmVmaW5lKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG59XG5mdW5jdGlvbiBpc0RPTVZOb2RlKHYpIHtcbiAgICByZXR1cm4gdiBpbnN0YW5jZW9mIERPTVZOb2RlO1xufVxuZnVuY3Rpb24gY3JlYXRlRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSkge1xuICAgIHJldHVybiBuZXcgRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSk7XG59XG5jbGFzcyBBcnJheVZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihpdGVtcywga2V5LCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5pdGVtcyA9IGl0ZW1zO1xuICAgICAgICB0aGlzLmlkID0ga2V5O1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIEFycmF5Vk5vZGU7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuaWQ7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuaXRlbXMubWFwKChzcGVjKSA9PiBjcmVhdGVWTm9kZShzcGVjLCB0aGlzKSk7XG4gICAgfVxuICAgIGF0dGFjaCgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxuICAgIHVwZGF0ZSgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxufVxuZnVuY3Rpb24gY3JlYXRlVk5vZGUoc3BlYywgcGFyZW50KSB7XG4gICAgaWYgKGlzTm9kZVNwZWMoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBFbGVtZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKGlzQ29tcG9uZW50U3BlYyhzcGVjKSkge1xuICAgICAgICBpZiAoc3BlYy50eXBlID09PSBBcnJheSkge1xuICAgICAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMuY2hpbGRyZW4sIHNwZWMucHJvcHMua2V5LCBwYXJlbnQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuZXcgQ29tcG9uZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcGVjID09PSAnc3RyaW5nJykge1xuICAgICAgICByZXR1cm4gbmV3IFRleHRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoc3BlYyA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBuZXcgTnVsbFZOb2RlKHBhcmVudCk7XG4gICAgfVxuICAgIGlmICh0eXBlb2Ygc3BlYyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICByZXR1cm4gbmV3IElubGluZUZ1bmN0aW9uVk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHNwZWMgaW5zdGFuY2VvZiBOb2RlKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVET01WTm9kZShzcGVjLCBbXSwgcGFyZW50LCB0cnVlKTtcbiAgICB9XG4gICAgaWYgKEFycmF5LmlzQXJyYXkoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMsIG51bGwsIHBhcmVudCk7XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5hYmxlIHRvIGNyZWF0ZSB2aXJ0dWFsIG5vZGUgZm9yIHNwZWMnKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVkRPTShyb290Tm9kZSkge1xuICAgIGNvbnN0IGNvbnRleHRzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBodWJzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBwYXJlbnROb2RlcyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgcGFzc2luZ0xpbmtzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBsaW5rZWRQYXJlbnRzID0gbmV3IFdlYWtTZXQoKTtcbiAgICBjb25zdCBMRUFWRSA9IFN5bWJvbCgpO1xuICAgIGZ1bmN0aW9uIGV4ZWN1dGUkMSh2bm9kZSwgb2xkKSB7XG4gICAgICAgIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0Vk5vZGVDb250ZXh0KHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb250ZXh0cy5zZXQodm5vZGUsIHtcbiAgICAgICAgICAgIHBhcmVudDogcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpbmtlZCA9IHBhc3NpbmdMaW5rc1xuICAgICAgICAgICAgICAgICAgICAuZ2V0KHZub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmluZCgobGluaykgPT4gbGluay5ub2RlICE9IG51bGwpO1xuICAgICAgICAgICAgICAgIHJldHVybiBsaW5rZWQgPyBsaW5rZWQubm9kZSA6IG51bGw7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBwYXNzaW5nTGlua3NcbiAgICAgICAgICAgICAgICAgICAgLmdldCh2bm9kZSlcbiAgICAgICAgICAgICAgICAgICAgLm1hcCgobGluaykgPT4gbGluay5ub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmlsdGVyKChub2RlKSA9PiBub2RlKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgc2libGluZygpIHtcbiAgICAgICAgICAgICAgICBpZiAocGFyZW50Tm9kZSA9PT0gcm9vdE5vZGUucGFyZW50RWxlbWVudCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Qubm9kZS5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IGh1YiA9IGh1YnMuZ2V0KHBhcmVudE5vZGUpO1xuICAgICAgICAgICAgICAgIGxldCBjdXJyZW50ID0gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Q7XG4gICAgICAgICAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gaHViLmxpbmtzLmJlZm9yZShjdXJyZW50KSkpIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGN1cnJlbnQubm9kZSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGN1cnJlbnQubm9kZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB2ZG9tLFxuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHJvb3ROb2RlLnBhcmVudEVsZW1lbnQgfHwgZG9jdW1lbnQuY3JlYXRlRG9jdW1lbnRGcmFnbWVudCgpO1xuICAgICAgICBjb25zdCBub2RlID0gcm9vdE5vZGU7XG4gICAgICAgIGNvbnN0IGxpbmtzID0gbmV3IExpbmtlZExpc3Qoe1xuICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIG5vZGUsXG4gICAgICAgIH0pO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCBsaW5rcy5jb3B5KCkpO1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBodWJzLnNldChwYXJlbnROb2RlLCB7XG4gICAgICAgICAgICBub2RlOiBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbGlua3MsXG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdGVWTm9kZUxpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudCA9IHZub2RlLnBhcmVudCgpO1xuICAgICAgICBjb25zdCBpc0JyYW5jaCA9IGxpbmtlZFBhcmVudHMuaGFzKHBhcmVudCk7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBpc0RPTVZOb2RlKHBhcmVudClcbiAgICAgICAgICAgID8gcGFyZW50Lm5vZGVcbiAgICAgICAgICAgIDogcGFyZW50Tm9kZXMuZ2V0KHBhcmVudCk7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGNvbnN0IHZub2RlTGlua3MgPSBuZXcgTGlua2VkTGlzdCgpO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgaWYgKGlzQnJhbmNoKSB7XG4gICAgICAgICAgICBjb25zdCBuZXdMaW5rID0ge1xuICAgICAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBsZXQgY3VycmVudCA9IHZub2RlO1xuICAgICAgICAgICAgZG8ge1xuICAgICAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQoY3VycmVudCkucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKTtcbiAgICAgICAgICAgIH0gd2hpbGUgKGN1cnJlbnQgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpO1xuICAgICAgICAgICAgaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGxpbmtlZFBhcmVudHMuYWRkKHBhcmVudCk7XG4gICAgICAgICAgICBjb25zdCBsaW5rcyA9IGlzRE9NVk5vZGUocGFyZW50KVxuICAgICAgICAgICAgICAgID8gaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3NcbiAgICAgICAgICAgICAgICA6IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KTtcbiAgICAgICAgICAgIGxpbmtzLmZvckVhY2goKGxpbmspID0+IHZub2RlTGlua3MucHVzaChsaW5rKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gY29ubmVjdERPTVZOb2RlKHZub2RlKSB7XG4gICAgICAgIGlmIChpc0RPTVZOb2RlKHZub2RlKSkge1xuICAgICAgICAgICAgY29uc3QgeyBub2RlIH0gPSB2bm9kZTtcbiAgICAgICAgICAgIGh1YnMuc2V0KG5vZGUsIHtcbiAgICAgICAgICAgICAgICBub2RlLFxuICAgICAgICAgICAgICAgIGxpbmtzOiBuZXcgTGlua2VkTGlzdCh7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudE5vZGU6IG5vZGUsXG4gICAgICAgICAgICAgICAgICAgIG5vZGU6IG51bGwsXG4gICAgICAgICAgICAgICAgfSksXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpLmZvckVhY2goKGxpbmspID0+IChsaW5rLm5vZGUgPSBub2RlKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gYWRkVk5vZGUodm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gdm5vZGUucGFyZW50KCk7XG4gICAgICAgIGlmIChwYXJlbnQgPT0gbnVsbCkge1xuICAgICAgICAgICAgY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgY3JlYXRlVk5vZGVMaW5rcyh2bm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgY29ubmVjdERPTVZOb2RlKHZub2RlKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBnZXRWTm9kZUNvbnRleHQodm5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGNvbnRleHRzLmdldCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBodWIgPSBodWJzLmdldChwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3QgYWxsTGlua3MgPSBbXTtcbiAgICAgICAgbGV0IGN1cnJlbnQgPSB2bm9kZTtcbiAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKSkgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpIHtcbiAgICAgICAgICAgIGFsbExpbmtzLnB1c2gocGFzc2luZ0xpbmtzLmdldChjdXJyZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgYWxsTGlua3MucHVzaChodWIubGlua3MpO1xuICAgICAgICByZXR1cm4gYWxsTGlua3M7XG4gICAgfVxuICAgIGZ1bmN0aW9uIHJlcGxhY2VWTm9kZShvbGQsIHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZS5wYXJlbnQoKSA9PSBudWxsKSB7XG4gICAgICAgICAgICBhZGRWTm9kZSh2bm9kZSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qgb2xkQ29udGV4dCA9IGNvbnRleHRzLmdldChvbGQpO1xuICAgICAgICBjb25zdCB7IHBhcmVudDogcGFyZW50Tm9kZSB9ID0gb2xkQ29udGV4dDtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3Qgb2xkTGlua3MgPSBwYXNzaW5nTGlua3MuZ2V0KG9sZCk7XG4gICAgICAgIGNvbnN0IG5ld0xpbmsgPSB7XG4gICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgfTtcbiAgICAgICAgZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpLmZvckVhY2goKGxpbmtzKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBuZXh0TGluayA9IGxpbmtzLmFmdGVyKG9sZExpbmtzLmxhc3QpO1xuICAgICAgICAgICAgb2xkTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuZGVsZXRlKGxpbmspKTtcbiAgICAgICAgICAgIGlmIChuZXh0TGluaykge1xuICAgICAgICAgICAgICAgIGxpbmtzLmluc2VydEJlZm9yZShuZXdMaW5rLCBuZXh0TGluayk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICBsaW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IG5ldyBMaW5rZWRMaXN0KG5ld0xpbmspO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBhZG9wdFZOb2RlKHZub2RlLCBwYXJlbnQpIHtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBwYXJlbnRMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KS5jb3B5KCk7XG4gICAgICAgIHZub2RlLnBhcmVudChwYXJlbnQpO1xuICAgICAgICBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkuZm9yRWFjaCgobGlua3MpID0+IHtcbiAgICAgICAgICAgIHZub2RlTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuaW5zZXJ0QmVmb3JlKGxpbmssIHBhcmVudExpbmtzLmZpcnN0KSk7XG4gICAgICAgICAgICBwYXJlbnRMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5kZWxldGUobGluaykpO1xuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkge1xuICAgICAgICByZXR1cm4gaHVicy5oYXMobm9kZSkgJiYgbm9kZSAhPT0gcm9vdE5vZGUucGFyZW50RWxlbWVudDtcbiAgICB9XG4gICAgY29uc3QgdmRvbSA9IHtcbiAgICAgICAgZXhlY3V0ZTogZXhlY3V0ZSQxLFxuICAgICAgICBhZGRWTm9kZSxcbiAgICAgICAgZ2V0Vk5vZGVDb250ZXh0LFxuICAgICAgICByZXBsYWNlVk5vZGUsXG4gICAgICAgIGFkb3B0Vk5vZGUsXG4gICAgICAgIGlzRE9NTm9kZUNhcHR1cmVkLFxuICAgICAgICBMRUFWRSxcbiAgICB9O1xuICAgIHJldHVybiB2ZG9tO1xufVxuXG5jb25zdCByb290cyA9IG5ldyBXZWFrTWFwKCk7XG5jb25zdCB2ZG9tcyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiByZWFsaXplKG5vZGUsIHZub2RlKSB7XG4gICAgY29uc3Qgb2xkID0gcm9vdHMuZ2V0KG5vZGUpIHx8IG51bGw7XG4gICAgcm9vdHMuc2V0KG5vZGUsIHZub2RlKTtcbiAgICBsZXQgdmRvbTtcbiAgICBpZiAodmRvbXMuaGFzKG5vZGUpKSB7XG4gICAgICAgIHZkb20gPSB2ZG9tcy5nZXQobm9kZSk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICB2ZG9tID0gY3JlYXRlVkRPTShub2RlKTtcbiAgICAgICAgdmRvbXMuc2V0KG5vZGUsIHZkb20pO1xuICAgIH1cbiAgICB2ZG9tLmV4ZWN1dGUodm5vZGUsIG9sZCk7XG4gICAgcmV0dXJuIHZkb20uZ2V0Vk5vZGVDb250ZXh0KHZub2RlKTtcbn1cbmZ1bmN0aW9uIHJlbmRlcihlbGVtZW50LCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCBBcnJheS5pc0FycmF5KHNwZWMpID8gc3BlYyA6IFtzcGVjXSwgbnVsbCwgZmFsc2UpO1xuICAgIHJlYWxpemUoZWxlbWVudCwgdm5vZGUpO1xuICAgIHJldHVybiBlbGVtZW50O1xufVxuZnVuY3Rpb24gc3luYyhub2RlLCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVWTm9kZShzcGVjLCBudWxsKTtcbiAgICBjb25zdCBjb250ZXh0ID0gcmVhbGl6ZShub2RlLCB2bm9kZSk7XG4gICAgY29uc3QgeyBub2RlcyB9ID0gY29udGV4dDtcbiAgICBpZiAobm9kZXMubGVuZ3RoICE9PSAxIHx8IG5vZGVzWzBdICE9PSBub2RlKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcignU3BlYyBkb2VzIG5vdCBtYXRjaCB0aGUgbm9kZScpO1xuICAgIH1cbiAgICByZXR1cm4gbm9kZXNbMF07XG59XG5mdW5jdGlvbiB0ZWFyZG93bihub2RlKSB7XG4gICAgcm9vdHMuZGVsZXRlKG5vZGUpO1xuICAgIHZkb21zLmRlbGV0ZShub2RlKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlQ29tcG9uZW50KGZuKSB7XG4gICAgY29uc3QgY29tcG9uZW50ID0gKHByb3BzLCAuLi5jaGlsZHJlbikgPT4ge1xuICAgICAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29tcG9uZW50Q29udGV4dCgpO1xuICAgICAgICByZXR1cm4gZm4oY29udGV4dCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xuICAgIHJldHVybiAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIHJldHVybiBtKGNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemUoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSB7XG4gICAgY29uc3QgYXR0cnMgPSBpc09iamVjdChhdHRyc09yQ2hpbGQpICYmICFpc1NwZWMoYXR0cnNPckNoaWxkKSA/IGF0dHJzT3JDaGlsZCA6IG51bGw7XG4gICAgY29uc3QgY2hpbGRyZW4gPSBhdHRycyA9PSBudWxsXG4gICAgICAgID8gW2F0dHJzT3JDaGlsZF0uY29uY2F0KG90aGVyQ2hpbGRyZW4pXG4gICAgICAgIDogb3RoZXJDaGlsZHJlbjtcbiAgICByZXR1cm4geyBhdHRycywgY2hpbGRyZW4gfTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVRhZ0Z1bmN0aW9uKHRhZykge1xuICAgIHJldHVybiAoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IHsgYXR0cnMsIGNoaWxkcmVuIH0gPSBub3JtYWxpemUoYXR0cnNPckNoaWxkLCBvdGhlckNoaWxkcmVuKTtcbiAgICAgICAgcmV0dXJuIG0odGFnLCBhdHRycywgY2hpbGRyZW4pO1xuICAgIH07XG59XG5jb25zdCB0YWdzID0gbmV3IFByb3h5KHt9LCB7XG4gICAgZ2V0OiAoXywgdGFnKSA9PiB7XG4gICAgICAgIHJldHVybiBjcmVhdGVUYWdGdW5jdGlvbih0YWcpO1xuICAgIH0sXG59KTtcblxuZnVuY3Rpb24gc3BlY0Zyb21Ob2RlKG5vZGUpIHtcbiAgICByZXR1cm4gd2Fsa05vZGUobm9kZSk7XG59XG5mdW5jdGlvbiB3YWxrTm9kZShub2RlKSB7XG4gICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgIHJldHVybiBub2RlLnRleHRDb250ZW50XG4gICAgICAgICAgICAudHJpbSgpXG4gICAgICAgICAgICAucmVwbGFjZUFsbCgvXFxyL2csICcnKVxuICAgICAgICAgICAgLnJlcGxhY2VBbGwoL1xccyo/XFxuXFxzKi9nLCAnXFxuJyk7XG4gICAgfVxuICAgIGlmICghKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50KSkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gbm9kZS5uYW1lc3BhY2VVUkkgPT09IFhIVE1MX05TXG4gICAgICAgID8gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKClcbiAgICAgICAgOiBub2RlLnRhZ05hbWU7XG4gICAgY29uc3QgYXR0cnMgPSB7fTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG5vZGUuYXR0cmlidXRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBhdHRyID0gbm9kZS5hdHRyaWJ1dGVzW2ldO1xuICAgICAgICBhdHRyc1thdHRyLm5hbWVdID0gU3RyaW5nKGF0dHIudmFsdWUpO1xuICAgIH1cbiAgICBjb25zdCBjaGlsZHJlbiA9IEFycmF5LmZyb20obm9kZS5jaGlsZE5vZGVzKVxuICAgICAgICAubWFwKHdhbGtOb2RlKVxuICAgICAgICAuZmlsdGVyKChjKSA9PiBjID09PSBudWxsIHx8XG4gICAgICAgICh0eXBlb2YgYyA9PT0gJ3N0cmluZycgJiYgYyAhPT0gJycpIHx8XG4gICAgICAgIHR5cGVvZiBjID09PSAnb2JqZWN0Jyk7XG4gICAgcmV0dXJuIG0odGFnLCBhdHRycywgLi4uY2hpbGRyZW4pO1xufVxuXG5jb25zdCBwbHVnaW5zID0ge1xuICAgIGNyZWF0ZUVsZW1lbnQ6IGNyZWF0ZVBsdWdpbnNBUEkoUExVR0lOU19DUkVBVEVfRUxFTUVOVCksXG4gICAgc2V0QXR0cmlidXRlOiBjcmVhdGVQbHVnaW5zQVBJKFBMVUdJTlNfU0VUX0FUVFJJQlVURSksXG59O1xuXG5leHBvcnQgeyBjcmVhdGVDb21wb25lbnQgYXMgY29tcG9uZW50LCBnZXRDb21wb25lbnRDb250ZXh0IGFzIGdldENvbnRleHQsIHBsdWdpbnMsIHJlbmRlciwgc3BlY0Zyb21Ob2RlLCBzeW5jLCBjcmVhdGVUYWdGdW5jdGlvbiBhcyB0YWcsIHRhZ3MsIHRlYXJkb3duIH07XG4iLCJleHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9CRyB7XG4gICAgR0VUX0RBVEEgPSAndWktYmctZ2V0LWRhdGEnLFxuICAgIEdFVF9ERVZUT09MU19EQVRBID0gJ3VpLWJnLWdldC1kZXZ0b29scy1kYXRhJyxcbiAgICBTVUJTQ1JJQkVfVE9fQ0hBTkdFUyA9ICd1aS1iZy1zdWJzY3JpYmUtdG8tY2hhbmdlcycsXG4gICAgVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTID0gJ3VpLWJnLXVuc3Vic2NyaWJlLWZyb20tY2hhbmdlcycsXG4gICAgQ0hBTkdFX1NFVFRJTkdTID0gJ3VpLWJnLWNoYW5nZS1zZXR0aW5ncycsXG4gICAgU0VUX1RIRU1FID0gJ3VpLWJnLXNldC10aGVtZScsXG4gICAgVE9HR0xFX0FDVElWRV9UQUIgPSAndWktYmctdG9nZ2xlLWFjdGl2ZS10YWInLFxuICAgIE1BUktfTkVXU19BU19SRUFEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1yZWFkJyxcbiAgICBNQVJLX05FV1NfQVNfRElTUExBWUVEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1kaXNwbGF5ZWQnLFxuICAgIExPQURfQ09ORklHID0gJ3VpLWJnLWxvYWQtY29uZmlnJyxcbiAgICBBUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMgPSAndWktYmctcmVzZXQtZGV2LWR5bmFtaWMtdGhlbWUtZml4ZXMnLFxuICAgIEFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMgPSAndWktYmctYXBwbHktZGV2LWludmVyc2lvbi1maXhlcycsXG4gICAgUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBBUFBMWV9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1hcHBseS1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgUkVTRVRfREVWX1NUQVRJQ19USEVNRVMgPSAndWktYmctcmVzZXQtZGV2LXN0YXRpYy10aGVtZXMnLFxuICAgIFNUQVJUX0FDVElWQVRJT04gPSAndWktYmctc3RhcnQtYWN0aXZhdGlvbicsXG4gICAgUkVTRVRfQUNUSVZBVElPTiA9ICd1aS1iZy1yZXNldC1hY3RpdmF0aW9uJyxcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ3VpLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIEhJREVfSElHSExJR0hUUyA9ICd1aS1iZy1oaWRlLWhpZ2hsaWdodHMnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQkd0b1VJIHtcbiAgICBDSEFOR0VTID0gJ2JnLXVpLWNoYW5nZXMnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENTU19VUERBVEUgPSAnZGVidWctYmctdWktY3NzLXVwZGF0ZScsXG4gICAgVVBEQVRFID0gJ2RlYnVnLWJnLXVpLXVwZGF0ZSdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIEFERF9DU1NfRklMVEVSID0gJ2JnLWNzLWFkZC1jc3MtZmlsdGVyJyxcbiAgICBBRERfRFlOQU1JQ19USEVNRSA9ICdiZy1jcy1hZGQtZHluYW1pYy10aGVtZScsXG4gICAgQUREX1NUQVRJQ19USEVNRSA9ICdiZy1jcy1hZGQtc3RhdGljLXRoZW1lJyxcbiAgICBBRERfU1ZHX0ZJTFRFUiA9ICdiZy1jcy1hZGQtc3ZnLWZpbHRlcicsXG4gICAgQ0xFQU5fVVAgPSAnYmctY3MtY2xlYW4tdXAnLFxuICAgIEZFVENIX1JFU1BPTlNFID0gJ2JnLWNzLWZldGNoLXJlc3BvbnNlJyxcbiAgICBVTlNVUFBPUlRFRF9TRU5ERVIgPSAnYmctY3MtdW5zdXBwb3J0ZWQtc2VuZGVyJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b0NTIHtcbiAgICBSRUxPQUQgPSAnZGVidWctYmctY3MtcmVsb2FkJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9CRyB7XG4gICAgQ09MT1JfU0NIRU1FX0NIQU5HRSA9ICdjcy1iZy1jb2xvci1zY2hlbWUtY2hhbmdlJyxcbiAgICBEQVJLX1RIRU1FX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtZGV0ZWN0ZWQnLFxuICAgIERBUktfVEhFTUVfTk9UX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtbm90LWRldGVjdGVkJyxcbiAgICBGRVRDSCA9ICdjcy1iZy1mZXRjaCcsXG4gICAgRE9DVU1FTlRfQ09OTkVDVCA9ICdjcy1iZy1kb2N1bWVudC1jb25uZWN0JyxcbiAgICBET0NVTUVOVF9GT1JHRVQgPSAnY3MtYmctZG9jdW1lbnQtZm9yZ2V0JyxcbiAgICBET0NVTUVOVF9GUkVFWkUgPSAnY3MtYmctZG9jdW1lbnQtZnJlZXplJyxcbiAgICBET0NVTUVOVF9SRVNVTUUgPSAnY3MtYmctZG9jdW1lbnQtcmVzdW1lJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBMT0cgPSAnZGVidWctY3MtYmctbG9nJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9VSSB7XG4gICAgRVhQT1JUX0NTU19SRVNQT05TRSA9ICdjcy11aS1leHBvcnQtY3NzLXJlc3BvbnNlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9DUyB7XG4gICAgRVhQT1JUX0NTUyA9ICd1aS1jcy1leHBvcnQtY3NzJ1xufVxuIiwiZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0ZJUkVGT1hfTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBVc2VyQWdlbnREYXRhIHtcbiAgICBicmFuZHM6IEFycmF5PHtcbiAgICAgICAgYnJhbmQ6IHN0cmluZztcbiAgICAgICAgdmVyc2lvbjogc3RyaW5nO1xuICAgIH0+O1xuICAgIG1vYmlsZTogYm9vbGVhbjtcbiAgICBwbGF0Zm9ybTogc3RyaW5nO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gICAgaW50ZXJmYWNlIE5hdmlnYXRvcklEIHtcbiAgICAgICAgdXNlckFnZW50RGF0YTogVXNlckFnZW50RGF0YTtcbiAgICB9XG59XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmNvbnN0IGlzTmF2aWdhdG9yRGVmaW5lZCA9IHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnO1xuY29uc3QgdXNlckFnZW50ID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIEFycmF5LmlzQXJyYXkobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzKSkgP1xuICAgIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLmJyYW5kcy5tYXAoKGJyYW5kKSA9PiBgJHticmFuZC5icmFuZC50b0xvd2VyQ2FzZSgpfSAke2JyYW5kLnZlcnNpb259YCkuam9pbignICcpIDogbmF2aWdhdG9yLnVzZXJBZ2VudC50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSB1c2VyYWdlbnQnO1xuXG5jb25zdCBwbGF0Zm9ybSA9IGlzTmF2aWdhdG9yRGVmaW5lZCA/IChuYXZpZ2F0b3IudXNlckFnZW50RGF0YSAmJiB0eXBlb2YgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0gPT09ICdzdHJpbmcnKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0udG9Mb3dlckNhc2UoKSA6IG5hdmlnYXRvci5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSBwbGF0Zm9ybSc7XG5cbi8vIE5vdGU6IGlmIHlvdSBhcmUgdXNpbmcgdGhlc2UgY29uc3RhbnRzIGluIHRlc3RzLCBtYWtlIHN1cmUgdGhleSBhcmUgbm90IGNvbXBpbGVkIG91dCBieSBhZGRpbmcgX19URVNUX18gdG8gdGhlbVxuZXhwb3J0IGNvbnN0IGlzQ2hyb21pdW0gPSBfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18gfHwgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdjaHJvbWUnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9taXVtJykpKTtcbmV4cG9ydCBjb25zdCBpc0ZpcmVmb3ggPSBfX0ZJUkVGT1hfTVYyX18gfHwgX19USFVOREVSQklSRF9fIHx8ICgoX19URVNUX18gfHwgKCFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fKSkgJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnZmlyZWZveCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygndGh1bmRlcmJpcmQnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2xpYnJld29sZicpKSk7XG5leHBvcnQgY29uc3QgaXNWaXZhbGRpID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3ZpdmFsZGknKSk7XG5leHBvcnQgY29uc3QgaXNZYUJyb3dzZXIgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygneWFicm93c2VyJykpO1xuZXhwb3J0IGNvbnN0IGlzT3BlcmEgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ29wcicpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnb3BlcmEnKSkpO1xuZXhwb3J0IGNvbnN0IGlzRWRnZSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdlZGcnKSk7XG5leHBvcnQgY29uc3QgaXNTYWZhcmkgPSAhX19DSFJPTUlVTV9NVjJfXyAmJiAhX19DSFJPTUlVTV9NVjNfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdzYWZhcmknKSAmJiAhaXNDaHJvbWl1bTtcbmV4cG9ydCBjb25zdCBpc1dpbmRvd3MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCd3aW4nKTtcbmV4cG9ydCBjb25zdCBpc01hY09TID0gcGxhdGZvcm0uc3RhcnRzV2l0aCgnbWFjJyk7XG5leHBvcnQgY29uc3QgaXNNb2JpbGUgPSAoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSA/IG5hdmlnYXRvci51c2VyQWdlbnREYXRhLm1vYmlsZSA6ICh1c2VyQWdlbnQuaW5jbHVkZXMoJ21vYmlsZScpIHx8IChfX1BMVVNfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZ2lvcycpKSk7XG5leHBvcnQgY29uc3QgaXNTaGFkb3dEb21TdXBwb3J0ZWQgPSB0eXBlb2YgU2hhZG93Um9vdCA9PT0gJ2Z1bmN0aW9uJztcbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkID0gX19DSFJPTUlVTV9NVjNfXyB8fCAoXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0ID09PSAnZnVuY3Rpb24nICYmXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0LnByb3RvdHlwZS5hZGRFdmVudExpc3RlbmVyID09PSAnZnVuY3Rpb24nXG4pO1xuZXhwb3J0IGNvbnN0IGlzTGF5ZXJSdWxlU3VwcG9ydGVkID0gdHlwZW9mIENTU0xheWVyQmxvY2tSdWxlID09PSAnZnVuY3Rpb24nO1xuLy8gUmV0dXJuIHRydWUgaWYgYnJvd3NlciBpcyBrbm93biB0byBoYXZlIGEgYnVnIHdpdGggTWVkaWEgUXVlcmllcywgc3BlY2lmaWNhbGx5IENocm9taXVtIG9uIExpbnV4IGFuZCBLaXdpIG9uIEFuZHJvaWRcbi8vIFdlIGFzc3VtZSB0aGF0IGlmIHdlIGFyZSBvbiBBbmRyb2lkLCB0aGVuIHdlIGFyZSBydW5uaW5nIGluIEtpd2kgc2luY2UgaXQgaXMgdGhlIG9ubHkgbW9iaWxlIGJyb3dzZXIgd2UgY2FuIGluc3RhbGwgRGFyayBSZWFkZXIgaW5cbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPSAhX19URVNUX18gJiYgIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmIChcbiAgICAoKGlzTmF2aWdhdG9yRGVmaW5lZCAmJiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YSkgJiYgWydMaW51eCcsICdBbmRyb2lkJ10uaW5jbHVkZXMobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0pKVxuICAgIHx8IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ2xpbnV4JykpO1xuLy8gTm90ZTogbWFrZSBzdXJlIHRoYXQgdGhpcyB2YWx1ZSBtYXRjaGVzIG1hbmlmZXN0Lmpzb24ga2V5c1xuZXhwb3J0IGNvbnN0IGlzTm9uUGVyc2lzdGVudCA9ICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAoX19DSFJPTUlVTV9NVjNfXyB8fCBpc1NhZmFyaSk7XG5cbmV4cG9ydCBjb25zdCBjaHJvbWl1bVZlcnNpb24gPSAoKCkgPT4ge1xuICAgIGNvbnN0IG0gPSB1c2VyQWdlbnQubWF0Y2goL2Nocm9tKD86ZXxpdW0pKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBmaXJlZm94VmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvKD86ZmlyZWZveHxsaWJyZXdvbGYpKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBpc0RlZmluZWRTZWxlY3RvclN1cHBvcnRlZCA9ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignOmRlZmluZWQnKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59KSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZUNocm9tZVZlcnNpb25zKCRhOiBzdHJpbmcsICRiOiBzdHJpbmcpOiAtMSB8IDAgfCAxIHtcbiAgICBjb25zdCBhID0gJGEuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBjb25zdCBiID0gJGIuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBhW2ldIDwgYltpXSA/IC0xIDogMTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gMDtcbn1cblxuZXhwb3J0IGNvbnN0IGlzWE1MSHR0cFJlcXVlc3RTdXBwb3J0ZWQgPSB0eXBlb2YgWE1MSHR0cFJlcXVlc3QgPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0ZldGNoU3VwcG9ydGVkID0gdHlwZW9mIGZldGNoID09PSAnZnVuY3Rpb24nO1xuXG5leHBvcnQgY29uc3QgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5zdHlsZSAhPT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodHlwZW9mIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBUT0RPOiByZW1vdmUgdGhlIGZvbGxvd2luZyBjb2RlIGFmdGVyIGVuZm9yY2luZyBzdHJvbmcgQ1NQIGluIGFsbCBidWlsZHNcbiAgICAgICAgLy8gVGhpcyBmZWF0dXJlIGRldGVjdGlvbiBtZXRob2QgcmVxdWlyZXMgd2VhayBvciBtaXNzaW5nIENTUCBpbiBtYW5pZmVzdC5qc29uXG4gICAgICAgIGVsLnNldEF0dHJpYnV0ZSgnc3R5bGUnLCAnY29sb3Itc2NoZW1lOiBkYXJrJyk7XG4gICAgICAgIHJldHVybiBlbC5zdHlsZS5jb2xvclNjaGVtZSA9PT0gJ2RhcmsnO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG4iLCJpbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0ZW5zaW9uQWN0aW9ucywgVGhlbWUsIFVzZXJTZXR0aW5ncywgRGV2VG9vbHNEYXRhLCBNZXNzYWdlVUl0b0JHLCBNZXNzYWdlQkd0b1VJfSBmcm9tICcuLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge01lc3NhZ2VUeXBlQkd0b1VJLCBNZXNzYWdlVHlwZVVJdG9CR30gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IGJyb3dzZXI6IHtcbiAgICBjb21tYW5kczoge1xuICAgICAgICB1cGRhdGUoe25hbWUsIHNob3J0Y3V0fTogY2hyb21lLmNvbW1hbmRzLkNvbW1hbmQpOiBQcm9taXNlPHZvaWQ+O1xuICAgICAgICBnZXRBbGwoKTogUHJvbWlzZTxjaHJvbWUuY29tbWFuZHMuQ29tbWFuZFtdPjtcbiAgICB9O1xufTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ29ubmVjdG9yIGltcGxlbWVudHMgRXh0ZW5zaW9uQWN0aW9ucyB7XG4gICAgcHJpdmF0ZSBjaGFuZ2VTdWJzY3JpYmVyczogU2V0PChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkPjtcblxuICAgIGNvbnN0cnVjdG9yKCkge1xuICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzID0gbmV3IFNldCgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgc2VuZFJlcXVlc3Q8VD4odHlwZTogTWVzc2FnZVR5cGVVSXRvQkcsIGRhdGE/OiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgICAgICAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlLCBkYXRhfSwgKHtkYXRhLCBlcnJvcn06IE1lc3NhZ2VVSXRvQkcpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxUPih0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRywgZGF0YT86IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgZGF0YVBvcnQgPSBjaHJvbWUucnVudGltZS5jb25uZWN0KHtuYW1lOiB0eXBlfSk7XG4gICAgICAgICAgICBkYXRhUG9ydC5vbkRpc2Nvbm5lY3QuYWRkTGlzdGVuZXIoKCkgPT4gcmVqZWN0KCkpO1xuICAgICAgICAgICAgZGF0YVBvcnQub25NZXNzYWdlLmFkZExpc3RlbmVyKCh7ZGF0YSwgZXJyb3J9KSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIHJlamVjdChlcnJvcik7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZShkYXRhKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGF0YVBvcnQuZGlzY29ubmVjdCgpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBkYXRhICYmIGRhdGFQb3J0LnBvc3RNZXNzYWdlKHtkYXRhfSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERhdGEoKTogUHJvbWlzZTxFeHRlbnNpb25EYXRhPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxFeHRlbnNpb25EYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RXh0ZW5zaW9uRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RBVEEpO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERldlRvb2xzRGF0YSgpOiBQcm9taXNlPERldlRvb2xzRGF0YT4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBvbkNoYW5nZXNSZWNlaXZlZCA9ICh7dHlwZSwgZGF0YX06IE1lc3NhZ2VCR3RvVUkpID0+IHtcbiAgICAgICAgaWYgKHR5cGUgPT09IE1lc3NhZ2VUeXBlQkd0b1VJLkNIQU5HRVMpIHtcbiAgICAgICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuZm9yRWFjaCgoY2FsbGJhY2spID0+IGNhbGxiYWNrKGRhdGEpKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBzdWJzY3JpYmVUb0NoYW5nZXMoY2FsbGJhY2s6IChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuYWRkKGNhbGxiYWNrKTtcbiAgICAgICAgaWYgKHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuc2l6ZSA9PT0gMSkge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKHRoaXMub25DaGFuZ2VzUmVjZWl2ZWQpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNVQlNDUklCRV9UT19DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvKipcbiAgICAgKlxuICAgICAqIEBwYXJhbSBjb21tYW5kIFRoZSBjb21tYW5kIHRvIGJlIHVwZGF0ZWRcbiAgICAgKiBAcGFyYW0gc2hvcnRjdXQgVGhlIG5ldyBzaG9ydGN1dCBwYXR0ZXJuIGFmdGVyIHRoZSBvcGVyYXRpb24gY29tcGxldGVzXG4gICAgICovXG4gICAgYXN5bmMgc2V0U2hvcnRjdXQoY29tbWFuZDogc3RyaW5nLCBzaG9ydGN1dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3ggJiYgdHlwZW9mIGJyb3dzZXIgIT09ICd1bmRlZmluZWQnICYmIGJyb3dzZXIuY29tbWFuZHMgJiYgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUgJiYgYnJvd3Nlci5jb21tYW5kcy5nZXRBbGwpIHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgYXdhaXQgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUoe25hbWU6IGNvbW1hbmQsIHNob3J0Y3V0fSk7XG4gICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICAvLyBJZ25vcmUgdGhpcyBlcnJvclxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gUXVlcnkgdGhlIHJlYWwgc2hvcnRjdXQgdG8gZ2V0IHRoZSBleGFjdCB2YWx1ZSBkaXNwbGF5ZWQgYnkgRmlyZWZveCBvbiBhYm91dDphZGRvbnNcbiAgICAgICAgICAgIC8vIG9yIGluIGNhc2UgdXNlciBoYXMgbm9uLXN0YW5kYXJkIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgY29uc3QgY29tbWFuZHMgPSBhd2FpdCBicm93c2VyLmNvbW1hbmRzLmdldEFsbCgpO1xuICAgICAgICAgICAgY29uc3QgY21kID0gY29tbWFuZHMuZmluZCgoY21kKSA9PiBjbWQubmFtZSA9PT0gY29tbWFuZCk7XG4gICAgICAgICAgICByZXR1cm4gY21kICYmIGNtZC5zaG9ydGN1dCB8fCBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNoYW5nZVNldHRpbmdzKHNldHRpbmdzOiBQYXJ0aWFsPFVzZXJTZXR0aW5ncz4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkNIQU5HRV9TRVRUSU5HUywgZGF0YTogc2V0dGluZ3N9KTtcbiAgICB9XG5cbiAgICBzZXRUaGVtZSh0aGVtZTogUGFydGlhbDxUaGVtZT4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNFVF9USEVNRSwgZGF0YTogdGhlbWV9KTtcbiAgICB9XG5cbiAgICB0b2dnbGVBY3RpdmVUYWIoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5UT0dHTEVfQUNUSVZFX1RBQiwgZGF0YToge319KTtcbiAgICB9XG5cbiAgICBtYXJrTmV3c0FzUmVhZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfUkVBRCwgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgbWFya05ld3NBc0Rpc3BsYXllZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfRElTUExBWUVELCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBsb2FkQ29uZmlnKG9wdGlvbnM6IHtsb2NhbDogYm9vbGVhbn0pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkxPQURfQ09ORklHLCBkYXRhOiBvcHRpb25zfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZEeW5hbWljVGhlbWVGaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZJbnZlcnNpb25GaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2SW52ZXJzaW9uRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfSU5WRVJTSU9OX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZTdGF0aWNUaGVtZXModGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX1NUQVRJQ19USEVNRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2U3RhdGljVGhlbWVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX1NUQVRJQ19USEVNRVN9KTtcbiAgICB9XG5cbiAgICBzdGFydEFjdGl2YXRpb24oZW1haWw6IHN0cmluZywga2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNUQVJUX0FDVElWQVRJT04sIGRhdGE6IHtlbWFpbCwga2V5fX0pO1xuICAgIH1cblxuICAgIHJlc2V0QWN0aXZhdGlvbigpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0FDVElWQVRJT059KTtcbiAgICB9XG5cbiAgICBhc3luYyBoaWRlSGlnaGxpZ2h0cyhpZHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5ISURFX0hJR0hMSUdIVFMsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIGRpc2Nvbm5lY3QoKTogdm9pZCB7XG4gICAgICAgIGlmICh0aGlzLmNoYW5nZVN1YnNjcmliZXJzLnNpemUgPiAwKSB7XG4gICAgICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzLmNsZWFyKCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UucmVtb3ZlTGlzdGVuZXIodGhpcy5vbkNoYW5nZXNSZWNlaXZlZCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJpbXBvcnQge2lzTW9iaWxlfSBmcm9tICcuLi91dGlscy9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcblxuZXhwb3J0IGZ1bmN0aW9uIGNsYXNzZXMoLi4uYXJnczogQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGJvb2xlYW59Pik6IHN0cmluZyB7XG4gICAgY29uc3QgY2xhc3Nlczogc3RyaW5nW10gPSBbXTtcbiAgICBhcmdzLmZpbHRlcigoYykgPT4gQm9vbGVhbihjKSkuZm9yRWFjaCgoYykgPT4ge1xuICAgICAgICBpZiAodHlwZW9mIGMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goYyk7XG4gICAgICAgIH0gZWxzZSBpZiAodHlwZW9mIGMgPT09ICdvYmplY3QnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goLi4uT2JqZWN0LmtleXMoYykuZmlsdGVyKChrZXkpID0+IEJvb2xlYW4oY1trZXldKSkpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIGNsYXNzZXMuam9pbignICcpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcG9zZTxUIGV4dGVuZHMgTWFsZXZpYy5Db21wb25lbnQ+KHR5cGU6IFQsIC4uLndyYXBwZXJzOiBBcnJheTwodDogVCkgPT4gVD4pOiBUIHtcbiAgICByZXR1cm4gd3JhcHBlcnMucmVkdWNlKCh0LCB3KSA9PiB3KHQpLCB0eXBlKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG9wZW5GaWxlKG9wdGlvbnM6IHtleHRlbnNpb25zOiBzdHJpbmdbXX0sIGNhbGxiYWNrOiAoY29udGVudDogc3RyaW5nKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgY29uc3QgaW5wdXQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpbnB1dCcpO1xuICAgIGlucHV0LnR5cGUgPSAnZmlsZSc7XG4gICAgaW5wdXQuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBpZiAob3B0aW9ucy5leHRlbnNpb25zICYmIG9wdGlvbnMuZXh0ZW5zaW9ucy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGlucHV0LmFjY2VwdCA9IG9wdGlvbnMuZXh0ZW5zaW9ucy5tYXAoKGV4dCkgPT4gYC4ke2V4dH1gKS5qb2luKCcsJyk7XG4gICAgfVxuICAgIGNvbnN0IHJlYWRlciA9IG5ldyBGaWxlUmVhZGVyKCk7XG4gICAgcmVhZGVyLm9ubG9hZGVuZCA9ICgpID0+IGNhbGxiYWNrKHJlYWRlci5yZXN1bHQgYXMgc3RyaW5nKTtcbiAgICBpbnB1dC5vbmNoYW5nZSA9ICgpID0+IHtcbiAgICAgICAgaWYgKGlucHV0LmZpbGVzIVswXSkge1xuICAgICAgICAgICAgcmVhZGVyLnJlYWRBc1RleHQoaW5wdXQuZmlsZXMhWzBdKTtcbiAgICAgICAgICAgIGRvY3VtZW50LmJvZHkucmVtb3ZlQ2hpbGQoaW5wdXQpO1xuICAgICAgICB9XG4gICAgfTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGlucHV0KTtcbiAgICBpbnB1dC5jbGljaygpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2F2ZUZpbGUobmFtZTogc3RyaW5nLCBjb250ZW50OiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xuICAgIGEuaHJlZiA9IFVSTC5jcmVhdGVPYmplY3RVUkwobmV3IEJsb2IoW2NvbnRlbnRdKSk7XG4gICAgYS5kb3dubG9hZCA9IG5hbWU7XG4gICAgYS5jbGljaygpO1xufVxuXG50eXBlIEFueVZvaWRGdW5jdGlvbiA9ICguLi5hcmdzOiBhbnlbXSkgPT4gdm9pZDtcblxuZXhwb3J0IGZ1bmN0aW9uIHRocm90dGxlPEYgZXh0ZW5kcyBBbnlWb2lkRnVuY3Rpb24+KGNhbGxiYWNrOiBGKTogRiB7XG4gICAgbGV0IGZyYW1lSWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICAgIHJldHVybiAoKC4uLmFyZ3M6IGFueVtdKSA9PiB7XG4gICAgICAgIGlmICghZnJhbWVJZCkge1xuICAgICAgICAgICAgY2FsbGJhY2soLi4uYXJncyk7XG4gICAgICAgICAgICBmcmFtZUlkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IChmcmFtZUlkID0gbnVsbCkpO1xuICAgICAgICB9XG4gICAgfSkgYXMgRjtcbn1cblxuaW50ZXJmYWNlIFN3aXBlRXZlbnRPYmplY3Qge1xuICAgIGNsaWVudFg6IG51bWJlcjtcbiAgICBjbGllbnRZOiBudW1iZXI7XG59XG5cbnR5cGUgU3dpcGVFdmVudEhhbmRsZXI8VCA9IHZvaWQ+ID0gKGU6IFN3aXBlRXZlbnRPYmplY3QsIG5hdGl2ZUV2ZW50OiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gVDtcbnR5cGUgU3RhcnRTd2lwZUhhbmRsZXIgPSBTd2lwZUV2ZW50SGFuZGxlcjx7bW92ZTogU3dpcGVFdmVudEhhbmRsZXI7IHVwOiBTd2lwZUV2ZW50SGFuZGxlcn0+O1xuXG5mdW5jdGlvbiBvblN3aXBlU3RhcnQoXG4gICAgc3RhcnRFdmVudE9iajogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQsXG4gICAgc3RhcnRIYW5kbGVyOiBTdGFydFN3aXBlSGFuZGxlcixcbik6IHZvaWQge1xuICAgIGNvbnN0IGlzVG91Y2hFdmVudCA9XG4gICAgICAgIHR5cGVvZiBUb3VjaEV2ZW50ICE9PSAndW5kZWZpbmVkJyAmJlxuICAgICAgICBzdGFydEV2ZW50T2JqIGluc3RhbmNlb2YgVG91Y2hFdmVudDtcbiAgICBjb25zdCB0b3VjaElkID0gaXNUb3VjaEV2ZW50XG4gICAgICAgID8gKHN0YXJ0RXZlbnRPYmopLmNoYW5nZWRUb3VjaGVzWzBdLmlkZW50aWZpZXJcbiAgICAgICAgOiBudWxsO1xuICAgIGNvbnN0IHBvaW50ZXJNb3ZlRXZlbnQgPSBpc1RvdWNoRXZlbnQgPyAndG91Y2htb3ZlJyA6ICdtb3VzZW1vdmUnO1xuICAgIGNvbnN0IHBvaW50ZXJVcEV2ZW50ID0gaXNUb3VjaEV2ZW50ID8gJ3RvdWNoZW5kJyA6ICdtb3VzZXVwJztcblxuICAgIGlmICghaXNUb3VjaEV2ZW50KSB7XG4gICAgICAgIHN0YXJ0RXZlbnRPYmoucHJldmVudERlZmF1bHQoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnZXRTd2lwZUV2ZW50T2JqZWN0KGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSB7XG4gICAgICAgIGNvbnN0IHtjbGllbnRYLCBjbGllbnRZfSA9IGlzVG91Y2hFdmVudFxuICAgICAgICAgICAgPyBnZXRUb3VjaChlIGFzIFRvdWNoRXZlbnQpXG4gICAgICAgICAgICA6IGUgYXMgTW91c2VFdmVudDtcbiAgICAgICAgcmV0dXJuIHtjbGllbnRYLCBjbGllbnRZfTtcbiAgICB9XG5cbiAgICBjb25zdCBzdGFydFNFID0gZ2V0U3dpcGVFdmVudE9iamVjdChzdGFydEV2ZW50T2JqKTtcbiAgICBjb25zdCB7bW92ZTogbW92ZUhhbmRsZXIsIHVwOiB1cEhhbmRsZXJ9ID0gc3RhcnRIYW5kbGVyKHN0YXJ0U0UsIHN0YXJ0RXZlbnRPYmopO1xuXG4gICAgZnVuY3Rpb24gZ2V0VG91Y2goZTogVG91Y2hFdmVudCkge1xuICAgICAgICByZXR1cm4gQXJyYXkuZnJvbShlLmNoYW5nZWRUb3VjaGVzKS5maW5kKFxuICAgICAgICAgICAgKHtpZGVudGlmaWVyOiBpZH0pID0+IGlkID09PSB0b3VjaElkLFxuICAgICAgICApITtcbiAgICB9XG5cbiAgICBjb25zdCBvblBvaW50ZXJNb3ZlID0gdGhyb3R0bGUoKGUpID0+IHtcbiAgICAgICAgY29uc3Qgc2UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KGUpO1xuICAgICAgICBtb3ZlSGFuZGxlcihzZSwgZSk7XG4gICAgfSk7XG5cbiAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIHVuc3Vic2NyaWJlKCk7XG4gICAgICAgIGNvbnN0IHNlID0gZ2V0U3dpcGVFdmVudE9iamVjdChlKTtcbiAgICAgICAgdXBIYW5kbGVyKHNlLCBlKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB1bnN1YnNjcmliZSgpIHtcbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSk7XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCk7XG4gICAgfVxuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyVXBFdmVudCwgb25Qb2ludGVyVXAsIHtwYXNzaXZlOiB0cnVlfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVTd2lwZUhhbmRsZXIoc3RhcnRIYW5kbGVyOiBTdGFydFN3aXBlSGFuZGxlcik6IChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gdm9pZCB7XG4gICAgcmV0dXJuIChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gb25Td2lwZVN0YXJ0KGUsIHN0YXJ0SGFuZGxlcik7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBnZXRGb250TGlzdCgpOiBQcm9taXNlPHN0cmluZ1tdPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlPHN0cmluZ1tdPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBpZiAoIWNocm9tZS5mb250U2V0dGluZ3MpIHtcbiAgICAgICAgICAgIC8vIFRvZG86IFJlbW92ZSBpdCBhcyBzb29uIGFzIEZpcmVmb3ggYW5kIEVkZ2UgZ2V0IHN1cHBvcnQuXG4gICAgICAgICAgICByZXNvbHZlKFtcbiAgICAgICAgICAgICAgICAnc2VyaWYnLFxuICAgICAgICAgICAgICAgICdzYW5zLXNlcmlmJyxcbiAgICAgICAgICAgICAgICAnbW9ub3NwYWNlJyxcbiAgICAgICAgICAgICAgICAnY3Vyc2l2ZScsXG4gICAgICAgICAgICAgICAgJ2ZhbnRhc3knLFxuICAgICAgICAgICAgICAgICdzeXN0ZW0tdWknLFxuICAgICAgICAgICAgXSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY2hyb21lLmZvbnRTZXR0aW5ncy5nZXRGb250TGlzdCgobGlzdCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgZm9udHMgPSBsaXN0Lm1hcCgoZikgPT4gZi5mb250SWQpO1xuICAgICAgICAgICAgcmVzb2x2ZShmb250cyk7XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG50eXBlIEV4dGVuc2lvblBhZ2UgPSAnZGV2dG9vbHMnIHwgJ29wdGlvbnMnIHwgJ3N0eWxlc2hlZXQtZWRpdG9yJztcblxuLy8gVE9ETyhBbnRvbik6IFRoZXJlIG11c3QgYmUgYSBiZXR0ZXIgd2F5IHRvIGRvIHRoaXNcbi8vIFRoaXMgZnVuY3Rpb24gcGluZy1wb25ncyBhIG1lc3NhZ2UgdG8gcG9zc2libGUgRGV2VG9vbHMgcG9wdXBzLlxuLy8gVGhpcyBmdW5jdGlvbiBzaG91bGQgaGF2ZSByZWFzb25hYmxlIHBlcmZvcm1hbmNlIHNpbmNlIGl0IHNlbmRzXG4vLyBtZXNzYWdlcyBvbmx5IHRvIHBvcHVwcyBhbmQgbm90IHJlZ3VsYXIgd2luZG93cy5cbmFzeW5jIGZ1bmN0aW9uIGdldEV4dGVuc2lvblBhZ2VUYWJNVjMoKTogUHJvbWlzZTxjaHJvbWUudGFicy5UYWIgfCBudWxsPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGNocm9tZS53aW5kb3dzLmdldEFsbCh7XG4gICAgICAgICAgICBwb3B1bGF0ZTogdHJ1ZSxcbiAgICAgICAgICAgIHdpbmRvd1R5cGVzOiBbJ3BvcHVwJ10sXG4gICAgICAgIH0sICh3KSA9PiB7XG4gICAgICAgICAgICBjb25zdCByZXNwb25zZXM6IEFycmF5PFByb21pc2U8c3RyaW5nPj4gPSBbXTtcbiAgICAgICAgICAgIGxldCBmb3VuZCA9IGZhbHNlO1xuICAgICAgICAgICAgZm9yIChjb25zdCB3aW5kb3cgb2Ygdykge1xuICAgICAgICAgICAgICAgIGNvbnN0IHJlc3BvbnNlID0gY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8c3RyaW5nLCAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19wb25nJz4od2luZG93LnRhYnMhWzBdIS5pZCEsICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BpbmcnLCB7ZnJhbWVJZDogMH0pO1xuICAgICAgICAgICAgICAgIHJlc3BvbnNlLnRoZW4oKHJlc3BvbnNlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChyZXNwb25zZSA9PT0gJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZycpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGZvdW5kID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlc29sdmUod2luZG93LnRhYnMhWzBdKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgIHJlc3BvbnNlcy5wdXNoKHJlc3BvbnNlKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIFByb21pc2UuYWxsKHJlc3BvbnNlcykudGhlbigoKSA9PiAhZm91bmQgJiYgcmVzb2x2ZShudWxsKSk7XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG5hc3luYyBmdW5jdGlvbiBnZXRFeHRlbnNpb25QYWdlVGFiKHVybDogc3RyaW5nKTogUHJvbWlzZTxjaHJvbWUudGFicy5UYWIgfCBudWxsPiB7XG4gICAgaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAgICAgcmV0dXJuIGdldEV4dGVuc2lvblBhZ2VUYWJNVjMoKTtcbiAgICB9XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlPGNocm9tZS50YWJzLlRhYj4oKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLnRhYnMucXVlcnkoe1xuICAgICAgICAgICAgdXJsLFxuICAgICAgICB9LCAoW3RhYl0pID0+IHJlc29sdmUodGFiIHx8IG51bGwpKTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5FeHRlbnNpb25QYWdlKHBhZ2U6IEV4dGVuc2lvblBhZ2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB1cmwgPSBjaHJvbWUucnVudGltZS5nZXRVUkwoYC91aS8ke3BhZ2V9L2luZGV4Lmh0bWxgKTtcbiAgICBpZiAoaXNNb2JpbGUgfHwgcGFnZSA9PT0gJ29wdGlvbnMnKSB7XG4gICAgICAgIGNvbnN0IGV4dGVuc2lvblBhZ2VUYWIgPSBhd2FpdCBnZXRFeHRlbnNpb25QYWdlVGFiKHVybCk7XG4gICAgICAgIGlmIChleHRlbnNpb25QYWdlVGFiICE9PSBudWxsKSB7XG4gICAgICAgICAgICBjaHJvbWUudGFicy51cGRhdGUoZXh0ZW5zaW9uUGFnZVRhYi5pZCEsIHthY3RpdmU6IHRydWV9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuY3JlYXRlKHt1cmx9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uUGFnZVRhYiA9IGF3YWl0IGdldEV4dGVuc2lvblBhZ2VUYWIodXJsKTtcbiAgICAgICAgaWYgKGV4dGVuc2lvblBhZ2VUYWIgIT09IG51bGwpIHtcbiAgICAgICAgICAgIGNocm9tZS53aW5kb3dzLnVwZGF0ZShleHRlbnNpb25QYWdlVGFiLndpbmRvd0lkLCB7Zm9jdXNlZDogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUud2luZG93cy5jcmVhdGUoe1xuICAgICAgICAgICAgICAgIHR5cGU6ICdwb3B1cCcsXG4gICAgICAgICAgICAgICAgdXJsLFxuICAgICAgICAgICAgICAgIHdpZHRoOiA4MDAsXG4gICAgICAgICAgICAgICAgaGVpZ2h0OiA2MDAsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9XG4gICAgfVxufVxuIiwiaW1wb3J0IHtjbGFzc2VzfSBmcm9tICcuLi91dGlscyc7XG5cbmZ1bmN0aW9uIHRvQXJyYXk8VD4oeDogVCB8IFRbXSk6IFRbXSB7XG4gICAgcmV0dXJuIEFycmF5LmlzQXJyYXkoeCkgPyB4IDogW3hdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbWVyZ2VDbGFzcyhcbiAgICBjbHM6IHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9IHwgQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0+LFxuICAgIHByb3BzQ2xzOiBzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fSB8IEFycmF5PHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9PiB8IHVuZGVmaW5lZFxuKTogc3RyaW5nIHtcbiAgICBjb25zdCBub3JtYWxpemVkID0gdG9BcnJheShjbHMpLmNvbmNhdCh0b0FycmF5KHByb3BzQ2xzKSk7XG4gICAgcmV0dXJuIGNsYXNzZXMoLi4ubm9ybWFsaXplZCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBvbWl0QXR0cnMob21pdDogc3RyaW5nW10sIGF0dHJzOiBNYWxldmljLk5vZGVBdHRycyk6IE1hbGV2aWMuTm9kZUF0dHJzPEVsZW1lbnQsIEVsZW1lbnQ+IHtcbiAgICBjb25zdCByZXN1bHQ6IE1hbGV2aWMuTm9kZUF0dHJzID0ge307XG4gICAgT2JqZWN0LmtleXMoYXR0cnMpLmZvckVhY2goKGtleSkgPT4ge1xuICAgICAgICBpZiAob21pdC5pbmRleE9mKGtleSkgPCAwKSB7XG4gICAgICAgICAgICByZXN1bHRba2V5XSA9IGF0dHJzW2tleV07XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNFbGVtZW50SGlkZGVuKGVsZW1lbnQ6IEhUTUxFbGVtZW50KTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIGVsZW1lbnQub2Zmc2V0UGFyZW50ID09PSBudWxsO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHttZXJnZUNsYXNzLCBvbWl0QXR0cnN9IGZyb20gJy4uL3V0aWxzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQnV0dG9uKHByb3BzOiBNYWxldmljLk5vZGVBdHRycywgLi4uY2hpbGRyZW46IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ2J1dHRvbicsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJ10sIHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxidXR0b24gY2xhc3M9e2Nsc30gey4uLmF0dHJzfT5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnV0dG9uX193cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVufVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L2J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHttZXJnZUNsYXNzLCBvbWl0QXR0cnN9IGZyb20gJy4uL3V0aWxzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQ2hlY2tCb3gocHJvcHM6IE1hbGV2aWMuTm9kZUF0dHJzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygnY2hlY2tib3gnLCBwcm9wcy5jbGFzcyk7XG4gICAgY29uc3QgYXR0cnMgPSBvbWl0QXR0cnMoWydjbGFzcycsICdjaGVja2VkJywgJ29uY2hhbmdlJ10sIHByb3BzKTtcbiAgICBjb25zdCBjaGVjayA9IChkb21Ob2RlOiBIVE1MSW5wdXRFbGVtZW50KSA9PiBkb21Ob2RlLmNoZWNrZWQgPSBCb29sZWFuKHByb3BzLmNoZWNrZWQpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGxhYmVsIGNsYXNzPXtjbHN9IHsuLi5hdHRyc30+XG4gICAgICAgICAgICA8aW5wdXRcbiAgICAgICAgICAgICAgICBjbGFzcz1cImNoZWNrYm94X19pbnB1dFwiXG4gICAgICAgICAgICAgICAgdHlwZT1cImNoZWNrYm94XCJcbiAgICAgICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5jaGVja2VkfVxuICAgICAgICAgICAgICAgIG9uY2hhbmdlPXtwcm9wcy5vbmNoYW5nZX1cbiAgICAgICAgICAgICAgICBvbnJlbmRlcj17Y2hlY2t9XG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGVja2JveF9fY2hlY2ttYXJrXCI+PC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGVja2JveF9fY29udGVudFwiPntjaGlsZHJlbn08L3NwYW4+XG4gICAgICAgIDwvbGFiZWw+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmZ1bmN0aW9uIENvbnRyb2xHcm91cChcbiAgICBwcm9wczoge2NsYXNzPzogc3RyaW5nfSxcbiAgICBjb250cm9sOiBNYWxldmljLlNwZWMsXG4gICAgZGVzY3JpcHRpb246IE1hbGV2aWMuU3BlYyxcbikge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXAnLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAge2NvbnRyb2x9XG4gICAgICAgICAgICB7ZGVzY3JpcHRpb259XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBDb250cm9sKHByb3BzOiB7Y2xhc3M/OiBzdHJpbmd9LCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb250cm9sLWdyb3VwX19jb250cm9sJywgcHJvcHMuY2xhc3NdfSA+XG4gICAgICAgICAgICB7Li4uY29udGVudH1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIERlc2NyaXB0aW9uKHByb3BzOiB7Y2xhc3M/OiBzdHJpbmd9LCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb250cm9sLWdyb3VwX19kZXNjcmlwdGlvbicsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICB7Li4uY29udGVudH1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oQ29udHJvbEdyb3VwLCB7Q29udHJvbCwgRGVzY3JpcHRpb259KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCBDaGVja0JveCBmcm9tICcuLi9jaGVja2JveCc7XG5pbXBvcnQgQ29udHJvbEdyb3VwIGZyb20gJy4uL2NvbnRyb2wtZ3JvdXAvY29udHJvbC1ncm91cCc7XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIENoZWNrQnV0dG9uKHByb3BzOiB7Y2hlY2tlZDogYm9vbGVhbjsgbGFiZWw6IHN0cmluZzsgZGVzY3JpcHRpb246IHN0cmluZzsgb25DaGFuZ2U6IChjaGVja2VkOiBib29sZWFuKSA9PiB2b2lkfSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXAgY2xhc3M9XCJjaGVjay1idXR0b25cIj5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJjaGVjay1idXR0b25fX2NoZWNrYm94XCJcbiAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuY2hlY2tlZH1cbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gcHJvcHMub25DaGFuZ2UoZS50YXJnZXQuY2hlY2tlZCl9XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICB7cHJvcHMubGFiZWx9XG4gICAgICAgICAgICAgICAgPC9DaGVja0JveD5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uIGNsYXNzPVwiY2hlY2stYnV0dG9uX19kZXNjcmlwdGlvblwiPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5kZXNjcmlwdGlvbn1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiLy8gZXZhbE1hdGggaXMgYSBmdW5jdGlvbiB0aGF0J3MgYWJsZSB0byBldmFsdWF0ZXMgYSBtYXRoZW1hdGljYWwgZXhwcmVzc2lvbiBhbmQgcmV0dXJuIGl0J3Mgb3V0cHV0LlxuLy9cbi8vIEludGVybmFsbHkgaXQgdXNlcyB0aGUgU2h1bnRpbmcgWWFyZCBhbGdvcml0aG0uIEZpcnN0IGl0IHByb2R1Y2VzIGEgcmV2ZXJzZSBwb2xpc2ggbm90YXRpb24oUlBOKSBzdGFjay5cbi8vIEV4YW1wbGU6IDEgKyAyICogMyAtPiBbMSwgMiwgMywgKiwgK10gd2hpY2ggd2l0aCBwYXJlbnRoZXNlcyBtZWFucyAxICgyIDMgKikgK1xuLy9cbi8vIFRoZW4gaXQgZXZhbHVhdGVzIHRoZSBSUE4gc3RhY2sgYW5kIHJldHVybnMgdGhlIG91dHB1dC5cbmV4cG9ydCBmdW5jdGlvbiBldmFsTWF0aChleHByZXNzaW9uOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIC8vIFN0YWNrIHdoZXJlIG9wZXJhdG9ycyAmIG51bWJlcnMgYXJlIHN0b3JlZCBpbiBSUE4uXG4gICAgY29uc3QgcnBuU3RhY2s6IHN0cmluZ1tdID0gW107XG4gICAgLy8gVGhlIHdvcmtpbmcgc3RhY2sgd2hlcmUgbmV3IHRva2VucyBhcmUgcHVzaGVkLlxuICAgIGNvbnN0IHdvcmtpbmdTdGFjazogc3RyaW5nW10gPSBbXTtcblxuICAgIGxldCBsYXN0VG9rZW46IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICAvLyBJdGVyYXRlIG92ZXIgdGhlIGV4cHJlc3Npb24uXG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IGV4cHJlc3Npb24ubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3QgdG9rZW4gPSBleHByZXNzaW9uW2ldO1xuXG4gICAgICAgIC8vIFNraXAgaWYgdGhlIHRva2VuIGlzIGVtcHR5IG9yIGEgd2hpdGVzcGFjZS5cbiAgICAgICAgaWYgKCF0b2tlbiB8fCB0b2tlbiA9PT0gJyAnKSB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIElzIHRoZSB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICBpZiAob3BlcmF0b3JzLmhhcyh0b2tlbikpIHtcbiAgICAgICAgICAgIGNvbnN0IG9wID0gb3BlcmF0b3JzLmdldCh0b2tlbik7XG5cbiAgICAgICAgICAgIC8vIEdvIHRyb3VnaCB0aGUgd29ya2luZ3N0YWNrIGFuZCBkZXRlcm1pbmUgaXQncyBwbGFjZSBpbiB0aGUgd29ya2luZ1N0YWNrXG4gICAgICAgICAgICB3aGlsZSAod29ya2luZ1N0YWNrLmxlbmd0aCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGN1cnJlbnRPcCA9IG9wZXJhdG9ycy5nZXQod29ya2luZ1N0YWNrWzBdKTtcbiAgICAgICAgICAgICAgICBpZiAoIWN1cnJlbnRPcCkge1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICAvLyBJcyB0aGUgY3VycmVudCBvcGVyYXRpb24gZXF1YWwgb3IgbGVzcyB0aGFuIHRoZSBjdXJyZW50IG9wZXJhdGlvbj9cbiAgICAgICAgICAgICAgICAvLyBUaGVuIG1vdmUgdGhhdCBvcGVyYXRpb24gdG8gdGhlIHJwblN0YWNrLlxuICAgICAgICAgICAgICAgIGlmIChvcCEubGVzc09yRXF1YWxUaGFuKGN1cnJlbnRPcCkpIHtcbiAgICAgICAgICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh3b3JraW5nU3RhY2suc2hpZnQoKSEpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIEFkZCB0aGUgb3BlcmF0aW9uIHRvIHRoZSB3b3JraW5nU3RhY2suXG4gICAgICAgICAgICB3b3JraW5nU3RhY2sudW5zaGlmdCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSB3YXMgdGhlIGxhc3QgdG9rZW4gYSBvcGVyYXRvcj9cbiAgICAgICAgfSBlbHNlIGlmICghbGFzdFRva2VuIHx8IG9wZXJhdG9ycy5oYXMobGFzdFRva2VuKSkge1xuICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSBqdXN0IGFwcGVuZCB0aGUgcmVzdWx0IHRvIHRoZSBsYXN0IHRva2VuKGUuZy4gbXVsdGlwbGUgZGlnaXRzIG51bWJlcnMpLlxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcnBuU3RhY2tbcnBuU3RhY2subGVuZ3RoIC0gMV0gKz0gdG9rZW47XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2V0IHRoZSBsYXN0IHRva2VuLlxuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbjtcbiAgICB9XG5cbiAgICAvLyBQdXNoIHRoZSB3b3JraW5nIHN0YWNrIG9uIHRvcCBvZiB0aGUgcnBuU3RhY2suXG4gICAgcnBuU3RhY2sucHVzaCguLi53b3JraW5nU3RhY2spO1xuXG4gICAgLy8gTm93IGV2YWx1YXRlIHRoZSBycG5TdGFjay5cbiAgICBjb25zdCBzdGFjazogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gcnBuU3RhY2subGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHJwblN0YWNrW2ldKTtcbiAgICAgICAgaWYgKG9wKSB7XG4gICAgICAgICAgICAvLyBHZXQgdGhlIGFyZ3VtZW50cyBvZiBmb3IgdGhlIG9wZXJhdGlvbihmaXJzdCB0d28gaW4gdGhlIHN0YWNrKS5cbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSBzdGFjay5zcGxpY2UoMCwgMik7XG4gICAgICAgICAgICAvLyBFeGN1dGUgaXQsIGJlY2F1c2Ugb2YgcmV2ZXJzZSBub3RhdGlvbiB3ZSBmaXJzdCBwYXNzIHNlY29uZCBpdGVtIHRoZW4gdGhlIGZpcnN0IGl0ZW0uXG4gICAgICAgICAgICBzdGFjay5wdXNoKG9wLmV4ZWMoYXJnc1sxXSwgYXJnc1swXSkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgLy8gQWRkIHRoZSBudW1iZXIgdG8gdGhlIHN0YWNrLlxuICAgICAgICAgICAgc3RhY2sudW5zaGlmdChwYXJzZUZsb2F0KHJwblN0YWNrW2ldKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gc3RhY2tbMF07XG59XG5cbi8vIE9wZXJhdG9yIGNsYXNzICBkZWZpbmVzIGEgb3BlcmF0b3IgdGhhdCBjYW4gYmUgcGFyc2VkICYgZXZhbHVhdGVkIGJ5IGV2YWxNYXRoLlxuY2xhc3MgT3BlcmF0b3Ige1xuICAgIHByaXZhdGUgcHJlY2VuZGNlOiBudW1iZXI7XG4gICAgcHJpdmF0ZSBleGVjTWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXI7XG5cbiAgICBjb25zdHJ1Y3RvcihwcmVjZWRlbmNlOiBudW1iZXIsIG1ldGhvZDogKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcikgPT4gbnVtYmVyKSB7XG4gICAgICAgIHRoaXMucHJlY2VuZGNlID0gcHJlY2VkZW5jZTtcbiAgICAgICAgdGhpcy5leGVjTWV0aG9kID0gbWV0aG9kO1xuICAgIH1cblxuICAgIGV4ZWMobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuZXhlY01ldGhvZChsZWZ0LCByaWdodCk7XG4gICAgfVxuXG4gICAgbGVzc09yRXF1YWxUaGFuKG9wOiBPcGVyYXRvcikge1xuICAgICAgICByZXR1cm4gdGhpcy5wcmVjZW5kY2UgPD0gb3AucHJlY2VuZGNlO1xuICAgIH1cbn1cblxuY29uc3Qgb3BlcmF0b3JzOiBSZWFkb25seTxNYXA8c3RyaW5nLCBPcGVyYXRvcj4+ID0gbmV3IE1hcChbXG4gICAgWycrJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCArIHJpZ2h0KV0sXG4gICAgWyctJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAtIHJpZ2h0KV0sXG4gICAgWycqJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAqIHJpZ2h0KV0sXG4gICAgWycvJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAvIHJpZ2h0KV0sXG5dKTtcbiIsImltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZH0gZnJvbSAnLi9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5sZXQgb3ZlcnJpZGU6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcblxubGV0IHF1ZXJ5OiBNZWRpYVF1ZXJ5TGlzdCB8IG51bGwgPSBudWxsO1xuY29uc3Qgb25DaGFuZ2U6ICh7bWF0Y2hlc306IHttYXRjaGVzOiBib29sZWFufSkgPT4gdm9pZCA9ICh7bWF0Y2hlc30pID0+IGxpc3RlbmVycy5mb3JFYWNoKChsaXN0ZW5lcikgPT4gbGlzdGVuZXIobWF0Y2hlcykpO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDwoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3RvcihjYWxsYmFjazogKGlzRGFyazogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICAgIGxpc3RlbmVycy5hZGQoY2FsbGJhY2spO1xuICAgIGlmIChxdWVyeSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIHF1ZXJ5ID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpO1xuICAgIGlmIChpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkKSB7XG4gICAgICAgIC8vIE1lZGlhUXVlcnlMaXN0IGNoYW5nZSBldmVudCBpcyBub3QgY2FuY2VsbGFibGUgYW5kIGRvZXMgbm90IGJ1YmJsZVxuICAgICAgICBxdWVyeS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkuYWRkTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHN0b3BDb2xvclNjaGVtZUNoYW5nZURldGVjdG9yKCk6IHZvaWQge1xuICAgIGlmICghcXVlcnkgfHwgIW9uQ2hhbmdlKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgb25DaGFuZ2UpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIHF1ZXJ5LnJlbW92ZUxpc3RlbmVyKG9uQ2hhbmdlKTtcbiAgICB9XG4gICAgbGlzdGVuZXJzLmNsZWFyKCk7XG4gICAgcXVlcnkgPSBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZW11bGF0ZUNvbG9yU2NoZW1lKGNvbG9yU2NoZW1lOiAnbGlnaHQnIHwgJ2RhcmsnKTogdm9pZCB7XG4gICAgaWYgKF9fVEVTVF9fKSB7XG4gICAgICAgIGNvbnN0IGlzRGFyayA9IGNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgICAgIG92ZXJyaWRlID0gaXNEYXJrO1xuICAgICAgICBsaXN0ZW5lcnMuZm9yRWFjaCgobCkgPT4gbChpc0RhcmspKTtcbiAgICB9XG59XG5cbmV4cG9ydCBjb25zdCBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCA9ICgpOiBib29sZWFuID0+IChfX1RFU1RfXyAmJiB0eXBlb2Ygb3ZlcnJpZGUgPT09ICdib29sZWFuJykgPyBvdmVycmlkZSA6IChxdWVyeSB8fCBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJykpLm1hdGNoZXM7XG4iLCJleHBvcnQgaW50ZXJmYWNlIFRleHRSYW5nZSB7XG4gICAgc3RhcnQ6IG51bWJlcjtcbiAgICBlbmQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHRQb3NpdGlvbk1lc3NhZ2UodGV4dDogc3RyaW5nLCBpbmRleDogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBpZiAoIWlzRmluaXRlKGluZGV4KSkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoYFdyb25nIGNoYXIgaW5kZXggJHtpbmRleH1gKTtcbiAgICB9XG4gICAgbGV0IG1lc3NhZ2UgPSAnJztcbiAgICBsZXQgbGluZSA9IDA7XG4gICAgbGV0IHByZXZMbjogbnVtYmVyO1xuICAgIGxldCBuZXh0TG4gPSAwO1xuICAgIGRvIHtcbiAgICAgICAgbGluZSsrO1xuICAgICAgICBwcmV2TG4gPSBuZXh0TG47XG4gICAgICAgIG5leHRMbiA9IHRleHQuaW5kZXhPZignXFxuJywgcHJldkxuICsgMSk7XG4gICAgfSB3aGlsZSAobmV4dExuID49IDAgJiYgbmV4dExuIDw9IGluZGV4KTtcbiAgICBjb25zdCBjb2x1bW4gPSBpbmRleCAtIHByZXZMbjtcbiAgICBtZXNzYWdlICs9IGBsaW5lICR7bGluZX0sIGNvbHVtbiAke2NvbHVtbn1gO1xuICAgIG1lc3NhZ2UgKz0gJ1xcbic7XG4gICAgaWYgKGluZGV4IDwgdGV4dC5sZW5ndGgpIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyhwcmV2TG4gKyAxLCBuZXh0TG4pO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIG1lc3NhZ2UgKz0gdGV4dC5zdWJzdHJpbmcodGV4dC5sYXN0SW5kZXhPZignXFxuJykgKyAxKTtcbiAgICB9XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBtZXNzYWdlICs9IGAke25ldyBBcnJheShjb2x1bW4pLmpvaW4oJy0nKX1eYDtcbiAgICByZXR1cm4gbWVzc2FnZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHREaWZmSW5kZXgoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IHNob3J0ID0gTWF0aC5taW4oYS5sZW5ndGgsIGIubGVuZ3RoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNob3J0OyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGlmIChhLmxlbmd0aCAhPT0gYi5sZW5ndGgpIHtcbiAgICAgICAgcmV0dXJuIHNob3J0O1xuICAgIH1cbiAgICByZXR1cm4gLTE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUFycmF5KHRleHQ6IHN0cmluZyk6IHN0cmluZ1tdIHtcbiAgICByZXR1cm4gdGV4dC5yZXBsYWNlKC9cXHIvZywgJycpXG4gICAgICAgIC5zcGxpdCgnXFxuJylcbiAgICAgICAgLm1hcCgocykgPT4gcy50cmltKCkpXG4gICAgICAgIC5maWx0ZXIoKHMpID0+IHMpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0QXJyYXkoYXJyOiByZWFkb25seSBzdHJpbmdbXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGFyci5jb25jYXQoJycpLmpvaW4oJ1xcbicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlcyhyZWdleDogUmVnRXhwLCBpbnB1dDogc3RyaW5nLCBncm91cCA9IDApOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgbWF0Y2hlczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaChtW2dyb3VwXSk7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaGVzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlc1dpdGhPZmZzZXRzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4ge1xuICAgIGNvbnN0IG1hdGNoZXM6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaCh7dGV4dDogbVtncm91cF0sIG9mZnNldDogbS5pbmRleCF9KTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRTdHJpbmdTaXplKHZhbHVlOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIHJldHVybiB2YWx1ZS5sZW5ndGggKiAyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0SGFzaENvZGUodGV4dDogc3RyaW5nKTogbnVtYmVyIHtcbiAgICBjb25zdCBsZW4gPSB0ZXh0Lmxlbmd0aDtcbiAgICBsZXQgaGFzaCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBjID0gdGV4dC5jaGFyQ29kZUF0KGkpO1xuICAgICAgICBoYXNoID0gKChoYXNoIDw8IDUpIC0gaGFzaCArIGMpICYgNDI5NDk2NzI5NTtcbiAgICB9XG4gICAgcmV0dXJuIGhhc2g7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVSZWdFeHBTcGVjaWFsQ2hhcnMoaW5wdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGlucHV0LnJlcGxhY2VBbGwoL1tcXF4kLiorP1xcKFxcKVxcW1xcXXt9fFxcLVxcXFxdL2csICdcXFxcJCYnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFBhcmVudGhlc2VzUmFuZ2UoaW5wdXQ6IHN0cmluZywgc2VhcmNoU3RhcnRJbmRleCA9IDApOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICByZXR1cm4gZ2V0T3BlbkNsb3NlUmFuZ2UoaW5wdXQsIHNlYXJjaFN0YXJ0SW5kZXgsICcoJywgJyknLCBbXSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRPcGVuQ2xvc2VSYW5nZShcbiAgICBpbnB1dDogc3RyaW5nLFxuICAgIHNlYXJjaFN0YXJ0SW5kZXg6IG51bWJlcixcbiAgICBvcGVuVG9rZW46IHN0cmluZyxcbiAgICBjbG9zZVRva2VuOiBzdHJpbmcsXG4gICAgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10sXG4pOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICBsZXQgaW5kZXhPZjogKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBudW1iZXI7XG4gICAgaWYgKGV4Y2x1ZGVSYW5nZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIGluZGV4T2YgPSAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IGlucHV0LmluZGV4T2YodG9rZW4sIHBvcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgdG9rZW4sIHBvcywgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuXG4gICAgY29uc3Qge2xlbmd0aH0gPSBpbnB1dDtcbiAgICBsZXQgZGVwdGggPSAwO1xuICAgIGxldCBmaXJzdE9wZW5JbmRleCA9IC0xO1xuICAgIGZvciAobGV0IGkgPSBzZWFyY2hTdGFydEluZGV4OyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZmlyc3RPcGVuSW5kZXggPSBvcGVuSW5kZXg7XG4gICAgICAgICAgICBkZXB0aCsrO1xuICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGNsb3NlSW5kZXggPSBpbmRleE9mKGNsb3NlVG9rZW4sIGkpO1xuICAgICAgICAgICAgaWYgKGNsb3NlSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCB8fCBjbG9zZUluZGV4IDw9IG9wZW5JbmRleCkge1xuICAgICAgICAgICAgICAgIGRlcHRoLS07XG4gICAgICAgICAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7c3RhcnQ6IGZpcnN0T3BlbkluZGV4LCBlbmQ6IGNsb3NlSW5kZXggKyAxfTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgaSA9IGNsb3NlSW5kZXg7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZWFyY2g6IHN0cmluZywgcG9zaXRpb246IG51bWJlciwgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pIHtcbiAgICBjb25zdCBpID0gaW5wdXQuaW5kZXhPZihzZWFyY2gsIHBvc2l0aW9uKTtcbiAgICBjb25zdCBleGNsdXNpb24gPSBleGNsdWRlUmFuZ2VzLmZpbmQoKHIpID0+IGkgPj0gci5zdGFydCAmJiBpIDwgci5lbmQpO1xuICAgIGlmIChleGNsdXNpb24pIHtcbiAgICAgICAgcmV0dXJuIGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQsIHNlYXJjaCwgZXhjbHVzaW9uLmVuZCwgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuICAgIHJldHVybiBpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3BsaXRFeGNsdWRpbmcoaW5wdXQ6IHN0cmluZywgc2VwYXJhdG9yOiBzdHJpbmcsIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBjb21tYUluZGV4ID0gLTE7XG4gICAgbGV0IGN1cnJJbmRleCA9IDA7XG4gICAgd2hpbGUgKChjb21tYUluZGV4ID0gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VwYXJhdG9yLCBjdXJySW5kZXgsIGV4Y2x1ZGVSYW5nZXMpKSA+PSAwKSB7XG4gICAgICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCwgY29tbWFJbmRleCkudHJpbSgpKTtcbiAgICAgICAgY3VyckluZGV4ID0gY29tbWFJbmRleCArIDE7XG4gICAgfVxuICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCkudHJpbSgpKTtcbiAgICByZXR1cm4gcGFydHM7XG59XG4iLCJpbXBvcnQge2V2YWxNYXRofSBmcm9tICcuL21hdGgtZXZhbCc7XG5pbXBvcnQge2lzU3lzdGVtRGFya01vZGVFbmFibGVkfSBmcm9tICcuL21lZGlhLXF1ZXJ5JztcbmltcG9ydCB7Z2V0UGFyZW50aGVzZXNSYW5nZX0gZnJvbSAnLi90ZXh0JztcblxuZXhwb3J0IGludGVyZmFjZSBSR0JBIHtcbiAgICByOiBudW1iZXI7XG4gICAgZzogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbiAgICBhPzogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEhTTEEge1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgbDogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmNvbnN0IGhzbGFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEhTTEE+KCk7XG5jb25zdCByZ2JhUGFyc2VDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBSR0JBPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb2xvcldpdGhDYWNoZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICAkY29sb3IgPSAkY29sb3IudHJpbSgpO1xuICAgIGlmIChyZ2JhUGFyc2VDYWNoZS5oYXMoJGNvbG9yKSkge1xuICAgICAgICByZXR1cm4gcmdiYVBhcnNlQ2FjaGUuZ2V0KCRjb2xvcikhO1xuICAgIH1cbiAgICAvLyBXZSBjYW5ub3QgX3JlYWxseV8gcGFyc2UgYW55IGNvbG9yIHdoaWNoIGhhcyB0aGUgY2FsYygpIGV4cHJlc3Npb24sXG4gICAgLy8gc28gd2UgdHJ5IG91ciBiZXN0IHRvIHJlbW92ZSB0aG9zZSBhbmQgdGhlbiBwYXJzZSB0aGUgdmFsdWUuXG4gICAgaWYgKCRjb2xvci5pbmNsdWRlcygnY2FsYygnKSkge1xuICAgICAgICAkY29sb3IgPSBsb3dlckNhbGNFeHByZXNzaW9uKCRjb2xvcik7XG4gICAgfVxuICAgIGNvbnN0IGNvbG9yID0gcGFyc2UoJGNvbG9yKTtcbiAgICBpZiAoY29sb3IpIHtcbiAgICAgICAgcmdiYVBhcnNlQ2FjaGUuc2V0KCRjb2xvciwgY29sb3IpO1xuICAgICAgICByZXR1cm4gY29sb3I7XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VUb0hTTFdpdGhDYWNoZShjb2xvcjogc3RyaW5nKTogSFNMQSB8IG51bGwge1xuICAgIGlmIChoc2xhUGFyc2VDYWNoZS5oYXMoY29sb3IpKSB7XG4gICAgICAgIHJldHVybiBoc2xhUGFyc2VDYWNoZS5nZXQoY29sb3IpITtcbiAgICB9XG4gICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcik7XG4gICAgaWYgKCFyZ2IpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGNvbnN0IGhzbCA9IHJnYlRvSFNMKHJnYik7XG4gICAgaHNsYVBhcnNlQ2FjaGUuc2V0KGNvbG9yLCBoc2wpO1xuICAgIHJldHVybiBoc2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGVhckNvbG9yQ2FjaGUoKTogdm9pZCB7XG4gICAgaHNsYVBhcnNlQ2FjaGUuY2xlYXIoKTtcbiAgICByZ2JhUGFyc2VDYWNoZS5jbGVhcigpO1xufVxuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9IU0xfYW5kX0hTVlxuZXhwb3J0IGZ1bmN0aW9uIGhzbFRvUkdCKHtoLCBzLCBsLCBhID0gMX06IEhTTEEpOiBSR0JBIHtcbiAgICBpZiAocyA9PT0gMCkge1xuICAgICAgICBjb25zdCBbciwgYiwgZ10gPSBbbCwgbCwgbF0ubWFwKCh4KSA9PiBNYXRoLnJvdW5kKHggKiAyNTUpKTtcbiAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICB9XG5cbiAgICBjb25zdCBjID0gKDEgLSBNYXRoLmFicygyICogbCAtIDEpKSAqIHM7XG4gICAgY29uc3QgeCA9IGMgKiAoMSAtIE1hdGguYWJzKChoIC8gNjApICUgMiAtIDEpKTtcbiAgICBjb25zdCBtID0gbCAtIGMgLyAyO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IChcbiAgICAgICAgaCA8IDYwID8gW2MsIHgsIDBdIDpcbiAgICAgICAgICAgIGggPCAxMjAgPyBbeCwgYywgMF0gOlxuICAgICAgICAgICAgICAgIGggPCAxODAgPyBbMCwgYywgeF0gOlxuICAgICAgICAgICAgICAgICAgICBoIDwgMjQwID8gWzAsIHgsIGNdIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIGggPCAzMDAgPyBbeCwgMCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIFtjLCAwLCB4XVxuICAgICkubWFwKChuKSA9PiBNYXRoLnJvdW5kKChuICsgbSkgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IU0woe3I6IHIyNTUsIGc6IGcyNTUsIGI6IGIyNTUsIGEgPSAxfTogUkdCQSk6IEhTTEEge1xuICAgIGNvbnN0IHIgPSByMjU1IC8gMjU1O1xuICAgIGNvbnN0IGcgPSBnMjU1IC8gMjU1O1xuICAgIGNvbnN0IGIgPSBiMjU1IC8gMjU1O1xuXG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgYyA9IG1heCAtIG1pbjtcblxuICAgIGNvbnN0IGwgPSAobWF4ICsgbWluKSAvIDI7XG5cbiAgICBpZiAoYyA9PT0gMCkge1xuICAgICAgICByZXR1cm4ge2g6IDAsIHM6IDAsIGwsIGF9O1xuICAgIH1cblxuICAgIGxldCBoID0gKFxuICAgICAgICBtYXggPT09IHIgPyAoKChnIC0gYikgLyBjKSAlIDYpIDpcbiAgICAgICAgICAgIG1heCA9PT0gZyA/ICgoYiAtIHIpIC8gYyArIDIpIDpcbiAgICAgICAgICAgICAgICAoKHIgLSBnKSAvIGMgKyA0KVxuICAgICkgKiA2MDtcbiAgICBpZiAoaCA8IDApIHtcbiAgICAgICAgaCArPSAzNjA7XG4gICAgfVxuXG4gICAgY29uc3QgcyA9IGMgLyAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpO1xuXG4gICAgcmV0dXJuIHtoLCBzLCBsLCBhfTtcbn1cblxuZnVuY3Rpb24gdG9GaXhlZChuOiBudW1iZXIsIGRpZ2l0cyA9IDApOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVkID0gbi50b0ZpeGVkKGRpZ2l0cyk7XG4gICAgaWYgKGRpZ2l0cyA9PT0gMCkge1xuICAgICAgICByZXR1cm4gZml4ZWQ7XG4gICAgfVxuICAgIGNvbnN0IGRvdCA9IGZpeGVkLmluZGV4T2YoJy4nKTtcbiAgICBpZiAoZG90ID49IDApIHtcbiAgICAgICAgY29uc3QgemVyb3NNYXRjaCA9IGZpeGVkLm1hdGNoKC8wKyQvKTtcbiAgICAgICAgaWYgKHplcm9zTWF0Y2gpIHtcbiAgICAgICAgICAgIGlmICh6ZXJvc01hdGNoLmluZGV4ID09PSBkb3QgKyAxKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCBkb3QpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCB6ZXJvc01hdGNoLmluZGV4KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZml4ZWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZ2JUb1N0cmluZyhyZ2I6IFJHQkEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtyLCBnLCBiLCBhfSA9IHJnYjtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgcmdiYSgke3RvRml4ZWQocil9LCAke3RvRml4ZWQoZyl9LCAke3RvRml4ZWQoYil9LCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgcmdiKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0pYDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvSGV4U3RyaW5nKHtyLCBnLCBiLCBhfTogUkdCQSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAjJHsoYSAhPSBudWxsICYmIGEgPCAxID8gW3IsIGcsIGIsIE1hdGgucm91bmQoYSAqIDI1NSldIDogW3IsIGcsIGJdKS5tYXAoKHgpID0+IHtcbiAgICAgICAgcmV0dXJuIGAke3ggPCAxNiA/ICcwJyA6ICcnfSR7eC50b1N0cmluZygxNil9YDtcbiAgICB9KS5qb2luKCcnKX1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9TdHJpbmcoaHNsOiBIU0xBKTogc3RyaW5nIHtcbiAgICBjb25zdCB7aCwgcywgbCwgYX0gPSBoc2w7XG4gICAgaWYgKGEgIT0gbnVsbCAmJiBhIDwgMSkge1xuICAgICAgICByZXR1cm4gYGhzbGEoJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lLCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgaHNsKCR7dG9GaXhlZChoKX0sICR7dG9GaXhlZChzICogMTAwKX0lLCAke3RvRml4ZWQobCAqIDEwMCl9JSlgO1xufVxuXG5jb25zdCByZ2JNYXRjaCA9IC9ecmdiYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoc2xNYXRjaCA9IC9eaHNsYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoZXhNYXRjaCA9IC9eI1swLTlhLWZdKyQvaTtcblxuY29uc3Qgc3VwcG9ydGVkQ29sb3JGdW5jcyA9IFtcbiAgICAnY29sb3InLFxuICAgICdjb2xvci1taXgnLFxuICAgICdod2InLFxuICAgICdsYWInLFxuICAgICdsY2gnLFxuICAgICdva2xhYicsXG4gICAgJ29rbGNoJyxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBjID0gJGNvbG9yLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChjLmluY2x1ZGVzKCcoZnJvbSAnKSkge1xuICAgICAgICBpZiAoYy5pbmRleE9mKCcoZnJvbScpICE9PSBjLmxhc3RJbmRleE9mKCcoZnJvbScpKSB7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChyZ2JNYXRjaCkpIHtcbiAgICAgICAgaWYgKGMuc3RhcnRzV2l0aCgncmdiKCMnKSB8fCBjLnN0YXJ0c1dpdGgoJ3JnYmEoIycpKSB7XG4gICAgICAgICAgICBpZiAoYy5sYXN0SW5kZXhPZigncmdiJykgPiAwKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcGFyc2VSR0IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMubWF0Y2goaHNsTWF0Y2gpKSB7XG4gICAgICAgIHJldHVybiBwYXJzZUhTTChjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoZXhNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSGV4KGMpO1xuICAgIH1cblxuICAgIGlmIChrbm93bkNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldENvbG9yQnlOYW1lKGMpO1xuICAgIH1cblxuICAgIGlmIChzeXN0ZW1Db2xvcnMuaGFzKGMpKSB7XG4gICAgICAgIHJldHVybiBnZXRTeXN0ZW1Db2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYyA9PT0gJ3RyYW5zcGFyZW50Jykge1xuICAgICAgICByZXR1cm4ge3I6IDAsIGc6IDAsIGI6IDAsIGE6IDB9O1xuICAgIH1cblxuICAgIGlmIChcbiAgICAgICAgYy5lbmRzV2l0aCgnKScpICYmXG4gICAgICAgIHN1cHBvcnRlZENvbG9yRnVuY3Muc29tZShcbiAgICAgICAgICAgIChmbikgPT4gYy5zdGFydHNXaXRoKGZuKSAmJiBjW2ZuLmxlbmd0aF0gPT09ICcoJyAmJiBjLmxhc3RJbmRleE9mKGZuKSA9PT0gMFxuICAgICAgICApXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLnN0YXJ0c1dpdGgoJ2xpZ2h0LWRhcmsoJykgJiYgYy5lbmRzV2l0aCgnKScpKSB7XG4gICAgICAgIC8vIGxpZ2h0LWRhcmsoW2NvbG9yKCldLCBbY29sb3IoKV0pXG4gICAgICAgIGNvbnN0IG1hdGNoID0gYy5tYXRjaCgvXmxpZ2h0LWRhcmtcXChcXHMqKFthLXpdKyhcXCguKlxcKSk/KSxcXHMqKFthLXpdKyhcXCguKlxcKSk/KVxccypcXCkkLyk7XG4gICAgICAgIGlmIChtYXRjaCkge1xuICAgICAgICAgICAgY29uc3Qgc2NoZW1lQ29sb3IgPSBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCgpID8gbWF0Y2hbM10gOiBtYXRjaFsxXTtcbiAgICAgICAgICAgIHJldHVybiBwYXJzZShzY2hlbWVDb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0TnVtYmVycygkY29sb3I6IHN0cmluZykge1xuICAgIGNvbnN0IG51bWJlcnM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IHByZXZQb3MgPSAwO1xuICAgIGxldCBpc01pbmluZyA9IGZhbHNlO1xuICAgIC8vIEdldCB0aGUgZmlyc3QgYChgLlxuICAgIGNvbnN0IHN0YXJ0SW5kZXggPSAkY29sb3IuaW5kZXhPZignKCcpO1xuICAgICRjb2xvciA9ICRjb2xvci5zdWJzdHJpbmcoc3RhcnRJbmRleCArIDEsICRjb2xvci5sZW5ndGggLSAxKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8ICRjb2xvci5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBjID0gJGNvbG9yW2ldO1xuICAgICAgICAvLyBDaGVjayBpZiBgY2AgaXMgYSBkaWdpdC5cbiAgICAgICAgaWYgKGMgPj0gJzAnICYmIGMgPD0gJzknIHx8IGMgPT09ICcuJyB8fCBjID09PSAnKycgfHwgYyA9PT0gJy0nKSB7XG4gICAgICAgICAgICAvLyBFbmFibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSB0cnVlO1xuICAgICAgICB9IGVsc2UgaWYgKGlzTWluaW5nICYmIChjID09PSAnICcgfHwgYyA9PT0gJywnIHx8IGMgPT09ICcvJykpIHtcbiAgICAgICAgICAgIC8vIGlzTWluaW5nIGlzIHRydWUgYW5kIHdlIGdvdCBhIHRlcm1pbmF0aW5nXG4gICAgICAgICAgICAvLyBjaGFyYWN0ZXIuIFNvIHdlIGNhbiBwdXNoIHRoZSBjdXJyZW50IG51bWJlclxuICAgICAgICAgICAgLy8gaW50byB0aGUgYXJyYXkuXG4gICAgICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCBpKSk7XG4gICAgICAgICAgICAvLyBEaXNhYmxlIHRoZSBtaW5pbmcgZmxhZy5cbiAgICAgICAgICAgIGlzTWluaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAvLyBFbnN1cmUgdGhlIHByZXZQb3MgaXMgY29ycmVjdC5cbiAgICAgICAgICAgIHByZXZQb3MgPSBpICsgMTtcbiAgICAgICAgfSBlbHNlIGlmICghaXNNaW5pbmcpIHtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9XG4gICAgfVxuICAgIC8vIFB1c2ggdGhlIGxhc3QgbnVtYmVyLlxuICAgIGlmIChpc01pbmluZykge1xuICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCAkY29sb3IubGVuZ3RoKSk7XG4gICAgfVxuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzRnJvbVN0cmluZyhzdHI6IHN0cmluZywgcmFuZ2U6IG51bWJlcltdLCB1bml0czoge1t1bml0OiBzdHJpbmddOiBudW1iZXJ9KSB7XG4gICAgY29uc3QgcmF3ID0gZ2V0TnVtYmVycyhzdHIpO1xuICAgIGNvbnN0IHVuaXRzTGlzdCA9IE9iamVjdC5lbnRyaWVzKHVuaXRzKTtcbiAgICBjb25zdCBudW1iZXJzID0gcmF3Lm1hcCgocikgPT4gci50cmltKCkpLm1hcCgociwgaSkgPT4ge1xuICAgICAgICBsZXQgbjogbnVtYmVyO1xuICAgICAgICBjb25zdCB1bml0ID0gdW5pdHNMaXN0LmZpbmQoKFt1XSkgPT4gci5lbmRzV2l0aCh1KSk7XG4gICAgICAgIGlmICh1bml0KSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyLnN1YnN0cmluZygwLCByLmxlbmd0aCAtIHVuaXRbMF0ubGVuZ3RoKSkgLyB1bml0WzFdICogcmFuZ2VbaV07XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAocmFuZ2VbaV0gPiAxKSB7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5yb3VuZChuKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbjtcbiAgICB9KTtcbiAgICByZXR1cm4gbnVtYmVycztcbn1cblxuY29uc3QgcmdiUmFuZ2UgPSBbMjU1LCAyNTUsIDI1NSwgMV07XG5jb25zdCByZ2JVbml0cyA9IHsnJSc6IDEwMH07XG5cbmZ1bmN0aW9uIHBhcnNlUkdCKCRyZ2I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBbciwgZywgYiwgYSA9IDFdID0gZ2V0TnVtYmVyc0Zyb21TdHJpbmcoJHJnYiwgcmdiUmFuZ2UsIHJnYlVuaXRzKTtcbiAgICBpZiAociA9PSBudWxsIHx8IGcgPT0gbnVsbCB8fCBiID09IG51bGwgfHwgYSA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xufVxuXG5jb25zdCBoc2xSYW5nZSA9IFszNjAsIDEsIDEsIDFdO1xuY29uc3QgaHNsVW5pdHMgPSB7JyUnOiAxMDAsICdkZWcnOiAzNjAsICdyYWQnOiAyICogTWF0aC5QSSwgJ3R1cm4nOiAxfTtcblxuZnVuY3Rpb24gcGFyc2VIU0woJGhzbDogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtoLCBzLCBsLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkaHNsLCBoc2xSYW5nZSwgaHNsVW5pdHMpO1xuICAgIGlmIChoID09IG51bGwgfHwgcyA9PSBudWxsIHx8IGwgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBoc2xUb1JHQih7aCwgcywgbCwgYX0pO1xufVxuXG5mdW5jdGlvbiBwYXJzZUhleCgkaGV4OiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgaCA9ICRoZXguc3Vic3RyaW5nKDEpO1xuICAgIHN3aXRjaCAoaC5sZW5ndGgpIHtcbiAgICAgICAgY2FzZSAzOlxuICAgICAgICBjYXNlIDQ6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAxLCAyXS5tYXAoKGkpID0+IHBhcnNlSW50KGAke2hbaV19JHtoW2ldfWAsIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDMgPyAxIDogKHBhcnNlSW50KGAke2hbM119JHtoWzNdfWAsIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgICAgIGNhc2UgNjpcbiAgICAgICAgY2FzZSA4OiB7XG4gICAgICAgICAgICBjb25zdCBbciwgZywgYl0gPSBbMCwgMiwgNF0ubWFwKChpKSA9PiBwYXJzZUludChoLnN1YnN0cmluZyhpLCBpICsgMiksIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDYgPyAxIDogKHBhcnNlSW50KGguc3Vic3RyaW5nKDYsIDgpLCAxNikgLyAyNTUpO1xuICAgICAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0Q29sb3JCeU5hbWUoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0ga25vd25Db2xvcnMuZ2V0KCRjb2xvcikhO1xuICAgIHJldHVybiB7XG4gICAgICAgIHI6IChuID4+IDE2KSAmIDI1NSxcbiAgICAgICAgZzogKG4gPj4gOCkgJiAyNTUsXG4gICAgICAgIGI6IChuID4+IDApICYgMjU1LFxuICAgICAgICBhOiAxLFxuICAgIH07XG59XG5cbmZ1bmN0aW9uIGdldFN5c3RlbUNvbG9yKCRjb2xvcjogc3RyaW5nKTogUkdCQSB7XG4gICAgY29uc3QgbiA9IHN5c3RlbUNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuLy8gbG93ZXJDYWxjRXhwcmVzc2lvbiBpcyBhIGhlbHBlciBmdW5jdGlvbiB0aGF0IHRyaWVzIHRvIHJlbW92ZSBgY2FsYyguLi4pYFxuLy8gZXhwcmVzc2lvbnMgZnJvbSB0aGUgZ2l2ZW4gc3RyaW5nLiBJdCBjYW4gb25seSBsb3dlciBleHByZXNzaW9ucyB0byBhIGNlcnRhaW5cbi8vIGRlZ3JlZSBzbyB3ZSBjYW4ga2VlcCB0aGlzIGZ1bmN0aW9uIGVhc3kgYW5kIHNpbXBsZSB0byB1bmRlcnN0YW5kLlxuZXhwb3J0IGZ1bmN0aW9uIGxvd2VyQ2FsY0V4cHJlc3Npb24oY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgLy8gc2VhcmNoSW5kZXggd2lsbCBiZSB1c2VkIGFzIHNlYXJjaEluZGV4IGFuZCBhcyBhIFwiY3Vyc29yXCIgd2l0aGluXG4gICAgLy8gdGhlIGNhbGMoLi4uKSBleHByZXNzaW9uLlxuICAgIGxldCBzZWFyY2hJbmRleCA9IDA7XG5cbiAgICAvLyBSZXBsYWNlIHRoZSBjb250ZW50IGJldHdlZW4gdHdvIGluZGljZXMuXG4gICAgY29uc3QgcmVwbGFjZUJldHdlZW5JbmRpY2VzID0gKHN0YXJ0OiBudW1iZXIsIGVuZDogbnVtYmVyLCByZXBsYWNlbWVudDogc3RyaW5nKSA9PiB7XG4gICAgICAgIGNvbG9yID0gY29sb3Iuc3Vic3RyaW5nKDAsIHN0YXJ0KSArIHJlcGxhY2VtZW50ICsgY29sb3Iuc3Vic3RyaW5nKGVuZCk7XG4gICAgfTtcblxuICAgIC8vIFJ1biB0aGlzIGNvZGUgdW50aWwgaXQgZG9lc24ndCBmaW5kIGFueSBgY2FsYyguLi4pYC5cbiAgICB3aGlsZSAoKHNlYXJjaEluZGV4ID0gY29sb3IuaW5kZXhPZignY2FsYygnKSkgIT09IC0xKSB7XG4gICAgICAgIC8vIEdldCB0aGUgcGFyZW50aGVzZXMgcmFuZ2VzIG9mIGBjYWxjKC4uLilgLlxuICAgICAgICBjb25zdCByYW5nZSA9IGdldFBhcmVudGhlc2VzUmFuZ2UoY29sb3IsIHNlYXJjaEluZGV4KTtcbiAgICAgICAgaWYgKCFyYW5nZSkge1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBHZXQgdGhlIGNvbnRlbnQgYmV0d2VlbiB0aGUgcGFyZW50aGVzZXMuXG4gICAgICAgIGxldCBzbGljZSA9IGNvbG9yLnNsaWNlKHJhbmdlLnN0YXJ0ICsgMSwgcmFuZ2UuZW5kIC0gMSk7XG4gICAgICAgIC8vIERvZXMgdGhlIGNvbnRlbnQgaW5jbHVkZSBhIHBlcmNlbnRhZ2U/XG4gICAgICAgIGNvbnN0IGluY2x1ZGVzUGVyY2VudGFnZSA9IHNsaWNlLmluY2x1ZGVzKCclJyk7XG4gICAgICAgIC8vIFJlbW92ZSBhbGwgcGVyY2VudGFnZXMuXG4gICAgICAgIHNsaWNlID0gc2xpY2Uuc3BsaXQoJyUnKS5qb2luKCcnKTtcblxuICAgICAgICAvLyBQYXNzIHRoZSBjb250ZW50IHRvIHRoZSBldmFsTWF0aCBsaWJyYXJ5IGFuZCByb3VuZCBpdHMgb3V0cHV0LlxuICAgICAgICBjb25zdCBvdXRwdXQgPSBNYXRoLnJvdW5kKGV2YWxNYXRoKHNsaWNlKSk7XG5cbiAgICAgICAgLy8gUmVwbGFjZSBgY2FsYyguLi4pYCB3aXRoIHRoZSByZXN1bHQuXG4gICAgICAgIHJlcGxhY2VCZXR3ZWVuSW5kaWNlcyhyYW5nZS5zdGFydCAtIDQsIHJhbmdlLmVuZCwgb3V0cHV0ICsgKGluY2x1ZGVzUGVyY2VudGFnZSA/ICclJyA6ICcnKSk7XG4gICAgfVxuICAgIHJldHVybiBjb2xvcjtcbn1cblxuY29uc3Qga25vd25Db2xvcnM6IE1hcDxzdHJpbmcsIG51bWJlcj4gPSBuZXcgTWFwKE9iamVjdC5lbnRyaWVzKHtcbiAgICBhbGljZWJsdWU6IDB4ZjBmOGZmLFxuICAgIGFudGlxdWV3aGl0ZTogMHhmYWViZDcsXG4gICAgYXF1YTogMHgwMGZmZmYsXG4gICAgYXF1YW1hcmluZTogMHg3ZmZmZDQsXG4gICAgYXp1cmU6IDB4ZjBmZmZmLFxuICAgIGJlaWdlOiAweGY1ZjVkYyxcbiAgICBiaXNxdWU6IDB4ZmZlNGM0LFxuICAgIGJsYWNrOiAweDAwMDAwMCxcbiAgICBibGFuY2hlZGFsbW9uZDogMHhmZmViY2QsXG4gICAgYmx1ZTogMHgwMDAwZmYsXG4gICAgYmx1ZXZpb2xldDogMHg4YTJiZTIsXG4gICAgYnJvd246IDB4YTUyYTJhLFxuICAgIGJ1cmx5d29vZDogMHhkZWI4ODcsXG4gICAgY2FkZXRibHVlOiAweDVmOWVhMCxcbiAgICBjaGFydHJldXNlOiAweDdmZmYwMCxcbiAgICBjaG9jb2xhdGU6IDB4ZDI2OTFlLFxuICAgIGNvcmFsOiAweGZmN2Y1MCxcbiAgICBjb3JuZmxvd2VyYmx1ZTogMHg2NDk1ZWQsXG4gICAgY29ybnNpbGs6IDB4ZmZmOGRjLFxuICAgIGNyaW1zb246IDB4ZGMxNDNjLFxuICAgIGN5YW46IDB4MDBmZmZmLFxuICAgIGRhcmtibHVlOiAweDAwMDA4YixcbiAgICBkYXJrY3lhbjogMHgwMDhiOGIsXG4gICAgZGFya2dvbGRlbnJvZDogMHhiODg2MGIsXG4gICAgZGFya2dyYXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmV5OiAweGE5YTlhOSxcbiAgICBkYXJrZ3JlZW46IDB4MDA2NDAwLFxuICAgIGRhcmtraGFraTogMHhiZGI3NmIsXG4gICAgZGFya21hZ2VudGE6IDB4OGIwMDhiLFxuICAgIGRhcmtvbGl2ZWdyZWVuOiAweDU1NmIyZixcbiAgICBkYXJrb3JhbmdlOiAweGZmOGMwMCxcbiAgICBkYXJrb3JjaGlkOiAweDk5MzJjYyxcbiAgICBkYXJrcmVkOiAweDhiMDAwMCxcbiAgICBkYXJrc2FsbW9uOiAweGU5OTY3YSxcbiAgICBkYXJrc2VhZ3JlZW46IDB4OGZiYzhmLFxuICAgIGRhcmtzbGF0ZWJsdWU6IDB4NDgzZDhiLFxuICAgIGRhcmtzbGF0ZWdyYXk6IDB4MmY0ZjRmLFxuICAgIGRhcmtzbGF0ZWdyZXk6IDB4MmY0ZjRmLFxuICAgIGRhcmt0dXJxdW9pc2U6IDB4MDBjZWQxLFxuICAgIGRhcmt2aW9sZXQ6IDB4OTQwMGQzLFxuICAgIGRlZXBwaW5rOiAweGZmMTQ5MyxcbiAgICBkZWVwc2t5Ymx1ZTogMHgwMGJmZmYsXG4gICAgZGltZ3JheTogMHg2OTY5NjksXG4gICAgZGltZ3JleTogMHg2OTY5NjksXG4gICAgZG9kZ2VyYmx1ZTogMHgxZTkwZmYsXG4gICAgZmlyZWJyaWNrOiAweGIyMjIyMixcbiAgICBmbG9yYWx3aGl0ZTogMHhmZmZhZjAsXG4gICAgZm9yZXN0Z3JlZW46IDB4MjI4YjIyLFxuICAgIGZ1Y2hzaWE6IDB4ZmYwMGZmLFxuICAgIGdhaW5zYm9ybzogMHhkY2RjZGMsXG4gICAgZ2hvc3R3aGl0ZTogMHhmOGY4ZmYsXG4gICAgZ29sZDogMHhmZmQ3MDAsXG4gICAgZ29sZGVucm9kOiAweGRhYTUyMCxcbiAgICBncmF5OiAweDgwODA4MCxcbiAgICBncmV5OiAweDgwODA4MCxcbiAgICBncmVlbjogMHgwMDgwMDAsXG4gICAgZ3JlZW55ZWxsb3c6IDB4YWRmZjJmLFxuICAgIGhvbmV5ZGV3OiAweGYwZmZmMCxcbiAgICBob3RwaW5rOiAweGZmNjliNCxcbiAgICBpbmRpYW5yZWQ6IDB4Y2Q1YzVjLFxuICAgIGluZGlnbzogMHg0YjAwODIsXG4gICAgaXZvcnk6IDB4ZmZmZmYwLFxuICAgIGtoYWtpOiAweGYwZTY4YyxcbiAgICBsYXZlbmRlcjogMHhlNmU2ZmEsXG4gICAgbGF2ZW5kZXJibHVzaDogMHhmZmYwZjUsXG4gICAgbGF3bmdyZWVuOiAweDdjZmMwMCxcbiAgICBsZW1vbmNoaWZmb246IDB4ZmZmYWNkLFxuICAgIGxpZ2h0Ymx1ZTogMHhhZGQ4ZTYsXG4gICAgbGlnaHRjb3JhbDogMHhmMDgwODAsXG4gICAgbGlnaHRjeWFuOiAweGUwZmZmZixcbiAgICBsaWdodGdvbGRlbnJvZHllbGxvdzogMHhmYWZhZDIsXG4gICAgbGlnaHRncmF5OiAweGQzZDNkMyxcbiAgICBsaWdodGdyZXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JlZW46IDB4OTBlZTkwLFxuICAgIGxpZ2h0cGluazogMHhmZmI2YzEsXG4gICAgbGlnaHRzYWxtb246IDB4ZmZhMDdhLFxuICAgIGxpZ2h0c2VhZ3JlZW46IDB4MjBiMmFhLFxuICAgIGxpZ2h0c2t5Ymx1ZTogMHg4N2NlZmEsXG4gICAgbGlnaHRzbGF0ZWdyYXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c2xhdGVncmV5OiAweDc3ODg5OSxcbiAgICBsaWdodHN0ZWVsYmx1ZTogMHhiMGM0ZGUsXG4gICAgbGlnaHR5ZWxsb3c6IDB4ZmZmZmUwLFxuICAgIGxpbWU6IDB4MDBmZjAwLFxuICAgIGxpbWVncmVlbjogMHgzMmNkMzIsXG4gICAgbGluZW46IDB4ZmFmMGU2LFxuICAgIG1hZ2VudGE6IDB4ZmYwMGZmLFxuICAgIG1hcm9vbjogMHg4MDAwMDAsXG4gICAgbWVkaXVtYXF1YW1hcmluZTogMHg2NmNkYWEsXG4gICAgbWVkaXVtYmx1ZTogMHgwMDAwY2QsXG4gICAgbWVkaXVtb3JjaGlkOiAweGJhNTVkMyxcbiAgICBtZWRpdW1wdXJwbGU6IDB4OTM3MGRiLFxuICAgIG1lZGl1bXNlYWdyZWVuOiAweDNjYjM3MSxcbiAgICBtZWRpdW1zbGF0ZWJsdWU6IDB4N2I2OGVlLFxuICAgIG1lZGl1bXNwcmluZ2dyZWVuOiAweDAwZmE5YSxcbiAgICBtZWRpdW10dXJxdW9pc2U6IDB4NDhkMWNjLFxuICAgIG1lZGl1bXZpb2xldHJlZDogMHhjNzE1ODUsXG4gICAgbWlkbmlnaHRibHVlOiAweDE5MTk3MCxcbiAgICBtaW50Y3JlYW06IDB4ZjVmZmZhLFxuICAgIG1pc3R5cm9zZTogMHhmZmU0ZTEsXG4gICAgbW9jY2FzaW46IDB4ZmZlNGI1LFxuICAgIG5hdmFqb3doaXRlOiAweGZmZGVhZCxcbiAgICBuYXZ5OiAweDAwMDA4MCxcbiAgICBvbGRsYWNlOiAweGZkZjVlNixcbiAgICBvbGl2ZTogMHg4MDgwMDAsXG4gICAgb2xpdmVkcmFiOiAweDZiOGUyMyxcbiAgICBvcmFuZ2U6IDB4ZmZhNTAwLFxuICAgIG9yYW5nZXJlZDogMHhmZjQ1MDAsXG4gICAgb3JjaGlkOiAweGRhNzBkNixcbiAgICBwYWxlZ29sZGVucm9kOiAweGVlZThhYSxcbiAgICBwYWxlZ3JlZW46IDB4OThmYjk4LFxuICAgIHBhbGV0dXJxdW9pc2U6IDB4YWZlZWVlLFxuICAgIHBhbGV2aW9sZXRyZWQ6IDB4ZGI3MDkzLFxuICAgIHBhcGF5YXdoaXA6IDB4ZmZlZmQ1LFxuICAgIHBlYWNocHVmZjogMHhmZmRhYjksXG4gICAgcGVydTogMHhjZDg1M2YsXG4gICAgcGluazogMHhmZmMwY2IsXG4gICAgcGx1bTogMHhkZGEwZGQsXG4gICAgcG93ZGVyYmx1ZTogMHhiMGUwZTYsXG4gICAgcHVycGxlOiAweDgwMDA4MCxcbiAgICByZWJlY2NhcHVycGxlOiAweDY2MzM5OSxcbiAgICByZWQ6IDB4ZmYwMDAwLFxuICAgIHJvc3licm93bjogMHhiYzhmOGYsXG4gICAgcm95YWxibHVlOiAweDQxNjllMSxcbiAgICBzYWRkbGVicm93bjogMHg4YjQ1MTMsXG4gICAgc2FsbW9uOiAweGZhODA3MixcbiAgICBzYW5keWJyb3duOiAweGY0YTQ2MCxcbiAgICBzZWFncmVlbjogMHgyZThiNTcsXG4gICAgc2Vhc2hlbGw6IDB4ZmZmNWVlLFxuICAgIHNpZW5uYTogMHhhMDUyMmQsXG4gICAgc2lsdmVyOiAweGMwYzBjMCxcbiAgICBza3libHVlOiAweDg3Y2VlYixcbiAgICBzbGF0ZWJsdWU6IDB4NmE1YWNkLFxuICAgIHNsYXRlZ3JheTogMHg3MDgwOTAsXG4gICAgc2xhdGVncmV5OiAweDcwODA5MCxcbiAgICBzbm93OiAweGZmZmFmYSxcbiAgICBzcHJpbmdncmVlbjogMHgwMGZmN2YsXG4gICAgc3RlZWxibHVlOiAweDQ2ODJiNCxcbiAgICB0YW46IDB4ZDJiNDhjLFxuICAgIHRlYWw6IDB4MDA4MDgwLFxuICAgIHRoaXN0bGU6IDB4ZDhiZmQ4LFxuICAgIHRvbWF0bzogMHhmZjYzNDcsXG4gICAgdHVycXVvaXNlOiAweDQwZTBkMCxcbiAgICB2aW9sZXQ6IDB4ZWU4MmVlLFxuICAgIHdoZWF0OiAweGY1ZGViMyxcbiAgICB3aGl0ZTogMHhmZmZmZmYsXG4gICAgd2hpdGVzbW9rZTogMHhmNWY1ZjUsXG4gICAgeWVsbG93OiAweGZmZmYwMCxcbiAgICB5ZWxsb3dncmVlbjogMHg5YWNkMzIsXG59KSk7XG5cbmNvbnN0IHN5c3RlbUNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIEFjdGl2ZUJvcmRlcjogMHgzYjk5ZmMsXG4gICAgQWN0aXZlQ2FwdGlvbjogMHgwMDAwMDAsXG4gICAgQXBwV29ya3NwYWNlOiAweGFhYWFhYSxcbiAgICBCYWNrZ3JvdW5kOiAweDYzNjNjZSxcbiAgICBCdXR0b25GYWNlOiAweGZmZmZmZixcbiAgICBCdXR0b25IaWdobGlnaHQ6IDB4ZTllOWU5LFxuICAgIEJ1dHRvblNoYWRvdzogMHg5ZmEwOWYsXG4gICAgQnV0dG9uVGV4dDogMHgwMDAwMDAsXG4gICAgQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEdyYXlUZXh0OiAweDdmN2Y3ZixcbiAgICBIaWdobGlnaHQ6IDB4YjJkN2ZmLFxuICAgIEhpZ2hsaWdodFRleHQ6IDB4MDAwMDAwLFxuICAgIEluYWN0aXZlQm9yZGVyOiAweGZmZmZmZixcbiAgICBJbmFjdGl2ZUNhcHRpb246IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEluZm9CYWNrZ3JvdW5kOiAweGZiZmNjNSxcbiAgICBJbmZvVGV4dDogMHgwMDAwMDAsXG4gICAgTWVudTogMHhmNmY2ZjYsXG4gICAgTWVudVRleHQ6IDB4ZmZmZmZmLFxuICAgIFNjcm9sbGJhcjogMHhhYWFhYWEsXG4gICAgVGhyZWVERGFya1NoYWRvdzogMHgwMDAwMDAsXG4gICAgVGhyZWVERmFjZTogMHhjMGMwYzAsXG4gICAgVGhyZWVESGlnaGxpZ2h0OiAweGZmZmZmZixcbiAgICBUaHJlZURMaWdodFNoYWRvdzogMHhmZmZmZmYsXG4gICAgVGhyZWVEU2hhZG93OiAweDAwMDAwMCxcbiAgICBXaW5kb3c6IDB4ZWNlY2VjLFxuICAgIFdpbmRvd0ZyYW1lOiAweGFhYWFhYSxcbiAgICBXaW5kb3dUZXh0OiAweDAwMDAwMCxcbiAgICAnLXdlYmtpdC1mb2N1cy1yaW5nLWNvbG9yJzogMHhlNTk3MDAsXG59KS5tYXAoKFtrZXksIHZhbHVlXSkgPT4gW2tleS50b0xvd2VyQ2FzZSgpLCB2YWx1ZV0gYXMgW3N0cmluZywgbnVtYmVyXSkpO1xuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9SZWxhdGl2ZV9sdW1pbmFuY2VcbmV4cG9ydCBmdW5jdGlvbiBnZXRTUkdCTGlnaHRuZXNzKHI6IG51bWJlciwgZzogbnVtYmVyLCBiOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoMC4yMTI2ICogciArIDAuNzE1MiAqIGcgKyAwLjA3MjIgKiBiKSAvIDI1NTtcbn1cblxubGV0IGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG5sZXQgY29udGV4dDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuXG5mdW5jdGlvbiBkb21QYXJzZUNvbG9yKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICAgIGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgICAgICBjYW52YXMud2lkdGggPSAxO1xuICAgICAgICBjYW52YXMuaGVpZ2h0ID0gMTtcbiAgICAgICAgY29udGV4dCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcsIHt3aWxsUmVhZEZyZXF1ZW50bHk6IHRydWV9KSE7XG4gICAgfVxuICAgIGNvbnRleHQuZmlsbFN0eWxlID0gJGNvbG9yO1xuICAgIGNvbnRleHQuZmlsbFJlY3QoMCwgMCwgMSwgMSk7XG4gICAgY29uc3QgZCA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIDEsIDEpLmRhdGE7XG4gICAgY29uc3QgY29sb3IgPSBgcmdiYSgke2RbMF19LCAke2RbMV19LCAke2RbMl19LCAkeyhkWzNdIC8gMjU1KS50b0ZpeGVkKDIpfSlgO1xuICAgIHJldHVybiBwYXJzZVJHQihjb2xvcik7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgVGV4dEJveFByb3BzIGV4dGVuZHMgTWFsZXZpYy5Ob2RlQXR0cnMge1xuICAgIHR5cGU/OiAndGV4dCcgfCAndGltZSc7XG4gICAgb25pbnB1dD86IChlOiBFdmVudCAmIHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiB2b2lkO1xuICAgIG9uY2hhbmdlPzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRleHRCb3gocHJvcHM6IFRleHRCb3hQcm9wcykge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ3RleHRib3gnLCBwcm9wcy5jbGFzcyk7XG4gICAgY29uc3QgYXR0cnMgPSBvbWl0QXR0cnMoWydjbGFzcycsICd0eXBlJ10sIHByb3BzKTtcbiAgICBjb25zdCB0eXBlID0gcHJvcHMudHlwZSB8fCAndGV4dCc7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8aW5wdXQgY2xhc3M9e2Nsc30gdHlwZT17dHlwZX0gc3BlbGxjaGVjaz1cImZhbHNlXCIgey4uLmF0dHJzfSAvPlxuICAgICk7XG59XG4iLCJleHBvcnQgdHlwZSBNYXRyaXg1eDUgPSBbXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdXG5dO1xuXG5leHBvcnQgdHlwZSBNYXRyaXg1eDEgPSBbXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeCA9IE1hdHJpeDV4NSB8IE1hdHJpeDV4MTtcblxuZXhwb3J0IGZ1bmN0aW9uIHNjYWxlKHg6IG51bWJlciwgaW5Mb3c6IG51bWJlciwgaW5IaWdoOiBudW1iZXIsIG91dExvdzogbnVtYmVyLCBvdXRIaWdoOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoeCAtIGluTG93KSAqIChvdXRIaWdoIC0gb3V0TG93KSAvIChpbkhpZ2ggLSBpbkxvdykgKyBvdXRMb3c7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFtcCh4OiBudW1iZXIsIG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWluKG1heCwgTWF0aC5tYXgobWluLCB4KSk7XG59XG5cbi8vIE5vdGU6IHRoZSBjYWxsZXIgaXMgcmVzcG9uc2libGUgZm9yIGVuc3VyaW5nIHRoYXQgbWF0cml4IGRpbWVuc2lvbnMgbWFrZSBzZW5zZVxuZXhwb3J0IGZ1bmN0aW9uIG11bHRpcGx5TWF0cmljZXM8TSBleHRlbmRzIE1hdHJpeD4obTE6IE1hdHJpeDV4NSwgbTI6IE1hdHJpeDV4NSB8IE1hdHJpeDV4MSk6IE0ge1xuICAgIGNvbnN0IHJlc3VsdDogbnVtYmVyW11bXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBtMS5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICByZXN1bHRbaV0gPSBbXTtcbiAgICAgICAgZm9yIChsZXQgaiA9IDAsIGxlbjIgPSBtMlswXS5sZW5ndGg7IGogPCBsZW4yOyBqKyspIHtcbiAgICAgICAgICAgIGxldCBzdW0gPSAwO1xuICAgICAgICAgICAgZm9yIChsZXQgayA9IDAsIGxlbjMgPSBtMVswXS5sZW5ndGg7IGsgPCBsZW4zOyBrKyspIHtcbiAgICAgICAgICAgICAgICBzdW0gKz0gbTFbaV1ba10gKiBtMltrXVtqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc3VsdFtpXVtqXSA9IHN1bTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0IGFzIE07XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtSR0JBfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQge3BhcnNlQ29sb3JXaXRoQ2FjaGUsIHJnYlRvSFNMLCBoc2xUb1N0cmluZywgcmdiVG9IZXhTdHJpbmd9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7Y2xhbXAsIHNjYWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9tYXRoJztcbmltcG9ydCB7Y3JlYXRlU3dpcGVIYW5kbGVyfSBmcm9tICcuLi8uLi91dGlscyc7XG5pbXBvcnQge2lzRWxlbWVudEhpZGRlbn0gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgSFNCIHtcbiAgICBoOiBudW1iZXI7XG4gICAgczogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclByb3BzIHtcbiAgICBjb2xvcjogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbiAgICBvbkNvbG9yUHJldmlldzogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBIU0JQaWNrZXJTdGF0ZSB7XG4gICAgd2FzUHJldkhpZGRlbjogYm9vbGVhbjtcbiAgICBodWVDYW52YXNSZW5kZXJlZDogYm9vbGVhbjtcbiAgICBhY3RpdmVIU0I6IEhTQiB8IG51bGw7XG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogKChjb2xvcjogc3RyaW5nKSA9PiB2b2lkKSB8IG51bGw7XG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xuICAgIHNiVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xufVxuXG5jb25zdCBoc2JQaWNrZXJEZWZhdWx0czogSFNCUGlja2VyU3RhdGUgPSB7XG4gICAgd2FzUHJldkhpZGRlbjogdHJ1ZSxcbiAgICBodWVDYW52YXNSZW5kZXJlZDogZmFsc2UsXG4gICAgYWN0aXZlSFNCOiBudWxsLFxuICAgIGFjdGl2ZUNoYW5nZUhhbmRsZXI6IG51bGwsXG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6IG51bGwsXG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbn07XG5cbmZ1bmN0aW9uIHJnYlRvSFNCKHtyLCBnLCBifTogUkdCQSkge1xuICAgIGNvbnN0IG1pbiA9IE1hdGgubWluKHIsIGcsIGIpO1xuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KHIsIGcsIGIpO1xuICAgIHJldHVybiB7XG4gICAgICAgIGg6IHJnYlRvSFNMKHtyLCBnLCBifSkuaCxcbiAgICAgICAgczogbWF4ID09PSAwID8gMCA6ICgxIC0gKG1pbiAvIG1heCkpLFxuICAgICAgICBiOiBtYXggLyAyNTUsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn06IEhTQik6IFJHQkEge1xuICAgIGxldCBjOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl07XG4gICAgaWYgKGh1ZSA8IDYwKSB7XG4gICAgICAgIGMgPSBbMSwgaHVlIC8gNjAsIDBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMTIwKSB7XG4gICAgICAgIGMgPSBbKDEyMCAtIGh1ZSkgLyA2MCwgMSwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxODApIHtcbiAgICAgICAgYyA9IFswLCAxLCAoaHVlIC0gMTIwKSAvIDYwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDI0MCkge1xuICAgICAgICBjID0gWzAsICgyNDAgLSBodWUpIC8gNjAsIDFdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMzAwKSB7XG4gICAgICAgIGMgPSBbKGh1ZSAtIDI0MCkgLyA2MCwgMCwgMV07XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYyA9IFsxLCAwLCAoMzYwIC0gaHVlKSAvIDYwXTtcbiAgICB9XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heCguLi5jKTtcbiAgICBjb25zdCBbciwgZywgYl0gPSBjXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKyAobWF4IC0gdikgKiAoMSAtIHNhdCkpXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKiBicilcbiAgICAgICAgLm1hcCgodikgPT4gTWF0aC5yb3VuZCh2ICogMjU1KSk7XG5cbiAgICByZXR1cm4ge3IsIGcsIGIsIGE6IDF9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1N0cmluZyhoc2I6IEhTQikge1xuICAgIGNvbnN0IHJnYiA9IGhzYlRvUkdCKGhzYik7XG4gICAgcmV0dXJuIHJnYlRvSGV4U3RyaW5nKHJnYik7XG59XG5cbmZ1bmN0aW9uIHJlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCBnZXRQaXhlbDogKHg6IG51bWJlciwgeTogbnVtYmVyKSA9PiBVaW50OENsYW1wZWRBcnJheSkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICBjb25zdCBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuICAgIGNvbnN0IGltYWdlRGF0YSA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIHdpZHRoLCBoZWlnaHQpO1xuICAgIGNvbnN0IGQgPSBpbWFnZURhdGEuZGF0YTtcbiAgICBmb3IgKGxldCB5ID0gMDsgeSA8IGhlaWdodDsgeSsrKSB7XG4gICAgICAgIGZvciAobGV0IHggPSAwOyB4IDwgd2lkdGg7IHgrKykge1xuICAgICAgICAgICAgY29uc3QgaSA9IDQgKiAoeSAqIHdpZHRoICsgeCk7XG4gICAgICAgICAgICBjb25zdCBjID0gZ2V0UGl4ZWwoeCwgeSk7XG4gICAgICAgICAgICBmb3IgKGxldCBqID0gMDsgaiA8IDQ7IGorKykge1xuICAgICAgICAgICAgICAgIGRbaSArIGpdID0gY1tqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICBjb250ZXh0LnB1dEltYWdlRGF0YShpbWFnZURhdGEsIDAsIDApO1xufVxuXG5mdW5jdGlvbiByZW5kZXJIdWUoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHtoZWlnaHR9ID0gY2FudmFzO1xuICAgIHJlbmRlcihjYW52YXMsIChfLCB5KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IHNjYWxlKHksIDAsIGhlaWdodCwgMCwgMzYwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogMSwgYjogMX0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyU0IoaHVlOiBudW1iZXIsIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICBjb25zdCB7d2lkdGgsIGhlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKHgsIHkpID0+IHtcbiAgICAgICAgY29uc3Qgc2F0ID0gc2NhbGUoeCwgMCwgd2lkdGggLSAxLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBzY2FsZSh5LCAwLCBoZWlnaHQgLSAxLCAxLCAwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gSFNCUGlja2VyKHByb3BzOiBIU0JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmUgPSBjb250ZXh0LmdldFN0b3JlKGhzYlBpY2tlckRlZmF1bHRzKTtcbiAgICBzdG9yZS5hY3RpdmVDaGFuZ2VIYW5kbGVyID0gcHJvcHMub25DaGFuZ2U7XG5cbiAgICBjb25zdCBwcmV2Q29sb3IgPSBjb250ZXh0LnByZXYgJiYgY29udGV4dC5wcmV2LnByb3BzLmNvbG9yO1xuICAgIGNvbnN0IHByZXZBY3RpdmVDb2xvciA9IHN0b3JlLmFjdGl2ZUhTQiA/IGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikgOiBudWxsO1xuICAgIGNvbnN0IGRpZENvbG9yQ2hhbmdlID0gcHJvcHMuY29sb3IgIT09IHByZXZDb2xvciAmJiBwcm9wcy5jb2xvciAhPT0gcHJldkFjdGl2ZUNvbG9yO1xuICAgIGxldCBhY3RpdmVIU0I6IEhTQjtcbiAgICBpZiAoZGlkQ29sb3JDaGFuZ2UpIHtcbiAgICAgICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShwcm9wcy5jb2xvcikhO1xuICAgICAgICBhY3RpdmVIU0IgPSByZ2JUb0hTQihyZ2IpO1xuICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBhY3RpdmVIU0I7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlSFNCID0gc3RvcmUuYWN0aXZlSFNCITtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblNCQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgaHVlID0gYWN0aXZlSFNCIS5oO1xuICAgICAgICBjb25zdCBwcmV2SHVlID0gcHJldkNvbG9yICYmIHJnYlRvSFNCKHBhcnNlQ29sb3JXaXRoQ2FjaGUocHJldkNvbG9yKSEpLmg7XG4gICAgICAgIGlmIChzdG9yZS53YXNQcmV2SGlkZGVuIHx8IGh1ZSAhPT0gcHJldkh1ZSkge1xuICAgICAgICAgICAgcmVuZGVyU0IoaHVlLCBjYW52YXMpO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLndhc1ByZXZIaWRkZW4gPSBmYWxzZTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkh1ZUNhbnZhc1JlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgICAgIGlmIChzdG9yZS5odWVDYW52YXNSZW5kZXJlZCB8fCBpc0VsZW1lbnRIaWRkZW4oY2FudmFzKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkID0gdHJ1ZTtcbiAgICAgICAgcmVuZGVySHVlKGNhbnZhcyk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY3JlYXRlSFNCU3dpcGVIYW5kbGVyKGdldEV2ZW50SFNCOiAoZToge2NsaWVudFg6IG51bWJlcjsgY2xpZW50WTogbnVtYmVyOyByZWN0OiBDbGllbnRSZWN0fSkgPT4gSFNCKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVTd2lwZUhhbmRsZXIoKHN0YXJ0RXZ0LCBzdGFydE5hdGl2ZUV2dCkgPT4ge1xuICAgICAgICAgICAgdHlwZSBTd2lwZUV2ZW50ID0gdHlwZW9mIHN0YXJ0RXZ0O1xuXG4gICAgICAgICAgICBjb25zdCByZWN0ID0gKHN0YXJ0TmF0aXZlRXZ0LmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQpLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJNb3ZlKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHByb3BzLm9uQ29sb3JQcmV2aWV3KGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikpO1xuICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBTd2lwZUV2ZW50KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgaHNiID0gZ2V0RXZlbnRIU0Ioey4uLmUsIHJlY3R9KTtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBoc2I7XG4gICAgICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UoaHNiVG9TdHJpbmcoaHNiKSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5zdGFydEV2dCwgcmVjdH0pO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgbW92ZTogb25Qb2ludGVyTW92ZSxcbiAgICAgICAgICAgICAgICB1cDogb25Qb2ludGVyVXAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBjb25zdCBvblNCUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRYLCBjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBjbGFtcCgoY2xpZW50WCAtIHJlY3QubGVmdCkgLyByZWN0LndpZHRoLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBjbGFtcCgxIC0gKGNsaWVudFkgLSByZWN0LnRvcCkgLyByZWN0LmhlaWdodCwgMCwgMSk7XG4gICAgICAgIHJldHVybiB7Li4uYWN0aXZlSFNCLCBzOiBzYXQsIGI6IGJyfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IG9uSHVlUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBodWUgPSBjbGFtcCgoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKSAqIDM2MDtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIGg6IGh1ZX07XG4gICAgfSk7XG5cbiAgICBjb25zdCBodWVDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiBoc2xUb1N0cmluZyh7aDogYWN0aXZlSFNCLmgsIHM6IDEsIGw6IDAuNSwgYTogMX0pLFxuICAgICAgICAnbGVmdCc6ICcwJScsXG4gICAgICAgICd0b3AnOiBgJHthY3RpdmVIU0IuaCAvIDM2MCAqIDEwMH0lYCxcbiAgICB9O1xuICAgIGNvbnN0IHNiQ3Vyc29yU3R5bGUgPSB7XG4gICAgICAgICdiYWNrZ3JvdW5kLWNvbG9yJzogcmdiVG9IZXhTdHJpbmcoaHNiVG9SR0IoYWN0aXZlSFNCKSksXG4gICAgICAgICdsZWZ0JzogYCR7YWN0aXZlSFNCLnMgKiAxMDB9JWAsXG4gICAgICAgICd0b3AnOiBgJHsoMSAtIGFjdGl2ZUhTQi5iKSAqIDEwMH0lYCxcbiAgICB9O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJoc2ItcGlja2VyXCI+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25TQlBvaW50ZXJEb3dufVxuICAgICAgICAgICAgICAgIG9udXBkYXRlPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uU0JQb2ludGVyRG93biwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlciA9IG9uU0JQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jYW52YXNcIiBvbnJlbmRlcj17b25TQkNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWN1cnNvclwiIHN0eWxlPXtzYkN1cnNvclN0eWxlfT48L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNvbnRhaW5lclwiXG4gICAgICAgICAgICAgICAgb25tb3VzZWRvd249e29uSHVlUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBvbkh1ZVBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlciA9IG9uSHVlUG9pbnRlckRvd247XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICA8Y2FudmFzIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNhbnZhc1wiIG9ucmVuZGVyPXtvbkh1ZUNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX2h1ZS1jdXJzb3JcIiBzdHlsZT17aHVlQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IFRleHRCb3ggZnJvbSAnLi4vdGV4dGJveCc7XG5cbmltcG9ydCBIU0JQaWNrZXIgZnJvbSAnLi9oc2ItcGlja2VyJztcblxuaW50ZXJmYWNlIENvbG9yUGlja2VyUHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIGNhblJlc2V0OiBib29sZWFuO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBDb2xvclBpY2tlclN0b3JlIHtcbiAgICBpc0ZvY3VzZWQ6IGJvb2xlYW47XG4gICAgdGV4dEJveE5vZGU6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgcHJldmlld05vZGU6IEhUTUxFbGVtZW50O1xufVxuXG5mdW5jdGlvbiBpc1ZhbGlkQ29sb3IoY29sb3I6IHN0cmluZykge1xuICAgIHJldHVybiBCb29sZWFuKHBhcnNlQ29sb3JXaXRoQ2FjaGUoY29sb3IpKTtcbn1cblxuY29uc3QgY29sb3JQaWNrZXJGb2N1c2VzID0gbmV3IFdlYWtNYXA8Tm9kZSwgKCkgPT4gdm9pZD4oKTtcblxuZnVuY3Rpb24gZm9jdXNDb2xvclBpY2tlcihub2RlOiBOb2RlKSB7XG4gICAgY29uc3QgZm9jdXMgPSBjb2xvclBpY2tlckZvY3VzZXMuZ2V0KG5vZGUpITtcbiAgICBmb2N1cygpO1xufVxuXG5mdW5jdGlvbiBDb2xvclBpY2tlcihwcm9wczogQ29sb3JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29udGV4dC5vblJlbmRlcigobm9kZSkgPT4gY29sb3JQaWNrZXJGb2N1c2VzLnNldChub2RlLCBmb2N1cykpO1xuICAgIGNvbnN0IHN0b3JlOiBDb2xvclBpY2tlclN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGNvbnN0IGlzQ29sb3JWYWxpZCA9IGlzVmFsaWRDb2xvcihwcm9wcy5jb2xvcik7XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yUHJldmlldyhwcmV2aWV3Q29sb3I6IHN0cmluZykge1xuICAgICAgICBzdG9yZS5wcmV2aWV3Tm9kZS5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLnZhbHVlID0gcHJldmlld0NvbG9yO1xuICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS5ibHVyKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25Db2xvckNoYW5nZShyYXdWYWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IHZhbHVlID0gcmF3VmFsdWUudHJpbSgpO1xuICAgICAgICBpZiAoaXNWYWxpZENvbG9yKHZhbHVlKSkge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UocHJvcHMuY29sb3IpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBibHVyKCkge1xuICAgICAgICBpZiAoIXN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBvbk91dGVyQ2xpY2spO1xuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlRm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGZvY3VzKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbk91dGVyQ2xpY2soZTogTW91c2VFdmVudCkge1xuICAgICAgICBpZiAoIWUuY29tcG9zZWRQYXRoKCkuc29tZSgoZWwpID0+IGVsID09PSBjb250ZXh0Lm5vZGUpKSB7XG4gICAgICAgICAgICBibHVyKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCB0ZXh0Qm94ID0gKFxuICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX2lucHV0XCJcbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWwpID0+IHtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZSA9IGVsIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICcnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB7dmFsdWV9ID0gaW5wdXQ7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JDaGFuZ2UodmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JQcmV2aWV3KHZhbHVlKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25mb2N1cz17Zm9jdXN9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IHByZXZpZXdFbGVtZW50ID0gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3ByZXZpZXdcIlxuICAgICAgICAgICAgb25jbGljaz17dG9nZ2xlRm9jdXN9XG4gICAgICAgICAgICBvbnJlbmRlcj17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnByZXZpZXdOb2RlID0gZWw7XG4gICAgICAgICAgICAgICAgZWwuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gaXNDb2xvclZhbGlkID8gcHJvcHMuY29sb3IgOiAndHJhbnNwYXJlbnQnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApO1xuXG4gICAgY29uc3QgcmVzZXRCdXR0b24gPSBwcm9wcy5jYW5SZXNldCA/IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIHJvbGU9XCJidXR0b25cIlxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3Jlc2V0XCJcbiAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICBwcm9wcy5vblJlc2V0KCk7XG4gICAgICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApIDogbnVsbDtcblxuICAgIGNvbnN0IHRleHRCb3hMaW5lID0gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fdGV4dGJveC1saW5lXCI+XG4gICAgICAgICAgICB7dGV4dEJveH1cbiAgICAgICAgICAgIHtwcmV2aWV3RWxlbWVudH1cbiAgICAgICAgICAgIHtyZXNldEJ1dHRvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCBoc2JMaW5lID0gaXNDb2xvclZhbGlkID8gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9faHNiLWxpbmVcIj5cbiAgICAgICAgICAgIDxIU0JQaWNrZXJcbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMuY29sb3J9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e29uQ29sb3JDaGFuZ2V9XG4gICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXc9e29uQ29sb3JQcmV2aWV3fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29sb3ItcGlja2VyJywgc3RvcmUuaXNGb2N1c2VkICYmICdjb2xvci1waWNrZXItLWZvY3VzZWQnLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjb2xvci1waWNrZXJfX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7dGV4dEJveExpbmV9XG4gICAgICAgICAgICAgICAge2hzYkxpbmV9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbG9yUGlja2VyLCB7Zm9jdXM6IGZvY3VzQ29sb3JQaWNrZXJ9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuZXhwb3J0IHR5cGUgRHJvcERvd25PcHRpb248VD4gPSB7aWQ6IFQ7IGNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGR9O1xuXG5pbnRlcmZhY2UgRHJvcERvd25Qcm9wczxUPiB7XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgc2VsZWN0ZWQ6IFQ7XG4gICAgb3B0aW9uczogQXJyYXk8RHJvcERvd25PcHRpb248VD4+O1xuICAgIG9uQ2hhbmdlOiAodmFsdWU6IFQpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBEcm9wRG93blN0b3JlIHtcbiAgICBpc09wZW46IGJvb2xlYW47XG4gICAgbGlzdE5vZGU6IEhUTUxFbGVtZW50O1xuICAgIHNlbGVjdGVkTm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIERyb3BEb3duPFQ+KHByb3BzOiBEcm9wRG93blByb3BzPFQ+KSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZTogRHJvcERvd25TdG9yZSA9IGNvbnRleHQuc3RvcmU7XG5cbiAgICBpZiAoY29udGV4dC5wcmV2KSB7XG4gICAgICAgIGNvbnN0IGN1cnJPcHRpb25zID0gcHJvcHMub3B0aW9ucy5tYXAoKG8pID0+IG8uaWQpO1xuICAgICAgICBjb25zdCBwcmV2T3B0aW9ucyA9IChjb250ZXh0LnByZXYucHJvcHMub3B0aW9ucyBhcyBBcnJheTxEcm9wRG93bk9wdGlvbjxUPj4pLm1hcCgobykgPT4gby5pZCk7XG4gICAgICAgIGlmIChjdXJyT3B0aW9ucy5sZW5ndGggIT09IHByZXZPcHRpb25zLmxlbmd0aCB8fCBjdXJyT3B0aW9ucy5zb21lKChvLCBpKSA9PiBvICE9PSBwcmV2T3B0aW9uc1tpXSkpIHtcbiAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZUxpc3ROb2RlKGVsOiBIVE1MRWxlbWVudCkge1xuICAgICAgICBzdG9yZS5saXN0Tm9kZSA9IGVsO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNhdmVTZWxlY3RlZE5vZGUoZWw6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHN0b3JlLnNlbGVjdGVkTm9kZSA9IGVsO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU2VsZWN0ZWRDbGljaygpIHtcbiAgICAgICAgc3RvcmUuaXNPcGVuID0gIXN0b3JlLmlzT3BlbjtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgaWYgKHN0b3JlLmlzT3Blbikge1xuICAgICAgICAgICAgY29uc3Qgb25PdXRlckNsaWNrID0gKGU6IE1vdXNlRXZlbnQpID0+IHtcbiAgICAgICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrKTtcblxuICAgICAgICAgICAgICAgIGNvbnN0IGxpc3RSZWN0ID0gc3RvcmUubGlzdE5vZGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgICAgICAgICAgY29uc3QgZXggPSBlLmNsaWVudFg7XG4gICAgICAgICAgICAgICAgY29uc3QgZXkgPSBlLmNsaWVudFk7XG4gICAgICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgICAgICBleCA8IGxpc3RSZWN0LmxlZnQgfHxcbiAgICAgICAgICAgICAgICAgICAgZXggPiBsaXN0UmVjdC5yaWdodCB8fFxuICAgICAgICAgICAgICAgICAgICBleSA8IGxpc3RSZWN0LnRvcCB8fFxuICAgICAgICAgICAgICAgICAgICBleSA+IGxpc3RSZWN0LmJvdHRvbVxuICAgICAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5pc09wZW4gPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNyZWF0ZUxpc3RJdGVtKHZhbHVlOiBEcm9wRG93bk9wdGlvbjxUPikge1xuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnZHJvcGRvd25fX2xpc3RfX2l0ZW0nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAnZHJvcGRvd25fX2xpc3RfX2l0ZW0tLXNlbGVjdGVkJzogdmFsdWUuaWQgPT09IHByb3BzLnNlbGVjdGVkLFxuICAgICAgICAgICAgICAgICAgICBbcHJvcHMuY2xhc3MhXTogQm9vbGVhbihwcm9wcy5jbGFzcyksXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUuaWQpO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAge3ZhbHVlLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3Qgc2VsZWN0ZWRDb250ZW50ID0gcHJvcHMub3B0aW9ucy5maW5kKCh2YWx1ZSkgPT4gdmFsdWUuaWQgPT09IHByb3BzLnNlbGVjdGVkKSEuY29udGVudDtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdkcm9wZG93bic6IHRydWUsXG4gICAgICAgICAgICAgICAgJ2Ryb3Bkb3duLS1vcGVuJzogc3RvcmUuaXNPcGVuLFxuICAgICAgICAgICAgICAgIFtwcm9wcy5jbGFzcyFdOiBCb29sZWFuKHByb3BzLmNsYXNzKSxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJkcm9wZG93bl9fbGlzdFwiXG4gICAgICAgICAgICAgICAgb25jcmVhdGU9e3NhdmVMaXN0Tm9kZX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICB7cHJvcHMub3B0aW9uc1xuICAgICAgICAgICAgICAgICAgICAuc2xpY2UoKVxuICAgICAgICAgICAgICAgICAgICAuc29ydCgoYSwgYikgPT4gYS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQgPyAtMSA6IGIuaWQgPT09IHByb3BzLnNlbGVjdGVkID8gMSA6IDApXG4gICAgICAgICAgICAgICAgICAgIC5tYXAoY3JlYXRlTGlzdEl0ZW0pfVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz1cImRyb3Bkb3duX19zZWxlY3RlZFwiXG4gICAgICAgICAgICAgICAgb25jcmVhdGU9e3NhdmVTZWxlY3RlZE5vZGV9XG4gICAgICAgICAgICAgICAgb25jbGljaz17b25TZWxlY3RlZENsaWNrfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiZHJvcGRvd25fX3NlbGVjdGVkX190ZXh0XCI+XG4gICAgICAgICAgICAgICAgICAgIHtzZWxlY3RlZENvbnRlbnR9XG4gICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4gPlxuICAgICk7XG59XG4iLCJpbXBvcnQge2dldENvbnRleHQsIHJlbmRlcn0gZnJvbSAnbWFsZXZpYy9kb20nO1xuaW1wb3J0IHtpc1N0cmluZ2lmeWluZ30gZnJvbSAnbWFsZXZpYy9zdHJpbmcnO1xuXG5jb25zdCBERUZBVUxUX09WRVJMQVlfS0VZID0gU3ltYm9sKCk7XG5jb25zdCBvdmVybGF5Tm9kZXMgPSBuZXcgTWFwPGFueSwgSFRNTEVsZW1lbnQ+KCk7XG5jb25zdCBjbGlja0xpc3RlbmVycyA9IG5ldyBXZWFrTWFwPEhUTUxFbGVtZW50LCAoKSA9PiB2b2lkPigpO1xuXG5mdW5jdGlvbiBnZXRPdmVybGF5RE9NTm9kZShrZXk6IGFueSkge1xuICAgIGlmIChrZXkgPT0gbnVsbCkge1xuICAgICAgICBrZXkgPSBERUZBVUxUX09WRVJMQVlfS0VZO1xuICAgIH1cblxuICAgIGlmICghb3ZlcmxheU5vZGVzLmhhcyhrZXkpKSB7XG4gICAgICAgIGNvbnN0IG5vZGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuYWRkKCdvdmVybGF5Jyk7XG4gICAgICAgIG5vZGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICAgICAgaWYgKGNsaWNrTGlzdGVuZXJzLmhhcyhub2RlKSAmJiBlLmN1cnJlbnRUYXJnZXQgPT09IG5vZGUpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBsaXN0ZW5lciA9IGNsaWNrTGlzdGVuZXJzLmdldChub2RlKSE7XG4gICAgICAgICAgICAgICAgbGlzdGVuZXIoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgb3ZlcmxheU5vZGVzLnNldChrZXksIG5vZGUpO1xuICAgIH1cbiAgICByZXR1cm4gb3ZlcmxheU5vZGVzLmdldChrZXkpO1xufVxuXG5pbnRlcmZhY2UgT3ZlcmxheVByb3BzIHtcbiAgICBrZXk/OiBhbnk7XG59XG5cbmZ1bmN0aW9uIE92ZXJsYXkocHJvcHM6IE92ZXJsYXlQcm9wcykge1xuICAgIGlmIChpc1N0cmluZ2lmeWluZygpKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KTtcbn1cblxuaW50ZXJmYWNlIE92ZXJsYXlQb3J0YWxQcm9wcyB7XG4gICAga2V5PzogYW55O1xuICAgIG9uT3V0ZXJDbGljaz86ICgpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIFBvcnRhbChwcm9wczogT3ZlcmxheVBvcnRhbFByb3BzLCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pOiB2b2lkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuXG4gICAgY29udGV4dC5vblJlbmRlcigoKSA9PiB7XG4gICAgICAgIGNvbnN0IG5vZGUgPSBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpITtcbiAgICAgICAgaWYgKHByb3BzLm9uT3V0ZXJDbGljaykge1xuICAgICAgICAgICAgY2xpY2tMaXN0ZW5lcnMuc2V0KG5vZGUsIHByb3BzLm9uT3V0ZXJDbGljayk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjbGlja0xpc3RlbmVycy5kZWxldGUobm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgcmVuZGVyKG5vZGUsIGNvbnRlbnQpO1xuICAgIH0pO1xuXG4gICAgY29udGV4dC5vblJlbW92ZSgoKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbnRhaW5lciA9IGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSkhO1xuICAgICAgICByZW5kZXIoY29udGFpbmVyLCBudWxsKTtcbiAgICB9KTtcblxuICAgIHJldHVybiBjb250ZXh0LmxlYXZlKCk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oT3ZlcmxheSwge1BvcnRhbH0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuaW1wb3J0IE92ZXJsYXkgZnJvbSAnLi4vb3ZlcmxheSc7XG5cbmludGVyZmFjZSBNZXNzYWdlQm94UHJvcHMge1xuICAgIGNhcHRpb246IHN0cmluZztcbiAgICBvbk9LPzogKCkgPT4gdm9pZDtcbiAgICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG4gICAgaGlkZUNhbmNlbD86IGJvb2xlYW47XG4gICAgcG9ydGFsS2V5PzogYW55O1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBNZXNzYWdlQm94KHByb3BzOiBNZXNzYWdlQm94UHJvcHMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8T3ZlcmxheS5Qb3J0YWwga2V5PXtwcm9wcy5wb3J0YWxLZXl9IG9uT3V0ZXJDbGljaz17cHJvcHMub25DYW5jZWx9PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1lc3NhZ2UtYm94XCI+XG4gICAgICAgICAgICAgICAgPGxhYmVsIGNsYXNzPVwibWVzc2FnZS1ib3hfX2NhcHRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAge3Byb3BzLmNhcHRpb259XG4gICAgICAgICAgICAgICAgPC9sYWJlbD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbnNcIj5cbiAgICAgICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz1cIm1lc3NhZ2UtYm94X19idXR0b24gbWVzc2FnZS1ib3hfX2J1dHRvbi1va1wiIG9uY2xpY2s9e3Byb3BzLm9uT0t9PlxuICAgICAgICAgICAgICAgICAgICAgICAgT0tcbiAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIHtwcm9wcy5oaWRlQ2FuY2VsID8gbnVsbCA6XG4gICAgICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbiBtZXNzYWdlLWJveF9fYnV0dG9uLWNhbmNlbFwiIG9uY2xpY2s9e3Byb3BzLm9uQ2FuY2VsfT5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBDYW5jZWxcbiAgICAgICAgICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9PdmVybGF5LlBvcnRhbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuXG5pbnRlcmZhY2UgTmF2QnV0dG9uUHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFJlc2V0QnV0dG9uKHByb3BzOiBOYXZCdXR0b25Qcm9wcywgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9e1snbmF2LWJ1dHRvbicsIHByb3BzLmNsYXNzXX1cbiAgICAgICAgICAgIG9uY2xpY2s9e3Byb3BzLm9uQ2xpY2t9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibmF2LWJ1dHRvbl9fY29udGVudFwiPlxuICAgICAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L0J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IEJ1dHRvbiBmcm9tICcuLi9idXR0b24nO1xuXG5pbnRlcmZhY2UgUmVzZXRCdXR0b25Qcm9wcyB7XG4gICAgb25DbGljazogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUmVzZXRCdXR0b24ocHJvcHM6IFJlc2V0QnV0dG9uUHJvcHMsIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgIGNsYXNzPVwicmVzZXQtYnV0dG9uXCJcbiAgICAgICAgICAgIG9uY2xpY2s9e3Byb3BzLm9uQ2xpY2t9XG4gICAgICAgID5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicmVzZXQtYnV0dG9uX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJyZXNldC1idXR0b25fX2ljb25cIj48L3NwYW4+XG4gICAgICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtyZW5kZXIsIGdldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW50ZXJmYWNlIFZpcnR1YWxTY3JvbGxQcm9wcyB7XG4gICAgcm9vdDogTWFsZXZpYy5TcGVjO1xuICAgIGl0ZW1zOiBNYWxldmljLlNwZWNbXTtcbiAgICBzY3JvbGxUb0luZGV4PzogbnVtYmVyIHwgbnVsbCB8IHVuZGVmaW5lZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVmlydHVhbFNjcm9sbChwcm9wczogVmlydHVhbFNjcm9sbFByb3BzKSB7XG4gICAgaWYgKHByb3BzLml0ZW1zLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICByZXR1cm4gcHJvcHMucm9vdDtcbiAgICB9XG5cbiAgICBjb25zdCB7c3RvcmV9ID0gZ2V0Q29udGV4dCgpO1xuXG4gICAgZnVuY3Rpb24gcmVuZGVyQ29udGVudChyb290OiBFbGVtZW50LCBzY3JvbGxUb0luZGV4OiBudW1iZXIpIHtcbiAgICAgICAgaWYgKHJvb3QuY2xpZW50V2lkdGggPT09IDApIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChzdG9yZS5pdGVtSGVpZ2h0ID09IG51bGwpIHtcbiAgICAgICAgICAgIGNvbnN0IHRlbXBJdGVtID0ge1xuICAgICAgICAgICAgICAgIC4uLnByb3BzLml0ZW1zWzBdLFxuICAgICAgICAgICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAgICAgICAgIC4uLnByb3BzLml0ZW1zWzBdLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZTogbnVsbCxcbiAgICAgICAgICAgICAgICAgICAgb251cGRhdGU6IG51bGwsXG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyOiBudWxsLFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9O1xuICAgICAgICAgICAgY29uc3QgdGVtcE5vZGUgPSByZW5kZXIocm9vdCwgdGVtcEl0ZW0pLmZpcnN0RWxlbWVudENoaWxkITtcbiAgICAgICAgICAgIHN0b3JlLml0ZW1IZWlnaHQgPSB0ZW1wTm9kZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5oZWlnaHQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qge2l0ZW1IZWlnaHR9ID0gc3RvcmU7XG5cbiAgICAgICAgY29uc3Qgd3JhcHBlciA9IHJlbmRlcihyb290LCAoXG4gICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICAgICAgICAgICAgJ2ZsZXgnOiAnbm9uZScsXG4gICAgICAgICAgICAgICAgICAgICdoZWlnaHQnOiBgJHtwcm9wcy5pdGVtcy5sZW5ndGggKiBpdGVtSGVpZ2h0fXB4YCxcbiAgICAgICAgICAgICAgICAgICAgJ292ZXJmbG93JzogJ2hpZGRlbicsXG4gICAgICAgICAgICAgICAgICAgICdwb3NpdGlvbic6ICdyZWxhdGl2ZScsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgICkpLmZpcnN0RWxlbWVudENoaWxkO1xuXG4gICAgICAgIGlmIChzY3JvbGxUb0luZGV4ID49IDApIHtcbiAgICAgICAgICAgIHJvb3Quc2Nyb2xsVG9wID0gc2Nyb2xsVG9JbmRleCAqIGl0ZW1IZWlnaHQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgY29udGFpbmVySGVpZ2h0ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudEhlaWdodCAtIHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wOyAvLyBVc2UgdGhpcyBoZWlnaHQgYXMgYSBmaXggZm9yIGFuaW1hdGVkIGhlaWdodFxuXG4gICAgICAgIC8vIFByZXZlbnQgcmVtb3ZpbmcgZm9jdXNlZCBlbGVtZW50XG4gICAgICAgIGxldCBmb2N1c2VkSW5kZXggPSAtMTtcbiAgICAgICAgaWYgKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQpIHtcbiAgICAgICAgICAgIGxldCBjdXJyZW50ID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDtcbiAgICAgICAgICAgIHdoaWxlIChjdXJyZW50ICYmIGN1cnJlbnQucGFyZW50RWxlbWVudCAhPT0gd3JhcHBlcikge1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudEVsZW1lbnQhO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN1cnJlbnQpIHtcbiAgICAgICAgICAgICAgICBmb2N1c2VkSW5kZXggPSBzdG9yZS5ub2Rlc0luZGljZXMuZ2V0KGN1cnJlbnQpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgc3RvcmUubm9kZXNJbmRpY2VzID0gc3RvcmUubm9kZXNJbmRpY2VzIHx8IG5ldyBXZWFrTWFwKCk7XG4gICAgICAgIGNvbnN0IHNhdmVOb2RlSW5kZXggPSAobm9kZTogRWxlbWVudCwgaW5kZXg6IG51bWJlcikgPT4gc3RvcmUubm9kZXNJbmRpY2VzLnNldChub2RlLCBpbmRleCk7XG5cbiAgICAgICAgY29uc3QgaXRlbXMgPSBwcm9wcy5pdGVtc1xuICAgICAgICAgICAgLm1hcCgoaXRlbSwgaW5kZXgpID0+IHtcbiAgICAgICAgICAgICAgICByZXR1cm4ge2l0ZW0sIGluZGV4fTtcbiAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAuZmlsdGVyKCh7aW5kZXh9KSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgZVRvcCA9IGluZGV4ICogaXRlbUhlaWdodDtcbiAgICAgICAgICAgICAgICBjb25zdCBlQm90dG9tID0gKGluZGV4ICsgMSkgKiBpdGVtSGVpZ2h0O1xuICAgICAgICAgICAgICAgIGNvbnN0IHJUb3AgPSByb290LnNjcm9sbFRvcDtcbiAgICAgICAgICAgICAgICBjb25zdCByQm90dG9tID0gcm9vdC5zY3JvbGxUb3AgKyBjb250YWluZXJIZWlnaHQ7XG4gICAgICAgICAgICAgICAgY29uc3QgaXNUb3BCb3VuZFZpc2libGUgPSBlVG9wID49IHJUb3AgJiYgZVRvcCA8PSByQm90dG9tO1xuICAgICAgICAgICAgICAgIGNvbnN0IGlzQm90dG9tQm91bmRWaXNpYmxlID0gZUJvdHRvbSA+PSByVG9wICYmIGVCb3R0b20gPD0gckJvdHRvbTtcbiAgICAgICAgICAgICAgICByZXR1cm4gaXNUb3BCb3VuZFZpc2libGUgfHwgaXNCb3R0b21Cb3VuZFZpc2libGUgfHwgZm9jdXNlZEluZGV4ID09PSBpbmRleDtcbiAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAubWFwKCh7aXRlbSwgaW5kZXh9KSA9PiAoXG4gICAgICAgICAgICAgICAgPGRpdlxuICAgICAgICAgICAgICAgICAgICBrZXk9e2luZGV4fVxuICAgICAgICAgICAgICAgICAgICBvbnJlbmRlcj17KG5vZGUpID0+IHNhdmVOb2RlSW5kZXgobm9kZSwgaW5kZXgpfVxuICAgICAgICAgICAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2xlZnQnOiAnMCcsXG4gICAgICAgICAgICAgICAgICAgICAgICAncG9zaXRpb24nOiAnYWJzb2x1dGUnLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ3RvcCc6IGAke2luZGV4ICogaXRlbUhlaWdodH1weGAsXG4gICAgICAgICAgICAgICAgICAgICAgICAnd2lkdGgnOiAnMTAwJScsXG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICB7aXRlbX1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICkpO1xuXG4gICAgICAgIHJlbmRlcih3cmFwcGVyISwgaXRlbXMpO1xuICAgIH1cblxuICAgIGxldCByb290Tm9kZTogRWxlbWVudDtcbiAgICBsZXQgcHJldlNjcm9sbFRvcDogbnVtYmVyO1xuICAgIGNvbnN0IHJvb3REaWRNb3VudCA9IHByb3BzLnJvb3QucHJvcHMub25jcmVhdGU7XG4gICAgY29uc3Qgcm9vdERpZFVwZGF0ZSA9IHByb3BzLnJvb3QucHJvcHMub251cGRhdGU7XG4gICAgY29uc3Qgcm9vdERpZFJlbmRlciA9IHByb3BzLnJvb3QucHJvcHMub25yZW5kZXI7XG5cbiAgICByZXR1cm4ge1xuICAgICAgICAuLi5wcm9wcy5yb290LFxuICAgICAgICBwcm9wczoge1xuICAgICAgICAgICAgLi4ucHJvcHMucm9vdC5wcm9wcyxcbiAgICAgICAgICAgIG9uY3JlYXRlOiByb290RGlkTW91bnQsXG4gICAgICAgICAgICBvbnVwZGF0ZTogcm9vdERpZFVwZGF0ZSxcbiAgICAgICAgICAgIG9ucmVuZGVyOiAobm9kZSkgPT4ge1xuICAgICAgICAgICAgICAgIHJvb3ROb2RlID0gbm9kZTtcbiAgICAgICAgICAgICAgICByb290RGlkUmVuZGVyICYmIHJvb3REaWRSZW5kZXIocm9vdE5vZGUpO1xuICAgICAgICAgICAgICAgIC8vIFRPRE86IHJlbW92ZSB0eXBlIGNhc3QgYWZ0ZXIgZGVwZW5kZW5jeSB1cGRhdGVcbiAgICAgICAgICAgICAgICByZW5kZXJDb250ZW50KHJvb3ROb2RlLCBpc05hTihwcm9wcy5zY3JvbGxUb0luZGV4ISkgPyAtMSA6IHByb3BzLnNjcm9sbFRvSW5kZXghKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBvbnNjcm9sbDogKCkgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChyb290Tm9kZS5zY3JvbGxUb3AgPT09IHByZXZTY3JvbGxUb3ApIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBwcmV2U2Nyb2xsVG9wID0gcm9vdE5vZGUuc2Nyb2xsVG9wO1xuICAgICAgICAgICAgICAgIHJlbmRlckNvbnRlbnQocm9vdE5vZGUsIC0xKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICAgIGNoaWxkcmVuOiBbXSxcbiAgICB9IGFzIE1hbGV2aWMuU3BlYztcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtTaG9ydGN1dHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aXNGaXJlZm94LCBpc0VkZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7bWVyZ2VDbGFzc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgU2hvcnRjdXRMaW5rUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX07XG4gICAgY29tbWFuZE5hbWU6IHN0cmluZztcbiAgICBzaG9ydGN1dHM6IFNob3J0Y3V0cztcbiAgICB0ZXh0VGVtcGxhdGU6IChzaG9ydGN1dDogc3RyaW5nIHwgbnVsbCkgPT4gc3RyaW5nO1xuICAgIG9uU2V0U2hvcnRjdXQ6IChzaG9ydGN1dDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZyB8IG51bGw+O1xufVxuXG4vKipcbiAqIERpc3BsYXlzIGEgc2hvcnRjdXQgYW5kIG5hdmlnYXRlc1xuICogdG8gQ2hyb21lIENvbW1hbmRzIHBhZ2Ugb24gY2xpY2suXG4gKi9cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFNob3J0Y3V0TGluayhwcm9wczogU2hvcnRjdXRMaW5rUHJvcHMpIHtcbiAgICBjb25zdCBzaG9ydGN1dCA9IHByb3BzLnNob3J0Y3V0c1twcm9wcy5jb21tYW5kTmFtZV07XG4gICAgY29uc3Qgc2hvcnRjdXRNZXNzYWdlID0gcHJvcHMudGV4dFRlbXBsYXRlKHNob3J0Y3V0KTtcbiAgICBjb25zdCBjbHMgPSBtZXJnZUNsYXNzKCdzaG9ydGN1dCcsIFtzaG9ydGN1dCA/ICdzaG9ydGN1dC0tc2V0JyA6IG51bGwsIHByb3BzLmNsYXNzXSk7XG5cbiAgICBsZXQgZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MgPSBmYWxzZTtcblxuICAgIGZ1bmN0aW9uIHN0YXJ0RW50ZXJpbmdTaG9ydGN1dChub2RlOiBIVE1MQW5jaG9yRWxlbWVudCkge1xuICAgICAgICBpZiAoZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IHRydWU7XG5cbiAgICAgICAgY29uc3QgaW5pdGlhbFRleHQgPSBub2RlLnRleHRDb250ZW50O1xuICAgICAgICBub2RlLnRleHRDb250ZW50ID0gJy4uLuKMqCc7XG5cbiAgICAgICAgLy8gTm90ZTogdGhlc2UgdmFyaWFibGVzIGFyZSBmdW5jdGlvbi1nbG9iYWwgdG8gYmUgYWJsZSB0byB1cGRhdGUgc2hvcnRjdXQgZGlzcGxheSxcbiAgICAgICAgLy8gYnV0IHRoZXkgYXJlIG92ZXJ3cml0dGVuIHJpZ2h0IGJlZm9yZSBzaG9ydGN1dCBpcyBzZXQuXG4gICAgICAgIGxldCBjdHJsID0gZmFsc2UsIGFsdCA9IGZhbHNlLCBjb21tYW5kID0gZmFsc2UsIHNoaWZ0ID0gZmFsc2UsIGtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cbiAgICAgICAgZnVuY3Rpb24gdXBkYXRlU2hvcnRjdXQoKSB7XG4gICAgICAgICAgICBpZiAoIWVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3Qgc2hvcnRjdXQgPSBgJHtjdHJsID8gJ0N0cmwrJyA6ICcnfSR7YWx0ID8gJ0FsdCsnIDogY29tbWFuZCA/ICdDb21tYW5kKycgOiAnJ30ke3NoaWZ0ID8gJ1NoaWZ0KycgOiAnJ30ke2tleSA/IGtleSA6ICcnfWA7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gc2hvcnRjdXQ7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbktleURvd24oZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICAgY3RybCA9IGUuY3RybEtleTtcbiAgICAgICAgICAgIGFsdCA9IGUuYWx0S2V5O1xuICAgICAgICAgICAgY29tbWFuZCA9IGUubWV0YUtleTtcbiAgICAgICAgICAgIHNoaWZ0ID0gZS5zaGlmdEtleTtcblxuICAgICAgICAgICAga2V5ID0gbnVsbDtcbiAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJy4nKSB7XG4gICAgICAgICAgICAgICAga2V5ID0gJ1BlcmlvZCc7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnLCcpIHtcbiAgICAgICAgICAgICAgICBrZXkgPSAnQ29tbWEnO1xuICAgICAgICAgICAgfSBlbHNlIGlmICgvXkRpZ2l0WzAtOV0kLy50ZXN0KGUuY29kZSkpIHtcbiAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgZGlnaXQga2V5XG4gICAgICAgICAgICAgICAgLy8gZS5rZXkgY2FuIGJlIGluYWNjdXJhdGUgaWYgU2hpZnQgaXMgYWxzbyBwcmVzc2VkXG4gICAgICAgICAgICAgICAga2V5ID0gZS5jb2RlLnN1YnN0cmluZyg1LCA2KTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoL15LZXlbQS1aXSQvLnRlc3QoZS5jb2RlKSkge1xuICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBsZXR0ZXIga2V5XG4gICAgICAgICAgICAgICAgaWYgKC9eW0EtWmEtel0kLy50ZXN0KGUua2V5KSkge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgbGV0dGVyIGtleSwgb24gYSBMYXRpbi1saWtlIGxheW91dCwgYW5kIGhhcyBubyBhY2NlbnRzXG4gICAgICAgICAgICAgICAgICAgIC8vIEl0IGNhbiBiZSB1c2VkIGFzIGEgc2hvcnRjdXQsIGJ1dCBlLmNvZGUgZG9lcyBub3QgaGF2ZSB0byBtYXRjaCBlLmtleVxuICAgICAgICAgICAgICAgICAgICAvLyBlLmtleSBtYXRjaGVzIHdoYXQgRmlyZWZveCBkaXNwbGF5cyBvbiBhYm91dDphZGRvbnMgYW5kIGl0IHJlcHJlc2VudHMgdGhlIHNvZnR3YXJlXG4gICAgICAgICAgICAgICAgICAgIC8vIGludGVycHJldGF0aW9uIG9mIHRoZSBrZXkgY29uc2lkZXJpbmcgdGhlIGFjdGl2ZSBrZXlib2FyZCBsYXlvdXRcbiAgICAgICAgICAgICAgICAgICAgLy8gZS5jb2RlIHJlcHJlc2VudHMgdGhlIHBoeXNpY2FsIGxvY2F0aW9uIG9mIHRoZSBrZXksIGlnbm9yaW5nIHRoZSBrZXlib2FyZCBsYXlvdXRcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhlcmVmb3JlIHdlIHVzZSB0aGUgZS5rZXkgY29udmVydGVkIHRvIHVwcGVyIGNhc2UuXG4gICAgICAgICAgICAgICAgICAgIGtleSA9IGUua2V5LnRvVXBwZXJDYXNlKCk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleUNvZGUgIT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhpcyBpcyBhIGxldHRlciBrZXkgb24gYSBub24tbGF0aW4gbGF5b3V0IG9yIG9uIExhdGluIGxheW91dCB3aXRoIGFjY2VudHMsXG4gICAgICAgICAgICAgICAgICAgIC8vIGJ1dCBpdCBpcyBpbnRlcm5hbGx5IHJlcHJvZHVjaWJsZSBieSBGaXJlZm94XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoaXMgY2hlY2sgcmVsaWVzIG9uIGRlcHJlY2F0ZWQgZS5rZXlDb2RlIGJlY2F1c2UgaXQgYWN0dWFsbHkgcmVwcmVzZW50cyB0aGUgaW50ZXJuYWxcbiAgICAgICAgICAgICAgICAgICAgLy8gaW1wbGVtZW50YXRpb24tZGVwZW5kZW50IHZhbHVlLiBUaGUgYWN0dWFsIGtleSBjb21lcyBmcm9tIG5vbi1kZXByZWNhdGVkIGUuY29kZVxuICAgICAgICAgICAgICAgICAgICAvLyBGb3IgZGV0YWlscyBzZWUgaHR0cHM6Ly9kZXZlbG9wZXIubW96aWxsYS5vcmcvZG9jcy9XZWIvQVBJL0tleWJvYXJkRXZlbnQva2V5Q29kZVxuICAgICAgICAgICAgICAgICAgICBrZXkgPSBlLmNvZGUuc3Vic3RyaW5nKDMpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAvLyBUaGlzIGxldHRlciBpcyBub3Qgd2VsbC1yZXByZXNlbnRlZCBieSBGaXJlZm94LCBwcm9iYWJseSBiZWNhdXNlIGl0IGlzIGEgTGF0aW4tbGlrZVxuICAgICAgICAgICAgICAgIC8vIGtleSB3aXRoIGFjY2VudC4gVGhpcyBrZXkgd2lsbCBub3Qgd29yaywgZXZlbiBpZiBzZXQgdmlhIGFib3V0OmFkZG9uc1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICB1cGRhdGVTaG9ydGN1dCgpO1xuXG4gICAgICAgICAgICBpZiAoKGN0cmwgfHwgYWx0IHx8IGNvbW1hbmQgfHwgc2hpZnQpICYmIGtleSkge1xuICAgICAgICAgICAgICAgIHJlbW92ZUxpc3RlbmVycygpO1xuICAgICAgICAgICAgICAgIG5vZGUuYmx1cigpO1xuICAgICAgICAgICAgICAgIGNvbnN0IHNob3J0Y3V0ID0gYCR7Y3RybCA/ICdDdHJsKycgOiAnJ30ke2FsdCA/ICdBbHQrJyA6IGNvbW1hbmQgPyAnQ29tbWFuZCsnIDogJyd9JHtzaGlmdCA/ICdTaGlmdCsnIDogJyd9JHtrZXkgPyBrZXkgOiAnJ31gO1xuICAgICAgICAgICAgICAgIHByb3BzLm9uU2V0U2hvcnRjdXQoc2hvcnRjdXQpLnRoZW4oKHNob3J0Y3V0KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIG5vZGUuY2xhc3NMaXN0LnJlbW92ZSgnc2hvcnRjdXQtLWVkaXQnKTtcbiAgICAgICAgICAgICAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHByb3BzLnRleHRUZW1wbGF0ZShzaG9ydGN1dCk7XG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBOb3RlOiB0ZWNobmljYWxseSwgdGhlcmUgYXJlIGxlZnQgYW5kIHJpZ2h0IGtleXMgZm9yIGFsbCBvZiB0aGVzZSxcbiAgICAgICAgLy8gYnV0IG1vc3QgcGVvcGxlIHdvbid0IGNsaWNrIHR3byBpZGVudGljYWwga2V5cyBhdCBvbmNlXG4gICAgICAgIGZ1bmN0aW9uIG9uS2V5VXAoZTogS2V5Ym9hcmRFdmVudCkge1xuICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnQ29udHJvbCcpIHtcbiAgICAgICAgICAgICAgICBjdHJsID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQWx0Jykge1xuICAgICAgICAgICAgICAgIGFsdCA9IGZhbHNlO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0NvbW1hbmQnKSB7XG4gICAgICAgICAgICAgICAgY29tbWFuZCA9IGZhbHNlO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ1NoaWZ0Jykge1xuICAgICAgICAgICAgICAgIHNoaWZ0ID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGtleSA9IG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB1cGRhdGVTaG9ydGN1dCgpO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gb25CbHVyKCkge1xuICAgICAgICAgICAgcmVtb3ZlTGlzdGVuZXJzKCk7XG4gICAgICAgICAgICBub2RlLmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3J0Y3V0LS1lZGl0Jyk7XG4gICAgICAgICAgICBpZiAoZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gaW5pdGlhbFRleHQ7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IGZhbHNlO1xuICAgICAgICB9XG5cbiAgICAgICAgZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXJzKCkge1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbktleURvd24sIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9IGFzIEV2ZW50TGlzdGVuZXJPcHRpb25zKTtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXl1cCcsIG9uS2V5VXAsIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9IGFzIEV2ZW50TGlzdGVuZXJPcHRpb25zKTtcbiAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdibHVyJywgb25CbHVyLCB7Y2FwdHVyZTogdHJ1ZSwgb25jZTogdHJ1ZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICB9XG5cbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbktleURvd24sIHtjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiBmYWxzZSwgb25jZTogZmFsc2V9KTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgb25LZXlVcCwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0pO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignYmx1cicsIG9uQmx1ciwge2NhcHR1cmU6IHRydWUsIG9uY2U6IHRydWV9KTtcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuYWRkKCdzaG9ydGN1dC0tZWRpdCcpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uQ2xpY2soZTogRXZlbnQpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICBzdGFydEVudGVyaW5nU2hvcnRjdXQoZS50YXJnZXQgYXMgSFRNTEFuY2hvckVsZW1lbnQpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGlmIChpc0VkZ2UpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7XG4gICAgICAgICAgICAgICAgdXJsOiBgZWRnZTovL2V4dGVuc2lvbnMvc2hvcnRjdXRzYCxcbiAgICAgICAgICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjaHJvbWUudGFicy5jcmVhdGUoe1xuICAgICAgICAgICAgdXJsOiBgY2hyb21lOi8vZXh0ZW5zaW9ucy9jb25maWd1cmVDb21tYW5kcyNjb21tYW5kLSR7Y2hyb21lLnJ1bnRpbWUuaWR9LSR7cHJvcHMuY29tbWFuZE5hbWV9YCxcbiAgICAgICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25SZW5kZXIobm9kZTogSFRNTEFuY2hvckVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHNob3J0Y3V0TWVzc2FnZTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8YVxuICAgICAgICAgICAgY2xhc3M9e2Nsc31cbiAgICAgICAgICAgIGhyZWY9XCIjXCJcbiAgICAgICAgICAgIG9uY2xpY2s9e29uQ2xpY2t9XG4gICAgICAgICAgICBvbmNyZWF0ZT17b25SZW5kZXJ9XG4gICAgICAgID48L2E+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBmdW5jdGlvbiBwYXJzZVRpbWUoJHRpbWU6IHN0cmluZyk6IFtudW1iZXIsIG51bWJlcl0ge1xuICAgIGNvbnN0IHBhcnRzID0gJHRpbWUuc3BsaXQoJzonKS5zbGljZSgwLCAyKTtcbiAgICBjb25zdCBsb3dlcmNhc2VkID0gJHRpbWUudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgaXNBTSA9IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ2FtJykgfHwgbG93ZXJjYXNlZC5lbmRzV2l0aCgnYS5tLicpO1xuICAgIGNvbnN0IGlzUE0gPSBsb3dlcmNhc2VkLmVuZHNXaXRoKCdwbScpIHx8IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ3AubS4nKTtcblxuICAgIGxldCBob3VycyA9IHBhcnRzLmxlbmd0aCA+IDAgPyBwYXJzZUludChwYXJ0c1swXSkgOiAwO1xuICAgIGlmIChpc05hTihob3VycykgfHwgaG91cnMgPiAyMykge1xuICAgICAgICBob3VycyA9IDA7XG4gICAgfVxuICAgIGlmIChpc0FNICYmIGhvdXJzID09PSAxMikge1xuICAgICAgICBob3VycyA9IDA7XG4gICAgfVxuICAgIGlmIChpc1BNICYmIGhvdXJzIDwgMTIpIHtcbiAgICAgICAgaG91cnMgKz0gMTI7XG4gICAgfVxuXG4gICAgbGV0IG1pbnV0ZXMgPSBwYXJ0cy5sZW5ndGggPiAxID8gcGFyc2VJbnQocGFydHNbMV0pIDogMDtcbiAgICBpZiAoaXNOYU4obWludXRlcykgfHwgbWludXRlcyA+IDU5KSB7XG4gICAgICAgIG1pbnV0ZXMgPSAwO1xuICAgIH1cblxuICAgIHJldHVybiBbaG91cnMsIG1pbnV0ZXNdO1xufVxuXG5mdW5jdGlvbiBwYXJzZTI0SFRpbWUodGltZTogc3RyaW5nKTogbnVtYmVyW10ge1xuICAgIHJldHVybiB0aW1lLnNwbGl0KCc6JykubWFwKCh4KSA9PiBwYXJzZUludCh4KSk7XG59XG5cbmZ1bmN0aW9uIGNvbXBhcmVUaW1lKHRpbWUxOiBudW1iZXJbXSwgdGltZTI6IG51bWJlcltdKTogLTEgfCAwIHwgMSB7XG4gICAgaWYgKHRpbWUxWzBdID09PSB0aW1lMlswXSAmJiB0aW1lMVsxXSA9PT0gdGltZTJbMV0pIHtcbiAgICAgICAgcmV0dXJuIDA7XG4gICAgfVxuICAgIGlmICh0aW1lMVswXSA8IHRpbWUyWzBdIHx8ICh0aW1lMVswXSA9PT0gdGltZTJbMF0gJiYgdGltZTFbMV0gPCB0aW1lMlsxXSkpIHtcbiAgICAgICAgcmV0dXJuIC0xO1xuICAgIH1cbiAgICByZXR1cm4gMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5leHRUaW1lSW50ZXJ2YWwodGltZTA6IHN0cmluZywgdGltZTE6IHN0cmluZywgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCkpOiBudW1iZXIgfCBudWxsIHtcbiAgICBjb25zdCBhID0gcGFyc2UyNEhUaW1lKHRpbWUwKTtcbiAgICBjb25zdCBiID0gcGFyc2UyNEhUaW1lKHRpbWUxKTtcbiAgICBjb25zdCB0ID0gW2RhdGUuZ2V0SG91cnMoKSwgZGF0ZS5nZXRNaW51dGVzKCldO1xuXG4gICAgLy8gRW5zdXJlIGEgPD0gYlxuICAgIGlmIChjb21wYXJlVGltZShhLCBiKSA+IDApIHtcbiAgICAgICAgcmV0dXJuIG5leHRUaW1lSW50ZXJ2YWwodGltZTEsIHRpbWUwLCBkYXRlKTtcbiAgICB9XG5cbiAgICBpZiAoY29tcGFyZVRpbWUoYSwgYikgPT09IDApIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgaWYgKGNvbXBhcmVUaW1lKHQsIGEpIDwgMCkge1xuICAgICAgICAvLyB0IDwgYSA8PSBiXG4gICAgICAgIC8vIFNjaGVkdWxlIGZvciB0b2RhdGUgYXQgdGltZSBhXG4gICAgICAgIGRhdGUuc2V0SG91cnMoYVswXSk7XG4gICAgICAgIGRhdGUuc2V0TWludXRlcyhhWzFdKTtcbiAgICAgICAgZGF0ZS5zZXRTZWNvbmRzKDApO1xuICAgICAgICBkYXRlLnNldE1pbGxpc2Vjb25kcygwKTtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpO1xuICAgIH1cblxuICAgIGlmIChjb21wYXJlVGltZSh0LCBiKSA8IDApIHtcbiAgICAgICAgLy8gYSA8PSB0IDwgYlxuICAgICAgICAvLyBTY2hlZHVsZSBmb3IgdG9kYXkgYXQgdGltZSBiXG4gICAgICAgIGRhdGUuc2V0SG91cnMoYlswXSk7XG4gICAgICAgIGRhdGUuc2V0TWludXRlcyhiWzFdKTtcbiAgICAgICAgZGF0ZS5zZXRTZWNvbmRzKDApO1xuICAgICAgICBkYXRlLnNldE1pbGxpc2Vjb25kcygwKTtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpO1xuICAgIH1cblxuICAgIC8vIGEgPD0gYiA8PSB0XG4gICAgLy8gU2NoZWR1bGUgZm9yIHRvbW9ycm93IGF0IHRpbWUgYVxuICAgIHJldHVybiAobmV3IERhdGUoZGF0ZS5nZXRGdWxsWWVhcigpLCBkYXRlLmdldE1vbnRoKCksIGRhdGUuZ2V0RGF0ZSgpICsgMSwgYVswXSwgYVsxXSkpLmdldFRpbWUoKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzSW5UaW1lSW50ZXJ2YWxMb2NhbCh0aW1lMDogc3RyaW5nLCB0aW1lMTogc3RyaW5nLCBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGEgPSBwYXJzZTI0SFRpbWUodGltZTApO1xuICAgIGNvbnN0IGIgPSBwYXJzZTI0SFRpbWUodGltZTEpO1xuICAgIGNvbnN0IHQgPSBbZGF0ZS5nZXRIb3VycygpLCBkYXRlLmdldE1pbnV0ZXMoKV07XG4gICAgaWYgKGNvbXBhcmVUaW1lKGEsIGIpID4gMCkge1xuICAgICAgICByZXR1cm4gY29tcGFyZVRpbWUoYSwgdCkgPD0gMCB8fCBjb21wYXJlVGltZSh0LCBiKSA8IDA7XG4gICAgfVxuICAgIHJldHVybiBjb21wYXJlVGltZShhLCB0KSA8PSAwICYmIGNvbXBhcmVUaW1lKHQsIGIpIDwgMDtcbn1cblxuZnVuY3Rpb24gaXNJblRpbWVJbnRlcnZhbFVUQyh0aW1lMDogbnVtYmVyLCB0aW1lMTogbnVtYmVyLCB0aW1lc3RhbXA6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGlmICh0aW1lMSA8IHRpbWUwKSB7XG4gICAgICAgIHJldHVybiB0aW1lc3RhbXAgPD0gdGltZTEgfHwgdGltZTAgPD0gdGltZXN0YW1wO1xuICAgIH1cbiAgICByZXR1cm4gdGltZTAgPCB0aW1lc3RhbXAgJiYgdGltZXN0YW1wIDwgdGltZTE7XG59XG5cbmludGVyZmFjZSBEdXJhdGlvbiB7XG4gICAgZGF5cz86IG51bWJlcjtcbiAgICBob3Vycz86IG51bWJlcjtcbiAgICBtaW51dGVzPzogbnVtYmVyO1xuICAgIHNlY29uZHM/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXREdXJhdGlvbih0aW1lOiBEdXJhdGlvbik6IG51bWJlciB7XG4gICAgbGV0IGR1cmF0aW9uID0gMDtcbiAgICBpZiAodGltZS5zZWNvbmRzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUuc2Vjb25kcyAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLm1pbnV0ZXMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5taW51dGVzICogNjAgKiAxMDAwO1xuICAgIH1cbiAgICBpZiAodGltZS5ob3Vycykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLmhvdXJzICogNjAgKiA2MCAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLmRheXMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5kYXlzICogMjQgKiA2MCAqIDYwICogMTAwMDtcbiAgICB9XG4gICAgcmV0dXJuIGR1cmF0aW9uO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RHVyYXRpb25Jbk1pbnV0ZXModGltZTogRHVyYXRpb24pOiBudW1iZXIge1xuICAgIHJldHVybiBnZXREdXJhdGlvbih0aW1lKSAvIDEwMDAgLyA2MDtcbn1cblxuZnVuY3Rpb24gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUoXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlLFxuKSB7XG4gICAgY29uc3QgZGVjMzEgPSBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIDAsIDAsIDAsIDAsIDAsIDApO1xuICAgIGNvbnN0IG9uZURheSA9IGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgY29uc3QgZGF5T2ZZZWFyID0gTWF0aC5mbG9vcigoZGF0ZS5nZXRUaW1lKCkgLSBkZWMzMSkgLyBvbmVEYXkpO1xuXG4gICAgY29uc3QgemVuaXRoID0gOTAuODMzMzMzMzMzMzMzMzM7XG4gICAgY29uc3QgRDJSID0gTWF0aC5QSSAvIDE4MDtcbiAgICBjb25zdCBSMkQgPSAxODAgLyBNYXRoLlBJO1xuXG4gICAgLy8gY29udmVydCB0aGUgbG9uZ2l0dWRlIHRvIGhvdXIgdmFsdWUgYW5kIGNhbGN1bGF0ZSBhbiBhcHByb3hpbWF0ZSB0aW1lXG4gICAgY29uc3QgbG5Ib3VyID0gbG9uZ2l0dWRlIC8gMTU7XG5cbiAgICBmdW5jdGlvbiBnZXRUaW1lKGlzU3VucmlzZTogYm9vbGVhbikge1xuICAgICAgICBjb25zdCB0ID0gZGF5T2ZZZWFyICsgKCgoaXNTdW5yaXNlID8gNiA6IDE4KSAtIGxuSG91cikgLyAyNCk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBtZWFuIGFub21hbHlcbiAgICAgICAgY29uc3QgTSA9ICgwLjk4NTYgKiB0KSAtIDMuMjg5O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgdHJ1ZSBsb25naXR1ZGVcbiAgICAgICAgbGV0IEwgPSBNICsgKDEuOTE2ICogTWF0aC5zaW4oTSAqIEQyUikpICsgKDAuMDIwICogTWF0aC5zaW4oMiAqIE0gKiBEMlIpKSArIDI4Mi42MzQ7XG4gICAgICAgIGlmIChMID4gMzYwKSB7XG4gICAgICAgICAgICBMIC09IDM2MDtcbiAgICAgICAgfSBlbHNlIGlmIChMIDwgMCkge1xuICAgICAgICAgICAgTCArPSAzNjA7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIHJpZ2h0IGFzY2Vuc2lvblxuICAgICAgICBsZXQgUkEgPSBSMkQgKiBNYXRoLmF0YW4oMC45MTc2NCAqIE1hdGgudGFuKEwgKiBEMlIpKTtcbiAgICAgICAgaWYgKFJBID4gMzYwKSB7XG4gICAgICAgICAgICBSQSAtPSAzNjA7XG4gICAgICAgIH0gZWxzZSBpZiAoUkEgPCAwKSB7XG4gICAgICAgICAgICBSQSArPSAzNjA7XG4gICAgICAgIH1cblxuICAgICAgICAvLyByaWdodCBhc2NlbnNpb24gdmFsdWUgbmVlZHMgdG8gYmUgaW4gdGhlIHNhbWUgcXVhXG4gICAgICAgIGNvbnN0IExxdWFkcmFudCA9IChNYXRoLmZsb29yKEwgLyAoOTApKSkgKiA5MDtcbiAgICAgICAgY29uc3QgUkFxdWFkcmFudCA9IChNYXRoLmZsb29yKFJBIC8gOTApKSAqIDkwO1xuICAgICAgICBSQSArPSAoTHF1YWRyYW50IC0gUkFxdWFkcmFudCk7XG5cbiAgICAgICAgLy8gcmlnaHQgYXNjZW5zaW9uIHZhbHVlIG5lZWRzIHRvIGJlIGNvbnZlcnRlZCBpbnRvIGhvdXJzXG4gICAgICAgIFJBIC89IDE1O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgZGVjbGluYXRpb25cbiAgICAgICAgY29uc3Qgc2luRGVjID0gMC4zOTc4MiAqIE1hdGguc2luKEwgKiBEMlIpO1xuICAgICAgICBjb25zdCBjb3NEZWMgPSBNYXRoLmNvcyhNYXRoLmFzaW4oc2luRGVjKSk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBsb2NhbCBob3VyIGFuZ2xlXG4gICAgICAgIGNvbnN0IGNvc0ggPSAoTWF0aC5jb3MoemVuaXRoICogRDJSKSAtIChzaW5EZWMgKiBNYXRoLnNpbihsYXRpdHVkZSAqIEQyUikpKSAvIChjb3NEZWMgKiBNYXRoLmNvcyhsYXRpdHVkZSAqIEQyUikpO1xuICAgICAgICBpZiAoY29zSCA+IDEpIHtcbiAgICAgICAgICAgIC8vIGFsd2F5cyBuaWdodFxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICAgICAgICAgIGFsd2F5c05pZ2h0OiB0cnVlLFxuICAgICAgICAgICAgICAgIHRpbWU6IDAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9IGVsc2UgaWYgKGNvc0ggPCAtMSkge1xuICAgICAgICAgICAgLy8gYWx3YXlzIGRheVxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBhbHdheXNEYXk6IHRydWUsXG4gICAgICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgICAgIHRpbWU6IDAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgSCA9IChpc1N1bnJpc2UgPyAoMzYwIC0gUjJEICogTWF0aC5hY29zKGNvc0gpKSA6IChSMkQgKiBNYXRoLmFjb3MoY29zSCkpKSAvIDE1O1xuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSBsb2NhbCBtZWFuIHRpbWUgb2YgcmlzaW5nL3NldHRpbmdcbiAgICAgICAgY29uc3QgVCA9IEggKyBSQSAtICgwLjA2NTcxICogdCkgLSA2LjYyMjtcblxuICAgICAgICAvLyBhZGp1c3QgYmFjayB0byBVVENcbiAgICAgICAgbGV0IFVUID0gVCAtIGxuSG91cjtcbiAgICAgICAgaWYgKFVUID4gMjQpIHtcbiAgICAgICAgICAgIFVUIC09IDI0O1xuICAgICAgICB9IGVsc2UgaWYgKFVUIDwgMCkge1xuICAgICAgICAgICAgVVQgKz0gMjQ7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBjb252ZXJ0IHRvIG1pbGxpc2Vjb25kc1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgICAgIHRpbWU6IE1hdGgucm91bmQoVVQgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSksXG4gICAgICAgIH07XG4gICAgfVxuXG4gICAgY29uc3Qgc3VucmlzZVRpbWUgPSBnZXRUaW1lKHRydWUpO1xuICAgIGNvbnN0IHN1bnNldFRpbWUgPSBnZXRUaW1lKGZhbHNlKTtcblxuICAgIGlmIChzdW5yaXNlVGltZS5hbHdheXNEYXkgfHwgc3Vuc2V0VGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIGFsd2F5c0RheTogdHJ1ZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgICAgIHN1bnJpc2VUaW1lOiAwLFxuICAgICAgICAgICAgc3Vuc2V0VGltZTogMCxcbiAgICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHN1bnJpc2VUaW1lLmFsd2F5c05pZ2h0IHx8IHN1bnNldFRpbWUuYWx3YXlzTmlnaHQpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgICAgICBhbHdheXNOaWdodDogdHJ1ZSxcbiAgICAgICAgICAgIHN1bnJpc2VUaW1lOiAwLFxuICAgICAgICAgICAgc3Vuc2V0VGltZTogMCxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICByZXR1cm4ge1xuICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgIHN1bnJpc2VUaW1lOiBzdW5yaXNlVGltZS50aW1lLFxuICAgICAgICBzdW5zZXRUaW1lOiBzdW5zZXRUaW1lLnRpbWUsXG4gICAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTmlnaHRBdExvY2F0aW9uKFxuICAgIGxhdGl0dWRlOiBudW1iZXIsXG4gICAgbG9uZ2l0dWRlOiBudW1iZXIsXG4gICAgZGF0ZTogRGF0ZSA9IG5ldyBEYXRlKCksXG4pOiBib29sZWFuIHtcbiAgICBjb25zdCB0aW1lID0gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUobGF0aXR1ZGUsIGxvbmdpdHVkZSwgZGF0ZSk7XG5cbiAgICBpZiAodGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH0gZWxzZSBpZiAodGltZS5hbHdheXNOaWdodCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBjb25zdCBzdW5yaXNlVGltZSA9IHRpbWUuc3VucmlzZVRpbWU7XG4gICAgY29uc3Qgc3Vuc2V0VGltZSA9IHRpbWUuc3Vuc2V0VGltZTtcbiAgICBjb25zdCBjdXJyZW50VGltZSA9IChcbiAgICAgICAgZGF0ZS5nZXRVVENIb3VycygpICogZ2V0RHVyYXRpb24oe2hvdXJzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbnV0ZXMoKSAqIGdldER1cmF0aW9uKHttaW51dGVzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ1NlY29uZHMoKSAqIGdldER1cmF0aW9uKHtzZWNvbmRzOiAxfSkgK1xuICAgICAgICBkYXRlLmdldFVUQ01pbGxpc2Vjb25kcygpXG4gICAgKTtcblxuICAgIHJldHVybiBpc0luVGltZUludGVydmFsVVRDKHN1bnNldFRpbWUsIHN1bnJpc2VUaW1lLCBjdXJyZW50VGltZSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBuZXh0VGltZUNoYW5nZUF0TG9jYXRpb24oXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSxcbik6IG51bWJlciB7XG4gICAgY29uc3QgdGltZSA9IGdldFN1bnNldFN1bnJpc2VVVENUaW1lKGxhdGl0dWRlLCBsb25naXR1ZGUsIGRhdGUpO1xuXG4gICAgaWYgKHRpbWUuYWx3YXlzRGF5KSB7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKSArIGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgfSBlbHNlIGlmICh0aW1lLmFsd2F5c05pZ2h0KSB7XG4gICAgICAgIHJldHVybiBkYXRlLmdldFRpbWUoKSArIGdldER1cmF0aW9uKHtkYXlzOiAxfSk7XG4gICAgfVxuXG4gICAgY29uc3QgW2ZpcnN0VGltZU9uRGF5LCBsYXN0VGltZU9uRGF5XSA9IHRpbWUuc3VucmlzZVRpbWUgPCB0aW1lLnN1bnNldFRpbWUgPyBbdGltZS5zdW5yaXNlVGltZSwgdGltZS5zdW5zZXRUaW1lXSA6IFt0aW1lLnN1bnNldFRpbWUsIHRpbWUuc3VucmlzZVRpbWVdO1xuICAgIGNvbnN0IGN1cnJlbnRUaW1lID0gKFxuICAgICAgICBkYXRlLmdldFVUQ0hvdXJzKCkgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWludXRlcygpICogZ2V0RHVyYXRpb24oe21pbnV0ZXM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDU2Vjb25kcygpICogZ2V0RHVyYXRpb24oe3NlY29uZHM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWlsbGlzZWNvbmRzKClcbiAgICApO1xuXG4gICAgaWYgKGN1cnJlbnRUaW1lIDw9IGZpcnN0VGltZU9uRGF5ISkge1xuICAgICAgICAvLyBUaW1lbGluZTpcbiAgICAgICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgICAgIC8vICBeXG4gICAgICAgIC8vIEN1cnJlbnQgdGltZVxuICAgICAgICByZXR1cm4gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCBkYXRlLmdldFVUQ01vbnRoKCksIGRhdGUuZ2V0VVRDRGF0ZSgpLCAwLCAwLCAwLCBmaXJzdFRpbWVPbkRheSk7XG4gICAgfVxuICAgIGlmIChjdXJyZW50VGltZSA8PSBsYXN0VGltZU9uRGF5ISkge1xuICAgICAgICAvLyBUaW1lbGluZTpcbiAgICAgICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgICAgIC8vICAgICAgICAgICAgICAgICAgICAgIF5cbiAgICAgICAgLy8gICAgICAgICAgICAgICAgIEN1cnJlbnQgdGltZVxuICAgICAgICByZXR1cm4gRGF0ZS5VVEMoZGF0ZS5nZXRVVENGdWxsWWVhcigpLCBkYXRlLmdldFVUQ01vbnRoKCksIGRhdGUuZ2V0VVRDRGF0ZSgpLCAwLCAwLCAwLCBsYXN0VGltZU9uRGF5KTtcbiAgICB9XG4gICAgLy8gVGltZWxpbmU6XG4gICAgLy8gLS0tIGZpcnN0VGltZU9uRGF5IDwtLS0+IGxhc3RUaW1lT25EYXkgLS0tXG4gICAgLy8gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIF5cbiAgICAvLyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIEN1cnJlbnQgdGltZVxuICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCkgKyAxLCAwLCAwLCAwLCBmaXJzdFRpbWVPbkRheSk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge3BhcnNlVGltZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdGltZSc7XG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcblxuaW50ZXJmYWNlIFRpbWVQaWNrZXJQcm9wcyB7XG4gICAgc3RhcnRUaW1lOiBzdHJpbmc7XG4gICAgZW5kVGltZTogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAoW3N0YXJ0LCBlbmRdOiBbc3RyaW5nLCBzdHJpbmddKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiB0b0xvbmcyNEhUaW1lKCR0aW1lOiBzdHJpbmcpIHtcbiAgICBjb25zdCBbaG91cnMsIG1pbnV0ZXNdID0gcGFyc2VUaW1lKCR0aW1lKTtcbiAgICBjb25zdCBoaCA9IGAke2hvdXJzIDwgMTAgPyAnMCcgOiAnJ30ke2hvdXJzfWA7XG4gICAgY29uc3QgbW0gPSBgJHttaW51dGVzIDwgMTAgPyAnMCcgOiAnJ30ke21pbnV0ZXN9YDtcbiAgICByZXR1cm4gYCR7aGh9OiR7bW19YDtcbn1cblxuZnVuY3Rpb24gdG8yNEhUaW1lKCR0aW1lOiBzdHJpbmcpIHtcbiAgICBjb25zdCBbaG91cnMsIG1pbnV0ZXNdID0gcGFyc2VUaW1lKCR0aW1lKTtcbiAgICBjb25zdCBtbSA9IGAke21pbnV0ZXMgPCAxMCA/ICcwJyA6ICcnfSR7bWludXRlc31gO1xuICAgIHJldHVybiBgJHtob3Vyc306JHttbX1gO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBUaW1lUmFuZ2VQaWNrZXIocHJvcHM6IFRpbWVQaWNrZXJQcm9wcykge1xuICAgIGZ1bmN0aW9uIG9uU3RhcnRUaW1lQ2hhbmdlKCRzdGFydFRpbWU6IHN0cmluZykge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShbdG8yNEhUaW1lKCRzdGFydFRpbWUpLCBwcm9wcy5lbmRUaW1lXSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25FbmRUaW1lQ2hhbmdlKCRlbmRUaW1lOiBzdHJpbmcpIHtcbiAgICAgICAgcHJvcHMub25DaGFuZ2UoW3Byb3BzLnN0YXJ0VGltZSwgdG8yNEhUaW1lKCRlbmRUaW1lKV0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNldFN0YXJ0VGltZShub2RlOiBIVE1MSW5wdXRFbGVtZW50KSB7XG4gICAgICAgIG5vZGUudmFsdWUgPSB0b0xvbmcyNEhUaW1lKHByb3BzLnN0YXJ0VGltZSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0RW5kVGltZShub2RlOiBIVE1MSW5wdXRFbGVtZW50KSB7XG4gICAgICAgIG5vZGUudmFsdWUgPSB0b0xvbmcyNEhUaW1lKHByb3BzLmVuZFRpbWUpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwidGltZS1yYW5nZS1waWNrZXJcIj5cbiAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQgdGltZS1yYW5nZS1waWNrZXJfX2lucHV0LS1zdGFydFwiXG4gICAgICAgICAgICAgICAgdHlwZT1cInRpbWVcIlxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiMTg6MDBcIlxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtzZXRTdGFydFRpbWV9XG4gICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlKSA9PiBvblN0YXJ0VGltZUNoYW5nZSgoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpfVxuICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgICAgICAgICAgaW5wdXQuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgb25TdGFydFRpbWVDaGFuZ2UoaW5wdXQudmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfX1cblxuICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQgdGltZS1yYW5nZS1waWNrZXJfX2lucHV0LS1lbmRcIlxuICAgICAgICAgICAgICAgIHR5cGU9XCJ0aW1lXCJcbiAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj1cIjA5OjAwXCJcbiAgICAgICAgICAgICAgICBvbnJlbmRlcj17c2V0RW5kVGltZX1cbiAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGUpID0+IG9uRW5kVGltZUNoYW5nZSgoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpfVxuICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgICAgICAgICAgaW5wdXQuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgb25FbmRUaW1lQ2hhbmdlKGlucHV0LnZhbHVlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBmdW5jdGlvbiBnZXRMb2NhbE1lc3NhZ2UobWVzc2FnZU5hbWU6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGNocm9tZS5pMThuLmdldE1lc3NhZ2UobWVzc2FnZU5hbWUpIHx8IG1lc3NhZ2VOYW1lO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VUlMYW5ndWFnZSgpOiBzdHJpbmcge1xuICAgIGxldCBjb2RlOiBzdHJpbmc7XG4gICAgaWYgKCdpMThuJyBpbiBjaHJvbWUgJiYgJ2dldFVJTGFuZ3VhZ2UnIGluIGNocm9tZS5pMThuICYmIHR5cGVvZiBjaHJvbWUuaTE4bi5nZXRVSUxhbmd1YWdlID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGNvZGUgPSBjaHJvbWUuaTE4bi5nZXRVSUxhbmd1YWdlKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgLy8gQmFja2dyb3VuZCBzZXJ2aWNlIHdvcmtlcnMgZG8gbm90IGhhdmUgYWNjZXNzIHRvIFwiZm9yZWdyb3VuZFwiIEFQSXMgbGlrZSBjaHJvbWUuaTE4blxuICAgICAgICBjb2RlID0gbmF2aWdhdG9yLmxhbmd1YWdlLnNwbGl0KCctJylbMF07XG4gICAgfVxuICAgIGlmIChjb2RlLmVuZHNXaXRoKCctbWFjJykpIHtcbiAgICAgICAgcmV0dXJuIGNvZGUuc3Vic3RyaW5nKDAsIGNvZGUubGVuZ3RoIC0gNCk7XG4gICAgfVxuICAgIHJldHVybiBjb2RlO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGZ1bmN0aW9uIEFkdmFuY2VkSWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxkZWZzPlxuICAgICAgICAgICAgICAgIDxwYXRoIGlkPVwiY29nXCIgZD1cIk0tMS4yNSwtNi41IGgyLjUgbDEsMyBoLTQuNSB6XCIgLz5cbiAgICAgICAgICAgICAgICA8ZyBpZD1cImNvZ3doZWVsXCI+XG4gICAgICAgICAgICAgICAgICAgIDxwYXRoIGQ9XCJNMCwtNSBhNSw1IDAgMCAxIDAsMTAgYTUsNSAwIDAgMSAwLC0xMCB6IE0wLC0zIGEzLDMgMCAwIDAgMCw2IGEzLDMgMCAwIDAgMCwtNiB6XCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIC8+XG4gICAgICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoNjApXCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgxMjApXCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgxODApXCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgyNDApXCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgzMDApXCIgLz5cbiAgICAgICAgICAgICAgICA8L2c+XG4gICAgICAgICAgICA8L2RlZnM+XG4gICAgICAgICAgICA8ZyBmaWxsPVwiY3VycmVudENvbG9yXCI+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ3doZWVsXCIgdHJhbnNmb3JtPVwidHJhbnNsYXRlKDggNCkgc2NhbGUoMC41KVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ3doZWVsXCIgdHJhbnNmb3JtPVwidHJhbnNsYXRlKDQgMTEpIHNjYWxlKDAuNSlcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2d3aGVlbFwiIHRyYW5zZm9ybT1cInRyYW5zbGF0ZSgxMiAxMSkgc2NhbGUoMC41KVwiIC8+XG4gICAgICAgICAgICA8L2c+XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5leHBvcnQgZnVuY3Rpb24gRGVsZXRlSWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxwYXRoIGZpbGw9XCJjdXJyZW50Q29sb3JcIiBkPVwiTTUuNSA1LjVBLjUuNSAwIDAgMSA2IDZ2NmEuNS41IDAgMCAxLTEgMFY2YS41LjUgMCAwIDEgLjUtLjV6bTIuNSAwYS41LjUgMCAwIDEgLjUuNXY2YS41LjUgMCAwIDEtMSAwVjZhLjUuNSAwIDAgMSAuNS0uNXptMyAuNWEuNS41IDAgMCAwLTEgMHY2YS41LjUgMCAwIDAgMSAwVjZ6XCIgLz5cbiAgICAgICAgICAgIDxwYXRoIGZpbGw9XCJjdXJyZW50Q29sb3JcIiBmaWxsLXJ1bGU9XCJldmVub2RkXCIgZD1cIk0xNC41IDNhMSAxIDAgMCAxLTEgMUgxM3Y5YTIgMiAwIDAgMS0yIDJINWEyIDIgMCAwIDEtMi0yVjRoLS41YTEgMSAwIDAgMS0xLTFWMmExIDEgMCAwIDEgMS0xSDZhMSAxIDAgMCAxIDEtMWgyYTEgMSAwIDAgMSAxIDFoMy41YTEgMSAwIDAgMSAxIDF2MXpNNC4xMTggNCA0IDQuMDU5VjEzYTEgMSAwIDAgMCAxIDFoNmExIDEgMCAwIDAgMS0xVjQuMDU5TDExLjg4MiA0SDQuMTE4ek0yLjUgM1YyaDExdjFoLTExelwiIC8+XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5leHBvcnQgZnVuY3Rpb24gSGVscEljb24oKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8Y2lyY2xlIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMVwiIGN4PVwiOFwiIGN5PVwiOFwiIHI9XCI3XCIgLz5cbiAgICAgICAgICAgIDx0ZXh0IGZpbGw9XCJjdXJyZW50Q29sb3JcIiB4PVwiOFwiIHk9XCIxMlwiIHRleHQtYW5jaG9yPVwibWlkZGxlXCIgZm9udC1zaXplPVwiMTJcIiBmb250LXdlaWdodD1cImJvbGRcIj5cbiAgICAgICAgICAgICAgICA/XG4gICAgICAgICAgICA8L3RleHQ+XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgS2V5SWNvblByb3BzIHtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBjb2xvcj86IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIEtleUljb24ocHJvcHM6IEtleUljb25Qcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIi04IC04IDE2IDE2XCIgY2xhc3M9e3Byb3BzLmNsYXNzfT5cbiAgICAgICAgICAgIDxnIHN0cm9rZT17cHJvcHMuY29sb3IgPz8gJ2N1cnJlbnRDb2xvcid9IHN0cm9rZS13aWR0aD1cIjJcIj5cbiAgICAgICAgICAgICAgICA8Y2lyY2xlIHI9XCIzXCIgY3g9XCItNFwiIGN5PVwiMFwiIC8+XG4gICAgICAgICAgICAgICAgPHBhdGggZD1cIk0tMSwwIGg2IHYzXCIgLz5cbiAgICAgICAgICAgICAgICA8cGF0aCBkPVwiTTQsMCB2Mi41XCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBLZXlib2FyZEljb24oKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCI+XG4gICAgICAgICAgICA8cmVjdCBmaWxsPVwibm9uZVwiIHN0cm9rZT1cInZhcigtLWljb24tY29sb3IsIGN1cnJlbnRDb2xvcilcIiBzdHJva2Utd2lkdGg9XCIxXCIgeD1cIjJcIiB5PVwiNFwiIHdpZHRoPVwiMTJcIiBoZWlnaHQ9XCI4XCIgLz5cbiAgICAgICAgICAgIDxnIHN0cm9rZT1cInZhcigtLWljb24tY29sb3IsIGN1cnJlbnRDb2xvcilcIiBzdHJva2Utd2lkdGg9XCIxXCI+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI0XCIgeTE9XCIxMFwiIHgyPVwiMTJcIiB5Mj1cIjEwXCIgLz5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjRcIiB5MT1cIjZcIiB4Mj1cIjZcIiB5Mj1cIjZcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiN1wiIHkxPVwiNlwiIHgyPVwiOVwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCIxMFwiIHkxPVwiNlwiIHgyPVwiMTJcIiB5Mj1cIjZcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiNS41XCIgeTE9XCI4XCIgeDI9XCI3LjVcIiB5Mj1cIjhcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiOC41XCIgeTE9XCI4XCIgeDI9XCIxMC41XCIgeTI9XCI4XCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBMaXN0SWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gPHN2ZyB2aWV3Qm94PVwiLTEgLTEgMTAgMTBcIj5cbiAgICAgICAgPHBhdGggZD1cIk0wLDAgaDEgdjEgaC0xIHogbTIsMCBoNiB2MSBoLTYgeiBtLTIsMy4yNSBoMSB2MSBoLTEgeiBtMiwwIGg2IHYxIGgtNiB6IG0tMiwzLjI1IGgxIHYxIGgtMSB6IG0yLDAgaDYgdjEgaC02IHpcIiBmaWxsPVwiY3VycmVudENvbG9yXCIgLz5cbiAgICA8L3N2Zz47XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgU2V0dGluZ3NJY29uUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nO1xuICAgIGNvbG9yPzogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gU2V0dGluZ3NJY29uKHByb3BzOiBTZXR0aW5nc0ljb25Qcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiIGNsYXNzPXtwcm9wcy5jbGFzc30+XG4gICAgICAgICAgICA8ZGVmcz5cbiAgICAgICAgICAgICAgICA8cGF0aCBpZD1cImNvZ1wiIGQ9XCJNLTEuMjUsLTYuNSBoMi41IGwxLDMgaC00LjUgelwiIC8+XG4gICAgICAgICAgICA8L2RlZnM+XG4gICAgICAgICAgICA8ZyB0cmFuc2Zvcm09XCJ0cmFuc2xhdGUoOCA4KVwiIGZpbGw9e3Byb3BzLmNvbG9yID8/ICdjdXJyZW50Q29sb3InfT5cbiAgICAgICAgICAgICAgICA8cGF0aCBkPVwiTTAsLTUgYTUsNSAwIDAgMSAwLDEwIGE1LDUgMCAwIDEgMCwtMTAgeiBNMCwtMyBhMywzIDAgMCAwIDAsNiBhMywzIDAgMCAwIDAsLTYgelwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSg2MClcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoMTIwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgxODApXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDI0MClcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoMzAwKVwiIC8+XG4gICAgICAgICAgICA8L2c+XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbnRlcmZhY2UgV2F0Y2hJY29uUHJvcHMge1xuICAgIGNvbG9yPzogc3RyaW5nO1xuICAgIGhvdXJzOiBudW1iZXI7XG4gICAgbWludXRlczogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gV2F0Y2hJY29uKHByb3BzOiBXYXRjaEljb25Qcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGNvbnN0IHtob3VycywgbWludXRlcywgY29sb3IgPSAnd2hpdGUnfSA9IHByb3BzO1xuICAgIGNvbnN0IGN4ID0gODtcbiAgICBjb25zdCBjeSA9IDguNTtcbiAgICBjb25zdCBsZW5Ib3VyID0gMztcbiAgICBjb25zdCBsZW5NaW51dGUgPSA0O1xuICAgIGNvbnN0IGNsb2NrUiA9IDUuNTtcbiAgICBjb25zdCBidG5TaXplID0gMjtcbiAgICBjb25zdCBidG5QYWQgPSAxLjU7XG4gICAgY29uc3QgYWggPSAoKGhvdXJzID4gMTEgPyBob3VycyAtIDEyIDogaG91cnMpICsgbWludXRlcyAvIDYwKSAvIDEyICogTWF0aC5QSSAqIDI7XG4gICAgY29uc3QgYW0gPSBtaW51dGVzIC8gNjAgKiBNYXRoLlBJICogMjtcbiAgICBjb25zdCBoeCA9IGN4ICsgbGVuSG91ciAqIE1hdGguc2luKGFoKTtcbiAgICBjb25zdCBoeSA9IGN5IC0gbGVuSG91ciAqIE1hdGguY29zKGFoKTtcbiAgICBjb25zdCBteCA9IGN4ICsgbGVuTWludXRlICogTWF0aC5zaW4oYW0pO1xuICAgIGNvbnN0IG15ID0gY3kgLSBsZW5NaW51dGUgKiBNYXRoLmNvcyhhbSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxjaXJjbGUgZmlsbD1cIm5vbmVcIiBzdHJva2U9e2NvbG9yfSBzdHJva2Utd2lkdGg9XCIxLjVcIiBjeD17Y3h9IGN5PXtjeX0gcj17Y2xvY2tSfSAvPlxuICAgICAgICAgICAgPGxpbmUgc3Ryb2tlPXtjb2xvcn0gc3Ryb2tlLXdpZHRoPVwiMS41XCIgeDE9e2N4fSB5MT17Y3l9IHgyPXtoeH0geTI9e2h5fSAvPlxuICAgICAgICAgICAgPGxpbmUgc3Ryb2tlPXtjb2xvcn0gc3Ryb2tlLXdpZHRoPVwiMS41XCIgb3BhY2l0eT1cIjAuNjdcIiB4MT17Y3h9IHkxPXtjeX0geDI9e214fSB5Mj17bXl9IC8+XG4gICAgICAgICAgICB7WzMwLCAtMzBdLm1hcCgoYW5nbGUpID0+IHtcbiAgICAgICAgICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgICAgICAgICA8cGF0aFxuICAgICAgICAgICAgICAgICAgICAgICAgZmlsbD17Y29sb3J9XG4gICAgICAgICAgICAgICAgICAgICAgICB0cmFuc2Zvcm09e2Byb3RhdGUoJHthbmdsZX0pYH1cbiAgICAgICAgICAgICAgICAgICAgICAgIHRyYW5zZm9ybS1vcmlnaW49e2Ake2N4fSAke2N5fWB9XG4gICAgICAgICAgICAgICAgICAgICAgICBkPXtgTSR7Y3ggLSBidG5TaXplfSwke2N5IC0gY2xvY2tSIC0gYnRuUGFkfSBhJHtidG5TaXplfSwke2J0blNpemV9IDAgMCAxICR7MiAqIGJ0blNpemV9LDAgemB9IC8+XG4gICAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIH0pfVxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuXG5sZXQgYXBwVmVyc2lvbjogc3RyaW5nO1xuXG5leHBvcnQgZnVuY3Rpb24gQXBwVmVyc2lvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICBpZiAoIWFwcFZlcnNpb24pIHtcbiAgICAgICAgYXBwVmVyc2lvbiA9IGNocm9tZS5ydW50aW1lLmdldE1hbmlmZXN0KCkudmVyc2lvbjtcbiAgICB9XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGxhYmVsIGNsYXNzPVwiZGFya3JlYWRlci12ZXJzaW9uXCI+e2dldExvY2FsTWVzc2FnZSgndmVyc2lvbicpfSB7YXBwVmVyc2lvbn08L2xhYmVsPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7QXBwVmVyc2lvbn0gZnJvbSAnLi92ZXJzaW9uJztcblxuaW50ZXJmYWNlIEFib3V0VGFiUHJvcHMge1xuICAgIHBsdXM/OiBib29sZWFuO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gQWJvdXRUYWIocHJvcHM6IFZpZXdQcm9wcyAmIEFib3V0VGFiUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gPGRpdiBjbGFzcz1cInNldHRpbmdzLXRhYiBhYm91dC10YWJcIj5cbiAgICAgICAgPEFwcFZlcnNpb24gLz5cbiAgICA8L2Rpdj47XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbi8vIGltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7QnV0dG9uLCBDb250cm9sR3JvdXAsIFRleHRCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGZ1bmN0aW9uIEFjdGl2YXRpb25UYWIocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmUgPSBjb250ZXh0LmdldFN0b3JlKHtcbiAgICAgICAgZW1haWxUZXh0RWxlbWVudDogbnVsbCBhcyAoSFRNTElucHV0RWxlbWVudCB8IG51bGwpLFxuICAgICAgICBrZXlUZXh0RWxlbWVudDogbnVsbCBhcyAoSFRNTElucHV0RWxlbWVudCB8IG51bGwpLFxuICAgICAgICBlcnJvck1lc3NhZ2U6ICcnLFxuICAgICAgICBjaGVja2luZzogZmFsc2UsXG4gICAgfSk7XG5cbiAgICBpZiAoIXByb3BzLmRhdGEudWlIaWdobGlnaHRzLmluY2x1ZGVzKCdhbm5pdmVyc2FyeScpKSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgJ3NldHRpbmdzLXRhYic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICdhY3RpdmF0aW9uLXRhYic6IHRydWUsXG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYWN0aXZhdGlvbl9fc3VjY2Vzcy1tZXNzYWdlXCI+XG4gICAgICAgICAgICAgICAgICAgIEFjdGl2YXRpb24gd2FzIHN1Y2Nlc3NmdWxcbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJhY3RpdmF0aW9uX19yZXNldC1jb250cm9sXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhY3RpdmF0aW9uX19yZXNldC1jb250cm9sX19idXR0b25cIlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUuY2hlY2tpbmcgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5lcnJvck1lc3NhZ2UgPSAnJztcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHByb3BzLmFjdGlvbnMucmVzZXRBY3RpdmF0aW9uKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlLmNoZWNraW5nID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBSZXNldFxuICAgICAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImFjdGl2YXRpb25fX3RodW1iLXVwXCI+XG4gICAgICAgICAgICAgICAgICAgIDxpbWcgc3JjPVwiLi4vYXNzZXRzL2ltYWdlcy9kYXJrcmVhZGVyLXRodW1iLXVwLnN2Z1wiIC8+XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBhY3RpdmF0ZSA9ICgpID0+IHtcbiAgICAgICAgaWYgKHN0b3JlLmNoZWNraW5nKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBlbWFpbCA9IHN0b3JlLmVtYWlsVGV4dEVsZW1lbnQ/LnZhbHVlLnRyaW0oKSA/PyAnJztcbiAgICAgICAgY29uc3Qga2V5ID0gc3RvcmUua2V5VGV4dEVsZW1lbnQ/LnZhbHVlLnRyaW0oKSA/PyAnJztcblxuICAgICAgICBzdG9yZS5lcnJvck1lc3NhZ2UgPSAnJztcbiAgICAgICAgc3RvcmUuY2hlY2tpbmcgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5zdGFydEFjdGl2YXRpb24oZW1haWwsIGtleSk7XG4gICAgICAgIHN0b3JlLmVycm9yTWVzc2FnZSA9ICdQbGVhc2UgY2hlY2sgeW91ciBlbWFpbCBhbmQga2V5JztcbiAgICAgICAgc3RvcmUuY2hlY2tpbmcgPSBmYWxzZTtcbiAgICB9O1xuXG4gICAgcmV0dXJuIDxkaXZcbiAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICdzZXR0aW5ncy10YWInOiB0cnVlLFxuICAgICAgICAgICAgJ2FjdGl2YXRpb24tdGFiJzogdHJ1ZSxcbiAgICAgICAgICAgICdhY3RpdmF0aW9uLXRhYi0tY2hlY2tpbmcnOiBzdG9yZS5jaGVja2luZyxcbiAgICAgICAgfX1cbiAgICA+XG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJhY3RpdmF0aW9uX19lbWFpbC1jb250cm9sXCI+XG4gICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhY3RpdmF0aW9uX19lbWFpbC1jb250cm9sX190ZXh0XCJcbiAgICAgICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCJleGFtcGxlQGdtYWlsLmNvbVwiXG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IGUudGFyZ2V0LnZhbHVlfVxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlLmVtYWlsVGV4dEVsZW1lbnQgPSBub2RlO1xuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmtleXByZXNzPXsoZSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUua2V5VGV4dEVsZW1lbnQ/LmZvY3VzKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIEVtYWlsXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJhY3RpdmF0aW9uX19rZXktY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiYWN0aXZhdGlvbl9fa2V5LWNvbnRyb2xfX3RleHRcIlxuICAgICAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj1cIlhYWFgtWFhYWC1YWFhYLVhYWFhcIlxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBlLnRhcmdldC52YWx1ZX1cbiAgICAgICAgICAgICAgICAgICAgb25jcmVhdGU9eyhub2RlOiBIVE1MSW5wdXRFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5rZXlUZXh0RWxlbWVudCA9IG5vZGU7XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5rZXlUZXh0RWxlbWVudD8uYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGFjdGl2YXRlKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIENvZGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImFjdGl2YXRpb25fX2FjdGl2YXRlLWNvbnRyb2xcIj5cbiAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiYWN0aXZhdGlvbl9fYWN0aXZhdGUtY29udHJvbF9fYnV0dG9uXCJcbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17YWN0aXZhdGV9XG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICBBY3RpdmF0ZVxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgQWN0aXZhdGUgdGhlIGNvZGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYWN0aXZhdGlvbl9fZXJyb3JcIj5cbiAgICAgICAgICAgICAgICAgICAge3N0b3JlLmVycm9yTWVzc2FnZX1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgIDwvZGl2Pjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7aXNGaXJlZm94LCBpc01vYmlsZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtDaGVja0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gQ29udGV4dE1lbnVzKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBmdW5jdGlvbiBvbkNvbnRleHRNZW51c0NoYW5nZShjaGVja2VkOiBib29sZWFuKSB7XG4gICAgICAgIGlmIChjaGVja2VkKSB7XG4gICAgICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7ZW5hYmxlQ29udGV4dE1lbnVzOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gV2UgaGF2ZSB0byByZXF1ZXN0IHBlcm1pc3Npb25zIGluIGZvcmVncm91bmQgY29udGV4dCBpbiByZXNwb25zZSB0byB1c2VyIGFjdGlvbi5cbiAgICAgICAgICAgIC8vICdjb250ZXh0TWVudXMnIHBlcm1pc3Npb24gaXMgZ3JhbnRlZCBhdXRvbWF0aWNhbGx5IHdpdGhvdXQgYW55IHBlcm1pc3Npb24gcHJvbXB0cy5cbiAgICAgICAgICAgIGNocm9tZS5wZXJtaXNzaW9ucy5yZXF1ZXN0KHtwZXJtaXNzaW9uczogWydjb250ZXh0TWVudXMnXX0sIChoYXNQZXJtaXNzaW9uOiBib29sZWFuKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGhhc1Blcm1pc3Npb24pIHtcbiAgICAgICAgICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7ZW5hYmxlQ29udGV4dE1lbnVzOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhpcyBicmFuY2ggaXMgbmV2ZXIgYWN0dWFsbHkgdGFrZW4uXG4gICAgICAgICAgICAgICAgICAgIC8vIFBlcm1pc3Npb24gcmVxdWVzdCB3YXMgZGVjbGluZWQsIHdlIGNhbiBub3QgdXNlIGNvbnRleHQgbWVudXNcbiAgICAgICAgICAgICAgICAgICAgLy8gVE9ETzogdG9nZ2xlIGJhY2sgb2ZmXG4gICAgICAgICAgICAgICAgICAgIGNvbnNvbGUud2FybignVXNlciBkZWNsaW5lZCBjb250ZXh0TWVudXMgcGVybWlzc2lvbiBwcm9tcHQuJyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVDb250ZXh0TWVudXM6IGZhbHNlfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gaXNNb2JpbGUgPyBudWxsIDogKFxuICAgICAgICA8Q2hlY2tCdXR0b25cbiAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlQ29udGV4dE1lbnVzfVxuICAgICAgICAgICAgbGFiZWw9XCJVc2UgY29udGV4dCBtZW51c1wiXG4gICAgICAgICAgICBkZXNjcmlwdGlvbj17cHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVDb250ZXh0TWVudXMgP1xuICAgICAgICAgICAgICAgICdDb250ZXh0IG1lbnUgaW50ZWdyYXRpb24gaXMgZW5hYmxlZCcgOlxuICAgICAgICAgICAgICAgICdDb250ZXh0IG1lbnUgaW50ZWdyYXRpb24gaXMgZGlzYWJsZWQnfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uQ29udGV4dE1lbnVzQ2hhbmdlfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge0NvbnRyb2xHcm91cCwgTmF2QnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge29wZW5FeHRlbnNpb25QYWdlfSBmcm9tICcuLi8uLi91dGlscyc7XG5cbmFzeW5jIGZ1bmN0aW9uIG9wZW5EZXZUb29scygpIHtcbiAgICBhd2FpdCBvcGVuRXh0ZW5zaW9uUGFnZSgnZGV2dG9vbHMnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIERldlRvb2xzKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICAgICAgPE5hdkJ1dHRvbiBvbkNsaWNrPXtvcGVuRGV2VG9vbHN9IGNsYXNzPVwiYWR2YW5jZWRfX2Rldi10b29scy1idXR0b25cIj5cbiAgICAgICAgICAgICAgICAgICAg8J+boCB7Z2V0TG9jYWxNZXNzYWdlKCdvcGVuX2Rldl90b29scycpfVxuICAgICAgICAgICAgICAgIDwvTmF2QnV0dG9uPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgTWFrZSBhIGZpeCBmb3IgYSB3ZWJzaXRlXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q2hlY2tCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGZ1bmN0aW9uIEVuYWJsZUZvclByb3RlY3RlZFBhZ2VzKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBmdW5jdGlvbiBvbkVuYWJsZUZvclByb3RlY3RlZFBhZ2VzKHZhbHVlOiBib29sZWFuKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZUZvclByb3RlY3RlZFBhZ2VzOiB2YWx1ZX0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDaGVja0J1dHRvblxuICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVGb3JQcm90ZWN0ZWRQYWdlc31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvbkVuYWJsZUZvclByb3RlY3RlZFBhZ2VzfVxuICAgICAgICAgICAgbGFiZWw9eydFbmFibGUgb24gcmVzdHJpY3RlZCBwYWdlcyd9XG4gICAgICAgICAgICBkZXNjcmlwdGlvbj17cHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVGb3JQcm90ZWN0ZWRQYWdlcyA/XG4gICAgICAgICAgICAgICAgJ1lvdSBzaG91bGQgZW5hYmxlIGl0IGluIGJyb3dzZXIgZmxhZ3MgdG9vJyA6XG4gICAgICAgICAgICAgICAgJ0Rpc2FibGVkIGZvciB3ZWIgc3RvcmUgYW5kIG90aGVyIHBhZ2VzJ31cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtCdXR0b24sIENvbnRyb2xHcm91cH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtzYXZlRmlsZX0gZnJvbSAnLi4vLi4vdXRpbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gRXhwb3J0U2V0dGluZ3MocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIGV4cG9ydFNldHRpbmdzKCkge1xuICAgICAgICBzYXZlRmlsZSgnRGFyay1SZWFkZXItU2V0dGluZ3MuanNvbicsIEpTT04uc3RyaW5naWZ5KHByb3BzLmRhdGEuc2V0dGluZ3MsIG51bGwsIDQpKTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17ZXhwb3J0U2V0dGluZ3N9XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiYWR2YW5jZWRfX2V4cG9ydC1zZXR0aW5ncy1idXR0b25cIlxuICAgICAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICAgICAgRXhwb3J0IFNldHRpbmdzXG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBTYXZlIHNldHRpbmdzIHRvIGEgSlNPTiBmaWxlXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImV4cG9ydCBlbnVtIFRoZW1lRW5naW5lIHtcbiAgICBjc3NGaWx0ZXIgPSAnY3NzRmlsdGVyJyxcbiAgICBzdmdGaWx0ZXIgPSAnc3ZnRmlsdGVyJyxcbiAgICBzdGF0aWNUaGVtZSA9ICdzdGF0aWNUaGVtZScsXG4gICAgZHluYW1pY1RoZW1lID0gJ2R5bmFtaWNUaGVtZSdcbn1cbiIsImV4cG9ydCBlbnVtIEF1dG9tYXRpb25Nb2RlIHtcbiAgICBOT05FID0gJycsXG4gICAgVElNRSA9ICd0aW1lJyxcbiAgICBTWVNURU0gPSAnc3lzdGVtJyxcbiAgICBMT0NBVElPTiA9ICdsb2NhdGlvbidcbn1cbiIsImltcG9ydCB7ZXh0ZW5kVGhlbWVEZWZhdWx0c30gZnJvbSAnQHBsdXMvZGVmYXVsdHMnO1xuaW1wb3J0IHR5cGUge1RoZW1lLCBVc2VyU2V0dGluZ3N9IGZyb20gJy4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtUaGVtZUVuZ2luZX0gZnJvbSAnLi9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMnO1xuaW1wb3J0IHtBdXRvbWF0aW9uTW9kZX0gZnJvbSAnLi91dGlscy9hdXRvbWF0aW9uJztcbmltcG9ydCB0eXBlIHtQYXJzZWRDb2xvclNjaGVtZUNvbmZpZ30gZnJvbSAnLi91dGlscy9jb2xvcnNjaGVtZS1wYXJzZXInO1xuaW1wb3J0IHtpc01hY09TLCBpc1dpbmRvd3MsIGlzQ1NTQ29sb3JTY2hlbWVQcm9wU3VwcG9ydGVkLCBpc0VkZ2UsIGlzTW9iaWxlfSBmcm9tICcuL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ09MT1JTID0ge1xuICAgIGRhcmtTY2hlbWU6IHtcbiAgICAgICAgYmFja2dyb3VuZDogJyMxODFhMWInLFxuICAgICAgICB0ZXh0OiAnI2U4ZTZlMycsXG4gICAgfSxcbiAgICBsaWdodFNjaGVtZToge1xuICAgICAgICBiYWNrZ3JvdW5kOiAnI2RjZGFkNycsXG4gICAgICAgIHRleHQ6ICcjMTgxYTFiJyxcbiAgICB9LFxufTtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfVEhFTUU6IFRoZW1lID0ge1xuICAgIG1vZGU6IDEsXG4gICAgYnJpZ2h0bmVzczogMTAwLFxuICAgIGNvbnRyYXN0OiAxMDAsXG4gICAgZ3JheXNjYWxlOiAwLFxuICAgIHNlcGlhOiAwLFxuICAgIHVzZUZvbnQ6IGZhbHNlLFxuICAgIGZvbnRGYW1pbHk6IGlzTWFjT1MgPyAnSGVsdmV0aWNhIE5ldWUnIDogaXNXaW5kb3dzID8gJ1NlZ29lIFVJJyA6ICdPcGVuIFNhbnMnLFxuICAgIHRleHRTdHJva2U6IDAsXG4gICAgZW5naW5lOiBUaGVtZUVuZ2luZS5keW5hbWljVGhlbWUsXG4gICAgc3R5bGVzaGVldDogJycsXG4gICAgZGFya1NjaGVtZUJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS5iYWNrZ3JvdW5kLFxuICAgIGRhcmtTY2hlbWVUZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUudGV4dCxcbiAgICBsaWdodFNjaGVtZUJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUuYmFja2dyb3VuZCxcbiAgICBsaWdodFNjaGVtZVRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMubGlnaHRTY2hlbWUudGV4dCxcbiAgICBzY3JvbGxiYXJDb2xvcjogJycsXG4gICAgc2VsZWN0aW9uQ29sb3I6ICdhdXRvJyxcbiAgICBzdHlsZVN5c3RlbUNvbnRyb2xzOiBfX0NIUk9NSVVNX01WM19fID8gZmFsc2UgOiAhaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQsXG4gICAgbGlnaHRDb2xvclNjaGVtZTogJ0RlZmF1bHQnLFxuICAgIGRhcmtDb2xvclNjaGVtZTogJ0RlZmF1bHQnLFxuICAgIGltbWVkaWF0ZU1vZGlmeTogZmFsc2UsXG59O1xuXG5pZiAoX19QTFVTX18pIHtcbiAgICBleHRlbmRUaGVtZURlZmF1bHRzKERFRkFVTFRfVEhFTUUpO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9DT0xPUlNDSEVNRTogUGFyc2VkQ29sb3JTY2hlbWVDb25maWcgPSB7XG4gICAgbGlnaHQ6IHtcbiAgICAgICAgRGVmYXVsdDoge1xuICAgICAgICAgICAgYmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS5iYWNrZ3JvdW5kLFxuICAgICAgICAgICAgdGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS50ZXh0LFxuICAgICAgICB9LFxuICAgIH0sXG4gICAgZGFyazoge1xuICAgICAgICBEZWZhdWx0OiB7XG4gICAgICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmRhcmtTY2hlbWUuYmFja2dyb3VuZCxcbiAgICAgICAgICAgIHRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS50ZXh0LFxuICAgICAgICB9LFxuICAgIH0sXG59O1xuXG5jb25zdCBmaWx0ZXJNb2RlU2l0ZXMgPSBbXG4gICAgJyoub2ZmaWNlYXBwcy5saXZlLmNvbScsXG4gICAgJyouc2hhcmVwb2ludC5jb20nLFxuICAgICdkb2NzLmdvb2dsZS5jb20nLFxuICAgICdvbmVkcml2ZS5saXZlLmNvbScsXG5dO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogVXNlclNldHRpbmdzID0ge1xuICAgIHNjaGVtZVZlcnNpb246IDAsXG4gICAgZW5hYmxlZDogdHJ1ZSxcbiAgICBmZXRjaE5ld3M6IHRydWUsXG4gICAgdGhlbWU6IERFRkFVTFRfVEhFTUUsXG4gICAgcHJlc2V0czogW10sXG4gICAgY3VzdG9tVGhlbWVzOiBmaWx0ZXJNb2RlU2l0ZXMubWFwKCh1cmwpID0+IHtcbiAgICAgICAgY29uc3QgZW5naW5lOiBUaGVtZUVuZ2luZSA9IFRoZW1lRW5naW5lLmNzc0ZpbHRlcjtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIHVybDogW3VybF0sXG4gICAgICAgICAgICB0aGVtZTogey4uLkRFRkFVTFRfVEhFTUUsIGVuZ2luZX0sXG4gICAgICAgICAgICBidWlsdEluOiB0cnVlLFxuICAgICAgICB9O1xuICAgIH0pLFxuICAgIGVuYWJsZWRCeURlZmF1bHQ6IHRydWUsXG4gICAgZW5hYmxlZEZvcjogW10sXG4gICAgZGlzYWJsZWRGb3I6IFtdLFxuICAgIGNoYW5nZUJyb3dzZXJUaGVtZTogZmFsc2UsXG4gICAgc3luY1NldHRpbmdzOiB0cnVlLFxuICAgIHN5bmNTaXRlc0ZpeGVzOiBmYWxzZSxcbiAgICBhdXRvbWF0aW9uOiB7XG4gICAgICAgIGVuYWJsZWQ6IGlzRWRnZSAmJiBpc01vYmlsZSA/IHRydWUgOiBmYWxzZSxcbiAgICAgICAgbW9kZTogaXNFZGdlICYmIGlzTW9iaWxlID8gQXV0b21hdGlvbk1vZGUuU1lTVEVNIDogQXV0b21hdGlvbk1vZGUuTk9ORSxcbiAgICAgICAgYmVoYXZpb3I6ICdPbk9mZicsXG4gICAgfSxcbiAgICB0aW1lOiB7XG4gICAgICAgIGFjdGl2YXRpb246ICcxODowMCcsXG4gICAgICAgIGRlYWN0aXZhdGlvbjogJzk6MDAnLFxuICAgIH0sXG4gICAgbG9jYXRpb246IHtcbiAgICAgICAgbGF0aXR1ZGU6IG51bGwsXG4gICAgICAgIGxvbmdpdHVkZTogbnVsbCxcbiAgICB9LFxuICAgIHByZXZpZXdOZXdEZXNpZ246IGZhbHNlLFxuICAgIHByZXZpZXdOZXdlc3REZXNpZ246IGZhbHNlLFxuICAgIGVuYWJsZUZvclBERjogdHJ1ZSxcbiAgICBlbmFibGVGb3JQcm90ZWN0ZWRQYWdlczogZmFsc2UsXG4gICAgZW5hYmxlQ29udGV4dE1lbnVzOiBmYWxzZSxcbiAgICBkZXRlY3REYXJrVGhlbWU6IHRydWUsXG59O1xuIiwiaW1wb3J0IHtERUZBVUxUX1NFVFRJTkdTLCBERUZBVUxUX1RIRU1FfSBmcm9tICcuLi9kZWZhdWx0cyc7XG5pbXBvcnQgdHlwZSB7VXNlclNldHRpbmdzLCBUaGVtZSwgVGhlbWVQcmVzZXQsIEN1c3RvbVNpdGVDb25maWcsIFRpbWVTZXR0aW5ncywgTG9jYXRpb25TZXR0aW5ncywgQXV0b21hdGlvbn0gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge0F1dG9tYXRpb25Nb2RlfSBmcm9tICcuL2F1dG9tYXRpb24nO1xuXG5mdW5jdGlvbiBpc0Jvb2xlYW4oeDogYW55KTogeCBpcyBib29sZWFuIHtcbiAgICByZXR1cm4gdHlwZW9mIHggPT09ICdib29sZWFuJztcbn1cblxuZnVuY3Rpb24gaXNQbGFpbk9iamVjdCh4OiBhbnkpOiB4IGlzIFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4gdHlwZW9mIHggPT09ICdvYmplY3QnICYmIHggIT0gbnVsbCAmJiAhQXJyYXkuaXNBcnJheSh4KTtcbn1cblxuZnVuY3Rpb24gaXNBcnJheSh4OiBhbnkpIHtcbiAgICByZXR1cm4gQXJyYXkuaXNBcnJheSh4KTtcbn1cblxuZnVuY3Rpb24gaXNTdHJpbmcoeDogYW55KTogeCBpcyBzdHJpbmcge1xuICAgIHJldHVybiB0eXBlb2YgeCA9PT0gJ3N0cmluZyc7XG59XG5cbmZ1bmN0aW9uIGlzTm9uRW1wdHlTdHJpbmcoeDogYW55KTogeCBpcyBzdHJpbmcge1xuICAgIHJldHVybiB4ICYmIGlzU3RyaW5nKHgpO1xufVxuXG5mdW5jdGlvbiBpc05vbkVtcHR5QXJyYXlPZk5vbkVtcHR5U3RyaW5ncyh4OiBhbnkpOiB4IGlzIGFueVtdIHtcbiAgICByZXR1cm4gQXJyYXkuaXNBcnJheSh4KSAmJiB4Lmxlbmd0aCA+IDAgJiYgeC5ldmVyeSgocykgPT4gaXNOb25FbXB0eVN0cmluZyhzKSk7XG59XG5cbmZ1bmN0aW9uIGlzUmVnRXhwTWF0Y2gocmVnZXhwOiBSZWdFeHApIHtcbiAgICByZXR1cm4gKHg6IGFueSk6IHggaXMgc3RyaW5nID0+IHtcbiAgICAgICAgcmV0dXJuIGlzU3RyaW5nKHgpICYmIHgubWF0Y2gocmVnZXhwKSAhPSBudWxsO1xuICAgIH07XG59XG5cbmNvbnN0IGlzVGltZSA9IGlzUmVnRXhwTWF0Y2goL14oKDA/WzAtOV0pfCgxWzAtOV0pfCgyWzAtM10pKTooWzAtNV1bMC05XSkkLyk7XG5mdW5jdGlvbiBpc051bWJlcih4OiBhbnkpOiB4IGlzIG51bWJlciB7XG4gICAgcmV0dXJuIHR5cGVvZiB4ID09PSAnbnVtYmVyJyAmJiAhaXNOYU4oeCk7XG59XG5cbmZ1bmN0aW9uIGlzTnVtYmVyQmV0d2VlbihtaW46IG51bWJlciwgbWF4OiBudW1iZXIpIHtcbiAgICByZXR1cm4gKHg6IGFueSk6IHggaXMgbnVtYmVyID0+IHtcbiAgICAgICAgcmV0dXJuIGlzTnVtYmVyKHgpICYmIHggPj0gbWluICYmIHggPD0gbWF4O1xuICAgIH07XG59XG5cbmZ1bmN0aW9uIGlzT25lT2YoLi4udmFsdWVzOiBhbnlbXSkge1xuICAgIHJldHVybiAoeDogYW55KSA9PiB2YWx1ZXMuaW5jbHVkZXMoeCk7XG59XG5cbmZ1bmN0aW9uIGhhc1JlcXVpcmVkUHJvcGVydGllczxUIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4+KG9iajogVCwga2V5czogQXJyYXk8a2V5b2YgVD4pIHtcbiAgICByZXR1cm4ga2V5cy5ldmVyeSgoa2V5KSA9PiBvYmouaGFzT3duUHJvcGVydHkoa2V5KSk7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZVZhbGlkYXRvcigpIHtcbiAgICBjb25zdCBlcnJvcnM6IHN0cmluZ1tdID0gW107XG5cbiAgICBmdW5jdGlvbiB2YWxpZGF0ZVByb3BlcnR5PFQgZXh0ZW5kcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4ob2JqOiBULCBrZXk6IGtleW9mIFQsIHZhbGlkYXRvcjogKHg6IGFueSkgPT4gYm9vbGVhbiwgZmFsbGJhY2s6IFQpIHtcbiAgICAgICAgaWYgKCFvYmouaGFzT3duUHJvcGVydHkoa2V5KSB8fCB2YWxpZGF0b3Iob2JqW2tleV0pKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgZXJyb3JzLnB1c2goYFVuZXhwZWN0ZWQgdmFsdWUgZm9yIFwiJHtrZXkgYXMgc3RyaW5nfVwiOiAke0pTT04uc3RyaW5naWZ5KG9ialtrZXldKX1gKTtcbiAgICAgICAgb2JqW2tleV0gPSBmYWxsYmFja1trZXldO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHZhbGlkYXRlQXJyYXk8VCBleHRlbmRzIFJlY29yZDxzdHJpbmcsIHVua25vd24+LCBWPihvYmo6IFQsIGtleToga2V5b2YgVCwgdmFsaWRhdG9yOiAoeDogVikgPT4gYm9vbGVhbikge1xuICAgICAgICBpZiAoIW9iai5oYXNPd25Qcm9wZXJ0eShrZXkpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qgd3JvbmdWYWx1ZXMgPSBuZXcgU2V0KCk7XG4gICAgICAgIGNvbnN0IGFycjogYW55W10gPSBvYmpba2V5XSBhcyBhbnk7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYXJyLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgICBpZiAoIXZhbGlkYXRvcihhcnJbaV0pKSB7XG4gICAgICAgICAgICAgICAgd3JvbmdWYWx1ZXMuYWRkKGFycltpXSk7XG4gICAgICAgICAgICAgICAgYXJyLnNwbGljZShpLCAxKTtcbiAgICAgICAgICAgICAgICBpLS07XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHdyb25nVmFsdWVzLnNpemUgPiAwKSB7XG4gICAgICAgICAgICBlcnJvcnMucHVzaChgQXJyYXkgXCIke2tleSBhcyBzdHJpbmd9XCIgaGFzIHdyb25nIHZhbHVlczogJHtBcnJheS5mcm9tKHdyb25nVmFsdWVzKS5tYXAoKHYpID0+IEpTT04uc3RyaW5naWZ5KHYpKS5qb2luKCc7ICcpfWApO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHt2YWxpZGF0ZVByb3BlcnR5LCB2YWxpZGF0ZUFycmF5LCBlcnJvcnN9O1xufVxuXG5pbnRlcmZhY2UgU2V0dGluZ1ZhbGlkYXRpb25SZXN1bHQge1xuICAgIHNldHRpbmdzOiBQYXJ0aWFsPFVzZXJTZXR0aW5ncz47XG4gICAgZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHZhbGlkYXRlU2V0dGluZ3Moc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPik6IFNldHRpbmdWYWxpZGF0aW9uUmVzdWx0IHtcbiAgICBpZiAoIWlzUGxhaW5PYmplY3Qoc2V0dGluZ3MpKSB7XG4gICAgICAgIHJldHVybiB7ZXJyb3JzOiBbJ1NldHRpbmdzIGFyZSBub3QgYSBwbGFpbiBvYmplY3QnXSwgc2V0dGluZ3M6IERFRkFVTFRfU0VUVElOR1N9O1xuICAgIH1cblxuICAgIGNvbnN0IHt2YWxpZGF0ZVByb3BlcnR5LCB2YWxpZGF0ZUFycmF5LCBlcnJvcnN9ID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgY29uc3QgaXNWYWxpZFByZXNldFRoZW1lID0gKHRoZW1lOiBUaGVtZSkgPT4ge1xuICAgICAgICBpZiAoIWlzUGxhaW5PYmplY3QodGhlbWUpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qge2Vycm9yczogdGhlbWVFcnJvcnN9ID0gdmFsaWRhdGVUaGVtZSh0aGVtZSk7XG4gICAgICAgIHJldHVybiB0aGVtZUVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdzY2hlbWVWZXJzaW9uJywgaXNOdW1iZXIsIERFRkFVTFRfU0VUVElOR1MpO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZWQnLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdmZXRjaE5ld3MnLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3RoZW1lJywgaXNQbGFpbk9iamVjdCwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgY29uc3Qge2Vycm9yczogdGhlbWVFcnJvcnN9ID0gdmFsaWRhdGVUaGVtZShzZXR0aW5ncy50aGVtZSk7XG4gICAgZXJyb3JzLnB1c2goLi4udGhlbWVFcnJvcnMpO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3ByZXNldHMnLCBpc0FycmF5LCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZUFycmF5KHNldHRpbmdzLCAncHJlc2V0cycsIChwcmVzZXQ6IFRoZW1lUHJlc2V0KSA9PiB7XG4gICAgICAgIGNvbnN0IHByZXNldFZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBpZiAoIShpc1BsYWluT2JqZWN0KHByZXNldCkgJiYgaGFzUmVxdWlyZWRQcm9wZXJ0aWVzKHByZXNldCwgWydpZCcsICduYW1lJywgJ3VybHMnLCAndGhlbWUnXSkpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcHJlc2V0VmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkocHJlc2V0LCAnaWQnLCBpc05vbkVtcHR5U3RyaW5nLCBwcmVzZXQpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICduYW1lJywgaXNOb25FbXB0eVN0cmluZywgcHJlc2V0KTtcbiAgICAgICAgcHJlc2V0VmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkocHJlc2V0LCAndXJscycsIGlzTm9uRW1wdHlBcnJheU9mTm9uRW1wdHlTdHJpbmdzLCBwcmVzZXQpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICd0aGVtZScsIGlzVmFsaWRQcmVzZXRUaGVtZSwgcHJlc2V0KTtcbiAgICAgICAgcmV0dXJuIHByZXNldFZhbGlkYXRvci5lcnJvcnMubGVuZ3RoID09PSAwO1xuICAgIH0pO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2N1c3RvbVRoZW1lcycsIGlzQXJyYXksIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlQXJyYXkoc2V0dGluZ3MsICdjdXN0b21UaGVtZXMnLCAoY3VzdG9tOiBDdXN0b21TaXRlQ29uZmlnKSA9PiB7XG4gICAgICAgIGlmICghKGlzUGxhaW5PYmplY3QoY3VzdG9tKSAmJiBoYXNSZXF1aXJlZFByb3BlcnRpZXMoY3VzdG9tLCBbJ3VybCcsICd0aGVtZSddKSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBwcmVzZXRWYWxpZGF0b3IgPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICAgICAgcHJlc2V0VmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoY3VzdG9tLCAndXJsJywgaXNOb25FbXB0eUFycmF5T2ZOb25FbXB0eVN0cmluZ3MsIGN1c3RvbSk7XG4gICAgICAgIHByZXNldFZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KGN1c3RvbSwgJ3RoZW1lJywgaXNWYWxpZFByZXNldFRoZW1lLCBjdXN0b20pO1xuICAgICAgICByZXR1cm4gcHJlc2V0VmFsaWRhdG9yLmVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfSk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlZEZvcicsIGlzQXJyYXksIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlQXJyYXkoc2V0dGluZ3MsICdlbmFibGVkRm9yJywgaXNOb25FbXB0eVN0cmluZyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2Rpc2FibGVkRm9yJywgaXNBcnJheSwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVBcnJheShzZXR0aW5ncywgJ2Rpc2FibGVkRm9yJywgaXNOb25FbXB0eVN0cmluZyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlZEJ5RGVmYXVsdCcsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2NoYW5nZUJyb3dzZXJUaGVtZScsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3N5bmNTZXR0aW5ncycsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3N5bmNTaXRlc0ZpeGVzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnYXV0b21hdGlvbicsIChhdXRvbWF0aW9uOiBBdXRvbWF0aW9uKSA9PiB7XG4gICAgICAgIGlmICghaXNQbGFpbk9iamVjdChhdXRvbWF0aW9uKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgYXV0b21hdGlvblZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBhdXRvbWF0aW9uVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoYXV0b21hdGlvbiwgJ2VuYWJsZWQnLCBpc0Jvb2xlYW4sIGF1dG9tYXRpb24pO1xuICAgICAgICBhdXRvbWF0aW9uVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoYXV0b21hdGlvbiwgJ21vZGUnLCBpc09uZU9mKEF1dG9tYXRpb25Nb2RlLlNZU1RFTSwgQXV0b21hdGlvbk1vZGUuVElNRSwgQXV0b21hdGlvbk1vZGUuTE9DQVRJT04sIEF1dG9tYXRpb25Nb2RlLk5PTkUpLCBhdXRvbWF0aW9uKTtcbiAgICAgICAgYXV0b21hdGlvblZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KGF1dG9tYXRpb24sICdiZWhhdmlvcicsIGlzT25lT2YoJ09uT2ZmJywgJ1NjaGVtZScpLCBhdXRvbWF0aW9uKTtcbiAgICAgICAgcmV0dXJuIGF1dG9tYXRpb25WYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9LCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsIEF1dG9tYXRpb25Nb2RlLlRJTUUsICh0aW1lOiBUaW1lU2V0dGluZ3MpID0+IHtcbiAgICAgICAgaWYgKCFpc1BsYWluT2JqZWN0KHRpbWUpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgdGltZVZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICB0aW1lVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkodGltZSwgJ2FjdGl2YXRpb24nLCBpc1RpbWUsIHRpbWUpO1xuICAgICAgICB0aW1lVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkodGltZSwgJ2RlYWN0aXZhdGlvbicsIGlzVGltZSwgdGltZSk7XG4gICAgICAgIHJldHVybiB0aW1lVmFsaWRhdG9yLmVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfSwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTiwgKGxvY2F0aW9uOiBMb2NhdGlvblNldHRpbmdzKSA9PiB7XG4gICAgICAgIGlmICghaXNQbGFpbk9iamVjdChsb2NhdGlvbikpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBsb2NWYWxpZGF0b3IgPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICAgICAgY29uc3QgaXNWYWxpZExvYyA9ICh4OiBhbnkpID0+IHggPT09IG51bGwgfHwgaXNOdW1iZXIoeCk7XG4gICAgICAgIGxvY1ZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KGxvY2F0aW9uLCAnbGF0aXR1ZGUnLCBpc1ZhbGlkTG9jLCBsb2NhdGlvbik7XG4gICAgICAgIGxvY1ZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KGxvY2F0aW9uLCAnbG9uZ2l0dWRlJywgaXNWYWxpZExvYywgbG9jYXRpb24pO1xuICAgICAgICByZXR1cm4gbG9jVmFsaWRhdG9yLmVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfSwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAncHJldmlld05ld0Rlc2lnbicsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3ByZXZpZXdOZXdlc3REZXNpZ24nLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVGb3JQREYnLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVGb3JQcm90ZWN0ZWRQYWdlcycsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZUNvbnRleHRNZW51cycsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2RldGVjdERhcmtUaGVtZScsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICByZXR1cm4ge2Vycm9ycywgc2V0dGluZ3N9O1xufVxuXG5pbnRlcmZhY2UgVGhlbWVWYWxpZGF0aW9uUmVzdWx0IHtcbiAgICB0aGVtZTogUGFydGlhbDxUaGVtZT47XG4gICAgZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHZhbGlkYXRlVGhlbWUodGhlbWU6IFBhcnRpYWw8VGhlbWU+IHwgbnVsbCB8IHVuZGVmaW5lZCk6IFRoZW1lVmFsaWRhdGlvblJlc3VsdCB7XG4gICAgaWYgKCFpc1BsYWluT2JqZWN0KHRoZW1lKSkge1xuICAgICAgICByZXR1cm4ge2Vycm9yczogWydUaGVtZSBpcyBub3QgYSBwbGFpbiBvYmplY3QnXSwgdGhlbWU6IERFRkFVTFRfVEhFTUV9O1xuICAgIH1cblxuICAgIGNvbnN0IHt2YWxpZGF0ZVByb3BlcnR5LCBlcnJvcnN9ID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ21vZGUnLCBpc09uZU9mKDAsIDEpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnYnJpZ2h0bmVzcycsIGlzTnVtYmVyQmV0d2VlbigwLCAyMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnY29udHJhc3QnLCBpc051bWJlckJldHdlZW4oMCwgMjAwKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2dyYXlzY2FsZScsIGlzTnVtYmVyQmV0d2VlbigwLCAxMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnc2VwaWEnLCBpc051bWJlckJldHdlZW4oMCwgMTAwKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ3VzZUZvbnQnLCBpc0Jvb2xlYW4sIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdmb250RmFtaWx5JywgaXNOb25FbXB0eVN0cmluZywgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ3RleHRTdHJva2UnLCBpc051bWJlckJldHdlZW4oMCwgMSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdlbmdpbmUnLCBpc09uZU9mKCdkeW5hbWljVGhlbWUnLCAnc3RhdGljVGhlbWUnLCAnY3NzRmlsdGVyJywgJ3N2Z0ZpbHRlcicpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnc3R5bGVzaGVldCcsIGlzU3RyaW5nLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZGFya1NjaGVtZUJhY2tncm91bmRDb2xvcicsIGlzUmVnRXhwTWF0Y2goL14jWzAtOWEtZl17Nn0kL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZGFya1NjaGVtZVRleHRDb2xvcicsIGlzUmVnRXhwTWF0Y2goL14jWzAtOWEtZl17Nn0kL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnbGlnaHRTY2hlbWVCYWNrZ3JvdW5kQ29sb3InLCBpc1JlZ0V4cE1hdGNoKC9eI1swLTlhLWZdezZ9JC9pKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2xpZ2h0U2NoZW1lVGV4dENvbG9yJywgaXNSZWdFeHBNYXRjaCgvXiNbMC05YS1mXXs2fSQvaSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzY3JvbGxiYXJDb2xvcicsICh4OiBhbnkpID0+IHggPT09ICcnIHx8IGlzUmVnRXhwTWF0Y2goL14oYXV0byl8KCNbMC05YS1mXXs2fSkkL2kpKHgpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnc2VsZWN0aW9uQ29sb3InLCBpc1JlZ0V4cE1hdGNoKC9eKGF1dG8pfCgjWzAtOWEtZl17Nn0pJC9pKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ3N0eWxlU3lzdGVtQ29udHJvbHMnLCBpc0Jvb2xlYW4sIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdsaWdodENvbG9yU2NoZW1lJywgaXNOb25FbXB0eVN0cmluZywgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2RhcmtDb2xvclNjaGVtZScsIGlzTm9uRW1wdHlTdHJpbmcsIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdpbW1lZGlhdGVNb2RpZnknLCBpc0Jvb2xlYW4sIERFRkFVTFRfVEhFTUUpO1xuXG4gICAgcmV0dXJuIHtlcnJvcnMsIHRoZW1lfTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1VzZXJTZXR0aW5ncywgVmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge3ZhbGlkYXRlU2V0dGluZ3N9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3ZhbGlkYXRpb24nO1xuaW1wb3J0IHtCdXR0b24sIENvbnRyb2xHcm91cCwgTWVzc2FnZUJveH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IHtvcGVuRmlsZX0gZnJvbSAnLi4vLi4vdXRpbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gSW1wb3J0U2V0dGluZ3MocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG5cbiAgICBmdW5jdGlvbiBzaG93RGlhbG9nKGNhcHRpb246IHN0cmluZykge1xuICAgICAgICBjb250ZXh0LnN0b3JlLmNhcHRpb24gPSBjYXB0aW9uO1xuICAgICAgICBjb250ZXh0LnN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGhpZGVEaWFsb2coKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gZmFsc2U7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGNvbnN0IGRpYWxvZyA9IGNvbnRleHQgJiYgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPyAoXG4gICAgICAgIDxNZXNzYWdlQm94XG4gICAgICAgICAgICBjYXB0aW9uPXtjb250ZXh0LnN0b3JlLmNhcHRpb259XG4gICAgICAgICAgICBvbk9LPXtoaWRlRGlhbG9nfVxuICAgICAgICAgICAgb25DYW5jZWw9e2hpZGVEaWFsb2d9XG4gICAgICAgICAgICBoaWRlQ2FuY2VsPXt0cnVlfVxuICAgICAgICAvPlxuICAgICkgOiBudWxsO1xuXG4gICAgZnVuY3Rpb24gc2hvd1dhcm5pbmdEaWFsb2coKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNXYXJuaW5nRGlhbG9nVmlzaWJsZSA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGhpZGVXYXJuaW5nRGlhbG9nKCkge1xuICAgICAgICBjb250ZXh0LnN0b3JlLmlzV2FybmluZ0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29uc3Qgd2FybmluZ0RpYWxvZyA9IGNvbnRleHQuc3RvcmUuaXNXYXJuaW5nRGlhbG9nVmlzaWJsZSA/IChcbiAgICAgICAgPE1lc3NhZ2VCb3hcbiAgICAgICAgICAgIGNhcHRpb249XCJXYXJuaW5nISBZb3VyIGN1cnJlbnQgc2V0dGluZ3Mgd2lsbCBiZSBvdmVyd3JpdHRlbi4gQ2xpY2sgT0sgdG8gcHJvY2VlZC5cIlxuICAgICAgICAgICAgb25PSz17aW1wb3J0U2V0dGluZ3N9XG4gICAgICAgICAgICBvbkNhbmNlbD17aGlkZVdhcm5pbmdEaWFsb2d9XG4gICAgICAgIC8+XG4gICAgKSA6IG51bGw7XG5cbiAgICBmdW5jdGlvbiBpbXBvcnRTZXR0aW5ncygpIHtcbiAgICAgICAgb3BlbkZpbGUoe2V4dGVuc2lvbnM6IFsnanNvbiddfSwgKHJlc3VsdDogc3RyaW5nKSA9PiB7XG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRlbnQ6IFVzZXJTZXR0aW5ncyA9IEpTT04ucGFyc2UocmVzdWx0KTtcbiAgICAgICAgICAgICAgICBjb25zdCB7c2V0dGluZ3MsIGVycm9yc30gPSB2YWxpZGF0ZVNldHRpbmdzKGNvbnRlbnQpO1xuICAgICAgICAgICAgICAgIGNvbnN0IGNvdW50ID0gZXJyb3JzLmxlbmd0aDtcbiAgICAgICAgICAgICAgICBpZiAoY291bnQpIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcignQ291bGQgbm90IHZhbGlkYXRlIGltcG9ydGVkIHNldHRpbmdzJywgZXJyb3JzLCByZXN1bHQsIGNvbnRlbnQpO1xuICAgICAgICAgICAgICAgICAgICBzaG93RGlhbG9nKGBUaGUgZ2l2ZW4gZmlsZSBoYXMgaW5jb3JyZWN0IEpTT046ICR7Y291bnQgPiAxID8gYCR7Y291bnR9IGVycm9ycywgaW5jbHVkaW5nICR7ZXJyb3JzWzBdfWAgOiBlcnJvcnNbMF19YCk7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyhzZXR0aW5ncyk7XG4gICAgICAgICAgICAgICAgc2hvd0RpYWxvZygnU2V0dGluZ3MgaW1wb3J0ZWQnKTtcbiAgICAgICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoZXJyKTtcbiAgICAgICAgICAgICAgICBzaG93RGlhbG9nKCdGYWlsZWQgdG8gcmVhZCBmaWxlJyk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtzaG93V2FybmluZ0RpYWxvZ31cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhZHZhbmNlZF9faW1wb3J0LXNldHRpbmdzLWJ1dHRvblwiXG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICBJbXBvcnQgU2V0dGluZ3NcbiAgICAgICAgICAgICAgICAgICAge2RpYWxvZ31cbiAgICAgICAgICAgICAgICAgICAge3dhcm5pbmdEaWFsb2d9XG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBPcGVuIHNldHRpbmdzIGZyb20gYSBKU09OIGZpbGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQge0RFRkFVTFRfU0VUVElOR1N9IGZyb20gJy4uLy4uLy4uL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBNZXNzYWdlQm94LCBSZXNldEJ1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gUmVzZXRTZXR0aW5ncyhwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2coKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gaGlkZURpYWxvZygpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gcmVzZXQoKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gZmFsc2U7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3MoREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgfVxuXG4gICAgY29uc3QgZGlhbG9nID0gY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPyAoXG4gICAgICAgIDxNZXNzYWdlQm94XG4gICAgICAgICAgICBjYXB0aW9uPVwiQXJlIHlvdSBzdXJlIHlvdSB3YW50IHRvIHJlbW92ZSBhbGwgeW91ciBzZXR0aW5ncz8gWW91IGNhbm5vdCByZXN0b3JlIHRoZW0gbGF0ZXJcIlxuICAgICAgICAgICAgb25PSz17cmVzZXR9XG4gICAgICAgICAgICBvbkNhbmNlbD17aGlkZURpYWxvZ31cbiAgICAgICAgLz5cbiAgICApIDogbnVsbDtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICAgICAgPFJlc2V0QnV0dG9uIG9uQ2xpY2s9e3Nob3dEaWFsb2d9PlxuICAgICAgICAgICAgICAgICAgICBSZXNldCBzZXR0aW5nc1xuICAgICAgICAgICAgICAgICAgICB7ZGlhbG9nfVxuICAgICAgICAgICAgICAgIDwvUmVzZXRCdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBSZXN0b3JlIHNldHRpbmdzIHRvIGRlZmF1bHRzXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q2hlY2tCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGZ1bmN0aW9uIFN5bmNDb25maWcocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIHN5bmNDb25maWcoc3luY1NpdGVzRml4ZXM6IGJvb2xlYW4pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7c3luY1NpdGVzRml4ZXN9KTtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5sb2FkQ29uZmlnKHtsb2NhbDogIXN5bmNTaXRlc0ZpeGVzfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLnN5bmNTaXRlc0ZpeGVzfVxuICAgICAgICAgICAgbGFiZWw9XCJTeW5jaHJvbml6ZSBzaXRlcyBmaXhlc1wiXG4gICAgICAgICAgICBkZXNjcmlwdGlvbj1cIkxvYWQgdGhlIGxhdGVzdCBzaXRlcyBmaXhlcyBmcm9tIGEgcmVtb3RlIHNlcnZlclwiXG4gICAgICAgICAgICBvbkNoYW5nZT17c3luY0NvbmZpZ30gLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtDaGVja0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gU3luY1NldHRpbmdzKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBmdW5jdGlvbiBvblN5bmNTZXR0aW5nc0NoYW5nZShjaGVja2VkOiBib29sZWFuKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe3N5bmNTZXR0aW5nczogY2hlY2tlZH0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDaGVja0J1dHRvblxuICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5zeW5jU2V0dGluZ3N9XG4gICAgICAgICAgICBsYWJlbD1cIkVuYWJsZSBzZXR0aW5ncyBzeW5jXCJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPXtwcm9wcy5kYXRhLnNldHRpbmdzLnN5bmNTZXR0aW5ncyA/XG4gICAgICAgICAgICAgICAgJ1N5bmNocm9uaXplZCBhY3Jvc3MgZGV2aWNlcycgOlxuICAgICAgICAgICAgICAgICdOb3Qgc3luY2hyb25pemVkIGFjcm9zcyBkZXZpY2VzJ31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvblN5bmNTZXR0aW5nc0NoYW5nZX1cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge0NvbnRleHRNZW51c30gZnJvbSAnLi9jb250ZXh0LW1lbnVzJztcbmltcG9ydCB7RGV2VG9vbHN9IGZyb20gJy4vZGV2dG9vbHMnO1xuaW1wb3J0IHtFbmFibGVGb3JQcm90ZWN0ZWRQYWdlc30gZnJvbSAnLi9lbmFibGUtZm9yLXByb3RlY3RlZC1wYWdlcyc7XG5pbXBvcnQge0V4cG9ydFNldHRpbmdzfSBmcm9tICcuL2V4cG9ydC1zZXR0aW5ncyc7XG5pbXBvcnQge0ltcG9ydFNldHRpbmdzfSBmcm9tICcuL2ltcG9ydC1zZXR0aW5ncyc7XG5pbXBvcnQge1Jlc2V0U2V0dGluZ3N9IGZyb20gJy4vcmVzZXQtc2V0dGluZ3MnO1xuaW1wb3J0IHtTeW5jQ29uZmlnfSBmcm9tICcuL3N5bmMtY29uZmlnJztcbmltcG9ydCB7U3luY1NldHRpbmdzfSBmcm9tICcuL3N5bmMtc2V0dGluZ3MnO1xuXG5leHBvcnQgZnVuY3Rpb24gQWR2YW5jZWRUYWIocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiXCI+XG4gICAgICAgIDxTeW5jU2V0dGluZ3Mgey4uLnByb3BzfSAvPlxuICAgICAgICA8U3luY0NvbmZpZyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxFbmFibGVGb3JQcm90ZWN0ZWRQYWdlcyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxDb250ZXh0TWVudXMgey4uLnByb3BzfSAvPlxuICAgICAgICA8SW1wb3J0U2V0dGluZ3Mgey4uLnByb3BzfSAvPlxuICAgICAgICA8RXhwb3J0U2V0dGluZ3Mgey4uLnByb3BzfSAvPlxuICAgICAgICA8UmVzZXRTZXR0aW5ncyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxEZXZUb29scyAvPlxuICAgIDwvZGl2Pjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtBdXRvbWF0aW9uLCBNZXNzYWdlVUl0b0JHLCBWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtNZXNzYWdlVHlwZVVJdG9CR30gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHtCdXR0b24sIENoZWNrQm94LCBDb250cm9sR3JvdXAsIERyb3BEb3duLCBUZXh0Qm94LCBUaW1lUmFuZ2VQaWNrZXJ9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gQXV0b21hdGlvblRhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgaXNTeXN0ZW1BdXRvbWF0aW9uID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlNZU1RFTSAmJiBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uZW5hYmxlZDtcbiAgICBjb25zdCBsb2NhdGlvblNldHRpbmdzID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5sb2NhdGlvbjtcbiAgICBjb25zdCB2YWx1ZXMgPSB7XG4gICAgICAgICdsYXRpdHVkZSc6IHtcbiAgICAgICAgICAgIG1pbjogLTkwLFxuICAgICAgICAgICAgbWF4OiA5MCxcbiAgICAgICAgfSxcbiAgICAgICAgJ2xvbmdpdHVkZSc6IHtcbiAgICAgICAgICAgIG1pbjogLTE4MCxcbiAgICAgICAgICAgIG1heDogMTgwLFxuICAgICAgICB9LFxuICAgIH07XG5cbiAgICBmdW5jdGlvbiBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvbjogbnVtYmVyKSB7XG4gICAgICAgIGlmIChsb2NhdGlvbiA9PSBudWxsKSB7XG4gICAgICAgICAgICByZXR1cm4gJyc7XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gYCR7bG9jYXRpb259wrBgO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGxvY2F0aW9uQ2hhbmdlZChpbnB1dEVsZW1lbnQ6IEhUTUxJbnB1dEVsZW1lbnQsIG5ld1ZhbHVlOiBzdHJpbmcsIHR5cGU6ICdsYXRpdHVkZScgfCAnbG9uZ2l0dWRlJykge1xuICAgICAgICBpZiAobmV3VmFsdWUudHJpbSgpID09PSAnJykge1xuICAgICAgICAgICAgaW5wdXRFbGVtZW50LnZhbHVlID0gJyc7XG5cbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIGxvY2F0aW9uOiB7XG4gICAgICAgICAgICAgICAgICAgIC4uLmxvY2F0aW9uU2V0dGluZ3MsXG4gICAgICAgICAgICAgICAgICAgIFt0eXBlXTogbnVsbCxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSk7XG5cbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IG1pbjogbnVtYmVyID0gdmFsdWVzW3R5cGVdLm1pbjtcbiAgICAgICAgY29uc3QgbWF4OiBudW1iZXIgPSB2YWx1ZXNbdHlwZV0ubWF4O1xuXG4gICAgICAgIG5ld1ZhbHVlID0gbmV3VmFsdWUucmVwbGFjZSgnLCcsICcuJykucmVwbGFjZSgnwrAnLCAnJyk7XG5cbiAgICAgICAgbGV0IG51bSA9IE51bWJlcihuZXdWYWx1ZSk7XG4gICAgICAgIGlmIChpc05hTihudW0pKSB7XG4gICAgICAgICAgICBudW0gPSAwO1xuICAgICAgICB9IGVsc2UgaWYgKG51bSA+IG1heCkge1xuICAgICAgICAgICAgbnVtID0gbWF4O1xuICAgICAgICB9IGVsc2UgaWYgKG51bSA8IG1pbikge1xuICAgICAgICAgICAgbnVtID0gbWluO1xuICAgICAgICB9XG5cbiAgICAgICAgaW5wdXRFbGVtZW50LnZhbHVlID0gZ2V0TG9jYXRpb25TdHJpbmcobnVtKTtcblxuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgIGxvY2F0aW9uOiB7XG4gICAgICAgICAgICAgICAgLi4ubG9jYXRpb25TZXR0aW5ncyxcbiAgICAgICAgICAgICAgICBbdHlwZV06IG51bSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGNoYW5nZUF1dG9tYXRpb25Nb2RlKG1vZGU6IEF1dG9tYXRpb25bJ21vZGUnXSkge1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHthdXRvbWF0aW9uOiB7Li4ucHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57bW9kZSwgZW5hYmxlZDogQm9vbGVhbihtb2RlKX19fSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY2hhbmdlQXV0b21hdGlvbkJlaGF2aW9yKGJlaGF2aW9yOiBBdXRvbWF0aW9uWydiZWhhdmlvciddKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2F1dG9tYXRpb246IHsuLi5wcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLntiZWhhdmlvcn19fSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImF1dG9tYXRpb25fX3RpbWUtcGlja2VyLWNvbnRyb2xcIj5cbiAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLlRJTUV9XG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDoge2NoZWNrZWQ6IGJvb2xlYW59fSkgPT4gY2hhbmdlQXV0b21hdGlvbk1vZGUoZS50YXJnZXQuY2hlY2tlZCA/IEF1dG9tYXRpb25Nb2RlLlRJTUUgOiBBdXRvbWF0aW9uTW9kZS5OT05FKX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDxUaW1lUmFuZ2VQaWNrZXJcbiAgICAgICAgICAgICAgICAgICAgc3RhcnRUaW1lPXtwcm9wcy5kYXRhLnNldHRpbmdzLnRpbWUuYWN0aXZhdGlvbn1cbiAgICAgICAgICAgICAgICAgICAgZW5kVGltZT17cHJvcHMuZGF0YS5zZXR0aW5ncy50aW1lLmRlYWN0aXZhdGlvbn1cbiAgICAgICAgICAgICAgICAgICAgb25DaGFuZ2U9eyhbc3RhcnQsIGVuZF0pID0+IHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe3RpbWU6IHthY3RpdmF0aW9uOiBzdGFydCwgZGVhY3RpdmF0aW9uOiBlbmR9fSl9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3NldF9hY3RpdmVfaG91cnMnKX1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImF1dG9tYXRpb25fX2xvY2F0aW9uLWNvbnRyb2xcIj5cbiAgICAgICAgICAgICAgICA8Q2hlY2tCb3hcbiAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLm1vZGUgPT09IEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OfVxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IHtjaGVja2VkOiBib29sZWFufX0pID0+IGNoYW5nZUF1dG9tYXRpb25Nb2RlKGUudGFyZ2V0LmNoZWNrZWQgPyBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTiA6IEF1dG9tYXRpb25Nb2RlLk5PTkUpfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhdXRvbWF0aW9uX19sb2NhdGlvbi1jb250cm9sX19sYXRpdHVkZVwiXG4gICAgICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtnZXRMb2NhbE1lc3NhZ2UoJ2xhdGl0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IGxvY2F0aW9uQ2hhbmdlZChlLnRhcmdldCwgZS50YXJnZXQudmFsdWUsICdsYXRpdHVkZScpfVxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IG5vZGUudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvblNldHRpbmdzLmxhdGl0dWRlISl9XG4gICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhdXRvbWF0aW9uX19sb2NhdGlvbi1jb250cm9sX19sb25naXR1ZGVcIlxuICAgICAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj17Z2V0TG9jYWxNZXNzYWdlKCdsb25naXR1ZGUnKX1cbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gbG9jYXRpb25DaGFuZ2VkKGUudGFyZ2V0LCBlLnRhcmdldC52YWx1ZSwgJ2xvbmdpdHVkZScpfVxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IG5vZGUudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhsb2NhdGlvblNldHRpbmdzLmxvbmdpdHVkZSEpfVxuICAgICAgICAgICAgICAgICAgICBvbmtleXByZXNzPXsoZSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpLmJsdXIoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnc2V0X2xvY2F0aW9uJyl9XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJhdXRvbWF0aW9uX19zeXN0ZW0tY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImF1dG9tYXRpb25fX3N5c3RlbS1jb250cm9sX19jaGVja2JveFwiXG4gICAgICAgICAgICAgICAgICAgIGNoZWNrZWQ9e2lzU3lzdGVtQXV0b21hdGlvbn1cbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiB7Y2hlY2tlZDogYm9vbGVhbn19KSA9PiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShlLnRhcmdldC5jaGVja2VkID8gQXV0b21hdGlvbk1vZGUuU1lTVEVNIDogQXV0b21hdGlvbk1vZGUuTk9ORSl9IC8+XG4gICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAgICAgJ2F1dG9tYXRpb25fX3N5c3RlbS1jb250cm9sX19idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgJ2F1dG9tYXRpb25fX3N5c3RlbS1jb250cm9sX19idXR0b24tLWFjdGl2ZSc6IGlzU3lzdGVtQXV0b21hdGlvbixcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgb25jbGljaz17KCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHR5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkNPTE9SX1NDSEVNRV9DSEFOR0UsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGRhdGE6IHtpc0Rhcms6IG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKS5tYXRjaGVzfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGNoYW5nZUF1dG9tYXRpb25Nb2RlKGlzU3lzdGVtQXV0b21hdGlvbiA/IEF1dG9tYXRpb25Nb2RlLk5PTkUgOiBBdXRvbWF0aW9uTW9kZS5TWVNURU0pO1xuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgID57Z2V0TG9jYWxNZXNzYWdlKCdzeXN0ZW1fZGFya19tb2RlJyl9PC9CdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdzeXN0ZW1fZGFya19tb2RlX2Rlc2NyaXB0aW9uJyl9XG4gICAgICAgICAgICAgICAgeyFpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPyBudWxsIDpcbiAgICAgICAgICAgICAgICAgICAgWzxiciAvPiwgZ2V0TG9jYWxNZXNzYWdlKCdzeXN0ZW1fZGFya19tb2RlX2Nocm9taXVtX3dhcm5pbmcnKV1cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2wgY2xhc3M9XCJhdXRvbWF0aW9uX19iZWhhdmlvclwiPlxuICAgICAgICAgICAgICAgIDxEcm9wRG93blxuICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17KHNlbGVjdGVkOiBhbnkpID0+IGNoYW5nZUF1dG9tYXRpb25CZWhhdmlvcihzZWxlY3RlZCl9XG4gICAgICAgICAgICAgICAgICAgIHNlbGVjdGVkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24uYmVoYXZpb3J9XG4gICAgICAgICAgICAgICAgICAgIG9wdGlvbnM9e1tcbiAgICAgICAgICAgICAgICAgICAgICAgIHtpZDogJ09uT2ZmJywgY29udGVudDogJ1RvZ2dsZSBvbi9vZmYnfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIHtpZDogJ1NjaGVtZScsIGNvbnRlbnQ6ICdUb2dnbGUgZGFyay9saWdodCd9LFxuICAgICAgICAgICAgICAgICAgICBdfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBBdXRvbWF0aW9uIGJlaGF2aW9yXG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgPC9kaXY+O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtDaGVja0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gRGV0ZWN0RGFya1RoZW1lKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBmdW5jdGlvbiBvbkRldGVjdERhcmtUaGVtZUNoYW5nZShjaGVja2VkOiBib29sZWFuKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2RldGVjdERhcmtUaGVtZTogY2hlY2tlZH0pO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDaGVja0J1dHRvblxuICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5kZXRlY3REYXJrVGhlbWV9XG4gICAgICAgICAgICBsYWJlbD1cIkRldGVjdCBkYXJrIHRoZW1lXCJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPXtwcm9wcy5kYXRhLnNldHRpbmdzLmRldGVjdERhcmtUaGVtZSA/XG4gICAgICAgICAgICAgICAgYFdpbGwgbm90IG92ZXJyaWRlIHdlYnNpdGUncyBkYXJrIHRoZW1lYCA6XG4gICAgICAgICAgICAgICAgYFdpbGwgb3ZlcnJpZGUgd2Vic2l0ZSdzIGRhcmsgdGhlbWVgfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uRGV0ZWN0RGFya1RoZW1lQ2hhbmdlfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0NoZWNrQnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBFbmFibGVkQnlEZWZhdWx0KHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBmdW5jdGlvbiBvbkVuYWJsZWRCeURlZmF1bHRDaGFuZ2UoY2hlY2tlZDogYm9vbGVhbikge1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVkQnlEZWZhdWx0OiBjaGVja2VkfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHR9XG4gICAgICAgICAgICBsYWJlbD1cIkVuYWJsZSBieSBkZWZhdWx0XCJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPXtwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHQgP1xuICAgICAgICAgICAgICAgICdFbmFibGVkIG9uIGFsbCB3ZWJzaXRlcyBieSBkZWZhdWx0JyA6XG4gICAgICAgICAgICAgICAgJ0Rpc2FibGVkIG9uIGFsbCB3ZWJzaXRlcyBieSBkZWZhdWx0J31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvbkVuYWJsZWRCeURlZmF1bHRDaGFuZ2V9XG4gICAgICAgIC8+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q2hlY2tCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGZ1bmN0aW9uIEVuYWJsZUZvclBERihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgZnVuY3Rpb24gb25JbnZlcnRQREZDaGFuZ2UoY2hlY2tlZDogYm9vbGVhbikge1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVGb3JQREY6IGNoZWNrZWR9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q2hlY2tCdXR0b25cbiAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlRm9yUERGfVxuICAgICAgICAgICAgbGFiZWw9XCJFbmFibGUgZm9yIFBERiBmaWxlc1wiXG4gICAgICAgICAgICBkZXNjcmlwdGlvbj17cHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVGb3JQREYgP1xuICAgICAgICAgICAgICAgICdFbmFibGVkIGZvciBQREYgZG9jdW1lbnRzJyA6XG4gICAgICAgICAgICAgICAgJ0Rpc2FibGVkIGZvciBQREYgZG9jdW1lbnRzJ31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvbkludmVydFBERkNoYW5nZX1cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcblxuaW1wb3J0IHtDaGFuZ2VCcm93c2VyVGhlbWV9IGZyb20gJy4vY2hhbmdlLWJyb3dzZXItdGhlbWUnO1xuaW1wb3J0IHtEZXRlY3REYXJrVGhlbWV9IGZyb20gJy4vZGV0ZWN0LWRhcmstdGhlbWUnO1xuaW1wb3J0IHtFbmFibGVkQnlEZWZhdWx0fSBmcm9tICcuL2VuYWJsZWQtYnktZGVmYXVsdCc7XG5pbXBvcnQge0VuYWJsZUZvclBERn0gZnJvbSAnLi9lbmFibGVkLWZvci1wZGYnO1xuXG5leHBvcnQgZnVuY3Rpb24gR2VuZXJhbFRhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPEVuYWJsZWRCeURlZmF1bHQgey4uLnByb3BzfSAvPlxuICAgICAgICA8RGV0ZWN0RGFya1RoZW1lIHsuLi5wcm9wc30gLz5cbiAgICAgICAge2lzRmlyZWZveCA/IG51bGwgOiA8RW5hYmxlRm9yUERGIHsuLi5wcm9wc30gLz59XG4gICAgICAgIHtpc0ZpcmVmb3ggPyA8Q2hhbmdlQnJvd3NlclRoZW1lIHsuLi5wcm9wc30gLz4gOiBudWxsfVxuICAgIDwvZGl2Pjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBTaG9ydGN1dH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gSG90a2V5c1RhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3Qge2RhdGEsIGFjdGlvbnN9ID0gcHJvcHM7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJob3RrZXlzX19jb250cm9sXCJcbiAgICAgICAgICAgICAgICAgICAgY29tbWFuZE5hbWU9XCJ0b2dnbGVcIlxuICAgICAgICAgICAgICAgICAgICBzaG9ydGN1dHM9e2RhdGEuc2hvcnRjdXRzfVxuICAgICAgICAgICAgICAgICAgICB0ZXh0VGVtcGxhdGU9eyhob3RrZXkpID0+IChob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgID8gaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICA6IGdldExvY2FsTWVzc2FnZSgnY2xpY2tfdG9fc2V0X3Nob3J0Y3V0JylcbiAgICAgICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgICAgICAgb25TZXRTaG9ydGN1dD17KHNob3J0Y3V0KSA9PiBhY3Rpb25zLnNldFNob3J0Y3V0KCd0b2dnbGUnLCBzaG9ydGN1dCl9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIEVuYWJsZS9kaXNhYmxlIHRoZSBleHRlbnNpb25cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJob3RrZXlzX19jb250cm9sXCJcbiAgICAgICAgICAgICAgICAgICAgY29tbWFuZE5hbWU9XCJhZGRTaXRlXCJcbiAgICAgICAgICAgICAgICAgICAgc2hvcnRjdXRzPXtkYXRhLnNob3J0Y3V0c31cbiAgICAgICAgICAgICAgICAgICAgdGV4dFRlbXBsYXRlPXsoaG90a2V5KSA9PiAoaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICA/IGhvdGtleVxuICAgICAgICAgICAgICAgICAgICAgICAgOiBnZXRMb2NhbE1lc3NhZ2UoJ2NsaWNrX3RvX3NldF9zaG9ydGN1dCcpXG4gICAgICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICAgICAgICAgIG9uU2V0U2hvcnRjdXQ9eyhzaG9ydGN1dCkgPT4gYWN0aW9ucy5zZXRTaG9ydGN1dCgnYWRkU2l0ZScsIHNob3J0Y3V0KX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgVG9nZ2xlIHRoZSBjdXJyZW50IHdlYnNpdGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICA8L2Rpdj47XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7QnV0dG9uLCBDb250cm9sR3JvdXAsIE1lc3NhZ2VCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7RGVsZXRlSWNvbn0gZnJvbSAnLi4vLi4vaWNvbnMnO1xuXG5leHBvcnQgZnVuY3Rpb24gQ2xlYXJTaXRlTGlzdChwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoe2lzRGlhbG9nVmlzaWJsZTogZmFsc2V9KTtcblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2coKSB7XG4gICAgICAgIHN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGhpZGVEaWFsb2coKSB7XG4gICAgICAgIHN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZXNldCgpIHtcbiAgICAgICAgc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gZmFsc2U7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRGb3I6IFtdLCBkaXNhYmxlZEZvcjogW119KTtcbiAgICB9XG5cbiAgICBjb25zdCBkaWFsb2cgPSBzdG9yZS5pc0RpYWxvZ1Zpc2libGUgPyAoXG4gICAgICAgIDxNZXNzYWdlQm94XG4gICAgICAgICAgICBjYXB0aW9uPVwiQXJlIHlvdSBzdXJlIHlvdSB3YW50IHRvIHJlbW92ZSBhbGwgeW91ciBzaXRlcyBmcm9tIHRoZSBsaXN0PyBZb3UgY2Fubm90IHJlc3RvcmUgdGhlbSBsYXRlclwiXG4gICAgICAgICAgICBvbk9LPXtyZXNldH1cbiAgICAgICAgICAgIG9uQ2FuY2VsPXtoaWRlRGlhbG9nfVxuICAgICAgICAvPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIG9uY2xpY2s9e3Nob3dEaWFsb2d9IGNsYXNzPVwiY2xlYXItc2l0ZS1saXN0LWJ1dHRvblwiPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNsZWFyLXNpdGUtbGlzdC1idXR0b25fX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2xlYXItc2l0ZS1saXN0LWJ1dHRvbl9faWNvblwiPlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDxEZWxldGVJY29uIC8+XG4gICAgICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgICAgICAgICBDbGVhciBzaXRlIGxpc3RcbiAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICB7ZGlhbG9nfVxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgUmVtb3ZlIGFsbCBzaXRlcyBmcm9tIHRoZSBsaXN0XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtDb250cm9sR3JvdXAsIFRleHRCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCBWaXJ0dWFsU2Nyb2xsIGZyb20gJy4uLy4uL2NvbnRyb2xzL3ZpcnR1YWwtc2Nyb2xsJztcblxuaW50ZXJmYWNlIFNpdGVMaXN0UHJvcHMge1xuICAgIHNpdGVMaXN0OiBzdHJpbmdbXTtcbiAgICBvbkNoYW5nZTogKHNpdGVzOiBzdHJpbmdbXSkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFNpdGVMaXN0U3RvcmUge1xuICAgIGluZGljZXM6IFdlYWtNYXA8Tm9kZSwgbnVtYmVyPjtcbiAgICBzaG91bGRGb2N1c0F0SW5kZXg6IG51bWJlcjtcbiAgICB3YXNWaXNpYmxlOiBib29sZWFuO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gU2l0ZUxpc3QocHJvcHM6IFNpdGVMaXN0UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBTaXRlTGlzdFN0b3JlID0gY29udGV4dC5zdG9yZTtcbiAgICBpZiAoIWNvbnRleHQucHJldikge1xuICAgICAgICBzdG9yZS5pbmRpY2VzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gLTE7XG4gICAgICAgIHN0b3JlLndhc1Zpc2libGUgPSBmYWxzZTtcbiAgICB9XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKChub2RlOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICBjb25zdCBpc1Zpc2libGUgPSBub2RlLmNsaWVudFdpZHRoID4gMDtcbiAgICAgICAgY29uc3Qge3dhc1Zpc2libGV9ID0gc3RvcmU7XG4gICAgICAgIHN0b3JlLndhc1Zpc2libGUgPSBpc1Zpc2libGU7XG4gICAgICAgIGlmICghd2FzVmlzaWJsZSAmJiBpc1Zpc2libGUpIHtcbiAgICAgICAgICAgIHN0b3JlLnNob3VsZEZvY3VzQXRJbmRleCA9IHByb3BzLnNpdGVMaXN0Lmxlbmd0aDtcbiAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB9XG4gICAgfSk7XG5cbiAgICBmdW5jdGlvbiBvblRleHRDaGFuZ2UoZTogRXZlbnQgJiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkge1xuICAgICAgICBjb25zdCBpbmRleCA9IHN0b3JlLmluZGljZXMuZ2V0KGUudGFyZ2V0KSE7XG4gICAgICAgIGNvbnN0IHZhbHVlcyA9IHByb3BzLnNpdGVMaXN0LnNsaWNlKCk7XG4gICAgICAgIGNvbnN0IHZhbHVlID0gZS50YXJnZXQudmFsdWUudHJpbSgpO1xuICAgICAgICBpZiAodmFsdWVzLmluY2x1ZGVzKHZhbHVlKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKCF2YWx1ZSkge1xuICAgICAgICAgICAgdmFsdWVzLnNwbGljZShpbmRleCwgMSk7XG4gICAgICAgICAgICBzdG9yZS5zaG91bGRGb2N1c0F0SW5kZXggPSBpbmRleDtcbiAgICAgICAgfSBlbHNlIGlmIChpbmRleCA9PT0gdmFsdWVzLmxlbmd0aCkge1xuICAgICAgICAgICAgdmFsdWVzLnB1c2godmFsdWUpO1xuICAgICAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXggKyAxO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdmFsdWVzLnNwbGljZShpbmRleCwgMSwgdmFsdWUpO1xuICAgICAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXggKyAxO1xuICAgICAgICB9XG5cbiAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWVzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZW1vdmVWYWx1ZShldmVudDogTW91c2VFdmVudCkge1xuICAgICAgICBjb25zdCBwcmV2aW91c1NpYmxpbmcgPSAoKGV2ZW50LnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS5wcmV2aW91c1NpYmxpbmcgYXMgSFRNTElucHV0RWxlbWVudCk7XG4gICAgICAgIGNvbnN0IGluZGV4ID0gc3RvcmUuaW5kaWNlcy5nZXQocHJldmlvdXNTaWJsaW5nKSE7XG4gICAgICAgIGNvbnN0IGZpbHRlcmVkID0gcHJvcHMuc2l0ZUxpc3Quc2xpY2UoKTtcbiAgICAgICAgZmlsdGVyZWQuc3BsaWNlKGluZGV4LCAxKTtcbiAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXg7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKGZpbHRlcmVkKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVUZXh0Qm94KHRleHQ6IHN0cmluZywgaW5kZXg6IG51bWJlcikge1xuICAgICAgICBjb25zdCBvblJlbmRlciA9IChub2RlOiBIVE1MSW5wdXRFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICBzdG9yZS5pbmRpY2VzLnNldChub2RlLCBpbmRleCk7XG4gICAgICAgICAgICBpZiAoc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID09PSBpbmRleCkge1xuICAgICAgICAgICAgICAgIHN0b3JlLnNob3VsZEZvY3VzQXRJbmRleCA9IC0xO1xuICAgICAgICAgICAgICAgIG5vZGUuZm9jdXMoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfTtcblxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInNpdGUtbGlzdF9faXRlbVwiPlxuICAgICAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwic2l0ZS1saXN0X190ZXh0Ym94XCJcbiAgICAgICAgICAgICAgICAgICAgdmFsdWU9e3RleHR9XG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtvblJlbmRlcn1cbiAgICAgICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCJnb29nbGUuY29tL21hcHNcIlxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAge3RleHQgPyA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNpdGUtbGlzdF9faXRlbV9fcmVtb3ZlXCJcbiAgICAgICAgICAgICAgICAgICAgcm9sZT1cImJ1dHRvblwiXG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e3JlbW92ZVZhbHVlfVxuICAgICAgICAgICAgICAgIC8+IDogbnVsbH1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICApO1xuICAgIH1cblxuICAgIGNvbnN0IHZpcnR1YWxTY3JvbGwgPSA8VmlydHVhbFNjcm9sbFxuICAgICAgICByb290PXsoXG4gICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzaXRlLWxpc3RfX3Ytc2Nyb2xsLXJvb3RcIlxuICAgICAgICAgICAgICAgIG9uY2hhbmdlPXtvblRleHRDaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICApfVxuICAgICAgICBpdGVtcz17cHJvcHMuc2l0ZUxpc3RcbiAgICAgICAgICAgIC5tYXAoKHNpdGUsIGluZGV4KSA9PiBjcmVhdGVUZXh0Qm94KHNpdGUsIGluZGV4KSlcbiAgICAgICAgICAgIC5jb25jYXQoY3JlYXRlVGV4dEJveCgnJywgcHJvcHMuc2l0ZUxpc3QubGVuZ3RoKSl9XG4gICAgICAgIHNjcm9sbFRvSW5kZXg9e3N0b3JlLnNob3VsZEZvY3VzQXRJbmRleH1cbiAgICAvPjtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXAgY2xhc3M9XCJzaXRlLWxpc3QtZ3JvdXBcIj5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cInNpdGUtbGlzdC1ncm91cF9fY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzaXRlLWxpc3RcIj5cbiAgICAgICAgICAgICAgICAgICAge3ZpcnR1YWxTY3JvbGx9XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbiBjbGFzcz1cInNpdGUtbGlzdC1ncm91cF9fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICBUeXBlIGluIHRoZSBkb21haW4gbmFtZSBhbmQgcHJlc3MgRW50ZXJcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge0NsZWFyU2l0ZUxpc3R9IGZyb20gJy4vY2xlYXItc2l0ZS1saXN0JztcbmltcG9ydCB7U2l0ZUxpc3R9IGZyb20gJy4vc2l0ZS1saXN0JztcblxuZXhwb3J0IGZ1bmN0aW9uIFNpdGVMaXN0VGFiKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCB7c2V0dGluZ3N9ID0gcHJvcHMuZGF0YTtcbiAgICBjb25zdCB7ZW5hYmxlZEJ5RGVmYXVsdH0gPSBzZXR0aW5ncztcblxuICAgIGZ1bmN0aW9uIG9uU2l0ZUxpc3RDaGFuZ2Uoc2l0ZXM6IHN0cmluZ1tdKSB7XG4gICAgICAgIGNvbnN0IGNoYW5nZXMgPSBlbmFibGVkQnlEZWZhdWx0XG4gICAgICAgICAgICA/IHtkaXNhYmxlZEZvcjogc2l0ZXN9XG4gICAgICAgICAgICA6IHtlbmFibGVkRm9yOiBzaXRlc307XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3MoY2hhbmdlcyk7XG4gICAgfVxuXG4gICAgY29uc3QgbGFiZWwgPSBlbmFibGVkQnlEZWZhdWx0ID9cbiAgICAgICAgJ0Rpc2FibGUgb24gdGhlc2Ugd2Vic2l0ZXMnIDpcbiAgICAgICAgJ0VuYWJsZSBvbiB0aGVzZSB3ZWJzaXRlcyc7XG5cbiAgICBjb25zdCBzaXRlcyA9IGVuYWJsZWRCeURlZmF1bHRcbiAgICAgICAgPyBzZXR0aW5ncy5kaXNhYmxlZEZvclxuICAgICAgICA6IHNldHRpbmdzLmVuYWJsZWRGb3I7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWIgc2l0ZS1saXN0LXRhYlwiPlxuICAgICAgICA8bGFiZWwgY2xhc3M9XCJzaXRlLWxpc3QtdGFiX19sYWJlbFwiPntsYWJlbH08L2xhYmVsPlxuICAgICAgICA8U2l0ZUxpc3RcbiAgICAgICAgICAgIHNpdGVMaXN0PXtzaXRlc31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvblNpdGVMaXN0Q2hhbmdlfVxuICAgICAgICAvPlxuICAgICAgICA8Q2xlYXJTaXRlTGlzdCB7Li4ucHJvcHN9IC8+XG4gICAgPC9kaXY+O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuaW50ZXJmYWNlIFRhYlBhbmVsUHJvcHMge1xuICAgIGFjdGl2ZVRhYklkOiBzdHJpbmc7XG4gICAgaXNWZXJ0aWNhbD86IGJvb2xlYW47XG4gICAgb25UYWJDaGFuZ2U6ICh0YWJJZDogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgVGFiUHJvcHMge1xuICAgIGlkOiBzdHJpbmc7XG4gICAgbGFiZWw6IHN0cmluZztcbiAgICBpc0FjdGl2ZT86IGJvb2xlYW47XG4gICAgaWNvbj86IE1hbGV2aWMuQ2hpbGQ7XG4gICAgaWNvbkNsYXNzPzogc3RyaW5nO1xuICAgIG9uQ2xpY2s/OiAoKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiBUYWJQYW5lbChwcm9wczogVGFiUGFuZWxQcm9wcywgLi4uY2hpbGRyZW46IEFycmF5PE1hbGV2aWMuQ29tcG9uZW50U3BlYzxUYWJQcm9wcz4+KSB7XG4gICAgY29uc3Qge2FjdGl2ZVRhYklkfSA9IHByb3BzO1xuXG4gICAgZnVuY3Rpb24gY3JlYXRlVGFiQnV0dG9uKHRhYlNwZWM6IE1hbGV2aWMuQ29tcG9uZW50U3BlYzxUYWJQcm9wcz4pIHtcbiAgICAgICAgY29uc3Qge2lkLCBsYWJlbCwgaWNvbiwgaWNvbkNsYXNzID0gJyd9ID0gdGFiU3BlYy5wcm9wcztcblxuICAgICAgICBmdW5jdGlvbiBvbkNsaWNrKCkge1xuICAgICAgICAgICAgcHJvcHMub25UYWJDaGFuZ2UoaWQpO1xuICAgICAgICB9XG5cbiAgICAgICAgcmV0dXJuIDxCdXR0b25cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ3NldHRpbmdzLXRhYi1wYW5lbF9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b24tLWFjdGl2ZSc6IGFjdGl2ZVRhYklkID09PSBpZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmNsaWNrPXt0YWJTcGVjLnByb3BzLm9uQ2xpY2sgPz8gb25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b25fX2ljb24nOiB0cnVlLFxuICAgICAgICAgICAgICAgIFtpY29uQ2xhc3NdOiBCb29sZWFuKGljb25DbGFzcyksXG4gICAgICAgICAgICB9fT5cbiAgICAgICAgICAgICAgICB7aWNvbn1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIHtsYWJlbH1cbiAgICAgICAgPC9CdXR0b24+O1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9e3snc2V0dGluZ3MtdGFiLXBhbmVsJzogdHJ1ZSwgJ3NldHRpbmdzLXRhYi1wYW5lbC0tdmVydGljYWwnOiBwcm9wcy5pc1ZlcnRpY2FsfX0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b25zXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVuLm1hcChjcmVhdGVUYWJCdXR0b24pfVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiLXBhbmVsX190YWJzXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVuLm1hcCgoY2hpbGQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3Qge2lkfSA9IGNoaWxkLnByb3BzO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzcGVjOiBNYWxldmljLkNvbXBvbmVudFNwZWM8VGFiUHJvcHM+ID0ge1xuICAgICAgICAgICAgICAgICAgICAgICAgLi4uY2hpbGQsXG4gICAgICAgICAgICAgICAgICAgICAgICBwcm9wczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC4uLmNoaWxkLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlzQWN0aXZlOiBpZCA9PT0gYWN0aXZlVGFiSWQsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gc3BlYztcbiAgICAgICAgICAgICAgICB9KX1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBUYWIocHJvcHM6IFRhYlByb3BzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdlxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX190YWInOiB0cnVlLFxuICAgICAgICAgICAgICAgICdzZXR0aW5ncy10YWItcGFuZWxfX3RhYi0tYWN0aXZlJzogcHJvcHMuaXNBY3RpdmUsXG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICB7cHJvcHMuaXNBY3RpdmUgPyBjaGlsZHJlbiA6IG51bGx9XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oVGFiUGFuZWwsIHtUYWJ9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtPdmVybGF5fSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge0FkdmFuY2VkSWNvbiwgSGVscEljb24sIEtleWJvYXJkSWNvbiwgS2V5SWNvbiwgTGlzdEljb24sIFNldHRpbmdzSWNvbiwgV2F0Y2hJY29ufSBmcm9tICcuLi8uLi9pY29ucyc7XG5pbXBvcnQge0Fib3V0VGFifSBmcm9tICcuLi9hYm91dC9hYm91dC10YWInO1xuaW1wb3J0IHtBY3RpdmF0aW9uVGFifSBmcm9tICcuLi9hY3RpdmF0aW9uL2FjdGl2YXRpb24tdGFiJztcbmltcG9ydCB7QWR2YW5jZWRUYWJ9IGZyb20gJy4uL2FkdmFuY2VkL2FkdmFuY2VkLXRhYic7XG5pbXBvcnQge0F1dG9tYXRpb25UYWJ9IGZyb20gJy4uL2F1dG9tYXRpb24vYXV0b21hdGlvbi10YWInO1xuaW1wb3J0IHtHZW5lcmFsVGFifSBmcm9tICcuLi9nZW5lcmFsL2dlbmVyYWwtdGFiJztcbmltcG9ydCB7SG90a2V5c1RhYn0gZnJvbSAnLi4vaG90a2V5cy9ob3RrZXlzLXRhYic7XG5pbXBvcnQge1NpdGVMaXN0VGFifSBmcm9tICcuLi9zaXRlLWxpc3Qvc2l0ZS1saXN0LXRhYic7XG5pbXBvcnQgVGFiUGFuZWwgZnJvbSAnLi4vdGFiLXBhbmVsL3RhYi1wYW5lbCc7XG5cbnR5cGUgQm9keVByb3BzID0gVmlld1Byb3BzO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCb2R5KHByb3BzOiBCb2R5UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlID0gY29udGV4dC5nZXRTdG9yZSh7YWN0aXZlVGFiSWQ6ICdnZW5lcmFsJ30pO1xuXG4gICAgZnVuY3Rpb24gb25TZXR0aW5nc1RhYkNoYW5nZSh0YWJJZDogc3RyaW5nKSB7XG4gICAgICAgIHN0b3JlLmFjdGl2ZVRhYklkID0gdGFiSWQ7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3QgYXV0b0ljb24gPSA8V2F0Y2hJY29uIGhvdXJzPXtub3cuZ2V0SG91cnMoKX0gbWludXRlcz17bm93LmdldE1pbnV0ZXMoKX0gY29sb3I9XCJjdXJyZW50Q29sb3JcIiAvPjtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxib2R5PlxuICAgICAgICAgICAgPGhlYWRlcj5cbiAgICAgICAgICAgICAgICA8aW1nIGlkPVwibG9nb1wiIHNyYz1cIi4uL2Fzc2V0cy9pbWFnZXMvZGFya3JlYWRlci10eXBlLnN2Z1wiIGFsdD1cIkRhcmt5eVwiIC8+XG4gICAgICAgICAgICAgICAgPGgxIGlkPVwidGl0bGVcIj5TZXR0aW5nczwvaDE+XG4gICAgICAgICAgICA8L2hlYWRlcj5cbiAgICAgICAgICAgIDxUYWJQYW5lbCBhY3RpdmVUYWJJZD17c3RvcmUuYWN0aXZlVGFiSWR9IG9uVGFiQ2hhbmdlPXtvblNldHRpbmdzVGFiQ2hhbmdlfT5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiZ2VuZXJhbFwiIGxhYmVsPVwiR2VuZXJhbFwiIGljb249ezxTZXR0aW5nc0ljb24gLz59IGljb25DbGFzcz1cInNldHRpbmdzLWljb24tZ2VuZXJhbFwiPlxuICAgICAgICAgICAgICAgICAgICA8R2VuZXJhbFRhYiB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICAgICAgPC9UYWJQYW5lbC5UYWI+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cInNpdGUtbGlzdFwiIGxhYmVsPVwiU2l0ZSBMaXN0XCIgaWNvbj17PExpc3RJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWxpc3RcIj5cbiAgICAgICAgICAgICAgICAgICAgPFNpdGVMaXN0VGFiIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiYXV0b21hdGlvblwiIGxhYmVsPVwiQXV0b21hdGlvblwiIGljb249e2F1dG9JY29ufSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWF1dG9cIj5cbiAgICAgICAgICAgICAgICAgICAgPEF1dG9tYXRpb25UYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJob3RrZXlzXCIgbGFiZWw9XCJIb3RrZXlzXCIgaWNvbj17PEtleWJvYXJkSWNvbiAvPn0gaWNvbkNsYXNzPVwic2V0dGluZ3MtaWNvbi1ob3RrZXlzXCI+XG4gICAgICAgICAgICAgICAgICAgIDxIb3RrZXlzVGFiIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiYWN0aXZhdGlvblwiIGxhYmVsPVwiQWN0aXZhdGlvblwiIGljb249ezxLZXlJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWFjdGl2YXRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAgPEFjdGl2YXRpb25UYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJhZHZhbmNlZFwiIGxhYmVsPVwiQWR2YW5jZWRcIiBpY29uPXs8QWR2YW5jZWRJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWFkdmFuY2VkXCI+XG4gICAgICAgICAgICAgICAgICAgIDxBZHZhbmNlZFRhYiB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICAgICAgPC9UYWJQYW5lbC5UYWI+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cImFib3V0XCIgbGFiZWw9XCJBYm91dFwiIGljb249ezxIZWxwSWNvbiAvPn0gaWNvbkNsYXNzPVwic2V0dGluZ3MtaWNvbi1hYm91dFwiPlxuICAgICAgICAgICAgICAgICAgICA8QWJvdXRUYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgPC9UYWJQYW5lbD5cbiAgICAgICAgICAgIDxPdmVybGF5IC8+XG4gICAgICAgIDwvYm9keT5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7c3luY30gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRGVidWdNZXNzYWdlQkd0b0NTLCBEZWJ1Z01lc3NhZ2VCR3RvVUl9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7RGVidWdNZXNzYWdlVHlwZUJHdG9VSX0gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveCwgaXNNb2JpbGV9IGZyb20gJy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCBDb25uZWN0b3IgZnJvbSAnLi4vY29ubmVjdC9jb25uZWN0b3InO1xuXG5pbXBvcnQgQm9keSBmcm9tICcuL2JvZHkvYm9keSc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcblxuZnVuY3Rpb24gcmVuZGVyQm9keShkYXRhOiBFeHRlbnNpb25EYXRhLCBhY3Rpb25zOiBDb25uZWN0b3IpIHtcbiAgICBzeW5jKGRvY3VtZW50LmJvZHksIDxCb2R5IGRhdGE9e2RhdGF9IGFjdGlvbnM9e2FjdGlvbnN9IC8+KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgY29ubmVjdG9yID0gbmV3IENvbm5lY3RvcigpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd1bmxvYWQnLCAoKSA9PiBjb25uZWN0b3IuZGlzY29ubmVjdCgpLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IGNvbm5lY3Rvci5nZXREYXRhKCk7XG4gICAgcmVuZGVyQm9keShkYXRhLCBjb25uZWN0b3IpO1xuICAgIGNvbm5lY3Rvci5zdWJzY3JpYmVUb0NoYW5nZXMoYXN5bmMgKG5ld0RhdGEpID0+IHtcbiAgICAgICAgcmVuZGVyQm9keShuZXdEYXRhLCBjb25uZWN0b3IpO1xuICAgIH0pO1xufVxuXG5kb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LnRvZ2dsZSgnbW9iaWxlJywgaXNNb2JpbGUpO1xuZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsYXNzTGlzdC50b2dnbGUoJ2ZpcmVmb3gnLCBpc0ZpcmVmb3gpO1xuXG5zdGFydCgpO1xuXG5kZWNsYXJlIGNvbnN0IF9fREVCVUdfXzogYm9vbGVhbjtcbmlmIChfX0RFQlVHX18pIHtcbiAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKHt0eXBlfTogRGVidWdNZXNzYWdlQkd0b0NTIHwgRGVidWdNZXNzYWdlQkd0b1VJKSA9PiB7XG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLkNTU19VUERBVEUpIHtcbiAgICAgICAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2xpbmtbcmVsPVwic3R5bGVzaGVldFwiXScpLmZvckVhY2goKGxpbms6IEhUTUxMaW5rRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IHVybCA9IGxpbmsuaHJlZjtcbiAgICAgICAgICAgICAgICBsaW5rLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICBjb25zdCBuZXdMaW5rID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGluaycpO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsucmVsID0gJ3N0eWxlc2hlZXQnO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsuaHJlZiA9IHVybC5yZXBsYWNlKC9cXD8uKiQvLCBgP25vY2FjaGU9JHtEYXRlLm5vdygpfWApO1xuICAgICAgICAgICAgICAgIGxpbmsucGFyZW50RWxlbWVudCEuaW5zZXJ0QmVmb3JlKG5ld0xpbmssIGxpbmspO1xuICAgICAgICAgICAgICAgIGxpbmsucmVtb3ZlKCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLlVQREFURSkge1xuICAgICAgICAgICAgbG9jYXRpb24ucmVsb2FkKCk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAvLyBTZWUgZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpIGZvciBleHBsYW5hdGlvbiBvZiB3aGF0IGl0IGlzXG4gICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlLCBfLCBzZW5kUmVzcG9uc2UpID0+IHtcbiAgICAgICAgaWYgKG1lc3NhZ2UgPT09ICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BpbmcnKSB7XG4gICAgICAgICAgICBzZW5kUmVzcG9uc2UoJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZycpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG4iXSwibmFtZXMiOlsibSIsImNsYXNzZXMiLCJyZW5kZXIiLCJDb250cm9sR3JvdXAiLCJnZXRDb250ZXh0IiwiT3ZlcmxheSIsIlJlc2V0QnV0dG9uIiwiTmF2QnV0dG9uIiwiU2hvcnRjdXQiLCJUYWJQYW5lbCJdLCJtYXBwaW5ncyI6Ijs7O0lBQUE7SUFDQSxTQUFTQSxHQUFDLENBQUMsY0FBYyxFQUFFLEtBQUssRUFBRSxHQUFHLFFBQVEsRUFBRTtJQUMvQyxJQUFJLEtBQUssR0FBRyxLQUFLLElBQUksRUFBRTtJQUN2QixJQUFJLElBQUksT0FBTyxjQUFjLEtBQUssUUFBUSxFQUFFO0lBQzVDLFFBQVEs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
