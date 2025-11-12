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
    platform.startsWith('win');
    platform.startsWith('mac');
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
    (() => {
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

    var ThemeEngine;
    (function (ThemeEngine) {
        ThemeEngine["cssFilter"] = "cssFilter";
        ThemeEngine["svgFilter"] = "svgFilter";
        ThemeEngine["staticTheme"] = "staticTheme";
        ThemeEngine["dynamicTheme"] = "dynamicTheme";
    })(ThemeEngine || (ThemeEngine = {}));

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
    Object.assign(ControlGroup, { Control, Description });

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

    function parseArray(text) {
        return text.replace(/\r/g, '')
            .split('\n')
            .map((s) => s.trim())
            .filter((s) => s);
    }
    function formatArray(arr) {
        return arr.concat('').join('\n');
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

    function TabPanel(props, ...children) {
        const { activeTabId } = props;
        function createTabButton(tabSpec) {
            var _a;
            const { id, label, icon, iconClass = '' } = tabSpec.props;
            function onClick() {
                props.onTabChange(id);
            }
            return m$1(Button, { class: {
                    'settings-tab-panel__button': true,
                    'settings-tab-panel__button--active': activeTabId === id,
                }, onclick: (_a = tabSpec.props.onClick) !== null && _a !== void 0 ? _a : onClick },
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

    function ConfigEditor(props) {
        const context = getComponentContext();
        const store = context.getStore({
            dialogMessage: '',
            dialogAction: null,
            errorText: '',
        });
        let textNode;
        function onTextRender(node) {
            textNode = node;
            if (!store.errorText) {
                textNode.value = props.text;
            }
            node.addEventListener('keydown', ({ key, preventDefault }) => {
                if (key === 'Tab') {
                    preventDefault();
                    const indent = ' '.repeat(4);
                    {
                        // https://bugzilla.mozilla.org/show_bug.cgi?id=1220696
                        const start = node.selectionStart;
                        const end = node.selectionEnd;
                        const before = node.value.substring(0, start);
                        const after = node.value.substring(end);
                        node.focus();
                        node.value = `${before}${indent}${after}`;
                        const cursorPos = start + indent.length;
                        node.setSelectionRange(cursorPos, cursorPos);
                    }
                }
            });
        }
        async function apply() {
            const text = textNode.value;
            try {
                await props.apply(text);
                store.errorText = '';
            }
            catch (err) {
                store.errorText = String(err);
            }
            context.refresh();
        }
        function showDialog(message, action) {
            store.dialogMessage = message;
            store.dialogAction = action;
            context.refresh();
        }
        function reset() {
            store.dialogMessage = '';
            store.dialogAction = null;
            store.errorText = '';
            props.reset();
            context.refresh();
        }
        function showResetDialog() {
            showDialog('Are you sure you want to remove the current changes? You cannot restore them later.', reset);
        }
        function showDeleteDialog() {
            showDialog('Are you sure you want to delete the fix?', props.delete);
        }
        function hideDialog() {
            store.dialogMessage = '';
            store.dialogAction = null;
            context.refresh();
        }
        const dialog = store.dialogMessage && store.dialogAction ? (m$1(MessageBox, { caption: store.dialogMessage, onOK: store.dialogAction, onCancel: hideDialog })) : null;
        return (m$1("div", { class: "config-editor" },
            props.header ? m$1("h3", { class: "sub-title" }, props.header) : null,
            m$1("textarea", { class: "editor", onrender: onTextRender, spellcheck: "false", autocorrect: "off", autocomplete: "off", autocapitalize: "off" }),
            m$1("label", { class: "error-text" }, store.errorText),
            m$1("div", { class: "buttons" },
                props.delete ? m$1(Button, { onclick: showDeleteDialog }, "Delete") : null,
                props.reset ? m$1(Button, { onclick: showResetDialog }, "Reset changes") : null,
                props.apply ? m$1(Button, { onclick: apply }, "Apply") : null),
            m$1("p", { class: "description" }, "Use this tool to configure site-specific fixes and customizations."),
            dialog));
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

    function DynamicPerSiteEditor(props) {
        const context = getComponentContext();
        const store = context.getStore({
            errorText: '',
            fixes: [],
            fixesLength: 0,
            search: '',
            currentFix: null,
        });
        const fixesText = props.devtools.dynamicFixesText;
        const didFixesChange = store.fixesLength !== fixesText.length;
        if (didFixesChange) {
            store.fixes = parseDynamicThemeFixes(fixesText);
            store.fixesLength = fixesText.length;
        }
        if (store.currentFix && !store.fixes.includes(store.currentFix)) {
            const u1 = store.currentFix.url;
            const sameURLFix = store.fixes.find((f) => {
                const u2 = f.url;
                return u1.length === u2.length && u1.every((u, i) => u === u2[i]);
            });
            if (sameURLFix) {
                store.currentFix = sameURLFix;
            }
            else {
                store.currentFix = null;
            }
        }
        function onSearchInput(e) {
            const element = e.target;
            store.search = element.value;
            store.currentFix = null;
            context.refresh();
        }
        async function apply(text) {
            const [change] = parseDynamicThemeFixes(text);
            const index = store.fixes.indexOf(store.currentFix);
            store.fixes[index] = change;
            store.currentFix = change;
            const config = formatDynamicThemeFixes(store.fixes);
            await props.actions.applyDevDynamicThemeFixes(config);
        }
        function addNewFix() {
            const newFixURL = store.search;
            if (!newFixURL) {
                context.node.querySelector('.js-search').focus();
                return;
            }
            const newFix = {
                url: [newFixURL],
                invert: [],
                css: '',
                ignoreImageAnalysis: [],
                ignoreInlineStyle: [],
                disableStyleSheetsProxy: false,
                disableCustomElementRegistryProxy: false,
            };
            store.fixes.push(newFix);
            store.currentFix = newFix;
            const config = formatDynamicThemeFixes(store.fixes);
            props.actions.applyDevDynamicThemeFixes(config);
        }
        const fixText = store.currentFix ? formatDynamicThemeFixes([store.currentFix]) : '';
        const filteredFixes = store.search ? store.fixes.filter(({ url }) => url.some((u) => u.includes(store.search))) : store.fixes;
        return (m$1("div", { class: "dynamic-per-site" },
            m$1("div", { class: "dynamic-per-site__search-wrapper" },
                m$1(TextBox, { class: "dynamic-per-site__search-input js-search", type: "text", oninput: onSearchInput, placeholder: "Search by URL" })),
            m$1("list", { class: "dynamic-per-site__urls" }, filteredFixes.map((fix) => {
                const text = fix.url.join(' ');
                return m$1("li", null,
                    m$1(Button, { class: {
                            'dynamic-per-site__url': true,
                            'dynamic-per-site__url--active': fix === store.currentFix,
                        }, onclick: () => {
                            store.currentFix = fix === store.currentFix ? null : fix;
                            context.refresh();
                        } }, text));
            })),
            store.currentFix ? (m$1(ConfigEditor, { text: fixText, apply: apply, reset: () => {
                    props.actions.resetDevDynamicThemeFixes();
                }, delete: async () => {
                    const index = store.fixes.indexOf(store.currentFix);
                    store.fixes.splice(index, 1);
                    store.currentFix = null;
                    const config = formatDynamicThemeFixes(store.fixes);
                    await props.actions.applyDevDynamicThemeFixes(config);
                } })) : (m$1("div", { class: "dynamic-per-site__add-fix" },
                m$1(Button, { onclick: addNewFix, class: "dynamic-per-site__add-fix__button" }, "Create new fix"),
                m$1("p", { class: "dynamic-per-site__add-fix__description" },
                    "Search for an ",
                    m$1("strong", null, "existing fix"),
                    " or enter a ",
                    m$1("strong", null, "domain name"),
                    m$1("br", null),
                    "for a new fix and click ",
                    m$1("strong", null, "Create"))))));
    }

    function DynamicModeEditor(props) {
        const context = getComponentContext();
        const store = context.getStore({ activeTabId: 'full-editor' });
        function onTabChange(tabId) {
            store.activeTabId = tabId;
            context.refresh();
        }
        return (m$1("div", { class: "dynamic-mode-editor" },
            m$1(TabPanel$1, { isVertical: true, activeTabId: store.activeTabId, onTabChange: onTabChange },
                m$1(TabPanel$1.Tab, { id: "full-editor", label: "Full Editor" },
                    m$1(ConfigEditor, { text: props.devtools.dynamicFixesText, apply: (text) => props.actions.applyDevDynamicThemeFixes(text), reset: () => props.actions.resetDevDynamicThemeFixes() })),
                m$1(TabPanel$1.Tab, { id: "per-site-editor", label: "Per Site Editor" },
                    m$1(DynamicPerSiteEditor, { ...props })))));
    }

    function Body(props) {
        const { data, actions, devtools } = props;
        const context = getComponentContext();
        const { theme } = getCurrentThemePreset({ data, actions });
        const defaultTabId = {
            [ThemeEngine.dynamicTheme]: 'dynamic-editor',
            [ThemeEngine.staticTheme]: 'static-editor',
            [ThemeEngine.cssFilter]: 'filter-editor',
            [ThemeEngine.svgFilter]: 'filter-editor',
        }[theme.engine];
        const store = context.getStore({ errorText: '', activeTabId: defaultTabId });
        function onTabChange(tabId) {
            store.activeTabId = tabId;
            context.refresh();
        }
        const previewButtonText = data.settings.previewNewDesign ? 'Switch to old design' : 'Enable design prototype';
        data.settings.previewNewestDesign ? 'Switch to old design' : 'Preview new design';
        function toggleDesign() {
            actions.changeSettings({ previewNewDesign: !data.settings.previewNewDesign, previewNewestDesign: false });
        }
        return (m$1("body", null,
            m$1("header", null,
                m$1("img", { id: "logo", src: "../assets/images/darkreader-type.svg", alt: "Darkyy" }),
                m$1("h1", { id: "title" }, "Developer Tools")),
            m$1(TabPanel$1, { activeTabId: store.activeTabId, onTabChange: onTabChange },
                m$1(TabPanel$1.Tab, { id: "dynamic-editor", label: "Dynamic Theme Editor" },
                    m$1(DynamicModeEditor, { ...props })),
                m$1(TabPanel$1.Tab, { id: "static-editor", label: "Static Theme Editor" },
                    m$1(ConfigEditor, { header: "Static Theme Editor", text: devtools.staticThemesText, apply: (text) => actions.applyDevStaticThemes(text), reset: () => actions.resetDevStaticThemes() })),
                m$1(TabPanel$1.Tab, { id: "filter-editor", label: "Inversion Fix Editor" },
                    m$1(ConfigEditor, { header: "Inversion Fix Editor", text: devtools.filterFixesText, apply: (text) => actions.applyDevInversionFixes(text), reset: () => actions.resetDevInversionFixes() })),
                m$1(TabPanel$1.Tab, { id: "advanced", label: "Advanced" },
                    m$1("div", { class: "buttons" },
                        isMobile || (false) ? null : m$1(Button, { class: "preview-design-button", onclick: toggleDesign }, previewButtonText),
                        null))),
            m$1(Overlay$1, null)));
    }

    function renderBody(data, devToolsData, actions) {
        sync(document.body, m$1(Body, { data: data, devtools: devToolsData, actions: actions }));
    }
    async function start() {
        const connector = new Connector();
        window.addEventListener('unload', () => connector.disconnect(), { passive: true });
        let [data, devToolsData] = await Promise.all([
            connector.getData(),
            connector.getDevToolsData(),
        ]);
        renderBody(data, devToolsData, connector);
        connector.subscribeToChanges(async (data_) => {
            data = data_;
            devToolsData = await connector.getDevToolsData();
            renderBody(data, devToolsData, connector);
        });
    }
    start();

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3RoZW1lLWVuZ2luZXMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvdXRpbHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdXRpbHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvYnV0dG9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb250cm9sLWdyb3VwL2NvbnRyb2wtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgtZXZhbC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9tZWRpYS1xdWVyeS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90ZXh0LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2NvbG9yLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHRib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2hzYi1waWNrZXIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbG9yLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvb3ZlcmxheS9pbmRleC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9tZXNzYWdlLWJveC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy90YWItcGFuZWwvdGFiLXBhbmVsLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jYWNoZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy91cmwudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvcG9wdXAvdGhlbWUvdXRpbHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvZGV2dG9vbHMvY29tcG9uZW50cy9jb25maWctZWRpdG9yLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jc3MtdGV4dC9jc3MtdGV4dC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jc3MtdGV4dC9wYXJzZS1jc3MudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvY3NzLXRleHQvZm9ybWF0LWNzcy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9hcnJheS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3V0aWxzL2Zvcm1hdC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy9nZW5lcmF0b3JzL3V0aWxzL3BhcnNlLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL2dlbmVyYXRvcnMvZHluYW1pYy10aGVtZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9kZXZ0b29scy9jb21wb25lbnRzL2R5bmFtaWMtcGVyLXNpdGUudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2RldnRvb2xzL2NvbXBvbmVudHMvZHluYW1pYy1tb2RlLWVkaXRvci50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvZGV2dG9vbHMvY29tcG9uZW50cy9ib2R5LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9kZXZ0b29scy9pbmRleC50c3giXSwic291cmNlc0NvbnRlbnQiOlsiLyogbWFsZXZpY0AwLjIwLjIgLSBBdWcgMTAsIDIwMjQgKi9cbmZ1bmN0aW9uIG0odGFnT3JDb21wb25lbnQsIHByb3BzLCAuLi5jaGlsZHJlbikge1xuICAgIHByb3BzID0gcHJvcHMgfHwge307XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgY29uc3QgdGFnID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IHRhZywgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29uc3QgY29tcG9uZW50ID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IGNvbXBvbmVudCwgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5zdXBwb3J0ZWQgc3BlYyB0eXBlJyk7XG59XG5cbmV4cG9ydCB7IG0gfTtcbiIsIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5mdW5jdGlvbiBjcmVhdGVQbHVnaW5zU3RvcmUoKSB7XG4gICAgY29uc3QgcGx1Z2lucyA9IFtdO1xuICAgIHJldHVybiB7XG4gICAgICAgIGFkZChwbHVnaW4pIHtcbiAgICAgICAgICAgIHBsdWdpbnMucHVzaChwbHVnaW4pO1xuICAgICAgICAgICAgcmV0dXJuIHRoaXM7XG4gICAgICAgIH0sXG4gICAgICAgIGFwcGx5KHByb3BzKSB7XG4gICAgICAgICAgICBsZXQgcmVzdWx0O1xuICAgICAgICAgICAgbGV0IHBsdWdpbjtcbiAgICAgICAgICAgIGNvbnN0IHVzZWRQbHVnaW5zID0gbmV3IFNldCgpO1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBwbHVnaW4gPSBwbHVnaW5zW2ldO1xuICAgICAgICAgICAgICAgIGlmICh1c2VkUGx1Z2lucy5oYXMocGx1Z2luKSkge1xuICAgICAgICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gcGx1Z2luKHByb3BzKTtcbiAgICAgICAgICAgICAgICBpZiAocmVzdWx0ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgdXNlZFBsdWdpbnMuYWRkKHBsdWdpbik7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfSxcbiAgICAgICAgZGVsZXRlKHBsdWdpbikge1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBpZiAocGx1Z2luc1tpXSA9PT0gcGx1Z2luKSB7XG4gICAgICAgICAgICAgICAgICAgIHBsdWdpbnMuc3BsaWNlKGksIDEpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gdGhpcztcbiAgICAgICAgfSxcbiAgICAgICAgZW1wdHkoKSB7XG4gICAgICAgICAgICByZXR1cm4gcGx1Z2lucy5sZW5ndGggPT09IDA7XG4gICAgICAgIH0sXG4gICAgfTtcbn1cbmZ1bmN0aW9uIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCBpdGVyYXRvcikge1xuICAgIHBhaXJzXG4gICAgICAgIC5maWx0ZXIoKFtrZXldKSA9PiB0eXBlW2tleV0pXG4gICAgICAgIC5mb3JFYWNoKChba2V5LCBwbHVnaW5zXSkgPT4ge1xuICAgICAgICByZXR1cm4gdHlwZVtrZXldLmZvckVhY2goKHBsdWdpbikgPT4gaXRlcmF0b3IocGx1Z2lucywgcGx1Z2luKSk7XG4gICAgfSk7XG59XG5mdW5jdGlvbiBhZGRDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzKSB7XG4gICAgaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIChwbHVnaW5zLCBwbHVnaW4pID0+IHBsdWdpbnMuYWRkKHBsdWdpbikpO1xufVxuZnVuY3Rpb24gZGVsZXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycykge1xuICAgIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCAocGx1Z2lucywgcGx1Z2luKSA9PiBwbHVnaW5zLmRlbGV0ZShwbHVnaW4pKTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVBsdWdpbnNBUEkoa2V5KSB7XG4gICAgY29uc3QgYXBpID0ge1xuICAgICAgICBhZGQodHlwZSwgcGx1Z2luKSB7XG4gICAgICAgICAgICBpZiAoIXR5cGVba2V5XSkge1xuICAgICAgICAgICAgICAgIHR5cGVba2V5XSA9IFtdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdHlwZVtrZXldLnB1c2gocGx1Z2luKTtcbiAgICAgICAgICAgIHJldHVybiBhcGk7XG4gICAgICAgIH0sXG4gICAgfTtcbiAgICByZXR1cm4gYXBpO1xufVxuXG5jb25zdCBYSFRNTF9OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sJztcbmNvbnN0IFNWR19OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc7XG5cbmNvbnN0IFBMVUdJTlNfQ1JFQVRFX0VMRU1FTlQgPSBTeW1ib2woKTtcbmNvbnN0IHBsdWdpbnNDcmVhdGVFbGVtZW50ID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBjcmVhdGVFbGVtZW50KHNwZWMsIHBhcmVudCkge1xuICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNDcmVhdGVFbGVtZW50LmFwcGx5KHsgc3BlYywgcGFyZW50IH0pO1xuICAgIGlmIChyZXN1bHQpIHtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gc3BlYy50eXBlO1xuICAgIGlmICh0YWcgPT09ICdzdmcnKSB7XG4gICAgICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHX05TLCAnc3ZnJyk7XG4gICAgfVxuICAgIGNvbnN0IG5hbWVzcGFjZSA9IHBhcmVudC5uYW1lc3BhY2VVUkk7XG4gICAgaWYgKG5hbWVzcGFjZSA9PT0gWEhUTUxfTlMgfHwgbmFtZXNwYWNlID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQodGFnKTtcbiAgICB9XG4gICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhuYW1lc3BhY2UsIHRhZyk7XG59XG5cbmZ1bmN0aW9uIGNsYXNzZXMoLi4uYXJncykge1xuICAgIGNvbnN0IGNsYXNzZXMgPSBbXTtcbiAgICBjb25zdCBwcm9jZXNzID0gKGMpID0+IHtcbiAgICAgICAgaWYgKCFjKVxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICBpZiAodHlwZW9mIGMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goYyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoQXJyYXkuaXNBcnJheShjKSkge1xuICAgICAgICAgICAgYy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHR5cGVvZiBjID09PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKC4uLk9iamVjdC5rZXlzKGMpLmZpbHRlcigoa2V5KSA9PiBCb29sZWFuKGNba2V5XSkpKTtcbiAgICAgICAgfVxuICAgIH07XG4gICAgYXJncy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgIHJldHVybiBjbGFzc2VzLmpvaW4oJyAnKTtcbn1cbmZ1bmN0aW9uIHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSB7XG4gICAgaWYgKCR2YWx1ZSAhPSBudWxsICYmICR2YWx1ZSAhPT0gJycpIHtcbiAgICAgICAgbGV0IHZhbHVlID0gU3RyaW5nKCR2YWx1ZSk7XG4gICAgICAgIGxldCBpbXBvcnRhbnQgPSAnJztcbiAgICAgICAgaWYgKHZhbHVlLmVuZHNXaXRoKCchaW1wb3J0YW50JykpIHtcbiAgICAgICAgICAgIHZhbHVlID0gdmFsdWUuc3Vic3RyaW5nKDAsIHZhbHVlLmxlbmd0aCAtIDEwKTtcbiAgICAgICAgICAgIGltcG9ydGFudCA9ICdpbXBvcnRhbnQnO1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQuc3R5bGUuc2V0UHJvcGVydHkocHJvcCwgdmFsdWUsIGltcG9ydGFudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBlbGVtZW50LnN0eWxlLnJlbW92ZVByb3BlcnR5KHByb3ApO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gaXNPYmplY3QodmFsdWUpIHtcbiAgICByZXR1cm4gdmFsdWUgIT0gbnVsbCAmJiB0eXBlb2YgdmFsdWUgPT09ICdvYmplY3QnO1xufVxuXG5jb25zdCBldmVudExpc3RlbmVycyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiBhZGRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGxldCBsaXN0ZW5lcnM7XG4gICAgaWYgKGV2ZW50TGlzdGVuZXJzLmhhcyhlbGVtZW50KSkge1xuICAgICAgICBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBsaXN0ZW5lcnMgPSBuZXcgTWFwKCk7XG4gICAgICAgIGV2ZW50TGlzdGVuZXJzLnNldChlbGVtZW50LCBsaXN0ZW5lcnMpO1xuICAgIH1cbiAgICBpZiAobGlzdGVuZXJzLmdldChldmVudCkgIT09IGxpc3RlbmVyKSB7XG4gICAgICAgIGlmIChsaXN0ZW5lcnMuaGFzKGV2ZW50KSkge1xuICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxlbWVudC5hZGRFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgICAgIGxpc3RlbmVycy5zZXQoZXZlbnQsIGxpc3RlbmVyKTtcbiAgICB9XG59XG5mdW5jdGlvbiByZW1vdmVFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50KSB7XG4gICAgaWYgKCFldmVudExpc3RlbmVycy5oYXMoZWxlbWVudCkpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgbGlzdGVuZXJzLmRlbGV0ZShldmVudCk7XG59XG5cbmZ1bmN0aW9uIHNldENsYXNzT2JqZWN0KGVsZW1lbnQsIGNsYXNzT2JqKSB7XG4gICAgY29uc3QgY2xzID0gQXJyYXkuaXNBcnJheShjbGFzc09iailcbiAgICAgICAgPyBjbGFzc2VzKC4uLmNsYXNzT2JqKVxuICAgICAgICA6IGNsYXNzZXMoY2xhc3NPYmopO1xuICAgIGlmIChjbHMpIHtcbiAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgY2xzKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdjbGFzcycpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIG1lcmdlVmFsdWVzKG9iaiwgb2xkKSB7XG4gICAgY29uc3QgdmFsdWVzID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG5ld1Byb3BzID0gbmV3IFNldChPYmplY3Qua2V5cyhvYmopKTtcbiAgICBjb25zdCBvbGRQcm9wcyA9IE9iamVjdC5rZXlzKG9sZCk7XG4gICAgb2xkUHJvcHNcbiAgICAgICAgLmZpbHRlcigocHJvcCkgPT4gIW5ld1Byb3BzLmhhcyhwcm9wKSlcbiAgICAgICAgLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgbnVsbCkpO1xuICAgIG5ld1Byb3BzLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgb2JqW3Byb3BdKSk7XG4gICAgcmV0dXJuIHZhbHVlcztcbn1cbmZ1bmN0aW9uIHNldFN0eWxlT2JqZWN0KGVsZW1lbnQsIHN0eWxlT2JqLCBwcmV2KSB7XG4gICAgbGV0IHByZXZPYmo7XG4gICAgaWYgKGlzT2JqZWN0KHByZXYpKSB7XG4gICAgICAgIHByZXZPYmogPSBwcmV2O1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcHJldk9iaiA9IHt9O1xuICAgICAgICBlbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgnc3R5bGUnKTtcbiAgICB9XG4gICAgY29uc3QgZGVjbGFyYXRpb25zID0gbWVyZ2VWYWx1ZXMoc3R5bGVPYmosIHByZXZPYmopO1xuICAgIGRlY2xhcmF0aW9ucy5mb3JFYWNoKCgkdmFsdWUsIHByb3ApID0+IHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSk7XG59XG5mdW5jdGlvbiBzZXRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGlmICh0eXBlb2YgbGlzdGVuZXIgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgYWRkRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgbGlzdGVuZXIpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcmVtb3ZlRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCk7XG4gICAgfVxufVxuY29uc3Qgc3BlY2lhbEF0dHJzID0gbmV3IFNldChbXG4gICAgJ2tleScsXG4gICAgJ29uY3JlYXRlJyxcbiAgICAnb251cGRhdGUnLFxuICAgICdvbnJlbmRlcicsXG4gICAgJ29ucmVtb3ZlJyxcbl0pO1xuY29uc3QgUExVR0lOU19TRVRfQVRUUklCVVRFID0gU3ltYm9sKCk7XG5jb25zdCBwbHVnaW5zU2V0QXR0cmlidXRlID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBnZXRQcm9wZXJ0eVZhbHVlKG9iaiwgcHJvcCkge1xuICAgIHJldHVybiBvYmogJiYgb2JqLmhhc093blByb3BlcnR5KHByb3ApID8gb2JqW3Byb3BdIDogbnVsbDtcbn1cbmZ1bmN0aW9uIHN5bmNBdHRycyhlbGVtZW50LCBhdHRycywgcHJldikge1xuICAgIGNvbnN0IHZhbHVlcyA9IG1lcmdlVmFsdWVzKGF0dHJzLCBwcmV2IHx8IHt9KTtcbiAgICB2YWx1ZXMuZm9yRWFjaCgodmFsdWUsIGF0dHIpID0+IHtcbiAgICAgICAgaWYgKCFwbHVnaW5zU2V0QXR0cmlidXRlLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNTZXRBdHRyaWJ1dGUuYXBwbHkoe1xuICAgICAgICAgICAgICAgIGVsZW1lbnQsXG4gICAgICAgICAgICAgICAgYXR0cixcbiAgICAgICAgICAgICAgICB2YWx1ZSxcbiAgICAgICAgICAgICAgICBnZXQgcHJldigpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGdldFByb3BlcnR5VmFsdWUocHJldiwgYXR0cik7XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgaWYgKHJlc3VsdCAhPSBudWxsKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChhdHRyID09PSAnY2xhc3MnICYmIGlzT2JqZWN0KHZhbHVlKSkge1xuICAgICAgICAgICAgc2V0Q2xhc3NPYmplY3QoZWxlbWVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKGF0dHIgPT09ICdzdHlsZScgJiYgaXNPYmplY3QodmFsdWUpKSB7XG4gICAgICAgICAgICBjb25zdCBwcmV2VmFsdWUgPSBnZXRQcm9wZXJ0eVZhbHVlKHByZXYsIGF0dHIpO1xuICAgICAgICAgICAgc2V0U3R5bGVPYmplY3QoZWxlbWVudCwgdmFsdWUsIHByZXZWYWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoYXR0ci5zdGFydHNXaXRoKCdvbicpKSB7XG4gICAgICAgICAgICBjb25zdCBldmVudCA9IGF0dHIuc3Vic3RyaW5nKDIpO1xuICAgICAgICAgICAgc2V0RXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHNwZWNpYWxBdHRycy5oYXMoYXR0cikpIDtcbiAgICAgICAgZWxzZSBpZiAodmFsdWUgPT0gbnVsbCB8fCB2YWx1ZSA9PT0gZmFsc2UpIHtcbiAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKGF0dHIpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoYXR0ciwgdmFsdWUgPT09IHRydWUgPyAnJyA6IFN0cmluZyh2YWx1ZSkpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG5cbmNsYXNzIExpbmtlZExpc3Qge1xuICAgIGNvbnN0cnVjdG9yKC4uLml0ZW1zKSB7XG4gICAgICAgIHRoaXMubmV4dHMgPSBuZXcgV2Vha01hcCgpO1xuICAgICAgICB0aGlzLnByZXZzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgdGhpcy5maXJzdCA9IG51bGw7XG4gICAgICAgIHRoaXMubGFzdCA9IG51bGw7XG4gICAgICAgIGl0ZW1zLmZvckVhY2goKGl0ZW0pID0+IHRoaXMucHVzaChpdGVtKSk7XG4gICAgfVxuICAgIGVtcHR5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5maXJzdCA9PSBudWxsO1xuICAgIH1cbiAgICBwdXNoKGl0ZW0pIHtcbiAgICAgICAgaWYgKHRoaXMuZW1wdHkoKSkge1xuICAgICAgICAgICAgdGhpcy5maXJzdCA9IGl0ZW07XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5uZXh0cy5zZXQodGhpcy5sYXN0LCBpdGVtKTtcbiAgICAgICAgICAgIHRoaXMucHJldnMuc2V0KGl0ZW0sIHRoaXMubGFzdCk7XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgfVxuICAgIGluc2VydEJlZm9yZShuZXdJdGVtLCByZWZJdGVtKSB7XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLmJlZm9yZShyZWZJdGVtKTtcbiAgICAgICAgdGhpcy5wcmV2cy5zZXQobmV3SXRlbSwgcHJldik7XG4gICAgICAgIHRoaXMubmV4dHMuc2V0KG5ld0l0ZW0sIHJlZkl0ZW0pO1xuICAgICAgICB0aGlzLnByZXZzLnNldChyZWZJdGVtLCBuZXdJdGVtKTtcbiAgICAgICAgcHJldiAmJiB0aGlzLm5leHRzLnNldChwcmV2LCBuZXdJdGVtKTtcbiAgICAgICAgcmVmSXRlbSA9PT0gdGhpcy5maXJzdCAmJiAodGhpcy5maXJzdCA9IG5ld0l0ZW0pO1xuICAgIH1cbiAgICBkZWxldGUoaXRlbSkge1xuICAgICAgICBjb25zdCBwcmV2ID0gdGhpcy5iZWZvcmUoaXRlbSk7XG4gICAgICAgIGNvbnN0IG5leHQgPSB0aGlzLmFmdGVyKGl0ZW0pO1xuICAgICAgICBwcmV2ICYmIHRoaXMubmV4dHMuc2V0KHByZXYsIG5leHQpO1xuICAgICAgICBuZXh0ICYmIHRoaXMucHJldnMuc2V0KG5leHQsIHByZXYpO1xuICAgICAgICBpdGVtID09PSB0aGlzLmZpcnN0ICYmICh0aGlzLmZpcnN0ID0gbmV4dCk7XG4gICAgICAgIGl0ZW0gPT09IHRoaXMubGFzdCAmJiAodGhpcy5sYXN0ID0gcHJldik7XG4gICAgfVxuICAgIGJlZm9yZShpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZXZzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBhZnRlcihpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLm5leHRzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBsb29wKGl0ZXJhdG9yKSB7XG4gICAgICAgIGlmICh0aGlzLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBsZXQgY3VycmVudCA9IHRoaXMuZmlyc3Q7XG4gICAgICAgIGRvIHtcbiAgICAgICAgICAgIGlmIChpdGVyYXRvcihjdXJyZW50KSkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9IHdoaWxlICgoY3VycmVudCA9IHRoaXMuYWZ0ZXIoY3VycmVudCkpKTtcbiAgICB9XG4gICAgY29weSgpIHtcbiAgICAgICAgY29uc3QgbGlzdCA9IG5ldyBMaW5rZWRMaXN0KCk7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgbGlzdC5wdXNoKGl0ZW0pO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIGxpc3Q7XG4gICAgfVxuICAgIGZvckVhY2goaXRlcmF0b3IpIHtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBpdGVyYXRvcihpdGVtKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZpbmQoaXRlcmF0b3IpIHtcbiAgICAgICAgbGV0IHJlc3VsdCA9IG51bGw7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgaWYgKGl0ZXJhdG9yKGl0ZW0pKSB7XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gaXRlbTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIG1hcChpdGVyYXRvcikge1xuICAgICAgICBjb25zdCByZXN1bHRzID0gW107XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgcmVzdWx0cy5wdXNoKGl0ZXJhdG9yKGl0ZW0pKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHRzO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gbWF0Y2hDaGlsZHJlbih2bm9kZSwgb2xkKSB7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW4gPSBvbGQuY2hpbGRyZW4oKTtcbiAgICBjb25zdCBvbGRDaGlsZHJlbkJ5S2V5ID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG9sZENoaWxkcmVuV2l0aG91dEtleSA9IFtdO1xuICAgIG9sZENoaWxkcmVuLmZvckVhY2goKHYpID0+IHtcbiAgICAgICAgY29uc3Qga2V5ID0gdi5rZXkoKTtcbiAgICAgICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgICAgICBvbGRDaGlsZHJlbldpdGhvdXRLZXkucHVzaCh2KTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIG9sZENoaWxkcmVuQnlLZXkuc2V0KGtleSwgdik7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICBjb25zdCBjaGlsZHJlbiA9IHZub2RlLmNoaWxkcmVuKCk7XG4gICAgY29uc3QgbWF0Y2hlcyA9IFtdO1xuICAgIGNvbnN0IHVubWF0Y2hlZCA9IG5ldyBTZXQob2xkQ2hpbGRyZW4pO1xuICAgIGNvbnN0IGtleXMgPSBuZXcgU2V0KCk7XG4gICAgY2hpbGRyZW4uZm9yRWFjaCgodikgPT4ge1xuICAgICAgICBsZXQgbWF0Y2ggPSBudWxsO1xuICAgICAgICBsZXQgZ3Vlc3MgPSBudWxsO1xuICAgICAgICBjb25zdCBrZXkgPSB2LmtleSgpO1xuICAgICAgICBpZiAoa2V5ICE9IG51bGwpIHtcbiAgICAgICAgICAgIGlmIChrZXlzLmhhcyhrZXkpKSB7XG4gICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdEdXBsaWNhdGUga2V5Jyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBrZXlzLmFkZChrZXkpO1xuICAgICAgICAgICAgaWYgKG9sZENoaWxkcmVuQnlLZXkuaGFzKGtleSkpIHtcbiAgICAgICAgICAgICAgICBndWVzcyA9IG9sZENoaWxkcmVuQnlLZXkuZ2V0KGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAob2xkQ2hpbGRyZW5XaXRob3V0S2V5Lmxlbmd0aCA+IDApIHtcbiAgICAgICAgICAgIGd1ZXNzID0gb2xkQ2hpbGRyZW5XaXRob3V0S2V5LnNoaWZ0KCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHYubWF0Y2hlcyhndWVzcykpIHtcbiAgICAgICAgICAgIG1hdGNoID0gZ3Vlc3M7XG4gICAgICAgIH1cbiAgICAgICAgbWF0Y2hlcy5wdXNoKFt2LCBtYXRjaF0pO1xuICAgICAgICBpZiAobWF0Y2gpIHtcbiAgICAgICAgICAgIHVubWF0Y2hlZC5kZWxldGUobWF0Y2gpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIHsgbWF0Y2hlcywgdW5tYXRjaGVkIH07XG59XG5cbmZ1bmN0aW9uIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSkge1xuICAgIGNvbnN0IGRpZE1hdGNoID0gdm5vZGUgJiYgb2xkICYmIHZub2RlLm1hdGNoZXMob2xkKTtcbiAgICBpZiAoZGlkTWF0Y2ggJiYgdm5vZGUucGFyZW50KCkgPT09IG9sZC5wYXJlbnQoKSkge1xuICAgICAgICB2ZG9tLnJlcGxhY2VWTm9kZShvbGQsIHZub2RlKTtcbiAgICB9XG4gICAgZWxzZSBpZiAodm5vZGUpIHtcbiAgICAgICAgdmRvbS5hZGRWTm9kZSh2bm9kZSk7XG4gICAgfVxuICAgIGNvbnN0IGNvbnRleHQgPSB2ZG9tLmdldFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgY29uc3Qgb2xkQ29udGV4dCA9IHZkb20uZ2V0Vk5vZGVDb250ZXh0KG9sZCk7XG4gICAgaWYgKG9sZCAmJiAhZGlkTWF0Y2gpIHtcbiAgICAgICAgb2xkLmRldGFjaChvbGRDb250ZXh0KTtcbiAgICAgICAgb2xkLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZShudWxsLCB2LCB2ZG9tKSk7XG4gICAgICAgIG9sZC5kZXRhY2hlZChvbGRDb250ZXh0KTtcbiAgICB9XG4gICAgaWYgKHZub2RlICYmICFkaWRNYXRjaCkge1xuICAgICAgICB2bm9kZS5hdHRhY2goY29udGV4dCk7XG4gICAgICAgIHZub2RlLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZSh2LCBudWxsLCB2ZG9tKSk7XG4gICAgICAgIHZub2RlLmF0dGFjaGVkKGNvbnRleHQpO1xuICAgIH1cbiAgICBpZiAoZGlkTWF0Y2gpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gdm5vZGUudXBkYXRlKG9sZCwgY29udGV4dCk7XG4gICAgICAgIGlmIChyZXN1bHQgIT09IHZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIGNvbnN0IHsgbWF0Y2hlcywgdW5tYXRjaGVkIH0gPSBtYXRjaENoaWxkcmVuKHZub2RlLCBvbGQpO1xuICAgICAgICAgICAgdW5tYXRjaGVkLmZvckVhY2goKHYpID0+IGV4ZWN1dGUobnVsbCwgdiwgdmRvbSkpO1xuICAgICAgICAgICAgbWF0Y2hlcy5mb3JFYWNoKChbdiwgb10pID0+IGV4ZWN1dGUodiwgbywgdmRvbSkpO1xuICAgICAgICAgICAgdm5vZGUudXBkYXRlZChjb250ZXh0KTtcbiAgICAgICAgfVxuICAgIH1cbn1cblxuZnVuY3Rpb24gbSh0YWdPckNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKSB7XG4gICAgcHJvcHMgPSBwcm9wcyB8fCB7fTtcbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgICBjb25zdCB0YWcgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogdGFnLCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb25zdCBjb21wb25lbnQgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogY29tcG9uZW50LCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbnN1cHBvcnRlZCBzcGVjIHR5cGUnKTtcbn1cbmZ1bmN0aW9uIGlzU3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzT2JqZWN0KHgpICYmIHgudHlwZSAhPSBudWxsICYmIHgubm9kZVR5cGUgPT0gbnVsbDtcbn1cbmZ1bmN0aW9uIGlzTm9kZVNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ3N0cmluZyc7XG59XG5mdW5jdGlvbiBpc0NvbXBvbmVudFNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ2Z1bmN0aW9uJztcbn1cblxuY2xhc3MgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihwYXJlbnQpIHtcbiAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHBhcmVudDtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcGFyZW50KHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZSkge1xuICAgICAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHZub2RlO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0aGlzLnBhcmVudFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkgeyB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZShvbGQsIGNvbnRleHQpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIGRldGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkgeyB9XG59XG5mdW5jdGlvbiBub2RlTWF0Y2hlc1NwZWMobm9kZSwgc3BlYykge1xuICAgIHJldHVybiAobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQgJiZcbiAgICAgICAgKChub2RlLm5hbWVzcGFjZVVSSSA9PT0gWEhUTUxfTlMgJiZcbiAgICAgICAgICAgIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKCkpIHx8XG4gICAgICAgICAgICAobm9kZS5uYW1lc3BhY2VVUkkgIT09IFhIVE1MX05TICYmIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lKSkpO1xufVxuY29uc3QgcmVmaW5lZEVsZW1lbnRzID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIHZkb20pIHtcbiAgICBsZXQgcmVmaW5lZDtcbiAgICBpZiAocmVmaW5lZEVsZW1lbnRzLmhhcyh2ZG9tKSkge1xuICAgICAgICByZWZpbmVkID0gcmVmaW5lZEVsZW1lbnRzLmdldCh2ZG9tKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHJlZmluZWQgPSBuZXcgV2Vha1NldCgpO1xuICAgICAgICByZWZpbmVkRWxlbWVudHMuc2V0KHZkb20sIHJlZmluZWQpO1xuICAgIH1cbiAgICByZWZpbmVkLmFkZChlbGVtZW50KTtcbn1cbmZ1bmN0aW9uIGlzRWxlbWVudFJlZmluZWQoZWxlbWVudCwgdmRvbSkge1xuICAgIHJldHVybiByZWZpbmVkRWxlbWVudHMuaGFzKHZkb20pICYmIHJlZmluZWRFbGVtZW50cy5nZXQodmRvbSkuaGFzKGVsZW1lbnQpO1xufVxuY2xhc3MgRWxlbWVudFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihzcGVjLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5zcGVjID0gc3BlYztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgRWxlbWVudFZOb2RlICYmIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdFbGVtZW50KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gY29udGV4dC5wYXJlbnQ7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gY29udGV4dC5ub2RlO1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgaWYgKG5vZGVNYXRjaGVzU3BlYyhleGlzdGluZywgdGhpcy5zcGVjKSkge1xuICAgICAgICAgICAgZWxlbWVudCA9IGV4aXN0aW5nO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKCFpc0VsZW1lbnRSZWZpbmVkKHBhcmVudCwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKHBhcmVudCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHNpYmxpbmcgPSBjb250ZXh0LnNpYmxpbmc7XG4gICAgICAgICAgICBjb25zdCBndWVzcyA9IHNpYmxpbmdcbiAgICAgICAgICAgICAgICA/IHNpYmxpbmcubmV4dEVsZW1lbnRTaWJsaW5nXG4gICAgICAgICAgICAgICAgOiBwYXJlbnQuZmlyc3RFbGVtZW50Q2hpbGQ7XG4gICAgICAgICAgICBpZiAoZ3Vlc3MgJiYgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykpIHtcbiAgICAgICAgICAgICAgICBpZiAobm9kZU1hdGNoZXNTcGVjKGd1ZXNzLCB0aGlzLnNwZWMpKSB7XG4gICAgICAgICAgICAgICAgICAgIGVsZW1lbnQgPSBndWVzcztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudC5yZW1vdmVDaGlsZChndWVzcyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiBlbGVtZW50O1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmdldEV4aXN0aW5nRWxlbWVudChjb250ZXh0KTtcbiAgICAgICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gZXhpc3Rpbmc7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gY3JlYXRlRWxlbWVudCh0aGlzLnNwZWMsIGNvbnRleHQucGFyZW50KTtcbiAgICAgICAgICAgIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIGNvbnRleHQudmRvbSk7XG4gICAgICAgIH1cbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgbnVsbCk7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCB0aGlzLnNwZWMuY2hpbGRyZW4sIHRoaXMsIGZhbHNlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICBjb25zdCBlbGVtZW50ID0gcHJldkNvbnRleHQubm9kZTtcbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgcHJldi5zcGVjLnByb3BzKTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIHRoaXMuc3BlYy5jaGlsZHJlbiwgdGhpcywgZmFsc2UpO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb25jcmVhdGUsIG9ucmVuZGVyIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbmNyZWF0ZSkge1xuICAgICAgICAgICAgb25jcmVhdGUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAob25yZW5kZXIpIHtcbiAgICAgICAgICAgIG9ucmVuZGVyKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9ucmVtb3ZlIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbnJlbW92ZSkge1xuICAgICAgICAgICAgb25yZW1vdmUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbnVwZGF0ZSwgb25yZW5kZXIgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9udXBkYXRlKSB7XG4gICAgICAgICAgICBvbnVwZGF0ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvbnJlbmRlcikge1xuICAgICAgICAgICAgb25yZW5kZXIoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbmNvbnN0IHN5bWJvbHMgPSB7XG4gICAgQ1JFQVRFRDogU3ltYm9sKCksXG4gICAgUkVNT1ZFRDogU3ltYm9sKCksXG4gICAgVVBEQVRFRDogU3ltYm9sKCksXG4gICAgUkVOREVSRUQ6IFN5bWJvbCgpLFxuICAgIEFDVElWRTogU3ltYm9sKCksXG4gICAgREVGQVVMVFNfQVNTSUdORUQ6IFN5bWJvbCgpLFxufTtcbmNvbnN0IGRvbVBsdWdpbnMgPSBbXG4gICAgW1BMVUdJTlNfQ1JFQVRFX0VMRU1FTlQsIHBsdWdpbnNDcmVhdGVFbGVtZW50XSxcbiAgICBbUExVR0lOU19TRVRfQVRUUklCVVRFLCBwbHVnaW5zU2V0QXR0cmlidXRlXSxcbl07XG5jbGFzcyBDb21wb25lbnRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Ioc3BlYywgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgICAgICB0aGlzLnByZXYgPSBudWxsO1xuICAgICAgICB0aGlzLnN0b3JlID0ge307XG4gICAgICAgIHRoaXMuc3RvcmVbc3ltYm9scy5BQ1RJVkVdID0gdGhpcztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgQ29tcG9uZW50Vk5vZGUgJiZcbiAgICAgICAgICAgIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY3JlYXRlQ29udGV4dChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50IH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCB7IHNwZWMsIHByZXYsIHN0b3JlIH0gPSB0aGlzO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgc3BlYyxcbiAgICAgICAgICAgIHByZXYsXG4gICAgICAgICAgICBzdG9yZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHBhcmVudCxcbiAgICAgICAgICAgIG9uQ3JlYXRlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLkNSRUFURURdID0gZm4pLFxuICAgICAgICAgICAgb25VcGRhdGU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuVVBEQVRFRF0gPSBmbiksXG4gICAgICAgICAgICBvblJlbW92ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5SRU1PVkVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uUmVuZGVyOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlJFTkRFUkVEXSA9IGZuKSxcbiAgICAgICAgICAgIHJlZnJlc2g6ICgpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBhY3RpdmVWTm9kZSA9IHN0b3JlW3N5bWJvbHMuQUNUSVZFXTtcbiAgICAgICAgICAgICAgICBhY3RpdmVWTm9kZS5yZWZyZXNoKGNvbnRleHQpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGxlYXZlOiAoKSA9PiBjb250ZXh0LnZkb20uTEVBVkUsXG4gICAgICAgICAgICBnZXRTdG9yZTogKGRlZmF1bHRzKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGRlZmF1bHRzICYmICFzdG9yZVtzeW1ib2xzLkRFRkFVTFRTX0FTU0lHTkVEXSkge1xuICAgICAgICAgICAgICAgICAgICBPYmplY3QuZW50cmllcyhkZWZhdWx0cykuZm9yRWFjaCgoW3Byb3AsIHZhbHVlXSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmVbcHJvcF0gPSB2YWx1ZTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlW3N5bWJvbHMuREVGQVVMVFNfQVNTSUdORURdID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmV0dXJuIHN0b3JlO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICB9XG4gICAgdW5ib3goY29udGV4dCkge1xuICAgICAgICBjb25zdCBDb21wb25lbnQgPSB0aGlzLnNwZWMudHlwZTtcbiAgICAgICAgY29uc3QgcHJvcHMgPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGNvbnN0IGNoaWxkcmVuID0gdGhpcy5zcGVjLmNoaWxkcmVuO1xuICAgICAgICB0aGlzLmxvY2sgPSB0cnVlO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IENvbXBvbmVudFZOb2RlLmNvbnRleHQ7XG4gICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSB0aGlzLmNyZWF0ZUNvbnRleHQoY29udGV4dCk7XG4gICAgICAgIGxldCB1bmJveGVkID0gbnVsbDtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIHVuYm94ZWQgPSBDb21wb25lbnQocHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICAgICAgfVxuICAgICAgICBmaW5hbGx5IHtcbiAgICAgICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBwcmV2Q29udGV4dDtcbiAgICAgICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB1bmJveGVkO1xuICAgIH1cbiAgICByZWZyZXNoKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKHRoaXMubG9jaykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdDYWxsaW5nIHJlZnJlc2ggZHVyaW5nIHVuYm94aW5nIGNhdXNlcyBpbmZpbml0ZSBsb29wJyk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5wcmV2ID0gdGhpcy5zcGVjO1xuICAgICAgICBjb25zdCBsYXRlc3RDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dCh0aGlzKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3gobGF0ZXN0Q29udGV4dCk7XG4gICAgICAgIGlmICh1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBwcmV2Q2hpbGQgPSB0aGlzLmNoaWxkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUodW5ib3hlZCwgdGhpcyk7XG4gICAgICAgIGNvbnRleHQudmRvbS5leGVjdXRlKHRoaXMuY2hpbGQsIHByZXZDaGlsZCk7XG4gICAgICAgIHRoaXMudXBkYXRlZChjb250ZXh0KTtcbiAgICB9XG4gICAgYWRkUGx1Z2lucygpIHtcbiAgICAgICAgYWRkQ29tcG9uZW50UGx1Z2lucyh0aGlzLnNwZWMudHlwZSwgZG9tUGx1Z2lucyk7XG4gICAgfVxuICAgIGRlbGV0ZVBsdWdpbnMoKSB7XG4gICAgICAgIGRlbGV0ZUNvbXBvbmVudFBsdWdpbnModGhpcy5zcGVjLnR5cGUsIGRvbVBsdWdpbnMpO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLmFkZFBsdWdpbnMoKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3goY29udGV4dCk7XG4gICAgICAgIGNvbnN0IGNoaWxkU3BlYyA9IHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSA/IG51bGwgOiB1bmJveGVkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUoY2hpbGRTcGVjLCB0aGlzKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5zdG9yZSA9IHByZXYuc3RvcmU7XG4gICAgICAgIHRoaXMucHJldiA9IHByZXYuc3BlYztcbiAgICAgICAgdGhpcy5zdG9yZVtzeW1ib2xzLkFDVElWRV0gPSB0aGlzO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIHRoaXMuYWRkUGx1Z2lucygpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChwcmV2Q29udGV4dCk7XG4gICAgICAgIGxldCByZXN1bHQgPSBudWxsO1xuICAgICAgICBpZiAodW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFKSB7XG4gICAgICAgICAgICByZXN1bHQgPSB1bmJveGVkO1xuICAgICAgICAgICAgdGhpcy5jaGlsZCA9IHByZXYuY2hpbGQ7XG4gICAgICAgICAgICBjb250ZXh0LnZkb20uYWRvcHRWTm9kZSh0aGlzLmNoaWxkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZSh1bmJveGVkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBoYW5kbGUoZXZlbnQsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZm4gPSB0aGlzLnN0b3JlW2V2ZW50XTtcbiAgICAgICAgaWYgKGZuKSB7XG4gICAgICAgICAgICBjb25zdCBub2RlcyA9IGNvbnRleHQubm9kZXMubGVuZ3RoID09PSAwID8gW251bGxdIDogY29udGV4dC5ub2RlcztcbiAgICAgICAgICAgIGZuKC4uLm5vZGVzKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuZGVsZXRlUGx1Z2lucygpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLkNSRUFURUQsIGNvbnRleHQpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTkRFUkVELCBjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTU9WRUQsIGNvbnRleHQpO1xuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5kZWxldGVQbHVnaW5zKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuVVBEQVRFRCwgY29udGV4dCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVOREVSRUQsIGNvbnRleHQpO1xuICAgIH1cbn1cbkNvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBudWxsO1xuZnVuY3Rpb24gZ2V0Q29tcG9uZW50Q29udGV4dCgpIHtcbiAgICByZXR1cm4gQ29tcG9uZW50Vk5vZGUuY29udGV4dDtcbn1cbmNsYXNzIFRleHRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IodGV4dCwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMudGV4dCA9IHRleHQ7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgVGV4dFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdOb2RlKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQgfSA9IGNvbnRleHQ7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoY29udGV4dC5ub2RlIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICAgICAgbm9kZSA9IGNvbnRleHQubm9kZTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmICghaXNFbGVtZW50UmVmaW5lZChwYXJlbnQsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChwYXJlbnQpKSB7XG4gICAgICAgICAgICBjb25zdCBzaWJsaW5nID0gY29udGV4dC5zaWJsaW5nO1xuICAgICAgICAgICAgY29uc3QgZ3Vlc3MgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgaWYgKGd1ZXNzICYmXG4gICAgICAgICAgICAgICAgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykgJiZcbiAgICAgICAgICAgICAgICBndWVzcyBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgICAgICAgICBub2RlID0gZ3Vlc3M7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG5vZGU7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZXRFeGlzdGluZ05vZGUoY29udGV4dCk7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgIG5vZGUgPSBleGlzdGluZztcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSB0aGlzLnRleHQ7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBub2RlID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUodGhpcy50ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUobm9kZSwgdGhpcyk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgY29uc3QgeyBub2RlIH0gPSBwcmV2Q29udGV4dDtcbiAgICAgICAgaWYgKHRoaXMudGV4dCAhPT0gcHJldi50ZXh0KSB7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gdGhpcy50ZXh0O1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShub2RlLCB0aGlzKTtcbiAgICB9XG59XG5jbGFzcyBJbmxpbmVGdW5jdGlvblZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihmbiwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMuZm4gPSBmbjtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBJbmxpbmVGdW5jdGlvblZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY2FsbChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGZuID0gdGhpcy5mbjtcbiAgICAgICAgY29uc3QgaW5saW5lRm5Db250ZXh0ID0ge1xuICAgICAgICAgICAgcGFyZW50OiBjb250ZXh0LnBhcmVudCxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gZm4oaW5saW5lRm5Db250ZXh0KTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHJlc3VsdCwgdGhpcyk7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuY2FsbChjb250ZXh0KTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICB0aGlzLmNhbGwocHJldkNvbnRleHQpO1xuICAgIH1cbn1cbmNsYXNzIE51bGxWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBOdWxsVk5vZGU7XG4gICAgfVxufVxuY2xhc3MgRE9NVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKG5vZGUsIGNoaWxkU3BlY3MsIHBhcmVudCwgaXNOYXRpdmUpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5ub2RlID0gbm9kZTtcbiAgICAgICAgdGhpcy5jaGlsZFNwZWNzID0gY2hpbGRTcGVjcztcbiAgICAgICAgdGhpcy5pc05hdGl2ZSA9IGlzTmF0aXZlO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIERPTVZOb2RlICYmIHRoaXMubm9kZSA9PT0gb3RoZXIubm9kZTtcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuY2hpbGRTcGVjcy5tYXAoKHNwZWMpID0+IGNyZWF0ZVZOb2RlKHNwZWMsIHRoaXMpKTtcbiAgICB9XG4gICAgaW5zZXJ0Tm9kZShjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50LCBzaWJsaW5nIH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCBzaG91bGRJbnNlcnQgPSAhKHBhcmVudCA9PT0gdGhpcy5ub2RlLnBhcmVudEVsZW1lbnQgJiZcbiAgICAgICAgICAgIHNpYmxpbmcgPT09IHRoaXMubm9kZS5wcmV2aW91c1NpYmxpbmcpO1xuICAgICAgICBpZiAoc2hvdWxkSW5zZXJ0KSB7XG4gICAgICAgICAgICBjb25zdCB0YXJnZXQgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgcGFyZW50Lmluc2VydEJlZm9yZSh0aGlzLm5vZGUsIHRhcmdldCk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgY29udGV4dC5wYXJlbnQucmVtb3ZlQ2hpbGQodGhpcy5ub2RlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgY2xlYW51cERPTUNoaWxkcmVuKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZWxlbWVudCA9IHRoaXMubm9kZTtcbiAgICAgICAgZm9yIChsZXQgY3VycmVudCA9IGVsZW1lbnQubGFzdENoaWxkOyBjdXJyZW50ICE9IG51bGw7KSB7XG4gICAgICAgICAgICBpZiAoY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcHJldiA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQ2hpbGQoY3VycmVudCk7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IHByZXY7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmVmaW5lKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKCF0aGlzLmlzTmF0aXZlKSB7XG4gICAgICAgICAgICB0aGlzLmNsZWFudXBET01DaGlsZHJlbihjb250ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbGVtZW50ID0gdGhpcy5ub2RlO1xuICAgICAgICBtYXJrRWxlbWVudEFzUmVmaW5lZChlbGVtZW50LCBjb250ZXh0LnZkb20pO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgbm9kZSB9ID0gdGhpcztcbiAgICAgICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50ICYmXG4gICAgICAgICAgICAhaXNFbGVtZW50UmVmaW5lZChub2RlLCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkpIHtcbiAgICAgICAgICAgIHRoaXMucmVmaW5lKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG59XG5mdW5jdGlvbiBpc0RPTVZOb2RlKHYpIHtcbiAgICByZXR1cm4gdiBpbnN0YW5jZW9mIERPTVZOb2RlO1xufVxuZnVuY3Rpb24gY3JlYXRlRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSkge1xuICAgIHJldHVybiBuZXcgRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSk7XG59XG5jbGFzcyBBcnJheVZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihpdGVtcywga2V5LCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5pdGVtcyA9IGl0ZW1zO1xuICAgICAgICB0aGlzLmlkID0ga2V5O1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIEFycmF5Vk5vZGU7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuaWQ7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuaXRlbXMubWFwKChzcGVjKSA9PiBjcmVhdGVWTm9kZShzcGVjLCB0aGlzKSk7XG4gICAgfVxuICAgIGF0dGFjaCgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxuICAgIHVwZGF0ZSgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxufVxuZnVuY3Rpb24gY3JlYXRlVk5vZGUoc3BlYywgcGFyZW50KSB7XG4gICAgaWYgKGlzTm9kZVNwZWMoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBFbGVtZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKGlzQ29tcG9uZW50U3BlYyhzcGVjKSkge1xuICAgICAgICBpZiAoc3BlYy50eXBlID09PSBBcnJheSkge1xuICAgICAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMuY2hpbGRyZW4sIHNwZWMucHJvcHMua2V5LCBwYXJlbnQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuZXcgQ29tcG9uZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcGVjID09PSAnc3RyaW5nJykge1xuICAgICAgICByZXR1cm4gbmV3IFRleHRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoc3BlYyA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBuZXcgTnVsbFZOb2RlKHBhcmVudCk7XG4gICAgfVxuICAgIGlmICh0eXBlb2Ygc3BlYyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICByZXR1cm4gbmV3IElubGluZUZ1bmN0aW9uVk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHNwZWMgaW5zdGFuY2VvZiBOb2RlKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVET01WTm9kZShzcGVjLCBbXSwgcGFyZW50LCB0cnVlKTtcbiAgICB9XG4gICAgaWYgKEFycmF5LmlzQXJyYXkoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMsIG51bGwsIHBhcmVudCk7XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5hYmxlIHRvIGNyZWF0ZSB2aXJ0dWFsIG5vZGUgZm9yIHNwZWMnKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVkRPTShyb290Tm9kZSkge1xuICAgIGNvbnN0IGNvbnRleHRzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBodWJzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBwYXJlbnROb2RlcyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgcGFzc2luZ0xpbmtzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBsaW5rZWRQYXJlbnRzID0gbmV3IFdlYWtTZXQoKTtcbiAgICBjb25zdCBMRUFWRSA9IFN5bWJvbCgpO1xuICAgIGZ1bmN0aW9uIGV4ZWN1dGUkMSh2bm9kZSwgb2xkKSB7XG4gICAgICAgIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0Vk5vZGVDb250ZXh0KHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb250ZXh0cy5zZXQodm5vZGUsIHtcbiAgICAgICAgICAgIHBhcmVudDogcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpbmtlZCA9IHBhc3NpbmdMaW5rc1xuICAgICAgICAgICAgICAgICAgICAuZ2V0KHZub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmluZCgobGluaykgPT4gbGluay5ub2RlICE9IG51bGwpO1xuICAgICAgICAgICAgICAgIHJldHVybiBsaW5rZWQgPyBsaW5rZWQubm9kZSA6IG51bGw7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBwYXNzaW5nTGlua3NcbiAgICAgICAgICAgICAgICAgICAgLmdldCh2bm9kZSlcbiAgICAgICAgICAgICAgICAgICAgLm1hcCgobGluaykgPT4gbGluay5ub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmlsdGVyKChub2RlKSA9PiBub2RlKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgc2libGluZygpIHtcbiAgICAgICAgICAgICAgICBpZiAocGFyZW50Tm9kZSA9PT0gcm9vdE5vZGUucGFyZW50RWxlbWVudCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Qubm9kZS5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IGh1YiA9IGh1YnMuZ2V0KHBhcmVudE5vZGUpO1xuICAgICAgICAgICAgICAgIGxldCBjdXJyZW50ID0gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Q7XG4gICAgICAgICAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gaHViLmxpbmtzLmJlZm9yZShjdXJyZW50KSkpIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGN1cnJlbnQubm9kZSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGN1cnJlbnQubm9kZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB2ZG9tLFxuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHJvb3ROb2RlLnBhcmVudEVsZW1lbnQgfHwgZG9jdW1lbnQuY3JlYXRlRG9jdW1lbnRGcmFnbWVudCgpO1xuICAgICAgICBjb25zdCBub2RlID0gcm9vdE5vZGU7XG4gICAgICAgIGNvbnN0IGxpbmtzID0gbmV3IExpbmtlZExpc3Qoe1xuICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIG5vZGUsXG4gICAgICAgIH0pO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCBsaW5rcy5jb3B5KCkpO1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBodWJzLnNldChwYXJlbnROb2RlLCB7XG4gICAgICAgICAgICBub2RlOiBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbGlua3MsXG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdGVWTm9kZUxpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudCA9IHZub2RlLnBhcmVudCgpO1xuICAgICAgICBjb25zdCBpc0JyYW5jaCA9IGxpbmtlZFBhcmVudHMuaGFzKHBhcmVudCk7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBpc0RPTVZOb2RlKHBhcmVudClcbiAgICAgICAgICAgID8gcGFyZW50Lm5vZGVcbiAgICAgICAgICAgIDogcGFyZW50Tm9kZXMuZ2V0KHBhcmVudCk7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGNvbnN0IHZub2RlTGlua3MgPSBuZXcgTGlua2VkTGlzdCgpO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgaWYgKGlzQnJhbmNoKSB7XG4gICAgICAgICAgICBjb25zdCBuZXdMaW5rID0ge1xuICAgICAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBsZXQgY3VycmVudCA9IHZub2RlO1xuICAgICAgICAgICAgZG8ge1xuICAgICAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQoY3VycmVudCkucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKTtcbiAgICAgICAgICAgIH0gd2hpbGUgKGN1cnJlbnQgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpO1xuICAgICAgICAgICAgaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGxpbmtlZFBhcmVudHMuYWRkKHBhcmVudCk7XG4gICAgICAgICAgICBjb25zdCBsaW5rcyA9IGlzRE9NVk5vZGUocGFyZW50KVxuICAgICAgICAgICAgICAgID8gaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3NcbiAgICAgICAgICAgICAgICA6IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KTtcbiAgICAgICAgICAgIGxpbmtzLmZvckVhY2goKGxpbmspID0+IHZub2RlTGlua3MucHVzaChsaW5rKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gY29ubmVjdERPTVZOb2RlKHZub2RlKSB7XG4gICAgICAgIGlmIChpc0RPTVZOb2RlKHZub2RlKSkge1xuICAgICAgICAgICAgY29uc3QgeyBub2RlIH0gPSB2bm9kZTtcbiAgICAgICAgICAgIGh1YnMuc2V0KG5vZGUsIHtcbiAgICAgICAgICAgICAgICBub2RlLFxuICAgICAgICAgICAgICAgIGxpbmtzOiBuZXcgTGlua2VkTGlzdCh7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudE5vZGU6IG5vZGUsXG4gICAgICAgICAgICAgICAgICAgIG5vZGU6IG51bGwsXG4gICAgICAgICAgICAgICAgfSksXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpLmZvckVhY2goKGxpbmspID0+IChsaW5rLm5vZGUgPSBub2RlKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gYWRkVk5vZGUodm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gdm5vZGUucGFyZW50KCk7XG4gICAgICAgIGlmIChwYXJlbnQgPT0gbnVsbCkge1xuICAgICAgICAgICAgY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgY3JlYXRlVk5vZGVMaW5rcyh2bm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgY29ubmVjdERPTVZOb2RlKHZub2RlKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBnZXRWTm9kZUNvbnRleHQodm5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGNvbnRleHRzLmdldCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBodWIgPSBodWJzLmdldChwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3QgYWxsTGlua3MgPSBbXTtcbiAgICAgICAgbGV0IGN1cnJlbnQgPSB2bm9kZTtcbiAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKSkgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpIHtcbiAgICAgICAgICAgIGFsbExpbmtzLnB1c2gocGFzc2luZ0xpbmtzLmdldChjdXJyZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgYWxsTGlua3MucHVzaChodWIubGlua3MpO1xuICAgICAgICByZXR1cm4gYWxsTGlua3M7XG4gICAgfVxuICAgIGZ1bmN0aW9uIHJlcGxhY2VWTm9kZShvbGQsIHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZS5wYXJlbnQoKSA9PSBudWxsKSB7XG4gICAgICAgICAgICBhZGRWTm9kZSh2bm9kZSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qgb2xkQ29udGV4dCA9IGNvbnRleHRzLmdldChvbGQpO1xuICAgICAgICBjb25zdCB7IHBhcmVudDogcGFyZW50Tm9kZSB9ID0gb2xkQ29udGV4dDtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3Qgb2xkTGlua3MgPSBwYXNzaW5nTGlua3MuZ2V0KG9sZCk7XG4gICAgICAgIGNvbnN0IG5ld0xpbmsgPSB7XG4gICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgfTtcbiAgICAgICAgZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpLmZvckVhY2goKGxpbmtzKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBuZXh0TGluayA9IGxpbmtzLmFmdGVyKG9sZExpbmtzLmxhc3QpO1xuICAgICAgICAgICAgb2xkTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuZGVsZXRlKGxpbmspKTtcbiAgICAgICAgICAgIGlmIChuZXh0TGluaykge1xuICAgICAgICAgICAgICAgIGxpbmtzLmluc2VydEJlZm9yZShuZXdMaW5rLCBuZXh0TGluayk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICBsaW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IG5ldyBMaW5rZWRMaXN0KG5ld0xpbmspO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBhZG9wdFZOb2RlKHZub2RlLCBwYXJlbnQpIHtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBwYXJlbnRMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KS5jb3B5KCk7XG4gICAgICAgIHZub2RlLnBhcmVudChwYXJlbnQpO1xuICAgICAgICBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkuZm9yRWFjaCgobGlua3MpID0+IHtcbiAgICAgICAgICAgIHZub2RlTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuaW5zZXJ0QmVmb3JlKGxpbmssIHBhcmVudExpbmtzLmZpcnN0KSk7XG4gICAgICAgICAgICBwYXJlbnRMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5kZWxldGUobGluaykpO1xuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkge1xuICAgICAgICByZXR1cm4gaHVicy5oYXMobm9kZSkgJiYgbm9kZSAhPT0gcm9vdE5vZGUucGFyZW50RWxlbWVudDtcbiAgICB9XG4gICAgY29uc3QgdmRvbSA9IHtcbiAgICAgICAgZXhlY3V0ZTogZXhlY3V0ZSQxLFxuICAgICAgICBhZGRWTm9kZSxcbiAgICAgICAgZ2V0Vk5vZGVDb250ZXh0LFxuICAgICAgICByZXBsYWNlVk5vZGUsXG4gICAgICAgIGFkb3B0Vk5vZGUsXG4gICAgICAgIGlzRE9NTm9kZUNhcHR1cmVkLFxuICAgICAgICBMRUFWRSxcbiAgICB9O1xuICAgIHJldHVybiB2ZG9tO1xufVxuXG5jb25zdCByb290cyA9IG5ldyBXZWFrTWFwKCk7XG5jb25zdCB2ZG9tcyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiByZWFsaXplKG5vZGUsIHZub2RlKSB7XG4gICAgY29uc3Qgb2xkID0gcm9vdHMuZ2V0KG5vZGUpIHx8IG51bGw7XG4gICAgcm9vdHMuc2V0KG5vZGUsIHZub2RlKTtcbiAgICBsZXQgdmRvbTtcbiAgICBpZiAodmRvbXMuaGFzKG5vZGUpKSB7XG4gICAgICAgIHZkb20gPSB2ZG9tcy5nZXQobm9kZSk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICB2ZG9tID0gY3JlYXRlVkRPTShub2RlKTtcbiAgICAgICAgdmRvbXMuc2V0KG5vZGUsIHZkb20pO1xuICAgIH1cbiAgICB2ZG9tLmV4ZWN1dGUodm5vZGUsIG9sZCk7XG4gICAgcmV0dXJuIHZkb20uZ2V0Vk5vZGVDb250ZXh0KHZub2RlKTtcbn1cbmZ1bmN0aW9uIHJlbmRlcihlbGVtZW50LCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCBBcnJheS5pc0FycmF5KHNwZWMpID8gc3BlYyA6IFtzcGVjXSwgbnVsbCwgZmFsc2UpO1xuICAgIHJlYWxpemUoZWxlbWVudCwgdm5vZGUpO1xuICAgIHJldHVybiBlbGVtZW50O1xufVxuZnVuY3Rpb24gc3luYyhub2RlLCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVWTm9kZShzcGVjLCBudWxsKTtcbiAgICBjb25zdCBjb250ZXh0ID0gcmVhbGl6ZShub2RlLCB2bm9kZSk7XG4gICAgY29uc3QgeyBub2RlcyB9ID0gY29udGV4dDtcbiAgICBpZiAobm9kZXMubGVuZ3RoICE9PSAxIHx8IG5vZGVzWzBdICE9PSBub2RlKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcignU3BlYyBkb2VzIG5vdCBtYXRjaCB0aGUgbm9kZScpO1xuICAgIH1cbiAgICByZXR1cm4gbm9kZXNbMF07XG59XG5mdW5jdGlvbiB0ZWFyZG93bihub2RlKSB7XG4gICAgcm9vdHMuZGVsZXRlKG5vZGUpO1xuICAgIHZkb21zLmRlbGV0ZShub2RlKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlQ29tcG9uZW50KGZuKSB7XG4gICAgY29uc3QgY29tcG9uZW50ID0gKHByb3BzLCAuLi5jaGlsZHJlbikgPT4ge1xuICAgICAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29tcG9uZW50Q29udGV4dCgpO1xuICAgICAgICByZXR1cm4gZm4oY29udGV4dCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xuICAgIHJldHVybiAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIHJldHVybiBtKGNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemUoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSB7XG4gICAgY29uc3QgYXR0cnMgPSBpc09iamVjdChhdHRyc09yQ2hpbGQpICYmICFpc1NwZWMoYXR0cnNPckNoaWxkKSA/IGF0dHJzT3JDaGlsZCA6IG51bGw7XG4gICAgY29uc3QgY2hpbGRyZW4gPSBhdHRycyA9PSBudWxsXG4gICAgICAgID8gW2F0dHJzT3JDaGlsZF0uY29uY2F0KG90aGVyQ2hpbGRyZW4pXG4gICAgICAgIDogb3RoZXJDaGlsZHJlbjtcbiAgICByZXR1cm4geyBhdHRycywgY2hpbGRyZW4gfTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVRhZ0Z1bmN0aW9uKHRhZykge1xuICAgIHJldHVybiAoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IHsgYXR0cnMsIGNoaWxkcmVuIH0gPSBub3JtYWxpemUoYXR0cnNPckNoaWxkLCBvdGhlckNoaWxkcmVuKTtcbiAgICAgICAgcmV0dXJuIG0odGFnLCBhdHRycywgY2hpbGRyZW4pO1xuICAgIH07XG59XG5jb25zdCB0YWdzID0gbmV3IFByb3h5KHt9LCB7XG4gICAgZ2V0OiAoXywgdGFnKSA9PiB7XG4gICAgICAgIHJldHVybiBjcmVhdGVUYWdGdW5jdGlvbih0YWcpO1xuICAgIH0sXG59KTtcblxuZnVuY3Rpb24gc3BlY0Zyb21Ob2RlKG5vZGUpIHtcbiAgICByZXR1cm4gd2Fsa05vZGUobm9kZSk7XG59XG5mdW5jdGlvbiB3YWxrTm9kZShub2RlKSB7XG4gICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgIHJldHVybiBub2RlLnRleHRDb250ZW50XG4gICAgICAgICAgICAudHJpbSgpXG4gICAgICAgICAgICAucmVwbGFjZUFsbCgvXFxyL2csICcnKVxuICAgICAgICAgICAgLnJlcGxhY2VBbGwoL1xccyo/XFxuXFxzKi9nLCAnXFxuJyk7XG4gICAgfVxuICAgIGlmICghKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50KSkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gbm9kZS5uYW1lc3BhY2VVUkkgPT09IFhIVE1MX05TXG4gICAgICAgID8gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKClcbiAgICAgICAgOiBub2RlLnRhZ05hbWU7XG4gICAgY29uc3QgYXR0cnMgPSB7fTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG5vZGUuYXR0cmlidXRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBhdHRyID0gbm9kZS5hdHRyaWJ1dGVzW2ldO1xuICAgICAgICBhdHRyc1thdHRyLm5hbWVdID0gU3RyaW5nKGF0dHIudmFsdWUpO1xuICAgIH1cbiAgICBjb25zdCBjaGlsZHJlbiA9IEFycmF5LmZyb20obm9kZS5jaGlsZE5vZGVzKVxuICAgICAgICAubWFwKHdhbGtOb2RlKVxuICAgICAgICAuZmlsdGVyKChjKSA9PiBjID09PSBudWxsIHx8XG4gICAgICAgICh0eXBlb2YgYyA9PT0gJ3N0cmluZycgJiYgYyAhPT0gJycpIHx8XG4gICAgICAgIHR5cGVvZiBjID09PSAnb2JqZWN0Jyk7XG4gICAgcmV0dXJuIG0odGFnLCBhdHRycywgLi4uY2hpbGRyZW4pO1xufVxuXG5jb25zdCBwbHVnaW5zID0ge1xuICAgIGNyZWF0ZUVsZW1lbnQ6IGNyZWF0ZVBsdWdpbnNBUEkoUExVR0lOU19DUkVBVEVfRUxFTUVOVCksXG4gICAgc2V0QXR0cmlidXRlOiBjcmVhdGVQbHVnaW5zQVBJKFBMVUdJTlNfU0VUX0FUVFJJQlVURSksXG59O1xuXG5leHBvcnQgeyBjcmVhdGVDb21wb25lbnQgYXMgY29tcG9uZW50LCBnZXRDb21wb25lbnRDb250ZXh0IGFzIGdldENvbnRleHQsIHBsdWdpbnMsIHJlbmRlciwgc3BlY0Zyb21Ob2RlLCBzeW5jLCBjcmVhdGVUYWdGdW5jdGlvbiBhcyB0YWcsIHRhZ3MsIHRlYXJkb3duIH07XG4iLCJleHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9CRyB7XG4gICAgR0VUX0RBVEEgPSAndWktYmctZ2V0LWRhdGEnLFxuICAgIEdFVF9ERVZUT09MU19EQVRBID0gJ3VpLWJnLWdldC1kZXZ0b29scy1kYXRhJyxcbiAgICBTVUJTQ1JJQkVfVE9fQ0hBTkdFUyA9ICd1aS1iZy1zdWJzY3JpYmUtdG8tY2hhbmdlcycsXG4gICAgVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTID0gJ3VpLWJnLXVuc3Vic2NyaWJlLWZyb20tY2hhbmdlcycsXG4gICAgQ0hBTkdFX1NFVFRJTkdTID0gJ3VpLWJnLWNoYW5nZS1zZXR0aW5ncycsXG4gICAgU0VUX1RIRU1FID0gJ3VpLWJnLXNldC10aGVtZScsXG4gICAgVE9HR0xFX0FDVElWRV9UQUIgPSAndWktYmctdG9nZ2xlLWFjdGl2ZS10YWInLFxuICAgIE1BUktfTkVXU19BU19SRUFEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1yZWFkJyxcbiAgICBNQVJLX05FV1NfQVNfRElTUExBWUVEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1kaXNwbGF5ZWQnLFxuICAgIExPQURfQ09ORklHID0gJ3VpLWJnLWxvYWQtY29uZmlnJyxcbiAgICBBUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMgPSAndWktYmctcmVzZXQtZGV2LWR5bmFtaWMtdGhlbWUtZml4ZXMnLFxuICAgIEFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMgPSAndWktYmctYXBwbHktZGV2LWludmVyc2lvbi1maXhlcycsXG4gICAgUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBBUFBMWV9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1hcHBseS1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgUkVTRVRfREVWX1NUQVRJQ19USEVNRVMgPSAndWktYmctcmVzZXQtZGV2LXN0YXRpYy10aGVtZXMnLFxuICAgIFNUQVJUX0FDVElWQVRJT04gPSAndWktYmctc3RhcnQtYWN0aXZhdGlvbicsXG4gICAgUkVTRVRfQUNUSVZBVElPTiA9ICd1aS1iZy1yZXNldC1hY3RpdmF0aW9uJyxcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ3VpLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIEhJREVfSElHSExJR0hUUyA9ICd1aS1iZy1oaWRlLWhpZ2hsaWdodHMnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQkd0b1VJIHtcbiAgICBDSEFOR0VTID0gJ2JnLXVpLWNoYW5nZXMnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENTU19VUERBVEUgPSAnZGVidWctYmctdWktY3NzLXVwZGF0ZScsXG4gICAgVVBEQVRFID0gJ2RlYnVnLWJnLXVpLXVwZGF0ZSdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIEFERF9DU1NfRklMVEVSID0gJ2JnLWNzLWFkZC1jc3MtZmlsdGVyJyxcbiAgICBBRERfRFlOQU1JQ19USEVNRSA9ICdiZy1jcy1hZGQtZHluYW1pYy10aGVtZScsXG4gICAgQUREX1NUQVRJQ19USEVNRSA9ICdiZy1jcy1hZGQtc3RhdGljLXRoZW1lJyxcbiAgICBBRERfU1ZHX0ZJTFRFUiA9ICdiZy1jcy1hZGQtc3ZnLWZpbHRlcicsXG4gICAgQ0xFQU5fVVAgPSAnYmctY3MtY2xlYW4tdXAnLFxuICAgIEZFVENIX1JFU1BPTlNFID0gJ2JnLWNzLWZldGNoLXJlc3BvbnNlJyxcbiAgICBVTlNVUFBPUlRFRF9TRU5ERVIgPSAnYmctY3MtdW5zdXBwb3J0ZWQtc2VuZGVyJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b0NTIHtcbiAgICBSRUxPQUQgPSAnZGVidWctYmctY3MtcmVsb2FkJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9CRyB7XG4gICAgQ09MT1JfU0NIRU1FX0NIQU5HRSA9ICdjcy1iZy1jb2xvci1zY2hlbWUtY2hhbmdlJyxcbiAgICBEQVJLX1RIRU1FX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtZGV0ZWN0ZWQnLFxuICAgIERBUktfVEhFTUVfTk9UX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtbm90LWRldGVjdGVkJyxcbiAgICBGRVRDSCA9ICdjcy1iZy1mZXRjaCcsXG4gICAgRE9DVU1FTlRfQ09OTkVDVCA9ICdjcy1iZy1kb2N1bWVudC1jb25uZWN0JyxcbiAgICBET0NVTUVOVF9GT1JHRVQgPSAnY3MtYmctZG9jdW1lbnQtZm9yZ2V0JyxcbiAgICBET0NVTUVOVF9GUkVFWkUgPSAnY3MtYmctZG9jdW1lbnQtZnJlZXplJyxcbiAgICBET0NVTUVOVF9SRVNVTUUgPSAnY3MtYmctZG9jdW1lbnQtcmVzdW1lJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBMT0cgPSAnZGVidWctY3MtYmctbG9nJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9VSSB7XG4gICAgRVhQT1JUX0NTU19SRVNQT05TRSA9ICdjcy11aS1leHBvcnQtY3NzLXJlc3BvbnNlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9DUyB7XG4gICAgRVhQT1JUX0NTUyA9ICd1aS1jcy1leHBvcnQtY3NzJ1xufVxuIiwiZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0ZJUkVGT1hfTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBVc2VyQWdlbnREYXRhIHtcbiAgICBicmFuZHM6IEFycmF5PHtcbiAgICAgICAgYnJhbmQ6IHN0cmluZztcbiAgICAgICAgdmVyc2lvbjogc3RyaW5nO1xuICAgIH0+O1xuICAgIG1vYmlsZTogYm9vbGVhbjtcbiAgICBwbGF0Zm9ybTogc3RyaW5nO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gICAgaW50ZXJmYWNlIE5hdmlnYXRvcklEIHtcbiAgICAgICAgdXNlckFnZW50RGF0YTogVXNlckFnZW50RGF0YTtcbiAgICB9XG59XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmNvbnN0IGlzTmF2aWdhdG9yRGVmaW5lZCA9IHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnO1xuY29uc3QgdXNlckFnZW50ID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIEFycmF5LmlzQXJyYXkobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzKSkgP1xuICAgIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLmJyYW5kcy5tYXAoKGJyYW5kKSA9PiBgJHticmFuZC5icmFuZC50b0xvd2VyQ2FzZSgpfSAke2JyYW5kLnZlcnNpb259YCkuam9pbignICcpIDogbmF2aWdhdG9yLnVzZXJBZ2VudC50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSB1c2VyYWdlbnQnO1xuXG5jb25zdCBwbGF0Zm9ybSA9IGlzTmF2aWdhdG9yRGVmaW5lZCA/IChuYXZpZ2F0b3IudXNlckFnZW50RGF0YSAmJiB0eXBlb2YgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0gPT09ICdzdHJpbmcnKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0udG9Mb3dlckNhc2UoKSA6IG5hdmlnYXRvci5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSBwbGF0Zm9ybSc7XG5cbi8vIE5vdGU6IGlmIHlvdSBhcmUgdXNpbmcgdGhlc2UgY29uc3RhbnRzIGluIHRlc3RzLCBtYWtlIHN1cmUgdGhleSBhcmUgbm90IGNvbXBpbGVkIG91dCBieSBhZGRpbmcgX19URVNUX18gdG8gdGhlbVxuZXhwb3J0IGNvbnN0IGlzQ2hyb21pdW0gPSBfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18gfHwgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdjaHJvbWUnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9taXVtJykpKTtcbmV4cG9ydCBjb25zdCBpc0ZpcmVmb3ggPSBfX0ZJUkVGT1hfTVYyX18gfHwgX19USFVOREVSQklSRF9fIHx8ICgoX19URVNUX18gfHwgKCFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fKSkgJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnZmlyZWZveCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygndGh1bmRlcmJpcmQnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2xpYnJld29sZicpKSk7XG5leHBvcnQgY29uc3QgaXNWaXZhbGRpID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3ZpdmFsZGknKSk7XG5leHBvcnQgY29uc3QgaXNZYUJyb3dzZXIgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygneWFicm93c2VyJykpO1xuZXhwb3J0IGNvbnN0IGlzT3BlcmEgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ29wcicpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnb3BlcmEnKSkpO1xuZXhwb3J0IGNvbnN0IGlzRWRnZSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdlZGcnKSk7XG5leHBvcnQgY29uc3QgaXNTYWZhcmkgPSAhX19DSFJPTUlVTV9NVjJfXyAmJiAhX19DSFJPTUlVTV9NVjNfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdzYWZhcmknKSAmJiAhaXNDaHJvbWl1bTtcbmV4cG9ydCBjb25zdCBpc1dpbmRvd3MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCd3aW4nKTtcbmV4cG9ydCBjb25zdCBpc01hY09TID0gcGxhdGZvcm0uc3RhcnRzV2l0aCgnbWFjJyk7XG5leHBvcnQgY29uc3QgaXNNb2JpbGUgPSAoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSA/IG5hdmlnYXRvci51c2VyQWdlbnREYXRhLm1vYmlsZSA6ICh1c2VyQWdlbnQuaW5jbHVkZXMoJ21vYmlsZScpIHx8IChfX1BMVVNfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZ2lvcycpKSk7XG5leHBvcnQgY29uc3QgaXNTaGFkb3dEb21TdXBwb3J0ZWQgPSB0eXBlb2YgU2hhZG93Um9vdCA9PT0gJ2Z1bmN0aW9uJztcbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkID0gX19DSFJPTUlVTV9NVjNfXyB8fCAoXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0ID09PSAnZnVuY3Rpb24nICYmXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0LnByb3RvdHlwZS5hZGRFdmVudExpc3RlbmVyID09PSAnZnVuY3Rpb24nXG4pO1xuZXhwb3J0IGNvbnN0IGlzTGF5ZXJSdWxlU3VwcG9ydGVkID0gdHlwZW9mIENTU0xheWVyQmxvY2tSdWxlID09PSAnZnVuY3Rpb24nO1xuLy8gUmV0dXJuIHRydWUgaWYgYnJvd3NlciBpcyBrbm93biB0byBoYXZlIGEgYnVnIHdpdGggTWVkaWEgUXVlcmllcywgc3BlY2lmaWNhbGx5IENocm9taXVtIG9uIExpbnV4IGFuZCBLaXdpIG9uIEFuZHJvaWRcbi8vIFdlIGFzc3VtZSB0aGF0IGlmIHdlIGFyZSBvbiBBbmRyb2lkLCB0aGVuIHdlIGFyZSBydW5uaW5nIGluIEtpd2kgc2luY2UgaXQgaXMgdGhlIG9ubHkgbW9iaWxlIGJyb3dzZXIgd2UgY2FuIGluc3RhbGwgRGFyayBSZWFkZXIgaW5cbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPSAhX19URVNUX18gJiYgIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmIChcbiAgICAoKGlzTmF2aWdhdG9yRGVmaW5lZCAmJiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YSkgJiYgWydMaW51eCcsICdBbmRyb2lkJ10uaW5jbHVkZXMobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0pKVxuICAgIHx8IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ2xpbnV4JykpO1xuLy8gTm90ZTogbWFrZSBzdXJlIHRoYXQgdGhpcyB2YWx1ZSBtYXRjaGVzIG1hbmlmZXN0Lmpzb24ga2V5c1xuZXhwb3J0IGNvbnN0IGlzTm9uUGVyc2lzdGVudCA9ICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAoX19DSFJPTUlVTV9NVjNfXyB8fCBpc1NhZmFyaSk7XG5cbmV4cG9ydCBjb25zdCBjaHJvbWl1bVZlcnNpb24gPSAoKCkgPT4ge1xuICAgIGNvbnN0IG0gPSB1c2VyQWdlbnQubWF0Y2goL2Nocm9tKD86ZXxpdW0pKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBmaXJlZm94VmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvKD86ZmlyZWZveHxsaWJyZXdvbGYpKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBpc0RlZmluZWRTZWxlY3RvclN1cHBvcnRlZCA9ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignOmRlZmluZWQnKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59KSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZUNocm9tZVZlcnNpb25zKCRhOiBzdHJpbmcsICRiOiBzdHJpbmcpOiAtMSB8IDAgfCAxIHtcbiAgICBjb25zdCBhID0gJGEuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBjb25zdCBiID0gJGIuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBhW2ldIDwgYltpXSA/IC0xIDogMTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gMDtcbn1cblxuZXhwb3J0IGNvbnN0IGlzWE1MSHR0cFJlcXVlc3RTdXBwb3J0ZWQgPSB0eXBlb2YgWE1MSHR0cFJlcXVlc3QgPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0ZldGNoU3VwcG9ydGVkID0gdHlwZW9mIGZldGNoID09PSAnZnVuY3Rpb24nO1xuXG5leHBvcnQgY29uc3QgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5zdHlsZSAhPT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodHlwZW9mIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBUT0RPOiByZW1vdmUgdGhlIGZvbGxvd2luZyBjb2RlIGFmdGVyIGVuZm9yY2luZyBzdHJvbmcgQ1NQIGluIGFsbCBidWlsZHNcbiAgICAgICAgLy8gVGhpcyBmZWF0dXJlIGRldGVjdGlvbiBtZXRob2QgcmVxdWlyZXMgd2VhayBvciBtaXNzaW5nIENTUCBpbiBtYW5pZmVzdC5qc29uXG4gICAgICAgIGVsLnNldEF0dHJpYnV0ZSgnc3R5bGUnLCAnY29sb3Itc2NoZW1lOiBkYXJrJyk7XG4gICAgICAgIHJldHVybiBlbC5zdHlsZS5jb2xvclNjaGVtZSA9PT0gJ2RhcmsnO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG4iLCJpbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0ZW5zaW9uQWN0aW9ucywgVGhlbWUsIFVzZXJTZXR0aW5ncywgRGV2VG9vbHNEYXRhLCBNZXNzYWdlVUl0b0JHLCBNZXNzYWdlQkd0b1VJfSBmcm9tICcuLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge01lc3NhZ2VUeXBlQkd0b1VJLCBNZXNzYWdlVHlwZVVJdG9CR30gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IGJyb3dzZXI6IHtcbiAgICBjb21tYW5kczoge1xuICAgICAgICB1cGRhdGUoe25hbWUsIHNob3J0Y3V0fTogY2hyb21lLmNvbW1hbmRzLkNvbW1hbmQpOiBQcm9taXNlPHZvaWQ+O1xuICAgICAgICBnZXRBbGwoKTogUHJvbWlzZTxjaHJvbWUuY29tbWFuZHMuQ29tbWFuZFtdPjtcbiAgICB9O1xufTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ29ubmVjdG9yIGltcGxlbWVudHMgRXh0ZW5zaW9uQWN0aW9ucyB7XG4gICAgcHJpdmF0ZSBjaGFuZ2VTdWJzY3JpYmVyczogU2V0PChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkPjtcblxuICAgIGNvbnN0cnVjdG9yKCkge1xuICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzID0gbmV3IFNldCgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgc2VuZFJlcXVlc3Q8VD4odHlwZTogTWVzc2FnZVR5cGVVSXRvQkcsIGRhdGE/OiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgICAgICAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlLCBkYXRhfSwgKHtkYXRhLCBlcnJvcn06IE1lc3NhZ2VVSXRvQkcpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxUPih0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRywgZGF0YT86IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgZGF0YVBvcnQgPSBjaHJvbWUucnVudGltZS5jb25uZWN0KHtuYW1lOiB0eXBlfSk7XG4gICAgICAgICAgICBkYXRhUG9ydC5vbkRpc2Nvbm5lY3QuYWRkTGlzdGVuZXIoKCkgPT4gcmVqZWN0KCkpO1xuICAgICAgICAgICAgZGF0YVBvcnQub25NZXNzYWdlLmFkZExpc3RlbmVyKCh7ZGF0YSwgZXJyb3J9KSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIHJlamVjdChlcnJvcik7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZShkYXRhKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGF0YVBvcnQuZGlzY29ubmVjdCgpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBkYXRhICYmIGRhdGFQb3J0LnBvc3RNZXNzYWdlKHtkYXRhfSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERhdGEoKTogUHJvbWlzZTxFeHRlbnNpb25EYXRhPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxFeHRlbnNpb25EYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RXh0ZW5zaW9uRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RBVEEpO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERldlRvb2xzRGF0YSgpOiBQcm9taXNlPERldlRvb2xzRGF0YT4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBvbkNoYW5nZXNSZWNlaXZlZCA9ICh7dHlwZSwgZGF0YX06IE1lc3NhZ2VCR3RvVUkpID0+IHtcbiAgICAgICAgaWYgKHR5cGUgPT09IE1lc3NhZ2VUeXBlQkd0b1VJLkNIQU5HRVMpIHtcbiAgICAgICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuZm9yRWFjaCgoY2FsbGJhY2spID0+IGNhbGxiYWNrKGRhdGEpKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBzdWJzY3JpYmVUb0NoYW5nZXMoY2FsbGJhY2s6IChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuYWRkKGNhbGxiYWNrKTtcbiAgICAgICAgaWYgKHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuc2l6ZSA9PT0gMSkge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKHRoaXMub25DaGFuZ2VzUmVjZWl2ZWQpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNVQlNDUklCRV9UT19DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvKipcbiAgICAgKlxuICAgICAqIEBwYXJhbSBjb21tYW5kIFRoZSBjb21tYW5kIHRvIGJlIHVwZGF0ZWRcbiAgICAgKiBAcGFyYW0gc2hvcnRjdXQgVGhlIG5ldyBzaG9ydGN1dCBwYXR0ZXJuIGFmdGVyIHRoZSBvcGVyYXRpb24gY29tcGxldGVzXG4gICAgICovXG4gICAgYXN5bmMgc2V0U2hvcnRjdXQoY29tbWFuZDogc3RyaW5nLCBzaG9ydGN1dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3ggJiYgdHlwZW9mIGJyb3dzZXIgIT09ICd1bmRlZmluZWQnICYmIGJyb3dzZXIuY29tbWFuZHMgJiYgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUgJiYgYnJvd3Nlci5jb21tYW5kcy5nZXRBbGwpIHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgYXdhaXQgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUoe25hbWU6IGNvbW1hbmQsIHNob3J0Y3V0fSk7XG4gICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICAvLyBJZ25vcmUgdGhpcyBlcnJvclxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gUXVlcnkgdGhlIHJlYWwgc2hvcnRjdXQgdG8gZ2V0IHRoZSBleGFjdCB2YWx1ZSBkaXNwbGF5ZWQgYnkgRmlyZWZveCBvbiBhYm91dDphZGRvbnNcbiAgICAgICAgICAgIC8vIG9yIGluIGNhc2UgdXNlciBoYXMgbm9uLXN0YW5kYXJkIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgY29uc3QgY29tbWFuZHMgPSBhd2FpdCBicm93c2VyLmNvbW1hbmRzLmdldEFsbCgpO1xuICAgICAgICAgICAgY29uc3QgY21kID0gY29tbWFuZHMuZmluZCgoY21kKSA9PiBjbWQubmFtZSA9PT0gY29tbWFuZCk7XG4gICAgICAgICAgICByZXR1cm4gY21kICYmIGNtZC5zaG9ydGN1dCB8fCBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNoYW5nZVNldHRpbmdzKHNldHRpbmdzOiBQYXJ0aWFsPFVzZXJTZXR0aW5ncz4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkNIQU5HRV9TRVRUSU5HUywgZGF0YTogc2V0dGluZ3N9KTtcbiAgICB9XG5cbiAgICBzZXRUaGVtZSh0aGVtZTogUGFydGlhbDxUaGVtZT4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNFVF9USEVNRSwgZGF0YTogdGhlbWV9KTtcbiAgICB9XG5cbiAgICB0b2dnbGVBY3RpdmVUYWIoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5UT0dHTEVfQUNUSVZFX1RBQiwgZGF0YToge319KTtcbiAgICB9XG5cbiAgICBtYXJrTmV3c0FzUmVhZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfUkVBRCwgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgbWFya05ld3NBc0Rpc3BsYXllZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfRElTUExBWUVELCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBsb2FkQ29uZmlnKG9wdGlvbnM6IHtsb2NhbDogYm9vbGVhbn0pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkxPQURfQ09ORklHLCBkYXRhOiBvcHRpb25zfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZEeW5hbWljVGhlbWVGaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZJbnZlcnNpb25GaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2SW52ZXJzaW9uRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfSU5WRVJTSU9OX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZTdGF0aWNUaGVtZXModGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX1NUQVRJQ19USEVNRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2U3RhdGljVGhlbWVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX1NUQVRJQ19USEVNRVN9KTtcbiAgICB9XG5cbiAgICBzdGFydEFjdGl2YXRpb24oZW1haWw6IHN0cmluZywga2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNUQVJUX0FDVElWQVRJT04sIGRhdGE6IHtlbWFpbCwga2V5fX0pO1xuICAgIH1cblxuICAgIHJlc2V0QWN0aXZhdGlvbigpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0FDVElWQVRJT059KTtcbiAgICB9XG5cbiAgICBhc3luYyBoaWRlSGlnaGxpZ2h0cyhpZHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5ISURFX0hJR0hMSUdIVFMsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIGRpc2Nvbm5lY3QoKTogdm9pZCB7XG4gICAgICAgIGlmICh0aGlzLmNoYW5nZVN1YnNjcmliZXJzLnNpemUgPiAwKSB7XG4gICAgICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzLmNsZWFyKCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UucmVtb3ZlTGlzdGVuZXIodGhpcy5vbkNoYW5nZXNSZWNlaXZlZCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJleHBvcnQgZW51bSBUaGVtZUVuZ2luZSB7XG4gICAgY3NzRmlsdGVyID0gJ2Nzc0ZpbHRlcicsXG4gICAgc3ZnRmlsdGVyID0gJ3N2Z0ZpbHRlcicsXG4gICAgc3RhdGljVGhlbWUgPSAnc3RhdGljVGhlbWUnLFxuICAgIGR5bmFtaWNUaGVtZSA9ICdkeW5hbWljVGhlbWUnXG59XG4iLCJpbXBvcnQge2lzTW9iaWxlfSBmcm9tICcuLi91dGlscy9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcblxuZXhwb3J0IGZ1bmN0aW9uIGNsYXNzZXMoLi4uYXJnczogQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGJvb2xlYW59Pik6IHN0cmluZyB7XG4gICAgY29uc3QgY2xhc3Nlczogc3RyaW5nW10gPSBbXTtcbiAgICBhcmdzLmZpbHRlcigoYykgPT4gQm9vbGVhbihjKSkuZm9yRWFjaCgoYykgPT4ge1xuICAgICAgICBpZiAodHlwZW9mIGMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goYyk7XG4gICAgICAgIH0gZWxzZSBpZiAodHlwZW9mIGMgPT09ICdvYmplY3QnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goLi4uT2JqZWN0LmtleXMoYykuZmlsdGVyKChrZXkpID0+IEJvb2xlYW4oY1trZXldKSkpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIGNsYXNzZXMuam9pbignICcpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcG9zZTxUIGV4dGVuZHMgTWFsZXZpYy5Db21wb25lbnQ+KHR5cGU6IFQsIC4uLndyYXBwZXJzOiBBcnJheTwodDogVCkgPT4gVD4pOiBUIHtcbiAgICByZXR1cm4gd3JhcHBlcnMucmVkdWNlKCh0LCB3KSA9PiB3KHQpLCB0eXBlKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG9wZW5GaWxlKG9wdGlvbnM6IHtleHRlbnNpb25zOiBzdHJpbmdbXX0sIGNhbGxiYWNrOiAoY29udGVudDogc3RyaW5nKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgY29uc3QgaW5wdXQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpbnB1dCcpO1xuICAgIGlucHV0LnR5cGUgPSAnZmlsZSc7XG4gICAgaW5wdXQuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBpZiAob3B0aW9ucy5leHRlbnNpb25zICYmIG9wdGlvbnMuZXh0ZW5zaW9ucy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGlucHV0LmFjY2VwdCA9IG9wdGlvbnMuZXh0ZW5zaW9ucy5tYXAoKGV4dCkgPT4gYC4ke2V4dH1gKS5qb2luKCcsJyk7XG4gICAgfVxuICAgIGNvbnN0IHJlYWRlciA9IG5ldyBGaWxlUmVhZGVyKCk7XG4gICAgcmVhZGVyLm9ubG9hZGVuZCA9ICgpID0+IGNhbGxiYWNrKHJlYWRlci5yZXN1bHQgYXMgc3RyaW5nKTtcbiAgICBpbnB1dC5vbmNoYW5nZSA9ICgpID0+IHtcbiAgICAgICAgaWYgKGlucHV0LmZpbGVzIVswXSkge1xuICAgICAgICAgICAgcmVhZGVyLnJlYWRBc1RleHQoaW5wdXQuZmlsZXMhWzBdKTtcbiAgICAgICAgICAgIGRvY3VtZW50LmJvZHkucmVtb3ZlQ2hpbGQoaW5wdXQpO1xuICAgICAgICB9XG4gICAgfTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGlucHV0KTtcbiAgICBpbnB1dC5jbGljaygpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2F2ZUZpbGUobmFtZTogc3RyaW5nLCBjb250ZW50OiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xuICAgIGEuaHJlZiA9IFVSTC5jcmVhdGVPYmplY3RVUkwobmV3IEJsb2IoW2NvbnRlbnRdKSk7XG4gICAgYS5kb3dubG9hZCA9IG5hbWU7XG4gICAgYS5jbGljaygpO1xufVxuXG50eXBlIEFueVZvaWRGdW5jdGlvbiA9ICguLi5hcmdzOiBhbnlbXSkgPT4gdm9pZDtcblxuZXhwb3J0IGZ1bmN0aW9uIHRocm90dGxlPEYgZXh0ZW5kcyBBbnlWb2lkRnVuY3Rpb24+KGNhbGxiYWNrOiBGKTogRiB7XG4gICAgbGV0IGZyYW1lSWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICAgIHJldHVybiAoKC4uLmFyZ3M6IGFueVtdKSA9PiB7XG4gICAgICAgIGlmICghZnJhbWVJZCkge1xuICAgICAgICAgICAgY2FsbGJhY2soLi4uYXJncyk7XG4gICAgICAgICAgICBmcmFtZUlkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IChmcmFtZUlkID0gbnVsbCkpO1xuICAgICAgICB9XG4gICAgfSkgYXMgRjtcbn1cblxuaW50ZXJmYWNlIFN3aXBlRXZlbnRPYmplY3Qge1xuICAgIGNsaWVudFg6IG51bWJlcjtcbiAgICBjbGllbnRZOiBudW1iZXI7XG59XG5cbnR5cGUgU3dpcGVFdmVudEhhbmRsZXI8VCA9IHZvaWQ+ID0gKGU6IFN3aXBlRXZlbnRPYmplY3QsIG5hdGl2ZUV2ZW50OiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gVDtcbnR5cGUgU3RhcnRTd2lwZUhhbmRsZXIgPSBTd2lwZUV2ZW50SGFuZGxlcjx7bW92ZTogU3dpcGVFdmVudEhhbmRsZXI7IHVwOiBTd2lwZUV2ZW50SGFuZGxlcn0+O1xuXG5mdW5jdGlvbiBvblN3aXBlU3RhcnQoXG4gICAgc3RhcnRFdmVudE9iajogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQsXG4gICAgc3RhcnRIYW5kbGVyOiBTdGFydFN3aXBlSGFuZGxlcixcbik6IHZvaWQge1xuICAgIGNvbnN0IGlzVG91Y2hFdmVudCA9XG4gICAgICAgIHR5cGVvZiBUb3VjaEV2ZW50ICE9PSAndW5kZWZpbmVkJyAmJlxuICAgICAgICBzdGFydEV2ZW50T2JqIGluc3RhbmNlb2YgVG91Y2hFdmVudDtcbiAgICBjb25zdCB0b3VjaElkID0gaXNUb3VjaEV2ZW50XG4gICAgICAgID8gKHN0YXJ0RXZlbnRPYmopLmNoYW5nZWRUb3VjaGVzWzBdLmlkZW50aWZpZXJcbiAgICAgICAgOiBudWxsO1xuICAgIGNvbnN0IHBvaW50ZXJNb3ZlRXZlbnQgPSBpc1RvdWNoRXZlbnQgPyAndG91Y2htb3ZlJyA6ICdtb3VzZW1vdmUnO1xuICAgIGNvbnN0IHBvaW50ZXJVcEV2ZW50ID0gaXNUb3VjaEV2ZW50ID8gJ3RvdWNoZW5kJyA6ICdtb3VzZXVwJztcblxuICAgIGlmICghaXNUb3VjaEV2ZW50KSB7XG4gICAgICAgIHN0YXJ0RXZlbnRPYmoucHJldmVudERlZmF1bHQoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBnZXRTd2lwZUV2ZW50T2JqZWN0KGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSB7XG4gICAgICAgIGNvbnN0IHtjbGllbnRYLCBjbGllbnRZfSA9IGlzVG91Y2hFdmVudFxuICAgICAgICAgICAgPyBnZXRUb3VjaChlIGFzIFRvdWNoRXZlbnQpXG4gICAgICAgICAgICA6IGUgYXMgTW91c2VFdmVudDtcbiAgICAgICAgcmV0dXJuIHtjbGllbnRYLCBjbGllbnRZfTtcbiAgICB9XG5cbiAgICBjb25zdCBzdGFydFNFID0gZ2V0U3dpcGVFdmVudE9iamVjdChzdGFydEV2ZW50T2JqKTtcbiAgICBjb25zdCB7bW92ZTogbW92ZUhhbmRsZXIsIHVwOiB1cEhhbmRsZXJ9ID0gc3RhcnRIYW5kbGVyKHN0YXJ0U0UsIHN0YXJ0RXZlbnRPYmopO1xuXG4gICAgZnVuY3Rpb24gZ2V0VG91Y2goZTogVG91Y2hFdmVudCkge1xuICAgICAgICByZXR1cm4gQXJyYXkuZnJvbShlLmNoYW5nZWRUb3VjaGVzKS5maW5kKFxuICAgICAgICAgICAgKHtpZGVudGlmaWVyOiBpZH0pID0+IGlkID09PSB0b3VjaElkLFxuICAgICAgICApITtcbiAgICB9XG5cbiAgICBjb25zdCBvblBvaW50ZXJNb3ZlID0gdGhyb3R0bGUoKGUpID0+IHtcbiAgICAgICAgY29uc3Qgc2UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KGUpO1xuICAgICAgICBtb3ZlSGFuZGxlcihzZSwgZSk7XG4gICAgfSk7XG5cbiAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIHVuc3Vic2NyaWJlKCk7XG4gICAgICAgIGNvbnN0IHNlID0gZ2V0U3dpcGVFdmVudE9iamVjdChlKTtcbiAgICAgICAgdXBIYW5kbGVyKHNlLCBlKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB1bnN1YnNjcmliZSgpIHtcbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSk7XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCk7XG4gICAgfVxuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIocG9pbnRlck1vdmVFdmVudCwgb25Qb2ludGVyTW92ZSwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyVXBFdmVudCwgb25Qb2ludGVyVXAsIHtwYXNzaXZlOiB0cnVlfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVTd2lwZUhhbmRsZXIoc3RhcnRIYW5kbGVyOiBTdGFydFN3aXBlSGFuZGxlcik6IChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gdm9pZCB7XG4gICAgcmV0dXJuIChlOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCkgPT4gb25Td2lwZVN0YXJ0KGUsIHN0YXJ0SGFuZGxlcik7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBnZXRGb250TGlzdCgpOiBQcm9taXNlPHN0cmluZ1tdPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlPHN0cmluZ1tdPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBpZiAoIWNocm9tZS5mb250U2V0dGluZ3MpIHtcbiAgICAgICAgICAgIC8vIFRvZG86IFJlbW92ZSBpdCBhcyBzb29uIGFzIEZpcmVmb3ggYW5kIEVkZ2UgZ2V0IHN1cHBvcnQuXG4gICAgICAgICAgICByZXNvbHZlKFtcbiAgICAgICAgICAgICAgICAnc2VyaWYnLFxuICAgICAgICAgICAgICAgICdzYW5zLXNlcmlmJyxcbiAgICAgICAgICAgICAgICAnbW9ub3NwYWNlJyxcbiAgICAgICAgICAgICAgICAnY3Vyc2l2ZScsXG4gICAgICAgICAgICAgICAgJ2ZhbnRhc3knLFxuICAgICAgICAgICAgICAgICdzeXN0ZW0tdWknLFxuICAgICAgICAgICAgXSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY2hyb21lLmZvbnRTZXR0aW5ncy5nZXRGb250TGlzdCgobGlzdCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgZm9udHMgPSBsaXN0Lm1hcCgoZikgPT4gZi5mb250SWQpO1xuICAgICAgICAgICAgcmVzb2x2ZShmb250cyk7XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG50eXBlIEV4dGVuc2lvblBhZ2UgPSAnZGV2dG9vbHMnIHwgJ29wdGlvbnMnIHwgJ3N0eWxlc2hlZXQtZWRpdG9yJztcblxuLy8gVE9ETyhBbnRvbik6IFRoZXJlIG11c3QgYmUgYSBiZXR0ZXIgd2F5IHRvIGRvIHRoaXNcbi8vIFRoaXMgZnVuY3Rpb24gcGluZy1wb25ncyBhIG1lc3NhZ2UgdG8gcG9zc2libGUgRGV2VG9vbHMgcG9wdXBzLlxuLy8gVGhpcyBmdW5jdGlvbiBzaG91bGQgaGF2ZSByZWFzb25hYmxlIHBlcmZvcm1hbmNlIHNpbmNlIGl0IHNlbmRzXG4vLyBtZXNzYWdlcyBvbmx5IHRvIHBvcHVwcyBhbmQgbm90IHJlZ3VsYXIgd2luZG93cy5cbmFzeW5jIGZ1bmN0aW9uIGdldEV4dGVuc2lvblBhZ2VUYWJNVjMoKTogUHJvbWlzZTxjaHJvbWUudGFicy5UYWIgfCBudWxsPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGNocm9tZS53aW5kb3dzLmdldEFsbCh7XG4gICAgICAgICAgICBwb3B1bGF0ZTogdHJ1ZSxcbiAgICAgICAgICAgIHdpbmRvd1R5cGVzOiBbJ3BvcHVwJ10sXG4gICAgICAgIH0sICh3KSA9PiB7XG4gICAgICAgICAgICBjb25zdCByZXNwb25zZXM6IEFycmF5PFByb21pc2U8c3RyaW5nPj4gPSBbXTtcbiAgICAgICAgICAgIGxldCBmb3VuZCA9IGZhbHNlO1xuICAgICAgICAgICAgZm9yIChjb25zdCB3aW5kb3cgb2Ygdykge1xuICAgICAgICAgICAgICAgIGNvbnN0IHJlc3BvbnNlID0gY2hyb21lLnRhYnMuc2VuZE1lc3NhZ2U8c3RyaW5nLCAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19wb25nJz4od2luZG93LnRhYnMhWzBdIS5pZCEsICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BpbmcnLCB7ZnJhbWVJZDogMH0pO1xuICAgICAgICAgICAgICAgIHJlc3BvbnNlLnRoZW4oKHJlc3BvbnNlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChyZXNwb25zZSA9PT0gJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZycpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGZvdW5kID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJlc29sdmUod2luZG93LnRhYnMhWzBdKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgIHJlc3BvbnNlcy5wdXNoKHJlc3BvbnNlKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIFByb21pc2UuYWxsKHJlc3BvbnNlcykudGhlbigoKSA9PiAhZm91bmQgJiYgcmVzb2x2ZShudWxsKSk7XG4gICAgICAgIH0pO1xuICAgIH0pO1xufVxuXG5hc3luYyBmdW5jdGlvbiBnZXRFeHRlbnNpb25QYWdlVGFiKHVybDogc3RyaW5nKTogUHJvbWlzZTxjaHJvbWUudGFicy5UYWIgfCBudWxsPiB7XG4gICAgaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAgICAgcmV0dXJuIGdldEV4dGVuc2lvblBhZ2VUYWJNVjMoKTtcbiAgICB9XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlPGNocm9tZS50YWJzLlRhYj4oKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLnRhYnMucXVlcnkoe1xuICAgICAgICAgICAgdXJsLFxuICAgICAgICB9LCAoW3RhYl0pID0+IHJlc29sdmUodGFiIHx8IG51bGwpKTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5FeHRlbnNpb25QYWdlKHBhZ2U6IEV4dGVuc2lvblBhZ2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB1cmwgPSBjaHJvbWUucnVudGltZS5nZXRVUkwoYC91aS8ke3BhZ2V9L2luZGV4Lmh0bWxgKTtcbiAgICBpZiAoaXNNb2JpbGUgfHwgcGFnZSA9PT0gJ29wdGlvbnMnKSB7XG4gICAgICAgIGNvbnN0IGV4dGVuc2lvblBhZ2VUYWIgPSBhd2FpdCBnZXRFeHRlbnNpb25QYWdlVGFiKHVybCk7XG4gICAgICAgIGlmIChleHRlbnNpb25QYWdlVGFiICE9PSBudWxsKSB7XG4gICAgICAgICAgICBjaHJvbWUudGFicy51cGRhdGUoZXh0ZW5zaW9uUGFnZVRhYi5pZCEsIHthY3RpdmU6IHRydWV9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuY3JlYXRlKHt1cmx9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uUGFnZVRhYiA9IGF3YWl0IGdldEV4dGVuc2lvblBhZ2VUYWIodXJsKTtcbiAgICAgICAgaWYgKGV4dGVuc2lvblBhZ2VUYWIgIT09IG51bGwpIHtcbiAgICAgICAgICAgIGNocm9tZS53aW5kb3dzLnVwZGF0ZShleHRlbnNpb25QYWdlVGFiLndpbmRvd0lkLCB7Zm9jdXNlZDogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUud2luZG93cy5jcmVhdGUoe1xuICAgICAgICAgICAgICAgIHR5cGU6ICdwb3B1cCcsXG4gICAgICAgICAgICAgICAgdXJsLFxuICAgICAgICAgICAgICAgIHdpZHRoOiA4MDAsXG4gICAgICAgICAgICAgICAgaGVpZ2h0OiA2MDAsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHdpbmRvdy5jbG9zZSgpO1xuICAgICAgICB9XG4gICAgfVxufVxuIiwiaW1wb3J0IHtjbGFzc2VzfSBmcm9tICcuLi91dGlscyc7XG5cbmZ1bmN0aW9uIHRvQXJyYXk8VD4oeDogVCB8IFRbXSk6IFRbXSB7XG4gICAgcmV0dXJuIEFycmF5LmlzQXJyYXkoeCkgPyB4IDogW3hdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbWVyZ2VDbGFzcyhcbiAgICBjbHM6IHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9IHwgQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0+LFxuICAgIHByb3BzQ2xzOiBzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fSB8IEFycmF5PHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9PiB8IHVuZGVmaW5lZFxuKTogc3RyaW5nIHtcbiAgICBjb25zdCBub3JtYWxpemVkID0gdG9BcnJheShjbHMpLmNvbmNhdCh0b0FycmF5KHByb3BzQ2xzKSk7XG4gICAgcmV0dXJuIGNsYXNzZXMoLi4ubm9ybWFsaXplZCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBvbWl0QXR0cnMob21pdDogc3RyaW5nW10sIGF0dHJzOiBNYWxldmljLk5vZGVBdHRycyk6IE1hbGV2aWMuTm9kZUF0dHJzPEVsZW1lbnQsIEVsZW1lbnQ+IHtcbiAgICBjb25zdCByZXN1bHQ6IE1hbGV2aWMuTm9kZUF0dHJzID0ge307XG4gICAgT2JqZWN0LmtleXMoYXR0cnMpLmZvckVhY2goKGtleSkgPT4ge1xuICAgICAgICBpZiAob21pdC5pbmRleE9mKGtleSkgPCAwKSB7XG4gICAgICAgICAgICByZXN1bHRba2V5XSA9IGF0dHJzW2tleV07XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNFbGVtZW50SGlkZGVuKGVsZW1lbnQ6IEhUTUxFbGVtZW50KTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIGVsZW1lbnQub2Zmc2V0UGFyZW50ID09PSBudWxsO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHttZXJnZUNsYXNzLCBvbWl0QXR0cnN9IGZyb20gJy4uL3V0aWxzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQnV0dG9uKHByb3BzOiBNYWxldmljLk5vZGVBdHRycywgLi4uY2hpbGRyZW46IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ2J1dHRvbicsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJ10sIHByb3BzKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxidXR0b24gY2xhc3M9e2Nsc30gey4uLmF0dHJzfT5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnV0dG9uX193cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVufVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L2J1dHRvbj5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZnVuY3Rpb24gQ29udHJvbEdyb3VwKFxuICAgIHByb3BzOiB7Y2xhc3M/OiBzdHJpbmd9LFxuICAgIGNvbnRyb2w6IE1hbGV2aWMuU3BlYyxcbiAgICBkZXNjcmlwdGlvbjogTWFsZXZpYy5TcGVjLFxuKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICB7Y29udHJvbH1cbiAgICAgICAgICAgIHtkZXNjcmlwdGlvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIENvbnRyb2wocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2NvbnRyb2wnLCBwcm9wcy5jbGFzc119ID5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gRGVzY3JpcHRpb24ocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2Rlc2NyaXB0aW9uJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihDb250cm9sR3JvdXAsIHtDb250cm9sLCBEZXNjcmlwdGlvbn0pO1xuIiwiLy8gZXZhbE1hdGggaXMgYSBmdW5jdGlvbiB0aGF0J3MgYWJsZSB0byBldmFsdWF0ZXMgYSBtYXRoZW1hdGljYWwgZXhwcmVzc2lvbiBhbmQgcmV0dXJuIGl0J3Mgb3V0cHV0LlxuLy9cbi8vIEludGVybmFsbHkgaXQgdXNlcyB0aGUgU2h1bnRpbmcgWWFyZCBhbGdvcml0aG0uIEZpcnN0IGl0IHByb2R1Y2VzIGEgcmV2ZXJzZSBwb2xpc2ggbm90YXRpb24oUlBOKSBzdGFjay5cbi8vIEV4YW1wbGU6IDEgKyAyICogMyAtPiBbMSwgMiwgMywgKiwgK10gd2hpY2ggd2l0aCBwYXJlbnRoZXNlcyBtZWFucyAxICgyIDMgKikgK1xuLy9cbi8vIFRoZW4gaXQgZXZhbHVhdGVzIHRoZSBSUE4gc3RhY2sgYW5kIHJldHVybnMgdGhlIG91dHB1dC5cbmV4cG9ydCBmdW5jdGlvbiBldmFsTWF0aChleHByZXNzaW9uOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIC8vIFN0YWNrIHdoZXJlIG9wZXJhdG9ycyAmIG51bWJlcnMgYXJlIHN0b3JlZCBpbiBSUE4uXG4gICAgY29uc3QgcnBuU3RhY2s6IHN0cmluZ1tdID0gW107XG4gICAgLy8gVGhlIHdvcmtpbmcgc3RhY2sgd2hlcmUgbmV3IHRva2VucyBhcmUgcHVzaGVkLlxuICAgIGNvbnN0IHdvcmtpbmdTdGFjazogc3RyaW5nW10gPSBbXTtcblxuICAgIGxldCBsYXN0VG9rZW46IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICAvLyBJdGVyYXRlIG92ZXIgdGhlIGV4cHJlc3Npb24uXG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IGV4cHJlc3Npb24ubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3QgdG9rZW4gPSBleHByZXNzaW9uW2ldO1xuXG4gICAgICAgIC8vIFNraXAgaWYgdGhlIHRva2VuIGlzIGVtcHR5IG9yIGEgd2hpdGVzcGFjZS5cbiAgICAgICAgaWYgKCF0b2tlbiB8fCB0b2tlbiA9PT0gJyAnKSB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIElzIHRoZSB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICBpZiAob3BlcmF0b3JzLmhhcyh0b2tlbikpIHtcbiAgICAgICAgICAgIGNvbnN0IG9wID0gb3BlcmF0b3JzLmdldCh0b2tlbik7XG5cbiAgICAgICAgICAgIC8vIEdvIHRyb3VnaCB0aGUgd29ya2luZ3N0YWNrIGFuZCBkZXRlcm1pbmUgaXQncyBwbGFjZSBpbiB0aGUgd29ya2luZ1N0YWNrXG4gICAgICAgICAgICB3aGlsZSAod29ya2luZ1N0YWNrLmxlbmd0aCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGN1cnJlbnRPcCA9IG9wZXJhdG9ycy5nZXQod29ya2luZ1N0YWNrWzBdKTtcbiAgICAgICAgICAgICAgICBpZiAoIWN1cnJlbnRPcCkge1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICAvLyBJcyB0aGUgY3VycmVudCBvcGVyYXRpb24gZXF1YWwgb3IgbGVzcyB0aGFuIHRoZSBjdXJyZW50IG9wZXJhdGlvbj9cbiAgICAgICAgICAgICAgICAvLyBUaGVuIG1vdmUgdGhhdCBvcGVyYXRpb24gdG8gdGhlIHJwblN0YWNrLlxuICAgICAgICAgICAgICAgIGlmIChvcCEubGVzc09yRXF1YWxUaGFuKGN1cnJlbnRPcCkpIHtcbiAgICAgICAgICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh3b3JraW5nU3RhY2suc2hpZnQoKSEpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIC8vIEFkZCB0aGUgb3BlcmF0aW9uIHRvIHRoZSB3b3JraW5nU3RhY2suXG4gICAgICAgICAgICB3b3JraW5nU3RhY2sudW5zaGlmdCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSB3YXMgdGhlIGxhc3QgdG9rZW4gYSBvcGVyYXRvcj9cbiAgICAgICAgfSBlbHNlIGlmICghbGFzdFRva2VuIHx8IG9wZXJhdG9ycy5oYXMobGFzdFRva2VuKSkge1xuICAgICAgICAgICAgcnBuU3RhY2sucHVzaCh0b2tlbik7XG4gICAgICAgIC8vIE90aGVyd2lzZSBqdXN0IGFwcGVuZCB0aGUgcmVzdWx0IHRvIHRoZSBsYXN0IHRva2VuKGUuZy4gbXVsdGlwbGUgZGlnaXRzIG51bWJlcnMpLlxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcnBuU3RhY2tbcnBuU3RhY2subGVuZ3RoIC0gMV0gKz0gdG9rZW47XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2V0IHRoZSBsYXN0IHRva2VuLlxuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbjtcbiAgICB9XG5cbiAgICAvLyBQdXNoIHRoZSB3b3JraW5nIHN0YWNrIG9uIHRvcCBvZiB0aGUgcnBuU3RhY2suXG4gICAgcnBuU3RhY2sucHVzaCguLi53b3JraW5nU3RhY2spO1xuXG4gICAgLy8gTm93IGV2YWx1YXRlIHRoZSBycG5TdGFjay5cbiAgICBjb25zdCBzdGFjazogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gcnBuU3RhY2subGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHJwblN0YWNrW2ldKTtcbiAgICAgICAgaWYgKG9wKSB7XG4gICAgICAgICAgICAvLyBHZXQgdGhlIGFyZ3VtZW50cyBvZiBmb3IgdGhlIG9wZXJhdGlvbihmaXJzdCB0d28gaW4gdGhlIHN0YWNrKS5cbiAgICAgICAgICAgIGNvbnN0IGFyZ3MgPSBzdGFjay5zcGxpY2UoMCwgMik7XG4gICAgICAgICAgICAvLyBFeGN1dGUgaXQsIGJlY2F1c2Ugb2YgcmV2ZXJzZSBub3RhdGlvbiB3ZSBmaXJzdCBwYXNzIHNlY29uZCBpdGVtIHRoZW4gdGhlIGZpcnN0IGl0ZW0uXG4gICAgICAgICAgICBzdGFjay5wdXNoKG9wLmV4ZWMoYXJnc1sxXSwgYXJnc1swXSkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgLy8gQWRkIHRoZSBudW1iZXIgdG8gdGhlIHN0YWNrLlxuICAgICAgICAgICAgc3RhY2sudW5zaGlmdChwYXJzZUZsb2F0KHJwblN0YWNrW2ldKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gc3RhY2tbMF07XG59XG5cbi8vIE9wZXJhdG9yIGNsYXNzICBkZWZpbmVzIGEgb3BlcmF0b3IgdGhhdCBjYW4gYmUgcGFyc2VkICYgZXZhbHVhdGVkIGJ5IGV2YWxNYXRoLlxuY2xhc3MgT3BlcmF0b3Ige1xuICAgIHByaXZhdGUgcHJlY2VuZGNlOiBudW1iZXI7XG4gICAgcHJpdmF0ZSBleGVjTWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXI7XG5cbiAgICBjb25zdHJ1Y3RvcihwcmVjZWRlbmNlOiBudW1iZXIsIG1ldGhvZDogKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcikgPT4gbnVtYmVyKSB7XG4gICAgICAgIHRoaXMucHJlY2VuZGNlID0gcHJlY2VkZW5jZTtcbiAgICAgICAgdGhpcy5leGVjTWV0aG9kID0gbWV0aG9kO1xuICAgIH1cblxuICAgIGV4ZWMobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuZXhlY01ldGhvZChsZWZ0LCByaWdodCk7XG4gICAgfVxuXG4gICAgbGVzc09yRXF1YWxUaGFuKG9wOiBPcGVyYXRvcikge1xuICAgICAgICByZXR1cm4gdGhpcy5wcmVjZW5kY2UgPD0gb3AucHJlY2VuZGNlO1xuICAgIH1cbn1cblxuY29uc3Qgb3BlcmF0b3JzOiBSZWFkb25seTxNYXA8c3RyaW5nLCBPcGVyYXRvcj4+ID0gbmV3IE1hcChbXG4gICAgWycrJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCArIHJpZ2h0KV0sXG4gICAgWyctJywgbmV3IE9wZXJhdG9yKDEsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAtIHJpZ2h0KV0sXG4gICAgWycqJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAqIHJpZ2h0KV0sXG4gICAgWycvJywgbmV3IE9wZXJhdG9yKDIsIChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIgPT4gbGVmdCAvIHJpZ2h0KV0sXG5dKTtcbiIsImltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZH0gZnJvbSAnLi9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5sZXQgb3ZlcnJpZGU6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcblxubGV0IHF1ZXJ5OiBNZWRpYVF1ZXJ5TGlzdCB8IG51bGwgPSBudWxsO1xuY29uc3Qgb25DaGFuZ2U6ICh7bWF0Y2hlc306IHttYXRjaGVzOiBib29sZWFufSkgPT4gdm9pZCA9ICh7bWF0Y2hlc30pID0+IGxpc3RlbmVycy5mb3JFYWNoKChsaXN0ZW5lcikgPT4gbGlzdGVuZXIobWF0Y2hlcykpO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDwoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29sb3JTY2hlbWVDaGFuZ2VEZXRlY3RvcihjYWxsYmFjazogKGlzRGFyazogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICAgIGxpc3RlbmVycy5hZGQoY2FsbGJhY2spO1xuICAgIGlmIChxdWVyeSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIHF1ZXJ5ID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpO1xuICAgIGlmIChpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkKSB7XG4gICAgICAgIC8vIE1lZGlhUXVlcnlMaXN0IGNoYW5nZSBldmVudCBpcyBub3QgY2FuY2VsbGFibGUgYW5kIGRvZXMgbm90IGJ1YmJsZVxuICAgICAgICBxdWVyeS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkuYWRkTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHN0b3BDb2xvclNjaGVtZUNoYW5nZURldGVjdG9yKCk6IHZvaWQge1xuICAgIGlmICghcXVlcnkgfHwgIW9uQ2hhbmdlKSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgb25DaGFuZ2UpO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIHF1ZXJ5LnJlbW92ZUxpc3RlbmVyKG9uQ2hhbmdlKTtcbiAgICB9XG4gICAgbGlzdGVuZXJzLmNsZWFyKCk7XG4gICAgcXVlcnkgPSBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZW11bGF0ZUNvbG9yU2NoZW1lKGNvbG9yU2NoZW1lOiAnbGlnaHQnIHwgJ2RhcmsnKTogdm9pZCB7XG4gICAgaWYgKF9fVEVTVF9fKSB7XG4gICAgICAgIGNvbnN0IGlzRGFyayA9IGNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgICAgIG92ZXJyaWRlID0gaXNEYXJrO1xuICAgICAgICBsaXN0ZW5lcnMuZm9yRWFjaCgobCkgPT4gbChpc0RhcmspKTtcbiAgICB9XG59XG5cbmV4cG9ydCBjb25zdCBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCA9ICgpOiBib29sZWFuID0+IChfX1RFU1RfXyAmJiB0eXBlb2Ygb3ZlcnJpZGUgPT09ICdib29sZWFuJykgPyBvdmVycmlkZSA6IChxdWVyeSB8fCBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJykpLm1hdGNoZXM7XG4iLCJleHBvcnQgaW50ZXJmYWNlIFRleHRSYW5nZSB7XG4gICAgc3RhcnQ6IG51bWJlcjtcbiAgICBlbmQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHRQb3NpdGlvbk1lc3NhZ2UodGV4dDogc3RyaW5nLCBpbmRleDogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBpZiAoIWlzRmluaXRlKGluZGV4KSkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoYFdyb25nIGNoYXIgaW5kZXggJHtpbmRleH1gKTtcbiAgICB9XG4gICAgbGV0IG1lc3NhZ2UgPSAnJztcbiAgICBsZXQgbGluZSA9IDA7XG4gICAgbGV0IHByZXZMbjogbnVtYmVyO1xuICAgIGxldCBuZXh0TG4gPSAwO1xuICAgIGRvIHtcbiAgICAgICAgbGluZSsrO1xuICAgICAgICBwcmV2TG4gPSBuZXh0TG47XG4gICAgICAgIG5leHRMbiA9IHRleHQuaW5kZXhPZignXFxuJywgcHJldkxuICsgMSk7XG4gICAgfSB3aGlsZSAobmV4dExuID49IDAgJiYgbmV4dExuIDw9IGluZGV4KTtcbiAgICBjb25zdCBjb2x1bW4gPSBpbmRleCAtIHByZXZMbjtcbiAgICBtZXNzYWdlICs9IGBsaW5lICR7bGluZX0sIGNvbHVtbiAke2NvbHVtbn1gO1xuICAgIG1lc3NhZ2UgKz0gJ1xcbic7XG4gICAgaWYgKGluZGV4IDwgdGV4dC5sZW5ndGgpIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyhwcmV2TG4gKyAxLCBuZXh0TG4pO1xuICAgIH0gZWxzZSB7XG4gICAgICAgIG1lc3NhZ2UgKz0gdGV4dC5zdWJzdHJpbmcodGV4dC5sYXN0SW5kZXhPZignXFxuJykgKyAxKTtcbiAgICB9XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBtZXNzYWdlICs9IGAke25ldyBBcnJheShjb2x1bW4pLmpvaW4oJy0nKX1eYDtcbiAgICByZXR1cm4gbWVzc2FnZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFRleHREaWZmSW5kZXgoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IHNob3J0ID0gTWF0aC5taW4oYS5sZW5ndGgsIGIubGVuZ3RoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNob3J0OyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGlmIChhLmxlbmd0aCAhPT0gYi5sZW5ndGgpIHtcbiAgICAgICAgcmV0dXJuIHNob3J0O1xuICAgIH1cbiAgICByZXR1cm4gLTE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUFycmF5KHRleHQ6IHN0cmluZyk6IHN0cmluZ1tdIHtcbiAgICByZXR1cm4gdGV4dC5yZXBsYWNlKC9cXHIvZywgJycpXG4gICAgICAgIC5zcGxpdCgnXFxuJylcbiAgICAgICAgLm1hcCgocykgPT4gcy50cmltKCkpXG4gICAgICAgIC5maWx0ZXIoKHMpID0+IHMpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0QXJyYXkoYXJyOiByZWFkb25seSBzdHJpbmdbXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGFyci5jb25jYXQoJycpLmpvaW4oJ1xcbicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlcyhyZWdleDogUmVnRXhwLCBpbnB1dDogc3RyaW5nLCBncm91cCA9IDApOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgbWF0Y2hlczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaChtW2dyb3VwXSk7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaGVzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0TWF0Y2hlc1dpdGhPZmZzZXRzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4ge1xuICAgIGNvbnN0IG1hdGNoZXM6IEFycmF5PHt0ZXh0OiBzdHJpbmc7IG9mZnNldDogbnVtYmVyfT4gPSBbXTtcbiAgICBsZXQgbTogUmVnRXhwTWF0Y2hBcnJheSB8IG51bGw7XG4gICAgd2hpbGUgKChtID0gcmVnZXguZXhlYyhpbnB1dCkpKSB7XG4gICAgICAgIG1hdGNoZXMucHVzaCh7dGV4dDogbVtncm91cF0sIG9mZnNldDogbS5pbmRleCF9KTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRTdHJpbmdTaXplKHZhbHVlOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIHJldHVybiB2YWx1ZS5sZW5ndGggKiAyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0SGFzaENvZGUodGV4dDogc3RyaW5nKTogbnVtYmVyIHtcbiAgICBjb25zdCBsZW4gPSB0ZXh0Lmxlbmd0aDtcbiAgICBsZXQgaGFzaCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBjID0gdGV4dC5jaGFyQ29kZUF0KGkpO1xuICAgICAgICBoYXNoID0gKChoYXNoIDw8IDUpIC0gaGFzaCArIGMpICYgNDI5NDk2NzI5NTtcbiAgICB9XG4gICAgcmV0dXJuIGhhc2g7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVSZWdFeHBTcGVjaWFsQ2hhcnMoaW5wdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGlucHV0LnJlcGxhY2VBbGwoL1tcXF4kLiorP1xcKFxcKVxcW1xcXXt9fFxcLVxcXFxdL2csICdcXFxcJCYnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFBhcmVudGhlc2VzUmFuZ2UoaW5wdXQ6IHN0cmluZywgc2VhcmNoU3RhcnRJbmRleCA9IDApOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICByZXR1cm4gZ2V0T3BlbkNsb3NlUmFuZ2UoaW5wdXQsIHNlYXJjaFN0YXJ0SW5kZXgsICcoJywgJyknLCBbXSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRPcGVuQ2xvc2VSYW5nZShcbiAgICBpbnB1dDogc3RyaW5nLFxuICAgIHNlYXJjaFN0YXJ0SW5kZXg6IG51bWJlcixcbiAgICBvcGVuVG9rZW46IHN0cmluZyxcbiAgICBjbG9zZVRva2VuOiBzdHJpbmcsXG4gICAgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10sXG4pOiBUZXh0UmFuZ2UgfCBudWxsIHtcbiAgICBsZXQgaW5kZXhPZjogKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBudW1iZXI7XG4gICAgaWYgKGV4Y2x1ZGVSYW5nZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIGluZGV4T2YgPSAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IGlucHV0LmluZGV4T2YodG9rZW4sIHBvcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgdG9rZW4sIHBvcywgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuXG4gICAgY29uc3Qge2xlbmd0aH0gPSBpbnB1dDtcbiAgICBsZXQgZGVwdGggPSAwO1xuICAgIGxldCBmaXJzdE9wZW5JbmRleCA9IC0xO1xuICAgIGZvciAobGV0IGkgPSBzZWFyY2hTdGFydEluZGV4OyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZmlyc3RPcGVuSW5kZXggPSBvcGVuSW5kZXg7XG4gICAgICAgICAgICBkZXB0aCsrO1xuICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGNsb3NlSW5kZXggPSBpbmRleE9mKGNsb3NlVG9rZW4sIGkpO1xuICAgICAgICAgICAgaWYgKGNsb3NlSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCBvcGVuSW5kZXggPSBpbmRleE9mKG9wZW5Ub2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAob3BlbkluZGV4IDwgMCB8fCBjbG9zZUluZGV4IDw9IG9wZW5JbmRleCkge1xuICAgICAgICAgICAgICAgIGRlcHRoLS07XG4gICAgICAgICAgICAgICAgaWYgKGRlcHRoID09PSAwKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7c3RhcnQ6IGZpcnN0T3BlbkluZGV4LCBlbmQ6IGNsb3NlSW5kZXggKyAxfTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgaSA9IGNsb3NlSW5kZXg7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICAgICAgaSA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZWFyY2g6IHN0cmluZywgcG9zaXRpb246IG51bWJlciwgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pIHtcbiAgICBjb25zdCBpID0gaW5wdXQuaW5kZXhPZihzZWFyY2gsIHBvc2l0aW9uKTtcbiAgICBjb25zdCBleGNsdXNpb24gPSBleGNsdWRlUmFuZ2VzLmZpbmQoKHIpID0+IGkgPj0gci5zdGFydCAmJiBpIDwgci5lbmQpO1xuICAgIGlmIChleGNsdXNpb24pIHtcbiAgICAgICAgcmV0dXJuIGluZGV4T2ZFeGNsdWRpbmcoaW5wdXQsIHNlYXJjaCwgZXhjbHVzaW9uLmVuZCwgZXhjbHVkZVJhbmdlcyk7XG4gICAgfVxuICAgIHJldHVybiBpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3BsaXRFeGNsdWRpbmcoaW5wdXQ6IHN0cmluZywgc2VwYXJhdG9yOiBzdHJpbmcsIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBjb21tYUluZGV4ID0gLTE7XG4gICAgbGV0IGN1cnJJbmRleCA9IDA7XG4gICAgd2hpbGUgKChjb21tYUluZGV4ID0gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VwYXJhdG9yLCBjdXJySW5kZXgsIGV4Y2x1ZGVSYW5nZXMpKSA+PSAwKSB7XG4gICAgICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCwgY29tbWFJbmRleCkudHJpbSgpKTtcbiAgICAgICAgY3VyckluZGV4ID0gY29tbWFJbmRleCArIDE7XG4gICAgfVxuICAgIHBhcnRzLnB1c2goaW5wdXQuc3Vic3RyaW5nKGN1cnJJbmRleCkudHJpbSgpKTtcbiAgICByZXR1cm4gcGFydHM7XG59XG4iLCJpbXBvcnQge2V2YWxNYXRofSBmcm9tICcuL21hdGgtZXZhbCc7XG5pbXBvcnQge2lzU3lzdGVtRGFya01vZGVFbmFibGVkfSBmcm9tICcuL21lZGlhLXF1ZXJ5JztcbmltcG9ydCB7Z2V0UGFyZW50aGVzZXNSYW5nZX0gZnJvbSAnLi90ZXh0JztcblxuZXhwb3J0IGludGVyZmFjZSBSR0JBIHtcbiAgICByOiBudW1iZXI7XG4gICAgZzogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbiAgICBhPzogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEhTTEEge1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgbDogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmNvbnN0IGhzbGFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEhTTEE+KCk7XG5jb25zdCByZ2JhUGFyc2VDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBSR0JBPigpO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb2xvcldpdGhDYWNoZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICAkY29sb3IgPSAkY29sb3IudHJpbSgpO1xuICAgIGlmIChyZ2JhUGFyc2VDYWNoZS5oYXMoJGNvbG9yKSkge1xuICAgICAgICByZXR1cm4gcmdiYVBhcnNlQ2FjaGUuZ2V0KCRjb2xvcikhO1xuICAgIH1cbiAgICAvLyBXZSBjYW5ub3QgX3JlYWxseV8gcGFyc2UgYW55IGNvbG9yIHdoaWNoIGhhcyB0aGUgY2FsYygpIGV4cHJlc3Npb24sXG4gICAgLy8gc28gd2UgdHJ5IG91ciBiZXN0IHRvIHJlbW92ZSB0aG9zZSBhbmQgdGhlbiBwYXJzZSB0aGUgdmFsdWUuXG4gICAgaWYgKCRjb2xvci5pbmNsdWRlcygnY2FsYygnKSkge1xuICAgICAgICAkY29sb3IgPSBsb3dlckNhbGNFeHByZXNzaW9uKCRjb2xvcik7XG4gICAgfVxuICAgIGNvbnN0IGNvbG9yID0gcGFyc2UoJGNvbG9yKTtcbiAgICBpZiAoY29sb3IpIHtcbiAgICAgICAgcmdiYVBhcnNlQ2FjaGUuc2V0KCRjb2xvciwgY29sb3IpO1xuICAgICAgICByZXR1cm4gY29sb3I7XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VUb0hTTFdpdGhDYWNoZShjb2xvcjogc3RyaW5nKTogSFNMQSB8IG51bGwge1xuICAgIGlmIChoc2xhUGFyc2VDYWNoZS5oYXMoY29sb3IpKSB7XG4gICAgICAgIHJldHVybiBoc2xhUGFyc2VDYWNoZS5nZXQoY29sb3IpITtcbiAgICB9XG4gICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcik7XG4gICAgaWYgKCFyZ2IpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGNvbnN0IGhzbCA9IHJnYlRvSFNMKHJnYik7XG4gICAgaHNsYVBhcnNlQ2FjaGUuc2V0KGNvbG9yLCBoc2wpO1xuICAgIHJldHVybiBoc2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGVhckNvbG9yQ2FjaGUoKTogdm9pZCB7XG4gICAgaHNsYVBhcnNlQ2FjaGUuY2xlYXIoKTtcbiAgICByZ2JhUGFyc2VDYWNoZS5jbGVhcigpO1xufVxuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9IU0xfYW5kX0hTVlxuZXhwb3J0IGZ1bmN0aW9uIGhzbFRvUkdCKHtoLCBzLCBsLCBhID0gMX06IEhTTEEpOiBSR0JBIHtcbiAgICBpZiAocyA9PT0gMCkge1xuICAgICAgICBjb25zdCBbciwgYiwgZ10gPSBbbCwgbCwgbF0ubWFwKCh4KSA9PiBNYXRoLnJvdW5kKHggKiAyNTUpKTtcbiAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICB9XG5cbiAgICBjb25zdCBjID0gKDEgLSBNYXRoLmFicygyICogbCAtIDEpKSAqIHM7XG4gICAgY29uc3QgeCA9IGMgKiAoMSAtIE1hdGguYWJzKChoIC8gNjApICUgMiAtIDEpKTtcbiAgICBjb25zdCBtID0gbCAtIGMgLyAyO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IChcbiAgICAgICAgaCA8IDYwID8gW2MsIHgsIDBdIDpcbiAgICAgICAgICAgIGggPCAxMjAgPyBbeCwgYywgMF0gOlxuICAgICAgICAgICAgICAgIGggPCAxODAgPyBbMCwgYywgeF0gOlxuICAgICAgICAgICAgICAgICAgICBoIDwgMjQwID8gWzAsIHgsIGNdIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIGggPCAzMDAgPyBbeCwgMCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIFtjLCAwLCB4XVxuICAgICkubWFwKChuKSA9PiBNYXRoLnJvdW5kKChuICsgbSkgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IU0woe3I6IHIyNTUsIGc6IGcyNTUsIGI6IGIyNTUsIGEgPSAxfTogUkdCQSk6IEhTTEEge1xuICAgIGNvbnN0IHIgPSByMjU1IC8gMjU1O1xuICAgIGNvbnN0IGcgPSBnMjU1IC8gMjU1O1xuICAgIGNvbnN0IGIgPSBiMjU1IC8gMjU1O1xuXG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgYyA9IG1heCAtIG1pbjtcblxuICAgIGNvbnN0IGwgPSAobWF4ICsgbWluKSAvIDI7XG5cbiAgICBpZiAoYyA9PT0gMCkge1xuICAgICAgICByZXR1cm4ge2g6IDAsIHM6IDAsIGwsIGF9O1xuICAgIH1cblxuICAgIGxldCBoID0gKFxuICAgICAgICBtYXggPT09IHIgPyAoKChnIC0gYikgLyBjKSAlIDYpIDpcbiAgICAgICAgICAgIG1heCA9PT0gZyA/ICgoYiAtIHIpIC8gYyArIDIpIDpcbiAgICAgICAgICAgICAgICAoKHIgLSBnKSAvIGMgKyA0KVxuICAgICkgKiA2MDtcbiAgICBpZiAoaCA8IDApIHtcbiAgICAgICAgaCArPSAzNjA7XG4gICAgfVxuXG4gICAgY29uc3QgcyA9IGMgLyAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpO1xuXG4gICAgcmV0dXJuIHtoLCBzLCBsLCBhfTtcbn1cblxuZnVuY3Rpb24gdG9GaXhlZChuOiBudW1iZXIsIGRpZ2l0cyA9IDApOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVkID0gbi50b0ZpeGVkKGRpZ2l0cyk7XG4gICAgaWYgKGRpZ2l0cyA9PT0gMCkge1xuICAgICAgICByZXR1cm4gZml4ZWQ7XG4gICAgfVxuICAgIGNvbnN0IGRvdCA9IGZpeGVkLmluZGV4T2YoJy4nKTtcbiAgICBpZiAoZG90ID49IDApIHtcbiAgICAgICAgY29uc3QgemVyb3NNYXRjaCA9IGZpeGVkLm1hdGNoKC8wKyQvKTtcbiAgICAgICAgaWYgKHplcm9zTWF0Y2gpIHtcbiAgICAgICAgICAgIGlmICh6ZXJvc01hdGNoLmluZGV4ID09PSBkb3QgKyAxKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCBkb3QpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZpeGVkLnN1YnN0cmluZygwLCB6ZXJvc01hdGNoLmluZGV4KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZml4ZWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZ2JUb1N0cmluZyhyZ2I6IFJHQkEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtyLCBnLCBiLCBhfSA9IHJnYjtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgcmdiYSgke3RvRml4ZWQocil9LCAke3RvRml4ZWQoZyl9LCAke3RvRml4ZWQoYil9LCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgcmdiKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0pYDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvSGV4U3RyaW5nKHtyLCBnLCBiLCBhfTogUkdCQSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAjJHsoYSAhPSBudWxsICYmIGEgPCAxID8gW3IsIGcsIGIsIE1hdGgucm91bmQoYSAqIDI1NSldIDogW3IsIGcsIGJdKS5tYXAoKHgpID0+IHtcbiAgICAgICAgcmV0dXJuIGAke3ggPCAxNiA/ICcwJyA6ICcnfSR7eC50b1N0cmluZygxNil9YDtcbiAgICB9KS5qb2luKCcnKX1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9TdHJpbmcoaHNsOiBIU0xBKTogc3RyaW5nIHtcbiAgICBjb25zdCB7aCwgcywgbCwgYX0gPSBoc2w7XG4gICAgaWYgKGEgIT0gbnVsbCAmJiBhIDwgMSkge1xuICAgICAgICByZXR1cm4gYGhzbGEoJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lLCAke3RvRml4ZWQoYSwgMil9KWA7XG4gICAgfVxuICAgIHJldHVybiBgaHNsKCR7dG9GaXhlZChoKX0sICR7dG9GaXhlZChzICogMTAwKX0lLCAke3RvRml4ZWQobCAqIDEwMCl9JSlgO1xufVxuXG5jb25zdCByZ2JNYXRjaCA9IC9ecmdiYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoc2xNYXRjaCA9IC9eaHNsYT9cXChbXlxcKFxcKV0rXFwpJC87XG5jb25zdCBoZXhNYXRjaCA9IC9eI1swLTlhLWZdKyQvaTtcblxuY29uc3Qgc3VwcG9ydGVkQ29sb3JGdW5jcyA9IFtcbiAgICAnY29sb3InLFxuICAgICdjb2xvci1taXgnLFxuICAgICdod2InLFxuICAgICdsYWInLFxuICAgICdsY2gnLFxuICAgICdva2xhYicsXG4gICAgJ29rbGNoJyxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZSgkY29sb3I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBjID0gJGNvbG9yLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChjLmluY2x1ZGVzKCcoZnJvbSAnKSkge1xuICAgICAgICBpZiAoYy5pbmRleE9mKCcoZnJvbScpICE9PSBjLmxhc3RJbmRleE9mKCcoZnJvbScpKSB7XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChyZ2JNYXRjaCkpIHtcbiAgICAgICAgaWYgKGMuc3RhcnRzV2l0aCgncmdiKCMnKSB8fCBjLnN0YXJ0c1dpdGgoJ3JnYmEoIycpKSB7XG4gICAgICAgICAgICBpZiAoYy5sYXN0SW5kZXhPZigncmdiJykgPiAwKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZG9tUGFyc2VDb2xvcihjKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcGFyc2VSR0IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMubWF0Y2goaHNsTWF0Y2gpKSB7XG4gICAgICAgIHJldHVybiBwYXJzZUhTTChjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoZXhNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSGV4KGMpO1xuICAgIH1cblxuICAgIGlmIChrbm93bkNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldENvbG9yQnlOYW1lKGMpO1xuICAgIH1cblxuICAgIGlmIChzeXN0ZW1Db2xvcnMuaGFzKGMpKSB7XG4gICAgICAgIHJldHVybiBnZXRTeXN0ZW1Db2xvcihjKTtcbiAgICB9XG5cbiAgICBpZiAoYyA9PT0gJ3RyYW5zcGFyZW50Jykge1xuICAgICAgICByZXR1cm4ge3I6IDAsIGc6IDAsIGI6IDAsIGE6IDB9O1xuICAgIH1cblxuICAgIGlmIChcbiAgICAgICAgYy5lbmRzV2l0aCgnKScpICYmXG4gICAgICAgIHN1cHBvcnRlZENvbG9yRnVuY3Muc29tZShcbiAgICAgICAgICAgIChmbikgPT4gYy5zdGFydHNXaXRoKGZuKSAmJiBjW2ZuLmxlbmd0aF0gPT09ICcoJyAmJiBjLmxhc3RJbmRleE9mKGZuKSA9PT0gMFxuICAgICAgICApXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLnN0YXJ0c1dpdGgoJ2xpZ2h0LWRhcmsoJykgJiYgYy5lbmRzV2l0aCgnKScpKSB7XG4gICAgICAgIC8vIGxpZ2h0LWRhcmsoW2NvbG9yKCldLCBbY29sb3IoKV0pXG4gICAgICAgIGNvbnN0IG1hdGNoID0gYy5tYXRjaCgvXmxpZ2h0LWRhcmtcXChcXHMqKFthLXpdKyhcXCguKlxcKSk/KSxcXHMqKFthLXpdKyhcXCguKlxcKSk/KVxccypcXCkkLyk7XG4gICAgICAgIGlmIChtYXRjaCkge1xuICAgICAgICAgICAgY29uc3Qgc2NoZW1lQ29sb3IgPSBpc1N5c3RlbURhcmtNb2RlRW5hYmxlZCgpID8gbWF0Y2hbM10gOiBtYXRjaFsxXTtcbiAgICAgICAgICAgIHJldHVybiBwYXJzZShzY2hlbWVDb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0TnVtYmVycygkY29sb3I6IHN0cmluZykge1xuICAgIGNvbnN0IG51bWJlcnM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IHByZXZQb3MgPSAwO1xuICAgIGxldCBpc01pbmluZyA9IGZhbHNlO1xuICAgIC8vIEdldCB0aGUgZmlyc3QgYChgLlxuICAgIGNvbnN0IHN0YXJ0SW5kZXggPSAkY29sb3IuaW5kZXhPZignKCcpO1xuICAgICRjb2xvciA9ICRjb2xvci5zdWJzdHJpbmcoc3RhcnRJbmRleCArIDEsICRjb2xvci5sZW5ndGggLSAxKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8ICRjb2xvci5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBjID0gJGNvbG9yW2ldO1xuICAgICAgICAvLyBDaGVjayBpZiBgY2AgaXMgYSBkaWdpdC5cbiAgICAgICAgaWYgKGMgPj0gJzAnICYmIGMgPD0gJzknIHx8IGMgPT09ICcuJyB8fCBjID09PSAnKycgfHwgYyA9PT0gJy0nKSB7XG4gICAgICAgICAgICAvLyBFbmFibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSB0cnVlO1xuICAgICAgICB9IGVsc2UgaWYgKGlzTWluaW5nICYmIChjID09PSAnICcgfHwgYyA9PT0gJywnIHx8IGMgPT09ICcvJykpIHtcbiAgICAgICAgICAgIC8vIGlzTWluaW5nIGlzIHRydWUgYW5kIHdlIGdvdCBhIHRlcm1pbmF0aW5nXG4gICAgICAgICAgICAvLyBjaGFyYWN0ZXIuIFNvIHdlIGNhbiBwdXNoIHRoZSBjdXJyZW50IG51bWJlclxuICAgICAgICAgICAgLy8gaW50byB0aGUgYXJyYXkuXG4gICAgICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCBpKSk7XG4gICAgICAgICAgICAvLyBEaXNhYmxlIHRoZSBtaW5pbmcgZmxhZy5cbiAgICAgICAgICAgIGlzTWluaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAvLyBFbnN1cmUgdGhlIHByZXZQb3MgaXMgY29ycmVjdC5cbiAgICAgICAgICAgIHByZXZQb3MgPSBpICsgMTtcbiAgICAgICAgfSBlbHNlIGlmICghaXNNaW5pbmcpIHtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9XG4gICAgfVxuICAgIC8vIFB1c2ggdGhlIGxhc3QgbnVtYmVyLlxuICAgIGlmIChpc01pbmluZykge1xuICAgICAgICBudW1iZXJzLnB1c2goJGNvbG9yLnN1YnN0cmluZyhwcmV2UG9zLCAkY29sb3IubGVuZ3RoKSk7XG4gICAgfVxuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzRnJvbVN0cmluZyhzdHI6IHN0cmluZywgcmFuZ2U6IG51bWJlcltdLCB1bml0czoge1t1bml0OiBzdHJpbmddOiBudW1iZXJ9KSB7XG4gICAgY29uc3QgcmF3ID0gZ2V0TnVtYmVycyhzdHIpO1xuICAgIGNvbnN0IHVuaXRzTGlzdCA9IE9iamVjdC5lbnRyaWVzKHVuaXRzKTtcbiAgICBjb25zdCBudW1iZXJzID0gcmF3Lm1hcCgocikgPT4gci50cmltKCkpLm1hcCgociwgaSkgPT4ge1xuICAgICAgICBsZXQgbjogbnVtYmVyO1xuICAgICAgICBjb25zdCB1bml0ID0gdW5pdHNMaXN0LmZpbmQoKFt1XSkgPT4gci5lbmRzV2l0aCh1KSk7XG4gICAgICAgIGlmICh1bml0KSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyLnN1YnN0cmluZygwLCByLmxlbmd0aCAtIHVuaXRbMF0ubGVuZ3RoKSkgLyB1bml0WzFdICogcmFuZ2VbaV07XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBuID0gcGFyc2VGbG9hdChyKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAocmFuZ2VbaV0gPiAxKSB7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5yb3VuZChuKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbjtcbiAgICB9KTtcbiAgICByZXR1cm4gbnVtYmVycztcbn1cblxuY29uc3QgcmdiUmFuZ2UgPSBbMjU1LCAyNTUsIDI1NSwgMV07XG5jb25zdCByZ2JVbml0cyA9IHsnJSc6IDEwMH07XG5cbmZ1bmN0aW9uIHBhcnNlUkdCKCRyZ2I6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBbciwgZywgYiwgYSA9IDFdID0gZ2V0TnVtYmVyc0Zyb21TdHJpbmcoJHJnYiwgcmdiUmFuZ2UsIHJnYlVuaXRzKTtcbiAgICBpZiAociA9PSBudWxsIHx8IGcgPT0gbnVsbCB8fCBiID09IG51bGwgfHwgYSA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xufVxuXG5jb25zdCBoc2xSYW5nZSA9IFszNjAsIDEsIDEsIDFdO1xuY29uc3QgaHNsVW5pdHMgPSB7JyUnOiAxMDAsICdkZWcnOiAzNjAsICdyYWQnOiAyICogTWF0aC5QSSwgJ3R1cm4nOiAxfTtcblxuZnVuY3Rpb24gcGFyc2VIU0woJGhzbDogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtoLCBzLCBsLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkaHNsLCBoc2xSYW5nZSwgaHNsVW5pdHMpO1xuICAgIGlmIChoID09IG51bGwgfHwgcyA9PSBudWxsIHx8IGwgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBoc2xUb1JHQih7aCwgcywgbCwgYX0pO1xufVxuXG5mdW5jdGlvbiBwYXJzZUhleCgkaGV4OiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgaCA9ICRoZXguc3Vic3RyaW5nKDEpO1xuICAgIHN3aXRjaCAoaC5sZW5ndGgpIHtcbiAgICAgICAgY2FzZSAzOlxuICAgICAgICBjYXNlIDQ6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAxLCAyXS5tYXAoKGkpID0+IHBhcnNlSW50KGAke2hbaV19JHtoW2ldfWAsIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDMgPyAxIDogKHBhcnNlSW50KGAke2hbM119JHtoWzNdfWAsIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgICAgIGNhc2UgNjpcbiAgICAgICAgY2FzZSA4OiB7XG4gICAgICAgICAgICBjb25zdCBbciwgZywgYl0gPSBbMCwgMiwgNF0ubWFwKChpKSA9PiBwYXJzZUludChoLnN1YnN0cmluZyhpLCBpICsgMiksIDE2KSk7XG4gICAgICAgICAgICBjb25zdCBhID0gaC5sZW5ndGggPT09IDYgPyAxIDogKHBhcnNlSW50KGguc3Vic3RyaW5nKDYsIDgpLCAxNikgLyAyNTUpO1xuICAgICAgICAgICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gZ2V0Q29sb3JCeU5hbWUoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0ga25vd25Db2xvcnMuZ2V0KCRjb2xvcikhO1xuICAgIHJldHVybiB7XG4gICAgICAgIHI6IChuID4+IDE2KSAmIDI1NSxcbiAgICAgICAgZzogKG4gPj4gOCkgJiAyNTUsXG4gICAgICAgIGI6IChuID4+IDApICYgMjU1LFxuICAgICAgICBhOiAxLFxuICAgIH07XG59XG5cbmZ1bmN0aW9uIGdldFN5c3RlbUNvbG9yKCRjb2xvcjogc3RyaW5nKTogUkdCQSB7XG4gICAgY29uc3QgbiA9IHN5c3RlbUNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuLy8gbG93ZXJDYWxjRXhwcmVzc2lvbiBpcyBhIGhlbHBlciBmdW5jdGlvbiB0aGF0IHRyaWVzIHRvIHJlbW92ZSBgY2FsYyguLi4pYFxuLy8gZXhwcmVzc2lvbnMgZnJvbSB0aGUgZ2l2ZW4gc3RyaW5nLiBJdCBjYW4gb25seSBsb3dlciBleHByZXNzaW9ucyB0byBhIGNlcnRhaW5cbi8vIGRlZ3JlZSBzbyB3ZSBjYW4ga2VlcCB0aGlzIGZ1bmN0aW9uIGVhc3kgYW5kIHNpbXBsZSB0byB1bmRlcnN0YW5kLlxuZXhwb3J0IGZ1bmN0aW9uIGxvd2VyQ2FsY0V4cHJlc3Npb24oY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgLy8gc2VhcmNoSW5kZXggd2lsbCBiZSB1c2VkIGFzIHNlYXJjaEluZGV4IGFuZCBhcyBhIFwiY3Vyc29yXCIgd2l0aGluXG4gICAgLy8gdGhlIGNhbGMoLi4uKSBleHByZXNzaW9uLlxuICAgIGxldCBzZWFyY2hJbmRleCA9IDA7XG5cbiAgICAvLyBSZXBsYWNlIHRoZSBjb250ZW50IGJldHdlZW4gdHdvIGluZGljZXMuXG4gICAgY29uc3QgcmVwbGFjZUJldHdlZW5JbmRpY2VzID0gKHN0YXJ0OiBudW1iZXIsIGVuZDogbnVtYmVyLCByZXBsYWNlbWVudDogc3RyaW5nKSA9PiB7XG4gICAgICAgIGNvbG9yID0gY29sb3Iuc3Vic3RyaW5nKDAsIHN0YXJ0KSArIHJlcGxhY2VtZW50ICsgY29sb3Iuc3Vic3RyaW5nKGVuZCk7XG4gICAgfTtcblxuICAgIC8vIFJ1biB0aGlzIGNvZGUgdW50aWwgaXQgZG9lc24ndCBmaW5kIGFueSBgY2FsYyguLi4pYC5cbiAgICB3aGlsZSAoKHNlYXJjaEluZGV4ID0gY29sb3IuaW5kZXhPZignY2FsYygnKSkgIT09IC0xKSB7XG4gICAgICAgIC8vIEdldCB0aGUgcGFyZW50aGVzZXMgcmFuZ2VzIG9mIGBjYWxjKC4uLilgLlxuICAgICAgICBjb25zdCByYW5nZSA9IGdldFBhcmVudGhlc2VzUmFuZ2UoY29sb3IsIHNlYXJjaEluZGV4KTtcbiAgICAgICAgaWYgKCFyYW5nZSkge1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBHZXQgdGhlIGNvbnRlbnQgYmV0d2VlbiB0aGUgcGFyZW50aGVzZXMuXG4gICAgICAgIGxldCBzbGljZSA9IGNvbG9yLnNsaWNlKHJhbmdlLnN0YXJ0ICsgMSwgcmFuZ2UuZW5kIC0gMSk7XG4gICAgICAgIC8vIERvZXMgdGhlIGNvbnRlbnQgaW5jbHVkZSBhIHBlcmNlbnRhZ2U/XG4gICAgICAgIGNvbnN0IGluY2x1ZGVzUGVyY2VudGFnZSA9IHNsaWNlLmluY2x1ZGVzKCclJyk7XG4gICAgICAgIC8vIFJlbW92ZSBhbGwgcGVyY2VudGFnZXMuXG4gICAgICAgIHNsaWNlID0gc2xpY2Uuc3BsaXQoJyUnKS5qb2luKCcnKTtcblxuICAgICAgICAvLyBQYXNzIHRoZSBjb250ZW50IHRvIHRoZSBldmFsTWF0aCBsaWJyYXJ5IGFuZCByb3VuZCBpdHMgb3V0cHV0LlxuICAgICAgICBjb25zdCBvdXRwdXQgPSBNYXRoLnJvdW5kKGV2YWxNYXRoKHNsaWNlKSk7XG5cbiAgICAgICAgLy8gUmVwbGFjZSBgY2FsYyguLi4pYCB3aXRoIHRoZSByZXN1bHQuXG4gICAgICAgIHJlcGxhY2VCZXR3ZWVuSW5kaWNlcyhyYW5nZS5zdGFydCAtIDQsIHJhbmdlLmVuZCwgb3V0cHV0ICsgKGluY2x1ZGVzUGVyY2VudGFnZSA/ICclJyA6ICcnKSk7XG4gICAgfVxuICAgIHJldHVybiBjb2xvcjtcbn1cblxuY29uc3Qga25vd25Db2xvcnM6IE1hcDxzdHJpbmcsIG51bWJlcj4gPSBuZXcgTWFwKE9iamVjdC5lbnRyaWVzKHtcbiAgICBhbGljZWJsdWU6IDB4ZjBmOGZmLFxuICAgIGFudGlxdWV3aGl0ZTogMHhmYWViZDcsXG4gICAgYXF1YTogMHgwMGZmZmYsXG4gICAgYXF1YW1hcmluZTogMHg3ZmZmZDQsXG4gICAgYXp1cmU6IDB4ZjBmZmZmLFxuICAgIGJlaWdlOiAweGY1ZjVkYyxcbiAgICBiaXNxdWU6IDB4ZmZlNGM0LFxuICAgIGJsYWNrOiAweDAwMDAwMCxcbiAgICBibGFuY2hlZGFsbW9uZDogMHhmZmViY2QsXG4gICAgYmx1ZTogMHgwMDAwZmYsXG4gICAgYmx1ZXZpb2xldDogMHg4YTJiZTIsXG4gICAgYnJvd246IDB4YTUyYTJhLFxuICAgIGJ1cmx5d29vZDogMHhkZWI4ODcsXG4gICAgY2FkZXRibHVlOiAweDVmOWVhMCxcbiAgICBjaGFydHJldXNlOiAweDdmZmYwMCxcbiAgICBjaG9jb2xhdGU6IDB4ZDI2OTFlLFxuICAgIGNvcmFsOiAweGZmN2Y1MCxcbiAgICBjb3JuZmxvd2VyYmx1ZTogMHg2NDk1ZWQsXG4gICAgY29ybnNpbGs6IDB4ZmZmOGRjLFxuICAgIGNyaW1zb246IDB4ZGMxNDNjLFxuICAgIGN5YW46IDB4MDBmZmZmLFxuICAgIGRhcmtibHVlOiAweDAwMDA4YixcbiAgICBkYXJrY3lhbjogMHgwMDhiOGIsXG4gICAgZGFya2dvbGRlbnJvZDogMHhiODg2MGIsXG4gICAgZGFya2dyYXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmV5OiAweGE5YTlhOSxcbiAgICBkYXJrZ3JlZW46IDB4MDA2NDAwLFxuICAgIGRhcmtraGFraTogMHhiZGI3NmIsXG4gICAgZGFya21hZ2VudGE6IDB4OGIwMDhiLFxuICAgIGRhcmtvbGl2ZWdyZWVuOiAweDU1NmIyZixcbiAgICBkYXJrb3JhbmdlOiAweGZmOGMwMCxcbiAgICBkYXJrb3JjaGlkOiAweDk5MzJjYyxcbiAgICBkYXJrcmVkOiAweDhiMDAwMCxcbiAgICBkYXJrc2FsbW9uOiAweGU5OTY3YSxcbiAgICBkYXJrc2VhZ3JlZW46IDB4OGZiYzhmLFxuICAgIGRhcmtzbGF0ZWJsdWU6IDB4NDgzZDhiLFxuICAgIGRhcmtzbGF0ZWdyYXk6IDB4MmY0ZjRmLFxuICAgIGRhcmtzbGF0ZWdyZXk6IDB4MmY0ZjRmLFxuICAgIGRhcmt0dXJxdW9pc2U6IDB4MDBjZWQxLFxuICAgIGRhcmt2aW9sZXQ6IDB4OTQwMGQzLFxuICAgIGRlZXBwaW5rOiAweGZmMTQ5MyxcbiAgICBkZWVwc2t5Ymx1ZTogMHgwMGJmZmYsXG4gICAgZGltZ3JheTogMHg2OTY5NjksXG4gICAgZGltZ3JleTogMHg2OTY5NjksXG4gICAgZG9kZ2VyYmx1ZTogMHgxZTkwZmYsXG4gICAgZmlyZWJyaWNrOiAweGIyMjIyMixcbiAgICBmbG9yYWx3aGl0ZTogMHhmZmZhZjAsXG4gICAgZm9yZXN0Z3JlZW46IDB4MjI4YjIyLFxuICAgIGZ1Y2hzaWE6IDB4ZmYwMGZmLFxuICAgIGdhaW5zYm9ybzogMHhkY2RjZGMsXG4gICAgZ2hvc3R3aGl0ZTogMHhmOGY4ZmYsXG4gICAgZ29sZDogMHhmZmQ3MDAsXG4gICAgZ29sZGVucm9kOiAweGRhYTUyMCxcbiAgICBncmF5OiAweDgwODA4MCxcbiAgICBncmV5OiAweDgwODA4MCxcbiAgICBncmVlbjogMHgwMDgwMDAsXG4gICAgZ3JlZW55ZWxsb3c6IDB4YWRmZjJmLFxuICAgIGhvbmV5ZGV3OiAweGYwZmZmMCxcbiAgICBob3RwaW5rOiAweGZmNjliNCxcbiAgICBpbmRpYW5yZWQ6IDB4Y2Q1YzVjLFxuICAgIGluZGlnbzogMHg0YjAwODIsXG4gICAgaXZvcnk6IDB4ZmZmZmYwLFxuICAgIGtoYWtpOiAweGYwZTY4YyxcbiAgICBsYXZlbmRlcjogMHhlNmU2ZmEsXG4gICAgbGF2ZW5kZXJibHVzaDogMHhmZmYwZjUsXG4gICAgbGF3bmdyZWVuOiAweDdjZmMwMCxcbiAgICBsZW1vbmNoaWZmb246IDB4ZmZmYWNkLFxuICAgIGxpZ2h0Ymx1ZTogMHhhZGQ4ZTYsXG4gICAgbGlnaHRjb3JhbDogMHhmMDgwODAsXG4gICAgbGlnaHRjeWFuOiAweGUwZmZmZixcbiAgICBsaWdodGdvbGRlbnJvZHllbGxvdzogMHhmYWZhZDIsXG4gICAgbGlnaHRncmF5OiAweGQzZDNkMyxcbiAgICBsaWdodGdyZXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JlZW46IDB4OTBlZTkwLFxuICAgIGxpZ2h0cGluazogMHhmZmI2YzEsXG4gICAgbGlnaHRzYWxtb246IDB4ZmZhMDdhLFxuICAgIGxpZ2h0c2VhZ3JlZW46IDB4MjBiMmFhLFxuICAgIGxpZ2h0c2t5Ymx1ZTogMHg4N2NlZmEsXG4gICAgbGlnaHRzbGF0ZWdyYXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c2xhdGVncmV5OiAweDc3ODg5OSxcbiAgICBsaWdodHN0ZWVsYmx1ZTogMHhiMGM0ZGUsXG4gICAgbGlnaHR5ZWxsb3c6IDB4ZmZmZmUwLFxuICAgIGxpbWU6IDB4MDBmZjAwLFxuICAgIGxpbWVncmVlbjogMHgzMmNkMzIsXG4gICAgbGluZW46IDB4ZmFmMGU2LFxuICAgIG1hZ2VudGE6IDB4ZmYwMGZmLFxuICAgIG1hcm9vbjogMHg4MDAwMDAsXG4gICAgbWVkaXVtYXF1YW1hcmluZTogMHg2NmNkYWEsXG4gICAgbWVkaXVtYmx1ZTogMHgwMDAwY2QsXG4gICAgbWVkaXVtb3JjaGlkOiAweGJhNTVkMyxcbiAgICBtZWRpdW1wdXJwbGU6IDB4OTM3MGRiLFxuICAgIG1lZGl1bXNlYWdyZWVuOiAweDNjYjM3MSxcbiAgICBtZWRpdW1zbGF0ZWJsdWU6IDB4N2I2OGVlLFxuICAgIG1lZGl1bXNwcmluZ2dyZWVuOiAweDAwZmE5YSxcbiAgICBtZWRpdW10dXJxdW9pc2U6IDB4NDhkMWNjLFxuICAgIG1lZGl1bXZpb2xldHJlZDogMHhjNzE1ODUsXG4gICAgbWlkbmlnaHRibHVlOiAweDE5MTk3MCxcbiAgICBtaW50Y3JlYW06IDB4ZjVmZmZhLFxuICAgIG1pc3R5cm9zZTogMHhmZmU0ZTEsXG4gICAgbW9jY2FzaW46IDB4ZmZlNGI1LFxuICAgIG5hdmFqb3doaXRlOiAweGZmZGVhZCxcbiAgICBuYXZ5OiAweDAwMDA4MCxcbiAgICBvbGRsYWNlOiAweGZkZjVlNixcbiAgICBvbGl2ZTogMHg4MDgwMDAsXG4gICAgb2xpdmVkcmFiOiAweDZiOGUyMyxcbiAgICBvcmFuZ2U6IDB4ZmZhNTAwLFxuICAgIG9yYW5nZXJlZDogMHhmZjQ1MDAsXG4gICAgb3JjaGlkOiAweGRhNzBkNixcbiAgICBwYWxlZ29sZGVucm9kOiAweGVlZThhYSxcbiAgICBwYWxlZ3JlZW46IDB4OThmYjk4LFxuICAgIHBhbGV0dXJxdW9pc2U6IDB4YWZlZWVlLFxuICAgIHBhbGV2aW9sZXRyZWQ6IDB4ZGI3MDkzLFxuICAgIHBhcGF5YXdoaXA6IDB4ZmZlZmQ1LFxuICAgIHBlYWNocHVmZjogMHhmZmRhYjksXG4gICAgcGVydTogMHhjZDg1M2YsXG4gICAgcGluazogMHhmZmMwY2IsXG4gICAgcGx1bTogMHhkZGEwZGQsXG4gICAgcG93ZGVyYmx1ZTogMHhiMGUwZTYsXG4gICAgcHVycGxlOiAweDgwMDA4MCxcbiAgICByZWJlY2NhcHVycGxlOiAweDY2MzM5OSxcbiAgICByZWQ6IDB4ZmYwMDAwLFxuICAgIHJvc3licm93bjogMHhiYzhmOGYsXG4gICAgcm95YWxibHVlOiAweDQxNjllMSxcbiAgICBzYWRkbGVicm93bjogMHg4YjQ1MTMsXG4gICAgc2FsbW9uOiAweGZhODA3MixcbiAgICBzYW5keWJyb3duOiAweGY0YTQ2MCxcbiAgICBzZWFncmVlbjogMHgyZThiNTcsXG4gICAgc2Vhc2hlbGw6IDB4ZmZmNWVlLFxuICAgIHNpZW5uYTogMHhhMDUyMmQsXG4gICAgc2lsdmVyOiAweGMwYzBjMCxcbiAgICBza3libHVlOiAweDg3Y2VlYixcbiAgICBzbGF0ZWJsdWU6IDB4NmE1YWNkLFxuICAgIHNsYXRlZ3JheTogMHg3MDgwOTAsXG4gICAgc2xhdGVncmV5OiAweDcwODA5MCxcbiAgICBzbm93OiAweGZmZmFmYSxcbiAgICBzcHJpbmdncmVlbjogMHgwMGZmN2YsXG4gICAgc3RlZWxibHVlOiAweDQ2ODJiNCxcbiAgICB0YW46IDB4ZDJiNDhjLFxuICAgIHRlYWw6IDB4MDA4MDgwLFxuICAgIHRoaXN0bGU6IDB4ZDhiZmQ4LFxuICAgIHRvbWF0bzogMHhmZjYzNDcsXG4gICAgdHVycXVvaXNlOiAweDQwZTBkMCxcbiAgICB2aW9sZXQ6IDB4ZWU4MmVlLFxuICAgIHdoZWF0OiAweGY1ZGViMyxcbiAgICB3aGl0ZTogMHhmZmZmZmYsXG4gICAgd2hpdGVzbW9rZTogMHhmNWY1ZjUsXG4gICAgeWVsbG93OiAweGZmZmYwMCxcbiAgICB5ZWxsb3dncmVlbjogMHg5YWNkMzIsXG59KSk7XG5cbmNvbnN0IHN5c3RlbUNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIEFjdGl2ZUJvcmRlcjogMHgzYjk5ZmMsXG4gICAgQWN0aXZlQ2FwdGlvbjogMHgwMDAwMDAsXG4gICAgQXBwV29ya3NwYWNlOiAweGFhYWFhYSxcbiAgICBCYWNrZ3JvdW5kOiAweDYzNjNjZSxcbiAgICBCdXR0b25GYWNlOiAweGZmZmZmZixcbiAgICBCdXR0b25IaWdobGlnaHQ6IDB4ZTllOWU5LFxuICAgIEJ1dHRvblNoYWRvdzogMHg5ZmEwOWYsXG4gICAgQnV0dG9uVGV4dDogMHgwMDAwMDAsXG4gICAgQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEdyYXlUZXh0OiAweDdmN2Y3ZixcbiAgICBIaWdobGlnaHQ6IDB4YjJkN2ZmLFxuICAgIEhpZ2hsaWdodFRleHQ6IDB4MDAwMDAwLFxuICAgIEluYWN0aXZlQm9yZGVyOiAweGZmZmZmZixcbiAgICBJbmFjdGl2ZUNhcHRpb246IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvblRleHQ6IDB4MDAwMDAwLFxuICAgIEluZm9CYWNrZ3JvdW5kOiAweGZiZmNjNSxcbiAgICBJbmZvVGV4dDogMHgwMDAwMDAsXG4gICAgTWVudTogMHhmNmY2ZjYsXG4gICAgTWVudVRleHQ6IDB4ZmZmZmZmLFxuICAgIFNjcm9sbGJhcjogMHhhYWFhYWEsXG4gICAgVGhyZWVERGFya1NoYWRvdzogMHgwMDAwMDAsXG4gICAgVGhyZWVERmFjZTogMHhjMGMwYzAsXG4gICAgVGhyZWVESGlnaGxpZ2h0OiAweGZmZmZmZixcbiAgICBUaHJlZURMaWdodFNoYWRvdzogMHhmZmZmZmYsXG4gICAgVGhyZWVEU2hhZG93OiAweDAwMDAwMCxcbiAgICBXaW5kb3c6IDB4ZWNlY2VjLFxuICAgIFdpbmRvd0ZyYW1lOiAweGFhYWFhYSxcbiAgICBXaW5kb3dUZXh0OiAweDAwMDAwMCxcbiAgICAnLXdlYmtpdC1mb2N1cy1yaW5nLWNvbG9yJzogMHhlNTk3MDAsXG59KS5tYXAoKFtrZXksIHZhbHVlXSkgPT4gW2tleS50b0xvd2VyQ2FzZSgpLCB2YWx1ZV0gYXMgW3N0cmluZywgbnVtYmVyXSkpO1xuXG4vLyBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9SZWxhdGl2ZV9sdW1pbmFuY2VcbmV4cG9ydCBmdW5jdGlvbiBnZXRTUkdCTGlnaHRuZXNzKHI6IG51bWJlciwgZzogbnVtYmVyLCBiOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoMC4yMTI2ICogciArIDAuNzE1MiAqIGcgKyAwLjA3MjIgKiBiKSAvIDI1NTtcbn1cblxubGV0IGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG5sZXQgY29udGV4dDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuXG5mdW5jdGlvbiBkb21QYXJzZUNvbG9yKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICAgIGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgICAgICBjYW52YXMud2lkdGggPSAxO1xuICAgICAgICBjYW52YXMuaGVpZ2h0ID0gMTtcbiAgICAgICAgY29udGV4dCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcsIHt3aWxsUmVhZEZyZXF1ZW50bHk6IHRydWV9KSE7XG4gICAgfVxuICAgIGNvbnRleHQuZmlsbFN0eWxlID0gJGNvbG9yO1xuICAgIGNvbnRleHQuZmlsbFJlY3QoMCwgMCwgMSwgMSk7XG4gICAgY29uc3QgZCA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIDEsIDEpLmRhdGE7XG4gICAgY29uc3QgY29sb3IgPSBgcmdiYSgke2RbMF19LCAke2RbMV19LCAke2RbMl19LCAkeyhkWzNdIC8gMjU1KS50b0ZpeGVkKDIpfSlgO1xuICAgIHJldHVybiBwYXJzZVJHQihjb2xvcik7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgVGV4dEJveFByb3BzIGV4dGVuZHMgTWFsZXZpYy5Ob2RlQXR0cnMge1xuICAgIHR5cGU/OiAndGV4dCcgfCAndGltZSc7XG4gICAgb25pbnB1dD86IChlOiBFdmVudCAmIHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiB2b2lkO1xuICAgIG9uY2hhbmdlPzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRleHRCb3gocHJvcHM6IFRleHRCb3hQcm9wcykge1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ3RleHRib3gnLCBwcm9wcy5jbGFzcyk7XG4gICAgY29uc3QgYXR0cnMgPSBvbWl0QXR0cnMoWydjbGFzcycsICd0eXBlJ10sIHByb3BzKTtcbiAgICBjb25zdCB0eXBlID0gcHJvcHMudHlwZSB8fCAndGV4dCc7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8aW5wdXQgY2xhc3M9e2Nsc30gdHlwZT17dHlwZX0gc3BlbGxjaGVjaz1cImZhbHNlXCIgey4uLmF0dHJzfSAvPlxuICAgICk7XG59XG4iLCJleHBvcnQgdHlwZSBNYXRyaXg1eDUgPSBbXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdXG5dO1xuXG5leHBvcnQgdHlwZSBNYXRyaXg1eDEgPSBbXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl0sXG4gICAgW251bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeCA9IE1hdHJpeDV4NSB8IE1hdHJpeDV4MTtcblxuZXhwb3J0IGZ1bmN0aW9uIHNjYWxlKHg6IG51bWJlciwgaW5Mb3c6IG51bWJlciwgaW5IaWdoOiBudW1iZXIsIG91dExvdzogbnVtYmVyLCBvdXRIaWdoOiBudW1iZXIpOiBudW1iZXIge1xuICAgIHJldHVybiAoeCAtIGluTG93KSAqIChvdXRIaWdoIC0gb3V0TG93KSAvIChpbkhpZ2ggLSBpbkxvdykgKyBvdXRMb3c7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFtcCh4OiBudW1iZXIsIG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWluKG1heCwgTWF0aC5tYXgobWluLCB4KSk7XG59XG5cbi8vIE5vdGU6IHRoZSBjYWxsZXIgaXMgcmVzcG9uc2libGUgZm9yIGVuc3VyaW5nIHRoYXQgbWF0cml4IGRpbWVuc2lvbnMgbWFrZSBzZW5zZVxuZXhwb3J0IGZ1bmN0aW9uIG11bHRpcGx5TWF0cmljZXM8TSBleHRlbmRzIE1hdHJpeD4obTE6IE1hdHJpeDV4NSwgbTI6IE1hdHJpeDV4NSB8IE1hdHJpeDV4MSk6IE0ge1xuICAgIGNvbnN0IHJlc3VsdDogbnVtYmVyW11bXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBtMS5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICByZXN1bHRbaV0gPSBbXTtcbiAgICAgICAgZm9yIChsZXQgaiA9IDAsIGxlbjIgPSBtMlswXS5sZW5ndGg7IGogPCBsZW4yOyBqKyspIHtcbiAgICAgICAgICAgIGxldCBzdW0gPSAwO1xuICAgICAgICAgICAgZm9yIChsZXQgayA9IDAsIGxlbjMgPSBtMVswXS5sZW5ndGg7IGsgPCBsZW4zOyBrKyspIHtcbiAgICAgICAgICAgICAgICBzdW0gKz0gbTFbaV1ba10gKiBtMltrXVtqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJlc3VsdFtpXVtqXSA9IHN1bTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0IGFzIE07XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtSR0JBfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQge3BhcnNlQ29sb3JXaXRoQ2FjaGUsIHJnYlRvSFNMLCBoc2xUb1N0cmluZywgcmdiVG9IZXhTdHJpbmd9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7Y2xhbXAsIHNjYWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9tYXRoJztcbmltcG9ydCB7Y3JlYXRlU3dpcGVIYW5kbGVyfSBmcm9tICcuLi8uLi91dGlscyc7XG5pbXBvcnQge2lzRWxlbWVudEhpZGRlbn0gZnJvbSAnLi4vdXRpbHMnO1xuXG5pbnRlcmZhY2UgSFNCIHtcbiAgICBoOiBudW1iZXI7XG4gICAgczogbnVtYmVyO1xuICAgIGI6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclByb3BzIHtcbiAgICBjb2xvcjogc3RyaW5nO1xuICAgIG9uQ2hhbmdlOiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbiAgICBvbkNvbG9yUHJldmlldzogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBIU0JQaWNrZXJTdGF0ZSB7XG4gICAgd2FzUHJldkhpZGRlbjogYm9vbGVhbjtcbiAgICBodWVDYW52YXNSZW5kZXJlZDogYm9vbGVhbjtcbiAgICBhY3RpdmVIU0I6IEhTQiB8IG51bGw7XG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogKChjb2xvcjogc3RyaW5nKSA9PiB2b2lkKSB8IG51bGw7XG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xuICAgIHNiVG91Y2hTdGFydEhhbmRsZXI6ICgoZTogVG91Y2hFdmVudCkgPT4gdm9pZCkgfCBudWxsO1xufVxuXG5jb25zdCBoc2JQaWNrZXJEZWZhdWx0czogSFNCUGlja2VyU3RhdGUgPSB7XG4gICAgd2FzUHJldkhpZGRlbjogdHJ1ZSxcbiAgICBodWVDYW52YXNSZW5kZXJlZDogZmFsc2UsXG4gICAgYWN0aXZlSFNCOiBudWxsLFxuICAgIGFjdGl2ZUNoYW5nZUhhbmRsZXI6IG51bGwsXG4gICAgaHVlVG91Y2hTdGFydEhhbmRsZXI6IG51bGwsXG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbn07XG5cbmZ1bmN0aW9uIHJnYlRvSFNCKHtyLCBnLCBifTogUkdCQSkge1xuICAgIGNvbnN0IG1pbiA9IE1hdGgubWluKHIsIGcsIGIpO1xuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KHIsIGcsIGIpO1xuICAgIHJldHVybiB7XG4gICAgICAgIGg6IHJnYlRvSFNMKHtyLCBnLCBifSkuaCxcbiAgICAgICAgczogbWF4ID09PSAwID8gMCA6ICgxIC0gKG1pbiAvIG1heCkpLFxuICAgICAgICBiOiBtYXggLyAyNTUsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn06IEhTQik6IFJHQkEge1xuICAgIGxldCBjOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl07XG4gICAgaWYgKGh1ZSA8IDYwKSB7XG4gICAgICAgIGMgPSBbMSwgaHVlIC8gNjAsIDBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMTIwKSB7XG4gICAgICAgIGMgPSBbKDEyMCAtIGh1ZSkgLyA2MCwgMSwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxODApIHtcbiAgICAgICAgYyA9IFswLCAxLCAoaHVlIC0gMTIwKSAvIDYwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDI0MCkge1xuICAgICAgICBjID0gWzAsICgyNDAgLSBodWUpIC8gNjAsIDFdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMzAwKSB7XG4gICAgICAgIGMgPSBbKGh1ZSAtIDI0MCkgLyA2MCwgMCwgMV07XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYyA9IFsxLCAwLCAoMzYwIC0gaHVlKSAvIDYwXTtcbiAgICB9XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heCguLi5jKTtcbiAgICBjb25zdCBbciwgZywgYl0gPSBjXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKyAobWF4IC0gdikgKiAoMSAtIHNhdCkpXG4gICAgICAgIC5tYXAoKHYpID0+IHYgKiBicilcbiAgICAgICAgLm1hcCgodikgPT4gTWF0aC5yb3VuZCh2ICogMjU1KSk7XG5cbiAgICByZXR1cm4ge3IsIGcsIGIsIGE6IDF9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1N0cmluZyhoc2I6IEhTQikge1xuICAgIGNvbnN0IHJnYiA9IGhzYlRvUkdCKGhzYik7XG4gICAgcmV0dXJuIHJnYlRvSGV4U3RyaW5nKHJnYik7XG59XG5cbmZ1bmN0aW9uIHJlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCBnZXRQaXhlbDogKHg6IG51bWJlciwgeTogbnVtYmVyKSA9PiBVaW50OENsYW1wZWRBcnJheSkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICBjb25zdCBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuICAgIGNvbnN0IGltYWdlRGF0YSA9IGNvbnRleHQuZ2V0SW1hZ2VEYXRhKDAsIDAsIHdpZHRoLCBoZWlnaHQpO1xuICAgIGNvbnN0IGQgPSBpbWFnZURhdGEuZGF0YTtcbiAgICBmb3IgKGxldCB5ID0gMDsgeSA8IGhlaWdodDsgeSsrKSB7XG4gICAgICAgIGZvciAobGV0IHggPSAwOyB4IDwgd2lkdGg7IHgrKykge1xuICAgICAgICAgICAgY29uc3QgaSA9IDQgKiAoeSAqIHdpZHRoICsgeCk7XG4gICAgICAgICAgICBjb25zdCBjID0gZ2V0UGl4ZWwoeCwgeSk7XG4gICAgICAgICAgICBmb3IgKGxldCBqID0gMDsgaiA8IDQ7IGorKykge1xuICAgICAgICAgICAgICAgIGRbaSArIGpdID0gY1tqXTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICBjb250ZXh0LnB1dEltYWdlRGF0YShpbWFnZURhdGEsIDAsIDApO1xufVxuXG5mdW5jdGlvbiByZW5kZXJIdWUoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHtoZWlnaHR9ID0gY2FudmFzO1xuICAgIHJlbmRlcihjYW52YXMsIChfLCB5KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IHNjYWxlKHksIDAsIGhlaWdodCwgMCwgMzYwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogMSwgYjogMX0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyU0IoaHVlOiBudW1iZXIsIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICBjb25zdCB7d2lkdGgsIGhlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKHgsIHkpID0+IHtcbiAgICAgICAgY29uc3Qgc2F0ID0gc2NhbGUoeCwgMCwgd2lkdGggLSAxLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBzY2FsZSh5LCAwLCBoZWlnaHQgLSAxLCAxLCAwKTtcbiAgICAgICAgY29uc3Qge3IsIGcsIGJ9ID0gaHNiVG9SR0Ioe2g6IGh1ZSwgczogc2F0LCBiOiBicn0pO1xuICAgICAgICByZXR1cm4gbmV3IFVpbnQ4Q2xhbXBlZEFycmF5KFtyLCBnLCBiLCAyNTVdKTtcbiAgICB9KTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gSFNCUGlja2VyKHByb3BzOiBIU0JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qgc3RvcmUgPSBjb250ZXh0LmdldFN0b3JlKGhzYlBpY2tlckRlZmF1bHRzKTtcbiAgICBzdG9yZS5hY3RpdmVDaGFuZ2VIYW5kbGVyID0gcHJvcHMub25DaGFuZ2U7XG5cbiAgICBjb25zdCBwcmV2Q29sb3IgPSBjb250ZXh0LnByZXYgJiYgY29udGV4dC5wcmV2LnByb3BzLmNvbG9yO1xuICAgIGNvbnN0IHByZXZBY3RpdmVDb2xvciA9IHN0b3JlLmFjdGl2ZUhTQiA/IGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikgOiBudWxsO1xuICAgIGNvbnN0IGRpZENvbG9yQ2hhbmdlID0gcHJvcHMuY29sb3IgIT09IHByZXZDb2xvciAmJiBwcm9wcy5jb2xvciAhPT0gcHJldkFjdGl2ZUNvbG9yO1xuICAgIGxldCBhY3RpdmVIU0I6IEhTQjtcbiAgICBpZiAoZGlkQ29sb3JDaGFuZ2UpIHtcbiAgICAgICAgY29uc3QgcmdiID0gcGFyc2VDb2xvcldpdGhDYWNoZShwcm9wcy5jb2xvcikhO1xuICAgICAgICBhY3RpdmVIU0IgPSByZ2JUb0hTQihyZ2IpO1xuICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBhY3RpdmVIU0I7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlSFNCID0gc3RvcmUuYWN0aXZlSFNCITtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblNCQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgaHVlID0gYWN0aXZlSFNCIS5oO1xuICAgICAgICBjb25zdCBwcmV2SHVlID0gcHJldkNvbG9yICYmIHJnYlRvSFNCKHBhcnNlQ29sb3JXaXRoQ2FjaGUocHJldkNvbG9yKSEpLmg7XG4gICAgICAgIGlmIChzdG9yZS53YXNQcmV2SGlkZGVuIHx8IGh1ZSAhPT0gcHJldkh1ZSkge1xuICAgICAgICAgICAgcmVuZGVyU0IoaHVlLCBjYW52YXMpO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLndhc1ByZXZIaWRkZW4gPSBmYWxzZTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkh1ZUNhbnZhc1JlbmRlcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgICAgIGlmIChzdG9yZS5odWVDYW52YXNSZW5kZXJlZCB8fCBpc0VsZW1lbnRIaWRkZW4oY2FudmFzKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkID0gdHJ1ZTtcbiAgICAgICAgcmVuZGVySHVlKGNhbnZhcyk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY3JlYXRlSFNCU3dpcGVIYW5kbGVyKGdldEV2ZW50SFNCOiAoZToge2NsaWVudFg6IG51bWJlcjsgY2xpZW50WTogbnVtYmVyOyByZWN0OiBDbGllbnRSZWN0fSkgPT4gSFNCKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVTd2lwZUhhbmRsZXIoKHN0YXJ0RXZ0LCBzdGFydE5hdGl2ZUV2dCkgPT4ge1xuICAgICAgICAgICAgdHlwZSBTd2lwZUV2ZW50ID0gdHlwZW9mIHN0YXJ0RXZ0O1xuXG4gICAgICAgICAgICBjb25zdCByZWN0ID0gKHN0YXJ0TmF0aXZlRXZ0LmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQpLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJNb3ZlKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHByb3BzLm9uQ29sb3JQcmV2aWV3KGhzYlRvU3RyaW5nKHN0b3JlLmFjdGl2ZUhTQikpO1xuICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBmdW5jdGlvbiBvblBvaW50ZXJVcChlOiBTd2lwZUV2ZW50KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgaHNiID0gZ2V0RXZlbnRIU0Ioey4uLmUsIHJlY3R9KTtcbiAgICAgICAgICAgICAgICBzdG9yZS5hY3RpdmVIU0IgPSBoc2I7XG4gICAgICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UoaHNiVG9TdHJpbmcoaHNiKSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5zdGFydEV2dCwgcmVjdH0pO1xuICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG5cbiAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgbW92ZTogb25Qb2ludGVyTW92ZSxcbiAgICAgICAgICAgICAgICB1cDogb25Qb2ludGVyVXAsXG4gICAgICAgICAgICB9O1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBjb25zdCBvblNCUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRYLCBjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBjbGFtcCgoY2xpZW50WCAtIHJlY3QubGVmdCkgLyByZWN0LndpZHRoLCAwLCAxKTtcbiAgICAgICAgY29uc3QgYnIgPSBjbGFtcCgxIC0gKGNsaWVudFkgLSByZWN0LnRvcCkgLyByZWN0LmhlaWdodCwgMCwgMSk7XG4gICAgICAgIHJldHVybiB7Li4uYWN0aXZlSFNCLCBzOiBzYXQsIGI6IGJyfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IG9uSHVlUG9pbnRlckRvd24gPSBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoKHtjbGllbnRZLCByZWN0fSkgPT4ge1xuICAgICAgICBjb25zdCBodWUgPSBjbGFtcCgoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKSAqIDM2MDtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIGg6IGh1ZX07XG4gICAgfSk7XG5cbiAgICBjb25zdCBodWVDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiBoc2xUb1N0cmluZyh7aDogYWN0aXZlSFNCLmgsIHM6IDEsIGw6IDAuNSwgYTogMX0pLFxuICAgICAgICAnbGVmdCc6ICcwJScsXG4gICAgICAgICd0b3AnOiBgJHthY3RpdmVIU0IuaCAvIDM2MCAqIDEwMH0lYCxcbiAgICB9O1xuICAgIGNvbnN0IHNiQ3Vyc29yU3R5bGUgPSB7XG4gICAgICAgICdiYWNrZ3JvdW5kLWNvbG9yJzogcmdiVG9IZXhTdHJpbmcoaHNiVG9SR0IoYWN0aXZlSFNCKSksXG4gICAgICAgICdsZWZ0JzogYCR7YWN0aXZlSFNCLnMgKiAxMDB9JWAsXG4gICAgICAgICd0b3AnOiBgJHsoMSAtIGFjdGl2ZUhTQi5iKSAqIDEwMH0lYCxcbiAgICB9O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJoc2ItcGlja2VyXCI+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25TQlBvaW50ZXJEb3dufVxuICAgICAgICAgICAgICAgIG9udXBkYXRlPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIGlmIChzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uU0JQb2ludGVyRG93biwge3Bhc3NpdmU6IHRydWV9KTtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuc2JUb3VjaFN0YXJ0SGFuZGxlciA9IG9uU0JQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jYW52YXNcIiBvbnJlbmRlcj17b25TQkNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWN1cnNvclwiIHN0eWxlPXtzYkN1cnNvclN0eWxlfT48L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNvbnRhaW5lclwiXG4gICAgICAgICAgICAgICAgb25tb3VzZWRvd249e29uSHVlUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBlbC5yZW1vdmVFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBvbkh1ZVBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlciA9IG9uSHVlUG9pbnRlckRvd247XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICA8Y2FudmFzIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWNhbnZhc1wiIG9ucmVuZGVyPXtvbkh1ZUNhbnZhc1JlbmRlcn0gLz5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJfX2h1ZS1jdXJzb3JcIiBzdHlsZT17aHVlQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IFRleHRCb3ggZnJvbSAnLi4vdGV4dGJveCc7XG5cbmltcG9ydCBIU0JQaWNrZXIgZnJvbSAnLi9oc2ItcGlja2VyJztcblxuaW50ZXJmYWNlIENvbG9yUGlja2VyUHJvcHMge1xuICAgIGNsYXNzPzogYW55O1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIGNhblJlc2V0OiBib29sZWFuO1xuICAgIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBDb2xvclBpY2tlclN0b3JlIHtcbiAgICBpc0ZvY3VzZWQ6IGJvb2xlYW47XG4gICAgdGV4dEJveE5vZGU6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgcHJldmlld05vZGU6IEhUTUxFbGVtZW50O1xufVxuXG5mdW5jdGlvbiBpc1ZhbGlkQ29sb3IoY29sb3I6IHN0cmluZykge1xuICAgIHJldHVybiBCb29sZWFuKHBhcnNlQ29sb3JXaXRoQ2FjaGUoY29sb3IpKTtcbn1cblxuY29uc3QgY29sb3JQaWNrZXJGb2N1c2VzID0gbmV3IFdlYWtNYXA8Tm9kZSwgKCkgPT4gdm9pZD4oKTtcblxuZnVuY3Rpb24gZm9jdXNDb2xvclBpY2tlcihub2RlOiBOb2RlKSB7XG4gICAgY29uc3QgZm9jdXMgPSBjb2xvclBpY2tlckZvY3VzZXMuZ2V0KG5vZGUpITtcbiAgICBmb2N1cygpO1xufVxuXG5mdW5jdGlvbiBDb2xvclBpY2tlcihwcm9wczogQ29sb3JQaWNrZXJQcm9wcykge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29udGV4dC5vblJlbmRlcigobm9kZSkgPT4gY29sb3JQaWNrZXJGb2N1c2VzLnNldChub2RlLCBmb2N1cykpO1xuICAgIGNvbnN0IHN0b3JlOiBDb2xvclBpY2tlclN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGNvbnN0IGlzQ29sb3JWYWxpZCA9IGlzVmFsaWRDb2xvcihwcm9wcy5jb2xvcik7XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yUHJldmlldyhwcmV2aWV3Q29sb3I6IHN0cmluZykge1xuICAgICAgICBzdG9yZS5wcmV2aWV3Tm9kZS5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLnZhbHVlID0gcHJldmlld0NvbG9yO1xuICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS5ibHVyKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25Db2xvckNoYW5nZShyYXdWYWx1ZTogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IHZhbHVlID0gcmF3VmFsdWUudHJpbSgpO1xuICAgICAgICBpZiAoaXNWYWxpZENvbG9yKHZhbHVlKSkge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcHJvcHMub25DaGFuZ2UocHJvcHMuY29sb3IpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljaywge3Bhc3NpdmU6IHRydWV9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBibHVyKCkge1xuICAgICAgICBpZiAoIXN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBvbk91dGVyQ2xpY2spO1xuICAgICAgICBzdG9yZS5pc0ZvY3VzZWQgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdG9nZ2xlRm9jdXMoKSB7XG4gICAgICAgIGlmIChzdG9yZS5pc0ZvY3VzZWQpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGZvY3VzKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbk91dGVyQ2xpY2soZTogTW91c2VFdmVudCkge1xuICAgICAgICBpZiAoIWUuY29tcG9zZWRQYXRoKCkuc29tZSgoZWwpID0+IGVsID09PSBjb250ZXh0Lm5vZGUpKSB7XG4gICAgICAgICAgICBibHVyKCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCB0ZXh0Qm94ID0gKFxuICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX2lucHV0XCJcbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWwpID0+IHtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZSA9IGVsIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICcnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB7dmFsdWV9ID0gaW5wdXQ7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JDaGFuZ2UodmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgIG9uQ29sb3JQcmV2aWV3KHZhbHVlKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25mb2N1cz17Zm9jdXN9XG4gICAgICAgIC8+XG4gICAgKTtcblxuICAgIGNvbnN0IHByZXZpZXdFbGVtZW50ID0gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3ByZXZpZXdcIlxuICAgICAgICAgICAgb25jbGljaz17dG9nZ2xlRm9jdXN9XG4gICAgICAgICAgICBvbnJlbmRlcj17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnByZXZpZXdOb2RlID0gZWw7XG4gICAgICAgICAgICAgICAgZWwuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gaXNDb2xvclZhbGlkID8gcHJvcHMuY29sb3IgOiAndHJhbnNwYXJlbnQnO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApO1xuXG4gICAgY29uc3QgcmVzZXRCdXR0b24gPSBwcm9wcy5jYW5SZXNldCA/IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIHJvbGU9XCJidXR0b25cIlxuICAgICAgICAgICAgY2xhc3M9XCJjb2xvci1waWNrZXJfX3Jlc2V0XCJcbiAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICBwcm9wcy5vblJlc2V0KCk7XG4gICAgICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICAgICAgfX1cbiAgICAgICAgPjwvc3Bhbj5cbiAgICApIDogbnVsbDtcblxuICAgIGNvbnN0IHRleHRCb3hMaW5lID0gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fdGV4dGJveC1saW5lXCI+XG4gICAgICAgICAgICB7dGV4dEJveH1cbiAgICAgICAgICAgIHtwcmV2aWV3RWxlbWVudH1cbiAgICAgICAgICAgIHtyZXNldEJ1dHRvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCBoc2JMaW5lID0gaXNDb2xvclZhbGlkID8gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9faHNiLWxpbmVcIj5cbiAgICAgICAgICAgIDxIU0JQaWNrZXJcbiAgICAgICAgICAgICAgICBjb2xvcj17cHJvcHMuY29sb3J9XG4gICAgICAgICAgICAgICAgb25DaGFuZ2U9e29uQ29sb3JDaGFuZ2V9XG4gICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXc9e29uQ29sb3JQcmV2aWV3fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgPC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29sb3ItcGlja2VyJywgc3RvcmUuaXNGb2N1c2VkICYmICdjb2xvci1waWNrZXItLWZvY3VzZWQnLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjb2xvci1waWNrZXJfX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7dGV4dEJveExpbmV9XG4gICAgICAgICAgICAgICAge2hzYkxpbmV9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbG9yUGlja2VyLCB7Zm9jdXM6IGZvY3VzQ29sb3JQaWNrZXJ9KTtcbiIsImltcG9ydCB7Z2V0Q29udGV4dCwgcmVuZGVyfSBmcm9tICdtYWxldmljL2RvbSc7XG5pbXBvcnQge2lzU3RyaW5naWZ5aW5nfSBmcm9tICdtYWxldmljL3N0cmluZyc7XG5cbmNvbnN0IERFRkFVTFRfT1ZFUkxBWV9LRVkgPSBTeW1ib2woKTtcbmNvbnN0IG92ZXJsYXlOb2RlcyA9IG5ldyBNYXA8YW55LCBIVE1MRWxlbWVudD4oKTtcbmNvbnN0IGNsaWNrTGlzdGVuZXJzID0gbmV3IFdlYWtNYXA8SFRNTEVsZW1lbnQsICgpID0+IHZvaWQ+KCk7XG5cbmZ1bmN0aW9uIGdldE92ZXJsYXlET01Ob2RlKGtleTogYW55KSB7XG4gICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgIGtleSA9IERFRkFVTFRfT1ZFUkxBWV9LRVk7XG4gICAgfVxuXG4gICAgaWYgKCFvdmVybGF5Tm9kZXMuaGFzKGtleSkpIHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBub2RlLmNsYXNzTGlzdC5hZGQoJ292ZXJsYXknKTtcbiAgICAgICAgbm9kZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgICAgICBpZiAoY2xpY2tMaXN0ZW5lcnMuaGFzKG5vZGUpICYmIGUuY3VycmVudFRhcmdldCA9PT0gbm9kZSkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpc3RlbmVyID0gY2xpY2tMaXN0ZW5lcnMuZ2V0KG5vZGUpITtcbiAgICAgICAgICAgICAgICBsaXN0ZW5lcigpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9LCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICBvdmVybGF5Tm9kZXMuc2V0KGtleSwgbm9kZSk7XG4gICAgfVxuICAgIHJldHVybiBvdmVybGF5Tm9kZXMuZ2V0KGtleSk7XG59XG5cbmludGVyZmFjZSBPdmVybGF5UHJvcHMge1xuICAgIGtleT86IGFueTtcbn1cblxuZnVuY3Rpb24gT3ZlcmxheShwcm9wczogT3ZlcmxheVByb3BzKSB7XG4gICAgaWYgKGlzU3RyaW5naWZ5aW5nKCkpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpO1xufVxuXG5pbnRlcmZhY2UgT3ZlcmxheVBvcnRhbFByb3BzIHtcbiAgICBrZXk/OiBhbnk7XG4gICAgb25PdXRlckNsaWNrPzogKCkgPT4gdm9pZDtcbn1cblxuZnVuY3Rpb24gUG9ydGFsKHByb3BzOiBPdmVybGF5UG9ydGFsUHJvcHMsIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSk6IHZvaWQge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKCgpID0+IHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSkhO1xuICAgICAgICBpZiAocHJvcHMub25PdXRlckNsaWNrKSB7XG4gICAgICAgICAgICBjbGlja0xpc3RlbmVycy5zZXQobm9kZSwgcHJvcHMub25PdXRlckNsaWNrKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNsaWNrTGlzdGVuZXJzLmRlbGV0ZShub2RlKTtcbiAgICAgICAgfVxuICAgICAgICByZW5kZXIobm9kZSwgY29udGVudCk7XG4gICAgfSk7XG5cbiAgICBjb250ZXh0Lm9uUmVtb3ZlKCgpID0+IHtcbiAgICAgICAgY29uc3QgY29udGFpbmVyID0gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KSE7XG4gICAgICAgIHJlbmRlcihjb250YWluZXIsIG51bGwpO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIGNvbnRleHQubGVhdmUoKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihPdmVybGF5LCB7UG9ydGFsfSk7XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5pbXBvcnQgT3ZlcmxheSBmcm9tICcuLi9vdmVybGF5JztcblxuaW50ZXJmYWNlIE1lc3NhZ2VCb3hQcm9wcyB7XG4gICAgY2FwdGlvbjogc3RyaW5nO1xuICAgIG9uT0s/OiAoKSA9PiB2b2lkO1xuICAgIG9uQ2FuY2VsPzogKCkgPT4gdm9pZDtcbiAgICBoaWRlQ2FuY2VsPzogYm9vbGVhbjtcbiAgICBwb3J0YWxLZXk/OiBhbnk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1lc3NhZ2VCb3gocHJvcHM6IE1lc3NhZ2VCb3hQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxPdmVybGF5LlBvcnRhbCBrZXk9e3Byb3BzLnBvcnRhbEtleX0gb25PdXRlckNsaWNrPXtwcm9wcy5vbkNhbmNlbH0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibWVzc2FnZS1ib3hcIj5cbiAgICAgICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJtZXNzYWdlLWJveF9fY2FwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICB7cHJvcHMuY2FwdGlvbn1cbiAgICAgICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uc1wiPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbiBtZXNzYWdlLWJveF9fYnV0dG9uLW9rXCIgb25jbGljaz17cHJvcHMub25PS30+XG4gICAgICAgICAgICAgICAgICAgICAgICBPS1xuICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAge3Byb3BzLmhpZGVDYW5jZWwgPyBudWxsIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uIG1lc3NhZ2UtYm94X19idXR0b24tY2FuY2VsXCIgb25jbGljaz17cHJvcHMub25DYW5jZWx9PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIENhbmNlbFxuICAgICAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L092ZXJsYXkuUG9ydGFsPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5pbnRlcmZhY2UgVGFiUGFuZWxQcm9wcyB7XG4gICAgYWN0aXZlVGFiSWQ6IHN0cmluZztcbiAgICBpc1ZlcnRpY2FsPzogYm9vbGVhbjtcbiAgICBvblRhYkNoYW5nZTogKHRhYklkOiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBUYWJQcm9wcyB7XG4gICAgaWQ6IHN0cmluZztcbiAgICBsYWJlbDogc3RyaW5nO1xuICAgIGlzQWN0aXZlPzogYm9vbGVhbjtcbiAgICBpY29uPzogTWFsZXZpYy5DaGlsZDtcbiAgICBpY29uQ2xhc3M/OiBzdHJpbmc7XG4gICAgb25DbGljaz86ICgpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIFRhYlBhbmVsKHByb3BzOiBUYWJQYW5lbFByb3BzLCAuLi5jaGlsZHJlbjogQXJyYXk8TWFsZXZpYy5Db21wb25lbnRTcGVjPFRhYlByb3BzPj4pIHtcbiAgICBjb25zdCB7YWN0aXZlVGFiSWR9ID0gcHJvcHM7XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVUYWJCdXR0b24odGFiU3BlYzogTWFsZXZpYy5Db21wb25lbnRTcGVjPFRhYlByb3BzPikge1xuICAgICAgICBjb25zdCB7aWQsIGxhYmVsLCBpY29uLCBpY29uQ2xhc3MgPSAnJ30gPSB0YWJTcGVjLnByb3BzO1xuXG4gICAgICAgIGZ1bmN0aW9uIG9uQ2xpY2soKSB7XG4gICAgICAgICAgICBwcm9wcy5vblRhYkNoYW5nZShpZCk7XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b24nOiB0cnVlLFxuICAgICAgICAgICAgICAgICdzZXR0aW5ncy10YWItcGFuZWxfX2J1dHRvbi0tYWN0aXZlJzogYWN0aXZlVGFiSWQgPT09IGlkLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIG9uY2xpY2s9e3RhYlNwZWMucHJvcHMub25DbGljayA/PyBvbkNsaWNrfVxuICAgICAgICA+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdzZXR0aW5ncy10YWItcGFuZWxfX2J1dHRvbl9faWNvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgW2ljb25DbGFzc106IEJvb2xlYW4oaWNvbkNsYXNzKSxcbiAgICAgICAgICAgIH19PlxuICAgICAgICAgICAgICAgIHtpY29ufVxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAge2xhYmVsfVxuICAgICAgICA8L0J1dHRvbj47XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz17eydzZXR0aW5ncy10YWItcGFuZWwnOiB0cnVlLCAnc2V0dGluZ3MtdGFiLXBhbmVsLS12ZXJ0aWNhbCc6IHByb3BzLmlzVmVydGljYWx9fT5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWItcGFuZWxfX2J1dHRvbnNcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW4ubWFwKGNyZWF0ZVRhYkJ1dHRvbil9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWItcGFuZWxfX3RhYnNcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW4ubWFwKChjaGlsZCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB7aWR9ID0gY2hpbGQucHJvcHM7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHNwZWM6IE1hbGV2aWMuQ29tcG9uZW50U3BlYzxUYWJQcm9wcz4gPSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAuLi5jaGlsZCxcbiAgICAgICAgICAgICAgICAgICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLi4uY2hpbGQucHJvcHMsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaXNBY3RpdmU6IGlkID09PSBhY3RpdmVUYWJJZCxcbiAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBzcGVjO1xuICAgICAgICAgICAgICAgIH0pfVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIFRhYihwcm9wczogVGFiUHJvcHMsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2XG4gICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICdzZXR0aW5ncy10YWItcGFuZWxfX3RhYic6IHRydWUsXG4gICAgICAgICAgICAgICAgJ3NldHRpbmdzLXRhYi1wYW5lbF9fdGFiLS1hY3RpdmUnOiBwcm9wcy5pc0FjdGl2ZSxcbiAgICAgICAgICAgIH19XG4gICAgICAgID5cbiAgICAgICAgICAgIHtwcm9wcy5pc0FjdGl2ZSA/IGNoaWxkcmVuIDogbnVsbH1cbiAgICAgICAgPC9kaXY+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihUYWJQYW5lbCwge1RhYn0pO1xuIiwiZXhwb3J0IGZ1bmN0aW9uIGNhY2hlZEZhY3Rvcnk8SywgVj4oZmFjdG9yeTogKGtleTogSykgPT4gViwgc2l6ZTogbnVtYmVyKTogKGtleTogSykgPT4gViB7XG4gICAgY29uc3QgY2FjaGUgPSBuZXcgTWFwPEssIFY+KCk7XG5cbiAgICByZXR1cm4gKGtleTogSykgPT4ge1xuICAgICAgICBpZiAoY2FjaGUuaGFzKGtleSkpIHtcbiAgICAgICAgICAgIHJldHVybiBjYWNoZS5nZXQoa2V5KSE7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgdmFsdWUgPSBmYWN0b3J5KGtleSk7XG4gICAgICAgIGNhY2hlLnNldChrZXksIHZhbHVlKTtcbiAgICAgICAgaWYgKGNhY2hlLnNpemUgPiBzaXplKSB7XG4gICAgICAgICAgICBjb25zdCBmaXJzdCA9IGNhY2hlLmtleXMoKS5uZXh0KCkudmFsdWU7XG4gICAgICAgICAgICBjYWNoZS5kZWxldGUoZmlyc3QpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9O1xufVxuIiwiaW1wb3J0IHR5cGUge1VzZXJTZXR0aW5ncywgVGFiSW5mb30gZnJvbSAnLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge2NhY2hlZEZhY3Rvcnl9IGZyb20gJy4vY2FjaGUnO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcblxubGV0IGFuY2hvcjogSFRNTEFuY2hvckVsZW1lbnQ7XG5cbmV4cG9ydCBjb25zdCBwYXJzZWRVUkxDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBVUkw+KCk7XG5cbmZ1bmN0aW9uIGZpeEJhc2VVUkwoJHVybDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoIWFuY2hvcikge1xuICAgICAgICBhbmNob3IgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgfVxuICAgIGFuY2hvci5ocmVmID0gJHVybDtcbiAgICByZXR1cm4gYW5jaG9yLmhyZWY7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVVSTCgkdXJsOiBzdHJpbmcsICRiYXNlOiBzdHJpbmcgfCBudWxsID0gbnVsbCk6IFVSTCB7XG4gICAgY29uc3Qga2V5ID0gYCR7JHVybH0keyRiYXNlID8gYDskeyRiYXNlfWAgOiAnJ31gO1xuICAgIGlmIChwYXJzZWRVUkxDYWNoZS5oYXMoa2V5KSkge1xuICAgICAgICByZXR1cm4gcGFyc2VkVVJMQ2FjaGUuZ2V0KGtleSkhO1xuICAgIH1cbiAgICBpZiAoJGJhc2UpIHtcbiAgICAgICAgY29uc3QgcGFyc2VkVVJMID0gbmV3IFVSTCgkdXJsLCBmaXhCYXNlVVJMKCRiYXNlKSk7XG4gICAgICAgIHBhcnNlZFVSTENhY2hlLnNldChrZXksIHBhcnNlZFVSTCk7XG4gICAgICAgIHJldHVybiBwYXJzZWRVUkw7XG4gICAgfVxuICAgIGNvbnN0IHBhcnNlZFVSTCA9IG5ldyBVUkwoZml4QmFzZVVSTCgkdXJsKSk7XG4gICAgcGFyc2VkVVJMQ2FjaGUuc2V0KCR1cmwsIHBhcnNlZFVSTCk7XG4gICAgcmV0dXJuIHBhcnNlZFVSTDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFic29sdXRlVVJMKCRiYXNlOiBzdHJpbmcsICRyZWxhdGl2ZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBpZiAoJHJlbGF0aXZlLm1hdGNoKC9eZGF0YVxcXFw/XFw6LykpIHtcbiAgICAgICAgcmV0dXJuICRyZWxhdGl2ZTtcbiAgICB9XG4gICAgLy8gQ2hlY2sgaWYgcmVsYXRpdmUgc3RhcnRzIHdpdGggYC8vaG9zdG5hbWUuLi5gLlxuICAgIC8vIFdlIGhhdmUgdG8gYWRkIGEgcHJvdG9jb2wgdG8gbWFrZSBpdCBhYnNvbHV0ZS5cbiAgICBpZiAoL15cXC9cXC8vLnRlc3QoJHJlbGF0aXZlKSkge1xuICAgICAgICByZXR1cm4gYCR7bG9jYXRpb24ucHJvdG9jb2x9JHskcmVsYXRpdmV9YDtcbiAgICB9XG4gICAgY29uc3QgYiA9IHBhcnNlVVJMKCRiYXNlKTtcbiAgICBjb25zdCBhID0gcGFyc2VVUkwoJHJlbGF0aXZlLCBiLmhyZWYpO1xuICAgIHJldHVybiBhLmhyZWY7XG59XG5cbi8vIENoZWNrIGlmIGFueSByZWxhdGl2ZSBVUkwgaXMgb24gdGhlIHdpbmRvdy5sb2NhdGlvbjtcbi8vIFNvIHRoYXQgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHdvdWxkIHJldHVybiB0cnVlIG9uIGh0dHBzOi8vZHVjay5jb20vXG4vLyBCdXQgaHR0cHM6Ly9kdWNrLmNvbS9zdHlsZXMvZXh0LmNzcyB3b3VsZCByZXR1cm4gZmFsc2Ugb24gaHR0cHM6Ly9kdWNrLmNvbS9cbi8vIFZpc2EgdmVyc2EgaHR0cHM6Ly9kdWNrLmNvbS9leHQuY3NzIHNob3VsZCByZXR1cm4gZmFzbGUgb24gaHR0cHM6Ly9kdWNrLmNvbS9zZWFyY2gvXG4vLyBXZSdyZSBjaGVja2luZyBpZiBhbnkgcmVsYXRpdmUgdmFsdWUgd2l0aGluIGV4dC5jc3MgY291bGQgcG90ZW50aWFsbHkgbm90IGJlIG9uIHRoZSBzYW1lIHBhdGguXG5leHBvcnQgZnVuY3Rpb24gaXNSZWxhdGl2ZUhyZWZPbkFic29sdXRlUGF0aChocmVmOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaHJlZi5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBjb25zdCB1cmwgPSBwYXJzZVVSTChocmVmKTtcblxuICAgIGlmICh1cmwucHJvdG9jb2wgIT09IGxvY2F0aW9uLnByb3RvY29sKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHVybC5ob3N0bmFtZSAhPT0gbG9jYXRpb24uaG9zdG5hbWUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAodXJsLnBvcnQgIT09IGxvY2F0aW9uLnBvcnQpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvLyBOb3cgY2hlY2sgaWYgdGhlIHBhdGggaXMgb24gdGhlIHNhbWUgcGF0aCBhcyB0aGUgYmFzZVxuICAgIC8vIFdlIGRvIHRoaXMgYnkgZ2V0dGluZyB0aGUgcGF0aG5hbWUgdXAgdW50aWwgdGhlIGxhc3Qgc2xhc2guXG4gICAgcmV0dXJuIHVybC5wYXRobmFtZSA9PT0gbG9jYXRpb24ucGF0aG5hbWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRVUkxIb3N0T3JQcm90b2NvbCgkdXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IHVybCA9IG5ldyBVUkwoJHVybCk7XG4gICAgaWYgKHVybC5ob3N0KSB7XG4gICAgICAgIHJldHVybiB1cmwuaG9zdDtcbiAgICB9IGVsc2UgaWYgKHVybC5wcm90b2NvbCA9PT0gJ2ZpbGU6Jykge1xuICAgICAgICByZXR1cm4gdXJsLnBhdGhuYW1lO1xuICAgIH1cbiAgICByZXR1cm4gdXJsLnByb3RvY29sO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZVVSTFBhdHRlcm5zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgICByZXR1cm4gYS5sb2NhbGVDb21wYXJlKGIpO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgaGFzIGEgbWF0Y2ggaW4gVVJMIHRlbXBsYXRlIGxpc3QuXG4gKiBAcGFyYW0gdXJsIFNpdGUgVVJMLlxuICogQHBhcmFtbGlzdCBMaXN0IHRvIHNlYXJjaCBpbnRvLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxJbkxpc3QodXJsOiBzdHJpbmcsIGxpc3Q6IHN0cmluZ1tdKTogYm9vbGVhbiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsaXN0Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmIChpc1VSTE1hdGNoZWQodXJsLCBsaXN0W2ldKSkge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBVUkwgbWF0Y2hlcyB0aGUgdGVtcGxhdGUuXG4gKiBAcGFyYW0gdXJsIFVSTC5cbiAqIEBwYXJhbSB1cmxUZW1wbGF0ZSBVUkwgdGVtcGxhdGUgKFwiZ29vZ2xlLipcIiwgXCJ5b3V0dWJlLmNvbVwiIGV0YykuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTE1hdGNoZWQodXJsOiBzdHJpbmcsIHVybFRlbXBsYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAoaXNSZWdFeHAodXJsVGVtcGxhdGUpKSB7XG4gICAgICAgIGNvbnN0IHJlZ2V4cCA9IGNyZWF0ZVJlZ0V4cCh1cmxUZW1wbGF0ZSk7XG4gICAgICAgIHJldHVybiByZWdleHAgPyByZWdleHAudGVzdCh1cmwpIDogZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiBtYXRjaFVSTFBhdHRlcm4odXJsLCB1cmxUZW1wbGF0ZSk7XG59XG5cbmNvbnN0IFVSTF9DQUNIRV9TSVpFID0gMzI7XG5jb25zdCBwcmVwYXJlVVJMID0gY2FjaGVkRmFjdG9yeSgodXJsOiBzdHJpbmcpID0+IHtcbiAgICBsZXQgcGFyc2VkOiBVUkw7XG4gICAgdHJ5IHtcbiAgICAgICAgcGFyc2VkID0gbmV3IFVSTCh1cmwpO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3Qge2hvc3RuYW1lLCBwYXRobmFtZSwgcHJvdG9jb2wsIHBvcnR9ID0gcGFyc2VkO1xuICAgIGNvbnN0IGhvc3RQYXJ0cyA9IGhvc3RuYW1lLnNwbGl0KCcuJykucmV2ZXJzZSgpO1xuICAgIGNvbnN0IHBhdGhQYXJ0cyA9IHBhdGhuYW1lLnNwbGl0KCcvJykuc2xpY2UoMSk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cbiAgICByZXR1cm4ge1xuICAgICAgICBob3N0UGFydHMsXG4gICAgICAgIHBhdGhQYXJ0cyxcbiAgICAgICAgcG9ydCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9DQUNIRV9TSVpFKTtcblxuY29uc3QgVVJMX01BVENIX0NBQ0hFX1NJWkUgPSAzMiAqIDEwMjQ7XG5jb25zdCBwcmVwYXJlUGF0dGVybiA9IGNhY2hlZEZhY3RvcnkoKHBhdHRlcm46IHN0cmluZykgPT4ge1xuICAgIGlmICghcGF0dGVybikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBleGFjdFN0YXJ0ID0gcGF0dGVybi5zdGFydHNXaXRoKCdeJyk7XG4gICAgY29uc3QgZXhhY3RFbmQgPSBwYXR0ZXJuLmVuZHNXaXRoKCckJyk7XG4gICAgaWYgKGV4YWN0U3RhcnQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAoZXhhY3RFbmQpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDAsIHBhdHRlcm4ubGVuZ3RoIC0gMSk7XG4gICAgfVxuXG4gICAgbGV0IHByb3RvY29sID0gJyc7XG4gICAgY29uc3QgcHJvdG9jb2xJbmRleCA9IHBhdHRlcm4uaW5kZXhPZignOi8vJyk7XG4gICAgaWYgKHByb3RvY29sSW5kZXggPiAwKSB7XG4gICAgICAgIHByb3RvY29sID0gcGF0dGVybi5zdWJzdHJpbmcoMCwgcHJvdG9jb2xJbmRleCArIDEpO1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcocHJvdG9jb2xJbmRleCArIDMpO1xuICAgIH1cblxuICAgIGNvbnN0IHNsYXNoSW5kZXggPSBwYXR0ZXJuLmluZGV4T2YoJy8nKTtcbiAgICBjb25zdCBob3N0ID0gc2xhc2hJbmRleCA8IDAgPyBwYXR0ZXJuIDogcGF0dGVybi5zdWJzdHJpbmcoMCwgc2xhc2hJbmRleCk7XG5cbiAgICBsZXQgaG9zdE5hbWUgPSBob3N0O1xuXG4gICAgbGV0IGlzSVB2NiA9IGZhbHNlO1xuICAgIGxldCBpcFY2RW5kID0gLTE7XG4gICAgaWYgKGhvc3Quc3RhcnRzV2l0aCgnWycpKSB7XG4gICAgICAgIGlwVjZFbmQgPSBob3N0LmluZGV4T2YoJ10nKTtcbiAgICAgICAgaWYgKGlwVjZFbmQgPiAwKSB7XG4gICAgICAgICAgICBpc0lQdjYgPSB0cnVlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgbGV0IHBvcnQgPSAnKic7XG4gICAgY29uc3QgcG9ydEluZGV4ID0gaG9zdC5sYXN0SW5kZXhPZignOicpO1xuICAgIGlmIChwb3J0SW5kZXggPj0gMCAmJiAoIWlzSVB2NiB8fCBpcFY2RW5kIDwgcG9ydEluZGV4KSkge1xuICAgICAgICBob3N0TmFtZSA9IGhvc3Quc3Vic3RyaW5nKDAsIHBvcnRJbmRleCk7XG4gICAgICAgIHBvcnQgPSBob3N0LnN1YnN0cmluZyhwb3J0SW5kZXggKyAxKTtcbiAgICB9XG5cbiAgICBpZiAoaXNJUHY2KSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBpcFY2VVJMID0gbmV3IFVSTChgaHR0cDovLyR7aG9zdE5hbWV9YCk7XG4gICAgICAgICAgICBob3N0TmFtZSA9IGlwVjZVUkwuaG9zdG5hbWU7XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgaG9zdFBhcnRzID0gaG9zdE5hbWUuc3BsaXQoJy4nKS5yZXZlcnNlKCk7XG5cbiAgICBjb25zdCBwYXRoID0gc2xhc2hJbmRleCA8IDAgPyAnJyA6IHBhdHRlcm4uc3Vic3RyaW5nKHNsYXNoSW5kZXggKyAxKTtcbiAgICBjb25zdCBwYXRoUGFydHMgPSBwYXRoLnNwbGl0KCcvJyk7XG4gICAgaWYgKCFwYXRoUGFydHNbcGF0aFBhcnRzLmxlbmd0aCAtIDFdKSB7XG4gICAgICAgIHBhdGhQYXJ0cy5zcGxpY2UocGF0aFBhcnRzLmxlbmd0aCAtIDEsIDEpO1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIGhvc3RQYXJ0cyxcbiAgICAgICAgcGF0aFBhcnRzLFxuICAgICAgICBwb3J0LFxuICAgICAgICBleGFjdFN0YXJ0LFxuICAgICAgICBleGFjdEVuZCxcbiAgICAgICAgcHJvdG9jb2wsXG4gICAgfTtcbn0sIFVSTF9NQVRDSF9DQUNIRV9TSVpFKTtcblxuZnVuY3Rpb24gbWF0Y2hVUkxQYXR0ZXJuKHVybDogc3RyaW5nLCBwYXR0ZXJuOiBzdHJpbmcpIHtcbiAgICBjb25zdCB1ID0gcHJlcGFyZVVSTCh1cmwpO1xuICAgIGNvbnN0IHAgPSBwcmVwYXJlUGF0dGVybihwYXR0ZXJuKTtcblxuICAgIGlmIChcbiAgICAgICAgISh1ICYmIHApXG4gICAgICAgIHx8IChwLmhvc3RQYXJ0cy5sZW5ndGggPiB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0U3RhcnQgJiYgcC5ob3N0UGFydHMubGVuZ3RoICE9PSB1Lmhvc3RQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLmV4YWN0RW5kICYmIHAucGF0aFBhcnRzLmxlbmd0aCAhPT0gdS5wYXRoUGFydHMubGVuZ3RoKVxuICAgICAgICB8fCAocC5wb3J0ICE9PSAnKicgJiYgcC5wb3J0ICE9PSB1LnBvcnQpXG4gICAgICAgIHx8IChwLnByb3RvY29sICYmIHAucHJvdG9jb2wgIT09IHUucHJvdG9jb2wpXG4gICAgKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAuaG9zdFBhcnRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHBIb3N0UGFydCA9IHAuaG9zdFBhcnRzW2ldO1xuICAgICAgICBjb25zdCB1SG9zdFBhcnQgPSB1Lmhvc3RQYXJ0c1tpXTtcbiAgICAgICAgaWYgKHBIb3N0UGFydCAhPT0gJyonICYmIHBIb3N0UGFydCAhPT0gdUhvc3RQYXJ0KSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoXG4gICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA+PSAyXG4gICAgICAgICYmIHAuaG9zdFBhcnRzLmF0KC0xKSAhPT0gJyonXG4gICAgICAgICYmIChcbiAgICAgICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA8IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgIHx8IChcbiAgICAgICAgICAgICAgICBwLmhvc3RQYXJ0cy5sZW5ndGggPT09IHUuaG9zdFBhcnRzLmxlbmd0aCAtIDFcbiAgICAgICAgICAgICAgICAmJiB1Lmhvc3RQYXJ0cy5hdCgtMSkgIT09ICd3d3cnXG4gICAgICAgICAgICApXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIGlmIChwLnBhdGhQYXJ0cy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKHAucGF0aFBhcnRzLmxlbmd0aCA+IHUucGF0aFBhcnRzLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwLnBhdGhQYXJ0cy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBwUGF0aFBhcnQgPSBwLnBhdGhQYXJ0c1tpXTtcbiAgICAgICAgY29uc3QgdVBhdGhQYXJ0ID0gdS5wYXRoUGFydHNbaV07XG4gICAgICAgIGlmIChwUGF0aFBhcnQgIT09ICcqJyAmJiBwUGF0aFBhcnQgIT09IHVQYXRoUGFydCkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmZ1bmN0aW9uIGlzUmVnRXhwKHBhdHRlcm46IHN0cmluZykge1xuICAgIHJldHVybiBwYXR0ZXJuLnN0YXJ0c1dpdGgoJy8nKSAmJiBwYXR0ZXJuLmVuZHNXaXRoKCcvJykgJiYgcGF0dGVybi5sZW5ndGggPiAyO1xufVxuXG5jb25zdCBSRUdFWFBfQ0FDSEVfU0laRSA9IDEwMjQ7XG5jb25zdCBjcmVhdGVSZWdFeHAgPSBjYWNoZWRGYWN0b3J5KChwYXR0ZXJuOiBzdHJpbmcpID0+IHtcbiAgICBpZiAocGF0dGVybi5zdGFydHNXaXRoKCcvJykpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDEpO1xuICAgIH1cbiAgICBpZiAocGF0dGVybi5lbmRzV2l0aCgnLycpKSB7XG4gICAgICAgIHBhdHRlcm4gPSBwYXR0ZXJuLnN1YnN0cmluZygwLCBwYXR0ZXJuLmxlbmd0aCAtIDEpO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgICByZXR1cm4gbmV3IFJlZ0V4cChwYXR0ZXJuKTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxufSwgUkVHRVhQX0NBQ0hFX1NJWkUpO1xuXG5leHBvcnQgZnVuY3Rpb24gaXNQREYodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICB0cnkge1xuICAgICAgICBjb25zdCB7aG9zdG5hbWUsIHBhdGhuYW1lfSA9IG5ldyBVUkwodXJsKTtcbiAgICAgICAgaWYgKHBhdGhuYW1lLmluY2x1ZGVzKCcucGRmJykpIHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goLyh3aWtpcGVkaWF8d2lraW1lZGlhKVxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC8uKlxcL1thLXpdK1xcOlteXFw6XFwvXStcXC5wZGYvaSkpIHx8XG4gICAgICAgICAgICAgICAgKGhvc3RuYW1lLm1hdGNoKC90aW1ldHJhdmVsXFwubWVtZW50b3dlYlxcLm9yZyQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC9yZWNvbnN0cnVjdC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSkgfHxcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goL2Ryb3Bib3hcXC5jb20kL2kpICYmIHBhdGhuYW1lLm1hdGNoKC9eXFwvc1xcLy9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXFwucGRmJC9pKSlcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChwYXRobmFtZS5lbmRzV2l0aCgnLnBkZicpKSB7XG4gICAgICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBhdGhuYW1lLmxlbmd0aDsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHBhdGhuYW1lW2ldID09PSAnPScpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgfSBlbHNlIGlmIChwYXRobmFtZVtpXSA9PT0gJy8nKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgICAvLyBEbyBub3RoaW5nXG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzVVJMRW5hYmxlZCh1cmw6IHN0cmluZywgdXNlclNldHRpbmdzOiBVc2VyU2V0dGluZ3MsIHtpc1Byb3RlY3RlZCwgaXNJbkRhcmtMaXN0LCBpc0RhcmtUaGVtZURldGVjdGVkfTogUGFydGlhbDxUYWJJbmZvPiwgaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2VzcyA9IHRydWUpOiBib29sZWFuIHtcbiAgICBpZiAoaXNMb2NhbEZpbGUodXJsKSAmJiAhaXNBbGxvd2VkRmlsZVNjaGVtZUFjY2Vzcykge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChpc1Byb3RlY3RlZCAmJiAhdXNlclNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgLy8gT25seSBVUkwncyB3aXRoIGVtYWlscyBhcmUgZ2V0dGluZyBoZXJlIG9uIHRodW5kZXJiaXJkXG4gICAgLy8gU28gd2UgY2FuIHNraXAgdGhlIGNoZWNrcyBhbmQganVzdCByZXR1cm4gdHJ1ZS5cbiAgICBpZiAoX19USFVOREVSQklSRF9fKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBpZiAoaXNQREYodXJsKSkge1xuICAgICAgICByZXR1cm4gdXNlclNldHRpbmdzLmVuYWJsZUZvclBERjtcbiAgICB9XG4gICAgY29uc3QgaXNVUkxJbkRpc2FibGVkTGlzdCA9IGlzVVJMSW5MaXN0KHVybCwgdXNlclNldHRpbmdzLmRpc2FibGVkRm9yKTtcbiAgICBjb25zdCBpc1VSTEluRW5hYmxlZExpc3QgPSBpc1VSTEluTGlzdCh1cmwsIHVzZXJTZXR0aW5ncy5lbmFibGVkRm9yKTtcblxuICAgIGlmICghdXNlclNldHRpbmdzLmVuYWJsZWRCeURlZmF1bHQpIHtcbiAgICAgICAgcmV0dXJuIGlzVVJMSW5FbmFibGVkTGlzdDtcbiAgICB9XG4gICAgaWYgKGlzVVJMSW5FbmFibGVkTGlzdCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKGlzSW5EYXJrTGlzdCB8fCAodXNlclNldHRpbmdzLmRldGVjdERhcmtUaGVtZSAmJiBpc0RhcmtUaGVtZURldGVjdGVkKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiAhaXNVUkxJbkRpc2FibGVkTGlzdDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW4oY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gL15bYS16MC05XFwuXFwtXSskL2kudGVzdChjYW5kaWRhdGUpICYmIGNhbmRpZGF0ZS5pbmRleE9mKCcuLicpID09PSAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZChjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmICghY2FuZGlkYXRlLmluY2x1ZGVzKCcqJykgfHwgIS9eW2EtejAtOVxcLlxcLVxcKl0rJC9pLnRlc3QoY2FuZGlkYXRlKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IGxhYmVscyA9IGNhbmRpZGF0ZS5zcGxpdCgnLicpO1xuICAgIGZvciAoY29uc3QgbGFiZWwgb2YgbGFiZWxzKSB7XG4gICAgICAgIGlmIChsYWJlbCAhPT0gJyonICYmICEvXlthLXowLTlcXC1dKyQvaS50ZXN0KGxhYmVsKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZnVsbHlRdWFsaWZpZWREb21haW5NYXRjaGVzV2lsZGNhcmQod2lsZGNhcmQ6IHN0cmluZywgY2FuZGlkYXRlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBjb25zdCB3aWxkY2FyZExhYmVscyA9IHdpbGRjYXJkLnRvTG93ZXJDYXNlKCkuc3BsaXQoJy4nKTtcbiAgICBjb25zdCBjYW5kaWRhdGVMYWJlbHMgPSBjYW5kaWRhdGUudG9Mb3dlckNhc2UoKS5zcGxpdCgnLicpO1xuICAgIGlmIChjYW5kaWRhdGVMYWJlbHMubGVuZ3RoIDwgd2lsZGNhcmRMYWJlbHMubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgd2hpbGUgKHdpbGRjYXJkTGFiZWxzLmxlbmd0aCkge1xuICAgICAgICBjb25zdCB3aWxkY2FyZExhYmVsID0gd2lsZGNhcmRMYWJlbHMucG9wKCk7XG4gICAgICAgIGNvbnN0IGNhbmRpZGF0ZUxhYmVsID0gY2FuZGlkYXRlTGFiZWxzLnBvcCgpO1xuICAgICAgICBpZiAod2lsZGNhcmRMYWJlbCAhPT0gJyonICYmIHdpbGRjYXJkTGFiZWwgIT09IGNhbmRpZGF0ZUxhYmVsKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0xvY2FsRmlsZSh1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBCb29sZWFuKHVybCkgJiYgdXJsLnN0YXJ0c1dpdGgoJ2ZpbGU6Ly8vJyk7XG59XG4iLCJpbXBvcnQgdHlwZSB7VGhlbWUsIFZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc1VSTEluTGlzdH0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdXJsJztcblxuaW50ZXJmYWNlIFRoZW1lUHJlc2V0cyB7XG4gICAgdGhlbWU6IFRoZW1lO1xuICAgIGNoYW5nZTogKGNvbmZpZzogUGFydGlhbDxUaGVtZT4pID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDdXJyZW50VGhlbWVQcmVzZXQocHJvcHM6IFZpZXdQcm9wcyk6IFRoZW1lUHJlc2V0cyB7XG4gICAgY29uc3QgY3VzdG9tID0gcHJvcHMuZGF0YS5zZXR0aW5ncy5jdXN0b21UaGVtZXMuZmluZChcbiAgICAgICAgKHt1cmx9KSA9PiBpc1VSTEluTGlzdChwcm9wcy5kYXRhLmFjdGl2ZVRhYi51cmwsIHVybClcbiAgICApO1xuICAgIGNvbnN0IHByZXNldCA9IGN1c3RvbSA/IG51bGwgOiBwcm9wcy5kYXRhLnNldHRpbmdzLnByZXNldHMuZmluZChcbiAgICAgICAgKHt1cmxzfSkgPT4gaXNVUkxJbkxpc3QocHJvcHMuZGF0YS5hY3RpdmVUYWIudXJsLCB1cmxzKVxuICAgICk7XG4gICAgbGV0IHRoZW1lID0gY3VzdG9tID9cbiAgICAgICAgY3VzdG9tLnRoZW1lIDpcbiAgICAgICAgcHJlc2V0ID9cbiAgICAgICAgICAgIHByZXNldC50aGVtZSA6XG4gICAgICAgICAgICBwcm9wcy5kYXRhLnNldHRpbmdzLnRoZW1lO1xuICAgIGlmIChwcm9wcy5kYXRhLmZvcmNlZFNjaGVtZSkge1xuICAgICAgICBjb25zdCBtb2RlID0gcHJvcHMuZGF0YS5mb3JjZWRTY2hlbWUgPT09ICdkYXJrJyA/IDEgOiAwO1xuICAgICAgICB0aGVtZSA9IHsuLi50aGVtZSwgbW9kZX07XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0VGhlbWUoY29uZmlnOiBQYXJ0aWFsPFRoZW1lPikge1xuICAgICAgICBpZiAoY3VzdG9tKSB7XG4gICAgICAgICAgICBjdXN0b20udGhlbWUgPSB7Li4uY3VzdG9tLnRoZW1lLCAuLi5jb25maWd9O1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgY3VzdG9tVGhlbWVzOiBwcm9wcy5kYXRhLnNldHRpbmdzLmN1c3RvbVRoZW1lcyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2UgaWYgKHByZXNldCkge1xuICAgICAgICAgICAgcHJlc2V0LnRoZW1lID0gey4uLnByZXNldC50aGVtZSwgLi4uY29uZmlnfTtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgICAgIHByZXNldHM6IHByb3BzLmRhdGEuc2V0dGluZ3MucHJlc2V0cyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5zZXRUaGVtZShjb25maWcpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChcbiAgICAgICAgICAgIGNvbmZpZy5tb2RlICE9IG51bGwgJiZcbiAgICAgICAgICAgIHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5iZWhhdmlvciA9PT0gJ1NjaGVtZSdcbiAgICAgICAgKSB7XG4gICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtcbiAgICAgICAgICAgICAgICBhdXRvbWF0aW9uOiB7Li4ucHJvcHMuZGF0YS5zZXR0aW5ncy5hdXRvbWF0aW9uLCAuLi57ZW5hYmxlZDogZmFsc2V9fSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgICAgdGhlbWUsXG4gICAgICAgIGNoYW5nZTogc2V0VGhlbWUsXG4gICAgfTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCB7QnV0dG9uLCBNZXNzYWdlQm94fSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmludGVyZmFjZSBDb25maWdFZGl0b3JQcm9wcyB7XG4gICAgaGVhZGVyPzogc3RyaW5nO1xuICAgIHRleHQ6IHN0cmluZztcbiAgICBhcHBseT86ICh0ZXh0OiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gICAgcmVzZXQ/OiAoKSA9PiB2b2lkO1xuICAgIGRlbGV0ZT86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBDb25maWdFZGl0b3IocHJvcHM6IENvbmZpZ0VkaXRvclByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoe1xuICAgICAgICBkaWFsb2dNZXNzYWdlOiAnJyxcbiAgICAgICAgZGlhbG9nQWN0aW9uOiBudWxsIGFzICgoKSA9PiB2b2lkKSB8IG51bGwsXG4gICAgICAgIGVycm9yVGV4dDogJycsXG4gICAgfSk7XG5cbiAgICBsZXQgdGV4dE5vZGU6IEhUTUxUZXh0QXJlYUVsZW1lbnQ7XG5cbiAgICBmdW5jdGlvbiBvblRleHRSZW5kZXIobm9kZTogSFRNTFRleHRBcmVhRWxlbWVudCkge1xuICAgICAgICB0ZXh0Tm9kZSA9IG5vZGU7XG5cbiAgICAgICAgaWYgKCFzdG9yZS5lcnJvclRleHQpIHtcbiAgICAgICAgICAgIHRleHROb2RlLnZhbHVlID0gcHJvcHMudGV4dDtcbiAgICAgICAgfVxuXG4gICAgICAgIG5vZGUuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsICh7a2V5LCBwcmV2ZW50RGVmYXVsdH0pID0+IHtcbiAgICAgICAgICAgIGlmIChrZXkgPT09ICdUYWInKSB7XG4gICAgICAgICAgICAgICAgcHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICAgICAgICBjb25zdCBpbmRlbnQgPSAnICcucmVwZWF0KDQpO1xuICAgICAgICAgICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgICAgICAgICAgLy8gaHR0cHM6Ly9idWd6aWxsYS5tb3ppbGxhLm9yZy9zaG93X2J1Zy5jZ2k/aWQ9MTIyMDY5NlxuICAgICAgICAgICAgICAgICAgICBjb25zdCBzdGFydCA9IG5vZGUuc2VsZWN0aW9uU3RhcnQ7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGVuZCA9IG5vZGUuc2VsZWN0aW9uRW5kO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBiZWZvcmUgPSBub2RlLnZhbHVlLnN1YnN0cmluZygwLCBzdGFydCk7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGFmdGVyID0gbm9kZS52YWx1ZS5zdWJzdHJpbmcoZW5kKTtcbiAgICAgICAgICAgICAgICAgICAgbm9kZS5mb2N1cygpO1xuICAgICAgICAgICAgICAgICAgICBub2RlLnZhbHVlID0gYCR7YmVmb3JlfSR7aW5kZW50fSR7YWZ0ZXJ9YDtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgY3Vyc29yUG9zID0gc3RhcnQgKyBpbmRlbnQubGVuZ3RoO1xuICAgICAgICAgICAgICAgICAgICBub2RlLnNldFNlbGVjdGlvblJhbmdlKGN1cnNvclBvcywgY3Vyc29yUG9zKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICBkb2N1bWVudC5leGVjQ29tbWFuZCgnaW5zZXJ0VGV4dCcsIGZhbHNlLCBpbmRlbnQpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgZnVuY3Rpb24gYXBwbHkoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGNvbnN0IHRleHQgPSB0ZXh0Tm9kZS52YWx1ZTtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGF3YWl0IHByb3BzLmFwcGx5ISh0ZXh0KTtcbiAgICAgICAgICAgIHN0b3JlLmVycm9yVGV4dCA9ICcnO1xuICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICAgIHN0b3JlLmVycm9yVGV4dCA9IFN0cmluZyhlcnIpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2cobWVzc2FnZTogc3RyaW5nLCBhY3Rpb246ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAgICAgc3RvcmUuZGlhbG9nTWVzc2FnZSA9IG1lc3NhZ2U7XG4gICAgICAgIHN0b3JlLmRpYWxvZ0FjdGlvbiA9IGFjdGlvbjtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gcmVzZXQoKTogdm9pZCB7XG4gICAgICAgIHN0b3JlLmRpYWxvZ01lc3NhZ2UgPSAnJztcbiAgICAgICAgc3RvcmUuZGlhbG9nQWN0aW9uID0gbnVsbDtcbiAgICAgICAgc3RvcmUuZXJyb3JUZXh0ID0gJyc7XG4gICAgICAgIHByb3BzLnJlc2V0ISgpO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzaG93UmVzZXREaWFsb2coKSB7XG4gICAgICAgIHNob3dEaWFsb2coXG4gICAgICAgICAgICAnQXJlIHlvdSBzdXJlIHlvdSB3YW50IHRvIHJlbW92ZSB0aGUgY3VycmVudCBjaGFuZ2VzPyBZb3UgY2Fubm90IHJlc3RvcmUgdGhlbSBsYXRlci4nLFxuICAgICAgICAgICAgcmVzZXQsXG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2hvd0RlbGV0ZURpYWxvZygpIHtcbiAgICAgICAgc2hvd0RpYWxvZyhcbiAgICAgICAgICAgICdBcmUgeW91IHN1cmUgeW91IHdhbnQgdG8gZGVsZXRlIHRoZSBmaXg/JyxcbiAgICAgICAgICAgIHByb3BzLmRlbGV0ZSEsXG4gICAgICAgICk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gaGlkZURpYWxvZygpOiB2b2lkIHtcbiAgICAgICAgc3RvcmUuZGlhbG9nTWVzc2FnZSA9ICcnO1xuICAgICAgICBzdG9yZS5kaWFsb2dBY3Rpb24gPSBudWxsO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBjb25zdCBkaWFsb2cgPSBzdG9yZS5kaWFsb2dNZXNzYWdlICYmIHN0b3JlLmRpYWxvZ0FjdGlvbiA/IChcbiAgICAgICAgPE1lc3NhZ2VCb3hcbiAgICAgICAgICAgIGNhcHRpb249e3N0b3JlLmRpYWxvZ01lc3NhZ2V9XG4gICAgICAgICAgICBvbk9LPXtzdG9yZS5kaWFsb2dBY3Rpb259XG4gICAgICAgICAgICBvbkNhbmNlbD17aGlkZURpYWxvZ31cbiAgICAgICAgLz5cbiAgICApIDogbnVsbDtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb25maWctZWRpdG9yXCI+XG4gICAgICAgICAgICB7cHJvcHMuaGVhZGVyID8gPGgzIGNsYXNzPVwic3ViLXRpdGxlXCI+e3Byb3BzLmhlYWRlcn08L2gzPiA6IG51bGx9XG4gICAgICAgICAgICA8dGV4dGFyZWFcbiAgICAgICAgICAgICAgICBjbGFzcz1cImVkaXRvclwiXG4gICAgICAgICAgICAgICAgb25yZW5kZXI9e29uVGV4dFJlbmRlcn1cbiAgICAgICAgICAgICAgICBzcGVsbGNoZWNrPVwiZmFsc2VcIlxuICAgICAgICAgICAgICAgIGF1dG9jb3JyZWN0PVwib2ZmXCJcbiAgICAgICAgICAgICAgICBhdXRvY29tcGxldGU9XCJvZmZcIlxuICAgICAgICAgICAgICAgIGF1dG9jYXBpdGFsaXplPVwib2ZmXCJcbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJlcnJvci10ZXh0XCI+e3N0b3JlLmVycm9yVGV4dH08L2xhYmVsPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ1dHRvbnNcIj5cbiAgICAgICAgICAgICAgICB7cHJvcHMuZGVsZXRlID8gPEJ1dHRvbiBvbmNsaWNrPXtzaG93RGVsZXRlRGlhbG9nfT5EZWxldGU8L0J1dHRvbj4gOiBudWxsfVxuICAgICAgICAgICAgICAgIHtwcm9wcy5yZXNldCA/IDxCdXR0b24gb25jbGljaz17c2hvd1Jlc2V0RGlhbG9nfT5SZXNldCBjaGFuZ2VzPC9CdXR0b24+IDogbnVsbH1cbiAgICAgICAgICAgICAgICB7cHJvcHMuYXBwbHkgPyA8QnV0dG9uIG9uY2xpY2s9e2FwcGx5fT5BcHBseTwvQnV0dG9uPiA6IG51bGx9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxwIGNsYXNzPVwiZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICBVc2UgdGhpcyB0b29sIHRvIGNvbmZpZ3VyZSBzaXRlLXNwZWNpZmljIGZpeGVzIGFuZCBjdXN0b21pemF0aW9ucy5cbiAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgIHtkaWFsb2d9XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJjb25zdCBjc3NDb21tZW50c1JlZ2V4ID0gL1xcL1xcKltcXHNcXFNdKj9cXCpcXC8vZztcblxuZXhwb3J0IGZ1bmN0aW9uIHJlbW92ZUNTU0NvbW1lbnRzKGNzc1RleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGNzc1RleHQucmVwbGFjZShjc3NDb21tZW50c1JlZ2V4LCAnJyk7XG59XG4iLCJpbXBvcnQge2dldE9wZW5DbG9zZVJhbmdlLCBzcGxpdEV4Y2x1ZGluZ30gZnJvbSAnLi4vdGV4dCc7XG5pbXBvcnQgdHlwZSB7VGV4dFJhbmdlfSBmcm9tICcuLi90ZXh0JztcblxuaW1wb3J0IHtyZW1vdmVDU1NDb21tZW50c30gZnJvbSAnLi9jc3MtdGV4dCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFyc2VkRGVjbGFyYXRpb24ge1xuICAgIHByb3BlcnR5OiBzdHJpbmc7XG4gICAgdmFsdWU6IHN0cmluZztcbiAgICBpbXBvcnRhbnQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFyc2VkU3R5bGVSdWxlIHtcbiAgICBzZWxlY3RvcnM6IHN0cmluZ1tdO1xuICAgIGRlY2xhcmF0aW9uczogUGFyc2VkRGVjbGFyYXRpb25bXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQYXJzZWRBdFJ1bGUge1xuICAgIHR5cGU6IHN0cmluZztcbiAgICBxdWVyeTogc3RyaW5nO1xuICAgIHJ1bGVzOiBBcnJheTxQYXJzZWRBdFJ1bGUgfCBQYXJzZWRTdHlsZVJ1bGU+O1xufVxuXG5leHBvcnQgdHlwZSBQYXJzZWRDU1MgPSBBcnJheTxQYXJzZWRBdFJ1bGUgfCBQYXJzZWRTdHlsZVJ1bGU+O1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDU1MoY3NzVGV4dDogc3RyaW5nKTogUGFyc2VkQ1NTIHtcbiAgICBjc3NUZXh0ID0gcmVtb3ZlQ1NTQ29tbWVudHMoY3NzVGV4dCk7XG4gICAgY3NzVGV4dCA9IGNzc1RleHQudHJpbSgpO1xuICAgIGlmICghY3NzVGV4dCkge1xuICAgICAgICByZXR1cm4gW107XG4gICAgfVxuXG4gICAgY29uc3QgcnVsZXM6IFBhcnNlZENTUyA9IFtdO1xuXG4gICAgLy8gRmluZCB7Li4ufSByYW5nZXMgZXhjbHVkaW5nIGluc2lkZSBvZiBcIi4uLlwiLCBbLi4uXSBldGMuXG4gICAgY29uc3QgZXhjbHVkZVJhbmdlcyA9IGdldFRva2VuRXhjbHVzaW9uUmFuZ2VzKGNzc1RleHQpO1xuICAgIGNvbnN0IGJyYWNrZXRSYW5nZXMgPSBnZXRBbGxPcGVuQ2xvc2VSYW5nZXMoY3NzVGV4dCwgJ3snLCAnfScsIGV4Y2x1ZGVSYW5nZXMpO1xuXG4gICAgbGV0IHJ1bGVTdGFydCA9IDA7XG4gICAgYnJhY2tldFJhbmdlcy5mb3JFYWNoKChicmFja2V0cykgPT4ge1xuICAgICAgICBjb25zdCBrZXkgPSBjc3NUZXh0LnN1YnN0cmluZyhydWxlU3RhcnQsIGJyYWNrZXRzLnN0YXJ0KS50cmltKCk7XG4gICAgICAgIGNvbnN0IGNvbnRlbnQgPSBjc3NUZXh0LnN1YnN0cmluZyhicmFja2V0cy5zdGFydCArIDEsIGJyYWNrZXRzLmVuZCAtIDEpO1xuXG4gICAgICAgIGlmIChrZXkuc3RhcnRzV2l0aCgnQCcpKSB7XG4gICAgICAgICAgICBjb25zdCB0eXBlRW5kSW5kZXggPSBrZXkuc2VhcmNoKC9bXFxzXFwoXS8pO1xuICAgICAgICAgICAgY29uc3QgcnVsZTogUGFyc2VkQXRSdWxlID0ge1xuICAgICAgICAgICAgICAgIHR5cGU6IHR5cGVFbmRJbmRleCA8IDAgPyBrZXkgOiBrZXkuc3Vic3RyaW5nKDAsIHR5cGVFbmRJbmRleCksXG4gICAgICAgICAgICAgICAgcXVlcnk6IHR5cGVFbmRJbmRleCA8IDAgPyAnJyA6IGtleS5zdWJzdHJpbmcodHlwZUVuZEluZGV4KS50cmltKCksXG4gICAgICAgICAgICAgICAgcnVsZXM6IHBhcnNlQ1NTKGNvbnRlbnQpLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgICAgIHJ1bGVzLnB1c2gocnVsZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBydWxlOiBQYXJzZWRTdHlsZVJ1bGUgPSB7XG4gICAgICAgICAgICAgICAgc2VsZWN0b3JzOiBwYXJzZVNlbGVjdG9ycyhrZXkpLFxuICAgICAgICAgICAgICAgIGRlY2xhcmF0aW9uczogcGFyc2VEZWNsYXJhdGlvbnMoY29udGVudCksXG4gICAgICAgICAgICB9O1xuICAgICAgICAgICAgcnVsZXMucHVzaChydWxlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIHJ1bGVTdGFydCA9IGJyYWNrZXRzLmVuZDtcbiAgICB9KTtcblxuICAgIHJldHVybiBydWxlcztcbn1cblxuZnVuY3Rpb24gZ2V0QWxsT3BlbkNsb3NlUmFuZ2VzKFxuICAgIGlucHV0OiBzdHJpbmcsXG4gICAgb3BlblRva2VuOiBzdHJpbmcsXG4gICAgY2xvc2VUb2tlbjogc3RyaW5nLFxuICAgIGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdID0gW10sXG4pIHtcbiAgICBjb25zdCByYW5nZXM6IFRleHRSYW5nZVtdID0gW107XG4gICAgbGV0IGkgPSAwO1xuICAgIGxldCByYW5nZTogVGV4dFJhbmdlIHwgbnVsbDtcbiAgICB3aGlsZSAoKHJhbmdlID0gZ2V0T3BlbkNsb3NlUmFuZ2UoaW5wdXQsIGksIG9wZW5Ub2tlbiwgY2xvc2VUb2tlbiwgZXhjbHVkZVJhbmdlcykpKSB7XG4gICAgICAgIHJhbmdlcy5wdXNoKHJhbmdlKTtcbiAgICAgICAgaSA9IHJhbmdlLmVuZDtcbiAgICB9XG4gICAgcmV0dXJuIHJhbmdlcztcbn1cblxuZnVuY3Rpb24gZ2V0VG9rZW5FeGNsdXNpb25SYW5nZXMoY3NzVGV4dDogc3RyaW5nKSB7XG4gICAgY29uc3Qgc2luZ2xlUXVvdGVHb2VzRmlyc3QgPSBjc3NUZXh0LmluZGV4T2YoXCInXCIpIDwgY3NzVGV4dC5pbmRleE9mKCdcIicpO1xuICAgIGNvbnN0IGZpcnN0UXVvdGUgPSBzaW5nbGVRdW90ZUdvZXNGaXJzdCA/IFwiJ1wiIDogJ1wiJztcbiAgICBjb25zdCBzZWNvbmRRdW90ZSA9IHNpbmdsZVF1b3RlR29lc0ZpcnN0ID8gJ1wiJyA6IFwiJ1wiO1xuICAgIGNvbnN0IGV4Y2x1ZGVSYW5nZXM6IFRleHRSYW5nZVtdID0gZ2V0QWxsT3BlbkNsb3NlUmFuZ2VzKGNzc1RleHQsIGZpcnN0UXVvdGUsIGZpcnN0UXVvdGUpO1xuICAgIGV4Y2x1ZGVSYW5nZXMucHVzaCguLi5nZXRBbGxPcGVuQ2xvc2VSYW5nZXMoY3NzVGV4dCwgc2Vjb25kUXVvdGUsIHNlY29uZFF1b3RlLCBleGNsdWRlUmFuZ2VzKSk7XG4gICAgZXhjbHVkZVJhbmdlcy5wdXNoKC4uLmdldEFsbE9wZW5DbG9zZVJhbmdlcyhjc3NUZXh0LCAnWycsICddJywgZXhjbHVkZVJhbmdlcykpO1xuICAgIGV4Y2x1ZGVSYW5nZXMucHVzaCguLi5nZXRBbGxPcGVuQ2xvc2VSYW5nZXMoY3NzVGV4dCwgJygnLCAnKScsIGV4Y2x1ZGVSYW5nZXMpKTtcbiAgICByZXR1cm4gZXhjbHVkZVJhbmdlcztcbn1cblxuZnVuY3Rpb24gcGFyc2VTZWxlY3RvcnMoc2VsZWN0b3JUZXh0OiBzdHJpbmcpIHtcbiAgICBjb25zdCBleGNsdWRlUmFuZ2VzID0gZ2V0VG9rZW5FeGNsdXNpb25SYW5nZXMoc2VsZWN0b3JUZXh0KTtcbiAgICByZXR1cm4gc3BsaXRFeGNsdWRpbmcoc2VsZWN0b3JUZXh0LCAnLCcsIGV4Y2x1ZGVSYW5nZXMpO1xufVxuXG5mdW5jdGlvbiBwYXJzZURlY2xhcmF0aW9ucyhjc3NEZWNsYXJhdGlvbnNUZXh0OiBzdHJpbmcpIHtcbiAgICBjb25zdCBkZWNsYXJhdGlvbnM6IFBhcnNlZERlY2xhcmF0aW9uW10gPSBbXTtcbiAgICBjb25zdCBleGNsdWRlUmFuZ2VzID0gZ2V0VG9rZW5FeGNsdXNpb25SYW5nZXMoY3NzRGVjbGFyYXRpb25zVGV4dCk7XG4gICAgc3BsaXRFeGNsdWRpbmcoY3NzRGVjbGFyYXRpb25zVGV4dCwgJzsnLCBleGNsdWRlUmFuZ2VzKS5mb3JFYWNoKChwYXJ0KSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbG9uSW5kZXggPSBwYXJ0LmluZGV4T2YoJzonKTtcbiAgICAgICAgaWYgKGNvbG9uSW5kZXggPiAwKSB7XG4gICAgICAgICAgICBjb25zdCBpbXBvcnRhbnRJbmRleCA9IHBhcnQuaW5kZXhPZignIWltcG9ydGFudCcpO1xuICAgICAgICAgICAgZGVjbGFyYXRpb25zLnB1c2goe1xuICAgICAgICAgICAgICAgIHByb3BlcnR5OiBwYXJ0LnN1YnN0cmluZygwLCBjb2xvbkluZGV4KS50cmltKCksXG4gICAgICAgICAgICAgICAgdmFsdWU6IHBhcnQuc3Vic3RyaW5nKGNvbG9uSW5kZXggKyAxLCBpbXBvcnRhbnRJbmRleCA+IDAgPyBpbXBvcnRhbnRJbmRleCA6IHBhcnQubGVuZ3RoKS50cmltKCksXG4gICAgICAgICAgICAgICAgaW1wb3J0YW50OiBpbXBvcnRhbnRJbmRleCA+IDAsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiBkZWNsYXJhdGlvbnM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc1BhcnNlZFN0eWxlUnVsZShydWxlOiBQYXJzZWRBdFJ1bGUgfCBQYXJzZWRTdHlsZVJ1bGUpOiBydWxlIGlzIFBhcnNlZFN0eWxlUnVsZSB7XG4gICAgcmV0dXJuICdzZWxlY3RvcnMnIGluIHJ1bGU7XG59XG4iLCJpbXBvcnQge2lzUGFyc2VkU3R5bGVSdWxlLCBwYXJzZUNTU30gZnJvbSAnLi4vY3NzLXRleHQvcGFyc2UtY3NzJztcbmltcG9ydCB0eXBlIHtQYXJzZWRBdFJ1bGUsIFBhcnNlZENTUywgUGFyc2VkRGVjbGFyYXRpb24sIFBhcnNlZFN0eWxlUnVsZX0gZnJvbSAnLi4vY3NzLXRleHQvcGFyc2UtY3NzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdENTUyhjc3NUZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IHBhcnNlZCA9IHBhcnNlQ1NTKGNzc1RleHQpO1xuICAgIHJldHVybiBmb3JtYXRQYXJzZWRDU1MocGFyc2VkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFBhcnNlZENTUyhwYXJzZWQ6IFBhcnNlZENTUyk6IHN0cmluZyB7XG4gICAgY29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG4gICAgY29uc3QgdGFiID0gJyAgICAnO1xuXG4gICAgZnVuY3Rpb24gZm9ybWF0UnVsZShydWxlOiBQYXJzZWRBdFJ1bGUgfCBQYXJzZWRTdHlsZVJ1bGUsIGluZGVudDogc3RyaW5nKSB7XG4gICAgICAgIGlmIChpc1BhcnNlZFN0eWxlUnVsZShydWxlKSkge1xuICAgICAgICAgICAgZm9ybWF0U3R5bGVSdWxlKHJ1bGUgYXMgUGFyc2VkU3R5bGVSdWxlLCBpbmRlbnQpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZm9ybWF0QXRSdWxlKHJ1bGUsIGluZGVudCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb3JtYXRBdFJ1bGUoe3R5cGUsIHF1ZXJ5LCBydWxlc306IFBhcnNlZEF0UnVsZSwgaW5kZW50OiBzdHJpbmcpIHtcbiAgICAgICAgbGluZXMucHVzaChgJHtpbmRlbnR9JHt0eXBlfSAke3F1ZXJ5fSB7YCk7XG4gICAgICAgIHJ1bGVzLmZvckVhY2goKGNoaWxkKSA9PiBmb3JtYXRSdWxlKGNoaWxkLCBgJHtpbmRlbnR9JHt0YWJ9YCkpO1xuICAgICAgICBsaW5lcy5wdXNoKGAke2luZGVudH19YCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gZm9ybWF0U3R5bGVSdWxlKHtzZWxlY3RvcnMsIGRlY2xhcmF0aW9uc306IFBhcnNlZFN0eWxlUnVsZSwgaW5kZW50OiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgbGFzdFNlbGVjdG9ySW5kZXggPSBzZWxlY3RvcnMubGVuZ3RoIC0gMTtcbiAgICAgICAgc2VsZWN0b3JzLmZvckVhY2goKHNlbGVjdG9yLCBpKSA9PiB7XG4gICAgICAgICAgICBsaW5lcy5wdXNoKGAke2luZGVudH0ke3NlbGVjdG9yfSR7aSA8IGxhc3RTZWxlY3RvckluZGV4ID8gJywnIDogJyB7J31gKTtcbiAgICAgICAgfSk7XG4gICAgICAgIGNvbnN0IHNvcnRlZCA9IHNvcnREZWNsYXJhdGlvbnMoZGVjbGFyYXRpb25zKTtcbiAgICAgICAgc29ydGVkLmZvckVhY2goKHtwcm9wZXJ0eSwgdmFsdWUsIGltcG9ydGFudH0pID0+IHtcbiAgICAgICAgICAgIGxpbmVzLnB1c2goYCR7aW5kZW50fSR7dGFifSR7cHJvcGVydHl9OiAke3ZhbHVlfSR7aW1wb3J0YW50ID8gJyAhaW1wb3J0YW50JyA6ICcnfTtgKTtcbiAgICAgICAgfSk7XG4gICAgICAgIGxpbmVzLnB1c2goYCR7aW5kZW50fX1gKTtcbiAgICB9XG5cbiAgICBjbGVhckVtcHR5UnVsZXMocGFyc2VkKTtcbiAgICBwYXJzZWQuZm9yRWFjaCgocnVsZSkgPT4gZm9ybWF0UnVsZShydWxlLCAnJykpO1xuICAgIHJldHVybiBsaW5lcy5qb2luKCdcXG4nKTtcbn1cblxuZnVuY3Rpb24gc29ydERlY2xhcmF0aW9ucyhkZWNsYXJhdGlvbnM6IFBhcnNlZERlY2xhcmF0aW9uW10pIHtcbiAgICBjb25zdCBwcmVmaXhSZWdleCA9IC9eLVthLXpdLS87XG4gICAgcmV0dXJuIFsuLi5kZWNsYXJhdGlvbnNdLnNvcnQoKGEsIGIpID0+IHtcbiAgICAgICAgY29uc3QgYVByb3AgPSBhLnByb3BlcnR5O1xuICAgICAgICBjb25zdCBiUHJvcCA9IGIucHJvcGVydHk7XG4gICAgICAgIGNvbnN0IGFQcmVmaXggPSBhUHJvcC5tYXRjaChwcmVmaXhSZWdleCk/LlswXSA/PyAnJztcbiAgICAgICAgY29uc3QgYlByZWZpeCA9IGJQcm9wLm1hdGNoKHByZWZpeFJlZ2V4KT8uWzBdID8/ICcnO1xuICAgICAgICBjb25zdCBhTm9ybSA9IGFQcmVmaXggPyBhUHJvcC5yZXBsYWNlKHByZWZpeFJlZ2V4LCAnJykgOiBhUHJvcDtcbiAgICAgICAgY29uc3QgYk5vcm0gPSBiUHJlZml4ID8gYlByb3AucmVwbGFjZShwcmVmaXhSZWdleCwgJycpIDogYlByb3A7XG4gICAgICAgIGlmIChhTm9ybSA9PT0gYk5vcm0pIHtcbiAgICAgICAgICAgIHJldHVybiBhUHJlZml4LmxvY2FsZUNvbXBhcmUoYlByZWZpeCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGFOb3JtLmxvY2FsZUNvbXBhcmUoYk5vcm0pO1xuICAgIH0pO1xufVxuXG5mdW5jdGlvbiBjbGVhckVtcHR5UnVsZXMocnVsZXM6IEFycmF5PFBhcnNlZEF0UnVsZSB8IFBhcnNlZFN0eWxlUnVsZT4pIHtcbiAgICBmb3IgKGxldCBpID0gcnVsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgY29uc3QgcnVsZSA9IHJ1bGVzW2ldO1xuICAgICAgICBpZiAoaXNQYXJzZWRTdHlsZVJ1bGUocnVsZSkpIHtcbiAgICAgICAgICAgIGlmIChydWxlLmRlY2xhcmF0aW9ucy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICAgICAgICBydWxlcy5zcGxpY2UoaSwgMSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjbGVhckVtcHR5UnVsZXMocnVsZS5ydWxlcyk7XG4gICAgICAgICAgICBpZiAocnVsZS5ydWxlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICAgICAgICBydWxlcy5zcGxpY2UoaSwgMSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJmdW5jdGlvbiBpc0FycmF5TGlrZTxUPihpdGVtczogSXRlcmFibGU8VD4gfCBBcnJheUxpa2U8VD4pOiBpdGVtcyBpcyBBcnJheUxpa2U8VD4ge1xuICAgIHJldHVybiAoaXRlbXMgYXMgQXJyYXlMaWtlPFQ+KS5sZW5ndGggIT0gbnVsbDtcbn1cblxuLy8gTk9URTogSXRlcmF0aW5nIEFycmF5LWxpa2UgaXRlbXMgdXNpbmcgYGZvciAuLiBvZmAgaXMgM3ggc2xvd2VyIGluIEZpcmVmb3hcbi8vIGh0dHBzOi8vanNiZW4uY2gva2lkT3BcbmV4cG9ydCBmdW5jdGlvbiBmb3JFYWNoPFQ+KGl0ZW1zOiBJdGVyYWJsZTxUPiB8IEFycmF5TGlrZTxUPiB8IFNldDxUPiwgaXRlcmF0b3I6IChpdGVtOiBUKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgaWYgKGlzQXJyYXlMaWtlKGl0ZW1zKSkge1xuICAgICAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gaXRlbXMubGVuZ3RoOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgICAgICAgIGl0ZXJhdG9yKGl0ZW1zW2ldKTtcbiAgICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgICAgICAgaXRlcmF0b3IoaXRlbSk7XG4gICAgICAgIH1cbiAgICB9XG59XG5cbi8vIE5PVEU6IFB1c2hpbmcgaXRlbXMgbGlrZSBgYXJyLnB1c2goLi4uaXRlbXMpYCBpcyAzeCBzbG93ZXIgaW4gRmlyZWZveFxuLy8gaHR0cHM6Ly9qc2Jlbi5jaC9ucjlPRlxuZXhwb3J0IGZ1bmN0aW9uIHB1c2g8VD4oYXJyYXk6IFRbXSwgYWRkaXRpb246IEl0ZXJhYmxlPFQ+IHwgQXJyYXlMaWtlPFQ+KTogdm9pZCB7XG4gICAgZm9yRWFjaChhZGRpdGlvbiwgKGEpID0+IGFycmF5LnB1c2goYSkpO1xufVxuXG4vLyBOT1RFOiBVc2luZyBgQXJyYXkuZnJvbSgpYCBpcyAyeCAoRkYpIOKAlCA1eCAoQ2hyb21lKSBzbG93ZXIgZm9yIEFycmF5TGlrZSAobm90IGZvciBJdGVyYWJsZSlcbi8vIGh0dHBzOi8vanNiZW4uY2gvRkoxbU9cbi8vIGh0dHBzOi8vanNiZW4uY2gvWm1WaUxcbmV4cG9ydCBmdW5jdGlvbiB0b0FycmF5PFQ+KGl0ZW1zOiBBcnJheUxpa2U8VD4pOiBUW10ge1xuICAgIGNvbnN0IHJlc3VsdHM6IFRbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBpdGVtcy5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICByZXN1bHRzLnB1c2goaXRlbXNbaV0pO1xuICAgIH1cbiAgICByZXR1cm4gcmVzdWx0cztcbn1cbiIsImltcG9ydCB7cHVzaH0gZnJvbSAnLi4vLi4vdXRpbHMvYXJyYXknO1xuXG5pbnRlcmZhY2UgU2l0ZUZpeCB7XG4gICAgdXJsOiBzdHJpbmdbXTtcbiAgICBbcHJvcDogc3RyaW5nXTogYW55O1xufVxuXG5pbnRlcmZhY2UgU2l0ZXNGaXhlc0Zvcm1hdE9wdGlvbnMge1xuICAgIHByb3BzOiBzdHJpbmdbXTtcbiAgICBnZXRQcm9wQ29tbWFuZE5hbWU6IChwcm9wOiBzdHJpbmcpID0+IHN0cmluZztcbiAgICBmb3JtYXRQcm9wVmFsdWU6IChwcm9wOiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcgfCBzdHJpbmdbXSkgPT4gc3RyaW5nO1xuICAgIHNob3VsZElnbm9yZVByb3A6IChwcm9wOiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcgfCBzdHJpbmdbXSkgPT4gYm9vbGVhbjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFNpdGVzRml4ZXNDb25maWcoZml4ZXM6IFNpdGVGaXhbXSwgb3B0aW9uczogU2l0ZXNGaXhlc0Zvcm1hdE9wdGlvbnMpOiBzdHJpbmcge1xuICAgIGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXG4gICAgZml4ZXMuZm9yRWFjaCgoZml4LCBpKSA9PiB7XG4gICAgICAgIHB1c2gobGluZXMsIGZpeC51cmwpO1xuICAgICAgICBvcHRpb25zLnByb3BzLmZvckVhY2goKHByb3ApID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGNvbW1hbmQgPSBvcHRpb25zLmdldFByb3BDb21tYW5kTmFtZShwcm9wKTtcbiAgICAgICAgICAgIGNvbnN0IHZhbHVlID0gZml4W3Byb3BdO1xuICAgICAgICAgICAgaWYgKG9wdGlvbnMuc2hvdWxkSWdub3JlUHJvcChwcm9wLCB2YWx1ZSkpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICAgICAgICAgIGxpbmVzLnB1c2goY29tbWFuZCk7XG4gICAgICAgICAgICBjb25zdCBmb3JtYXR0ZWRWYWx1ZSA9IG9wdGlvbnMuZm9ybWF0UHJvcFZhbHVlKHByb3AsIHZhbHVlKTtcbiAgICAgICAgICAgIGlmIChmb3JtYXR0ZWRWYWx1ZSkge1xuICAgICAgICAgICAgICAgIGxpbmVzLnB1c2goZm9ybWF0dGVkVmFsdWUpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgaWYgKGkgPCBmaXhlcy5sZW5ndGggLSAxKSB7XG4gICAgICAgICAgICBsaW5lcy5wdXNoKCcnKTtcbiAgICAgICAgICAgIGxpbmVzLnB1c2goJz0nLnJlcGVhdCgzMikpO1xuICAgICAgICAgICAgbGluZXMucHVzaCgnJyk7XG4gICAgICAgIH1cbiAgICB9KTtcblxuICAgIGxpbmVzLnB1c2goJycpO1xuICAgIHJldHVybiBsaW5lcy5qb2luKCdcXG4nKTtcbn1cbiIsImltcG9ydCB7cGFyc2VBcnJheX0gZnJvbSAnLi4vLi4vdXRpbHMvdGV4dCc7XG5pbXBvcnQge2lzRnVsbHlRdWFsaWZpZWREb21haW4sIGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZCwgZnVsbHlRdWFsaWZpZWREb21haW5NYXRjaGVzV2lsZGNhcmQsIGlzVVJMSW5MaXN0LCBpc1VSTE1hdGNoZWR9IGZyb20gJy4uLy4uL3V0aWxzL3VybCc7XG5cbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmNvbnN0IElOREVYX0NBQ0hFX0NMRUFOVVBfSU5URVJWQUxfSU5fTVMgPSA2MDAwMDtcblxuLy8gVE9ETzogcmVtb3ZlIGNhc3Qgb25jZSB0eXBlcyBhcmUgdXBkYXRlZFxuZGVjbGFyZSBmdW5jdGlvbiBjbGVhclRpbWVvdXQoaWQ6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCB8IHVuZGVmaW5lZCk6IHZvaWQ7XG5cbmludGVyZmFjZSBTaXRlUHJvcHNNdXQge1xuICAgIHVybDogcmVhZG9ubHkgc3RyaW5nW107XG59XG5cbnR5cGUgU2l0ZVByb3BzID0gUmVhZG9ubHk8U2l0ZVByb3BzTXV0PjtcblxuZXhwb3J0IGludGVyZmFjZSBTaXRlUHJvcHNJbmRleDxTaXRlRml4IGV4dGVuZHMgU2l0ZVByb3BzPiB7XG4gICAgb2Zmc2V0czogUmVhZG9ubHk8c3RyaW5nPjtcbiAgICBkb21haW5zOiBSZWFkb25seTx7W2RvbWFpbjogc3RyaW5nXTogcmVhZG9ubHkgbnVtYmVyW119PjtcbiAgICBkb21haW5MYWJlbHM6IFJlYWRvbmx5PHtbZG9tYWluTGFiZWw6IHN0cmluZ106IHJlYWRvbmx5IG51bWJlcltdfT47XG4gICAgbm9uc3RhbmRhcmQ6IHJlYWRvbmx5IG51bWJlcltdO1xuICAgIGNhY2hlU2l0ZUZpeDoge1tvZmZzZXRJZDogbnVtYmVyXTogUmVhZG9ubHk8U2l0ZUZpeD59O1xuICAgIGNhY2hlRG9tYWluSW5kZXg6IHtbZG9tYWluOiBzdHJpbmddOiByZWFkb25seSBudW1iZXJbXX07XG4gICAgY2FjaGVDbGVhbnVwVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbDtcbn1cblxuaW50ZXJmYWNlIENvbmZpZ0luZGV4IHtcbiAgICBkb21haW5zOiBSZWFkb25seTx7W2RvbWFpbjogc3RyaW5nXTogcmVhZG9ubHkgbnVtYmVyW119PjtcbiAgICBkb21haW5MYWJlbHM6IFJlYWRvbmx5PHtbZG9tYWluTGFiZWw6IHN0cmluZ106IHJlYWRvbmx5IG51bWJlcltdfT47XG4gICAgbm9uc3RhbmRhcmQ6IFJlYWRvbmx5PG51bWJlcltdIHwgbnVsbD47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2l0ZUxpc3RJbmRleCB7XG4gICAgdXJsczogcmVhZG9ubHkgc3RyaW5nW107XG4gICAgZG9tYWluczogUmVhZG9ubHk8e1tkb21haW46IHN0cmluZ106IG51bWJlcltdfT47XG4gICAgZG9tYWluTGFiZWxzOiBSZWFkb25seTx7W2RvbWFpbkxhYmVsOiBzdHJpbmddOiByZWFkb25seSBudW1iZXJbXX0+O1xuICAgIG5vbnN0YW5kYXJkOiByZWFkb25seSBudW1iZXJbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTaXRlc0ZpeGVzUGFyc2VyT3B0aW9uczxUPiB7XG4gICAgY29tbWFuZHM6IHJlYWRvbmx5IHN0cmluZ1tdO1xuICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQ6IHN0cmluZykgPT4ga2V5b2YgVDtcbiAgICBwYXJzZUNvbW1hbmRWYWx1ZTogKGNvbW1hbmQ6IHN0cmluZywgdmFsdWU6IHN0cmluZykgPT4gYW55O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPFQgZXh0ZW5kcyBTaXRlUHJvcHM+KHRleHQ6IHN0cmluZywgb3B0aW9uczogU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnM8VD4pOiBUW10ge1xuICAgIGNvbnN0IHNpdGVzOiBUW10gPSBbXTtcblxuICAgIGNvbnN0IGJsb2NrcyA9IHRleHQucmVwbGFjZSgvXFxyL2csICcnKS5zcGxpdCgvXlxccyo9ezIsfVxccyokL2dtKTtcbiAgICBibG9ja3MuZm9yRWFjaCgoYmxvY2spID0+IHtcbiAgICAgICAgY29uc3QgbGluZXMgPSBibG9jay5zcGxpdCgnXFxuJyk7XG4gICAgICAgIGNvbnN0IGNvbW1hbmRJbmRpY2VzOiBudW1iZXJbXSA9IFtdO1xuICAgICAgICBsaW5lcy5mb3JFYWNoKChsbiwgaSkgPT4ge1xuICAgICAgICAgICAgaWYgKGxuLm1hdGNoKC9eW0EtWl0rKFxcc1tBLVpdKyl7MCwyfSQvKSkge1xuICAgICAgICAgICAgICAgIGNvbW1hbmRJbmRpY2VzLnB1c2goaSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuXG4gICAgICAgIGlmIChjb21tYW5kSW5kaWNlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHNpdGVGaXggPSB7XG4gICAgICAgICAgICB1cmw6IHBhcnNlQXJyYXkobGluZXMuc2xpY2UoMCwgY29tbWFuZEluZGljZXNbMF0pLmpvaW4oJ1xcbicpKSBhcyByZWFkb25seSBzdHJpbmdbXSxcbiAgICAgICAgfSBhcyBUO1xuXG4gICAgICAgIGNvbW1hbmRJbmRpY2VzLmZvckVhY2goKGNvbW1hbmRJbmRleCwgaSkgPT4ge1xuICAgICAgICAgICAgY29uc3QgY29tbWFuZCA9IGxpbmVzW2NvbW1hbmRJbmRleF0udHJpbSgpO1xuICAgICAgICAgICAgY29uc3QgdmFsdWVUZXh0ID0gbGluZXMuc2xpY2UoY29tbWFuZEluZGV4ICsgMSwgaSA9PT0gY29tbWFuZEluZGljZXMubGVuZ3RoIC0gMSA/IGxpbmVzLmxlbmd0aCA6IGNvbW1hbmRJbmRpY2VzW2kgKyAxXSkuam9pbignXFxuJyk7XG4gICAgICAgICAgICBjb25zdCBwcm9wID0gb3B0aW9ucy5nZXRDb21tYW5kUHJvcE5hbWUoY29tbWFuZCk7XG4gICAgICAgICAgICBpZiAoIXByb3ApIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCB2YWx1ZSA9IG9wdGlvbnMucGFyc2VDb21tYW5kVmFsdWUoY29tbWFuZCwgdmFsdWVUZXh0KTtcbiAgICAgICAgICAgIHNpdGVGaXhbcHJvcF0gPSB2YWx1ZTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgc2l0ZXMucHVzaChzaXRlRml4KTtcbiAgICB9KTtcblxuICAgIHJldHVybiBzaXRlcztcbn1cblxuLy8gVVJMIHBhdHRlcm5zIGFyZSBndWFyYW50ZWVkIHRvIG5vdCBoYXZlIHByb3RvY29sIGFuZCBsZWFkaW5nICcvJ1xuZXhwb3J0IGZ1bmN0aW9uIGdldERvbWFpbih1cmw6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgdHJ5IHtcbiAgICAgICAgcmV0dXJuIChuZXcgVVJMKHVybCkpLmhvc3RuYW1lLnRvTG93ZXJDYXNlKCk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgcmV0dXJuIHVybC5zcGxpdCgnLycpWzBdLnRvTG93ZXJDYXNlKCk7XG4gICAgfVxufVxuXG4vKlxuICogRW5jb2RlIGFsbCBvZmZzZXRzIGludG8gYSBzdHJpbmcsIHdoZXJlIGVhY2ggcmVjb3JkIGlzIDcgYnl0ZXMgbG9uZzpcbiAqICAtIDQgYnl0ZXMgZm9yIHN0YXJ0IG9mZnNldFxuICogIC0gMyBieXRlcyBmb3IgcmVjb3JkIGxlbmd0aCAoZW5kIG9mZnNldCAtIHN0YXJ0IG9mZnNldClcbiAqIEJvdGggdmFsdWVzIGFyZSBzdG9yZWQgaW4gYmFzZSAzNiAocmFkaXggMzYpIG5vdGF0aW9uLlxuICogTWF4aW11bSBzdXBwb3J0ZWQgbnVtYmVyczpcbiAqICAtIHN0YXJ0IG9mZnNldCBtdXN0IGJlIG5vIG1vcmUgdGhhbiBwYXJzZUludCgnenp6eicsIDM2KSA9IDE2Nzk2MTVcbiAqICAtIGxlbmd0aCBtdXN0IGJlIG5vIG1vcmUgdGhhbiBwYXJzZUludCgnenp6JywgMzYpID0gNDY2NTVcbiAqXG4gKiBXZSBoYXZlIHRvIGVuY29kZSBvZmZzZXRzIGludG8gYSBzdHJpbmcgdG8gYmUgYWJsZSB0byBzYXZlIHRoZW0gaW5cbiAqIGNocm9tZS5zdG9yYWdlLmxvY2FsIGZvciB1c2UgaW4gbm9uLXBlcnNpc3RlbnQgYmFja2dyb3VuZCBjb250ZXh0cy5cbiAqL1xuZnVuY3Rpb24gZW5jb2RlT2Zmc2V0cyhvZmZzZXRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXJdPik6IHN0cmluZyB7XG4gICAgcmV0dXJuIG9mZnNldHMubWFwKChbb2Zmc2V0LCBsZW5ndGhdKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0cmluZ09mZnNldCA9IG9mZnNldC50b1N0cmluZygzNik7XG4gICAgICAgIGNvbnN0IHN0cmluZ0xlbmd0aCA9IGxlbmd0aC50b1N0cmluZygzNik7XG4gICAgICAgIHJldHVybiAnMCcucmVwZWF0KDQgLSBzdHJpbmdPZmZzZXQubGVuZ3RoKSArIHN0cmluZ09mZnNldCArICcwJy5yZXBlYXQoMyAtIHN0cmluZ0xlbmd0aC5sZW5ndGgpICsgc3RyaW5nTGVuZ3RoO1xuICAgIH0pLmpvaW4oJycpO1xufVxuXG5mdW5jdGlvbiBkZWNvZGVPZmZzZXQob2Zmc2V0czogc3RyaW5nLCBpbmRleDogbnVtYmVyKTogW251bWJlciwgbnVtYmVyXSB7XG4gICAgY29uc3QgYmFzZSA9ICg0ICsgMykgKiBpbmRleDtcbiAgICBjb25zdCBvZmZzZXQgPSBwYXJzZUludChvZmZzZXRzLnN1YnN0cmluZyhiYXNlICsgMCwgYmFzZSArIDQpLCAzNik7XG4gICAgY29uc3QgbGVuZ3RoID0gcGFyc2VJbnQob2Zmc2V0cy5zdWJzdHJpbmcoYmFzZSArIDQsIGJhc2UgKyA0ICsgMyksIDM2KTtcbiAgICByZXR1cm4gW1xuICAgICAgICBvZmZzZXQsXG4gICAgICAgIG9mZnNldCArIGxlbmd0aCxcbiAgICBdO1xufVxuXG5mdW5jdGlvbiBhZGRMYWJlbChzZXQ6IHsgW2xhYmVsOiBzdHJpbmddOiBudW1iZXJbXSB9LCBsYWJlbDogc3RyaW5nLCBpbmRleDogbnVtYmVyKSB7XG4gICAgaWYgKCFzZXRbbGFiZWxdKSB7XG4gICAgICAgIHNldFtsYWJlbF0gPSBbaW5kZXhdO1xuICAgIH0gZWxzZSBpZiAoIShzZXRbbGFiZWxdLmluY2x1ZGVzKGluZGV4KSkpIHtcbiAgICAgICAgc2V0W2xhYmVsXS5wdXNoKGluZGV4KTtcbiAgICB9XG59XG5cbmZ1bmN0aW9uIGV4dHJhY3REb21haW5MYWJlbHNGcm9tRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZChmdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkOiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgcG9zdGZpeFN0YXJ0ID0gZnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZC5sYXN0SW5kZXhPZignKicpO1xuICAgIGNvbnN0IHBvc3RmaXggPSBmdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkLnN1YnN0cmluZyhwb3N0Zml4U3RhcnQgKyAyKTtcbiAgICBpZiAocG9zdGZpeFN0YXJ0IDwgMCB8fCBwb3N0Zml4Lmxlbmd0aCA9PT0gMCkge1xuICAgICAgICByZXR1cm4gZnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZC5zcGxpdCgnLicpO1xuICAgIH1cbiAgICBjb25zdCBsYWJlbHMgPSBbcG9zdGZpeF07XG4gICAgY29uc3QgcHJlZml4ID0gZnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZC5zdWJzdHJpbmcoMCwgcG9zdGZpeFN0YXJ0KTtcbiAgICBwcmVmaXguc3BsaXQoJy4nKS5maWx0ZXIoQm9vbGVhbikuZm9yRWFjaCgobCkgPT4gbGFiZWxzLmNvbmNhdChsKSk7XG4gICAgcmV0dXJuIGxhYmVscztcbn1cblxuZnVuY3Rpb24gaW5kZXhDb25maWdVUkxzKHVybHM6IHN0cmluZ1tdW10pOiB7ZG9tYWluczogeyBbZG9tYWluOiBzdHJpbmddOiBudW1iZXJbXSB9OyBkb21haW5MYWJlbHM6IHsgW2RvbWFpbkxhYmVsOiBzdHJpbmddOiBudW1iZXJbXSB9OyBub25zdGFuZGFyZDogbnVtYmVyW119IHtcbiAgICBjb25zdCBkb21haW5zOiB7IFtkb21haW46IHN0cmluZ106IG51bWJlcltdIH0gPSB7fTtcbiAgICBjb25zdCBkb21haW5MYWJlbHM6IHsgW2RvbWFpbkxhYmVsOiBzdHJpbmddOiBudW1iZXJbXSB9ID0ge307XG4gICAgY29uc3Qgbm9uc3RhbmRhcmQ6IG51bWJlcltdID0gW107XG5cbiAgICBjb25zdCBkb21haW5MYWJlbEZyZXF1ZW5jaWVzOiB7IFtkb21haW5MYWJlbDogc3RyaW5nXTogbnVtYmVyIH0gPSB7fTtcbiAgICBjb25zdCBkb21haW5MYWJlbE1lbWJlcnM6IEFycmF5PHsgbGFiZWxzOiBzdHJpbmdbXTsgaW5kZXg6IG51bWJlciB9PiA9IFtdO1xuXG4gICAgZm9yIChsZXQgaW5kZXggPSAwOyBpbmRleCA8IHVybHMubGVuZ3RoOyBpbmRleCsrKSB7XG4gICAgICAgIGNvbnN0IGJsb2NrID0gdXJsc1tpbmRleF07XG4gICAgICAgIGNvbnN0IGJsb2NrRG9tYWluTGFiZWxzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gICAgICAgIGZvciAoY29uc3QgdXJsIG9mIGJsb2NrKSB7XG4gICAgICAgICAgICBjb25zdCBkb21haW4gPSBnZXREb21haW4odXJsKTtcbiAgICAgICAgICAgIGlmIChpc0Z1bGx5UXVhbGlmaWVkRG9tYWluKGRvbWFpbikpIHtcbiAgICAgICAgICAgICAgICBhZGRMYWJlbChkb21haW5zLCBkb21haW4sIGluZGV4KTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoaXNGdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkKGRvbWFpbikpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBsYWJlbHMgPSBleHRyYWN0RG9tYWluTGFiZWxzRnJvbUZ1bGx5UXVhbGlmaWVkRG9tYWluV2lsZGNhcmQoZG9tYWluKTtcbiAgICAgICAgICAgICAgICBkb21haW5MYWJlbE1lbWJlcnMucHVzaCh7bGFiZWxzLCBpbmRleH0pO1xuICAgICAgICAgICAgICAgIGxhYmVscy5mb3JFYWNoKChsKSA9PiBibG9ja0RvbWFpbkxhYmVscy5hZGQobCkpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAvLyBTaXRlZml4IHBhcnNlciBlbmNvdW50ZXJlZCBub24tc3RhbmRhcmQgVVJMXG4gICAgICAgICAgICAgICAgbm9uc3RhbmRhcmQucHVzaChpbmRleCk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBDb21wdXRlIGRvbWFpbiBsYWJlbCBmcmVxdWVuY2llcywgY291bnRpbmcgZWFjaCBsYWJlbCB3aXRoaW4gZWFjaCBmaXggb25seSBvbmNlXG4gICAgICAgIGZvciAoY29uc3QgbGFiZWwgb2YgYmxvY2tEb21haW5MYWJlbHMpIHtcbiAgICAgICAgICAgIGlmIChkb21haW5MYWJlbEZyZXF1ZW5jaWVzW2xhYmVsXSkge1xuICAgICAgICAgICAgICAgIGRvbWFpbkxhYmVsRnJlcXVlbmNpZXNbbGFiZWxdKys7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGRvbWFpbkxhYmVsRnJlcXVlbmNpZXNbbGFiZWxdID0gMTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8vIEZvciBlYWNoIGRvbWFpbiBuYW1lLCBmaW5kIHRoZSBtb3N0IHNwZWNpZmljIGxhYmVsXG4gICAgZm9yIChjb25zdCB7bGFiZWxzLCBpbmRleH0gb2YgZG9tYWluTGFiZWxNZW1iZXJzKSB7XG4gICAgICAgIGxldCBsYWJlbCA9IGxhYmVsc1swXTtcbiAgICAgICAgZm9yIChjb25zdCBjdXJyTGFiZWwgb2YgbGFiZWxzKSB7XG4gICAgICAgICAgICBpZiAoZG9tYWluTGFiZWxGcmVxdWVuY2llc1tjdXJyTGFiZWxdIDwgZG9tYWluTGFiZWxGcmVxdWVuY2llc1tsYWJlbF0pIHtcbiAgICAgICAgICAgICAgICBsYWJlbCA9IGN1cnJMYWJlbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBhZGRMYWJlbChkb21haW5MYWJlbHMsIGxhYmVsLCBpbmRleCk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtkb21haW5zLCBkb21haW5MYWJlbHMsIG5vbnN0YW5kYXJkfTtcbn1cblxuZnVuY3Rpb24gcHJvY2Vzc1NpdGVGaXhlc0NvbmZpZ0Jsb2NrKHRleHQ6IHN0cmluZywgb2Zmc2V0czogQXJyYXk8W251bWJlciwgbnVtYmVyXT4sIHJlY29yZFN0YXJ0OiBudW1iZXIsIHJlY29yZEVuZDogbnVtYmVyLCB1cmxzOiBBcnJheTxyZWFkb25seSBzdHJpbmdbXT4pIHtcbiAgICAvLyBUT0RPOiBtb3JlIGZvcm1hbCBkZWZpbml0aW9uIG9mIFVSTHMgYW5kIGRlbGltaXRlcnNcbiAgICBjb25zdCBibG9jayA9IHRleHQuc3Vic3RyaW5nKHJlY29yZFN0YXJ0LCByZWNvcmRFbmQpO1xuICAgIGNvbnN0IGxpbmVzID0gYmxvY2suc3BsaXQoJ1xcbicpO1xuICAgIGNvbnN0IGNvbW1hbmRJbmRpY2VzOiBudW1iZXJbXSA9IFtdO1xuICAgIGxpbmVzLmZvckVhY2goKGxuLCBpKSA9PiB7XG4gICAgICAgIGlmIChsbi5tYXRjaCgvXltBLVpdKyhcXHNbQS1aXSspezAsMn0kLykpIHtcbiAgICAgICAgICAgIGNvbW1hbmRJbmRpY2VzLnB1c2goaSk7XG4gICAgICAgIH1cbiAgICB9KTtcblxuICAgIGlmIChjb21tYW5kSW5kaWNlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIG9mZnNldHMucHVzaChbcmVjb3JkU3RhcnQsIHJlY29yZEVuZCAtIHJlY29yZFN0YXJ0XSk7XG5cbiAgICBjb25zdCB1cmxzXyA9IHBhcnNlQXJyYXkobGluZXMuc2xpY2UoMCwgY29tbWFuZEluZGljZXNbMF0pLmpvaW4oJ1xcbicpKTtcbiAgICB1cmxzLnB1c2godXJsc18pO1xufVxuXG5mdW5jdGlvbiBleHRyYWN0VVJMc0Zyb21TaXRlRml4ZXNDb25maWcodGV4dDogc3RyaW5nKToge3VybHM6IHN0cmluZ1tdW107IG9mZnNldHM6IEFycmF5PFtudW1iZXIsIG51bWJlcl0+fSB7XG4gICAgY29uc3QgdXJsczogc3RyaW5nW11bXSA9IFtdO1xuICAgIC8vIEFycmF5IG9mIHR1cGxlcywgd2hlcmUgZmlyc3QgbnVtYmVyIGlzIGFuIG9mZnNldCBvZiByZWNvcmQgc3RhcnQgYW5kIHNlY29uZCBudW1iZXIgaXMgcmVjb3JkIGxlbmd0aC5cbiAgICBjb25zdCBvZmZzZXRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXJdPiA9IFtdO1xuXG4gICAgbGV0IHJlY29yZFN0YXJ0ID0gMDtcbiAgICAvLyBEZWxpbWl0ZXIgYmV0d2VlbiB0d28gYmxvY2tzXG4gICAgY29uc3QgZGVsaW1pdGVyUmVnZXggPSAvXlxccyo9ezIsfVxccyokL2dtO1xuICAgIGxldCBkZWxpbWl0ZXI6IFJlZ0V4cE1hdGNoQXJyYXkgfCBudWxsO1xuICAgIHdoaWxlICgoZGVsaW1pdGVyID0gZGVsaW1pdGVyUmVnZXguZXhlYyh0ZXh0KSkpIHtcbiAgICAgICAgY29uc3QgbmV4dERlbGltaXRlclN0YXJ0ID0gZGVsaW1pdGVyLmluZGV4ITtcbiAgICAgICAgY29uc3QgbmV4dERlbGltaXRlckVuZCA9IGRlbGltaXRlci5pbmRleCEgKyBkZWxpbWl0ZXJbMF0ubGVuZ3RoO1xuICAgICAgICBwcm9jZXNzU2l0ZUZpeGVzQ29uZmlnQmxvY2sodGV4dCwgb2Zmc2V0cywgcmVjb3JkU3RhcnQsIG5leHREZWxpbWl0ZXJTdGFydCwgdXJscyk7XG4gICAgICAgIHJlY29yZFN0YXJ0ID0gbmV4dERlbGltaXRlckVuZDtcbiAgICB9XG4gICAgcHJvY2Vzc1NpdGVGaXhlc0NvbmZpZ0Jsb2NrKHRleHQsIG9mZnNldHMsIHJlY29yZFN0YXJ0LCB0ZXh0Lmxlbmd0aCwgdXJscyk7XG5cbiAgICByZXR1cm4ge3VybHMsIG9mZnNldHN9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaW5kZXhTaXRlc0ZpeGVzQ29uZmlnPFQgZXh0ZW5kcyBTaXRlUHJvcHM+KHRleHQ6IHN0cmluZyk6IFNpdGVQcm9wc0luZGV4PFQ+IHtcbiAgICBjb25zdCB7dXJscywgb2Zmc2V0c30gPSBleHRyYWN0VVJMc0Zyb21TaXRlRml4ZXNDb25maWcodGV4dCk7XG4gICAgY29uc3Qge2RvbWFpbnMsIGRvbWFpbkxhYmVscywgbm9uc3RhbmRhcmR9ID0gaW5kZXhDb25maWdVUkxzKHVybHMpO1xuICAgIHJldHVybiB7b2Zmc2V0czogZW5jb2RlT2Zmc2V0cyhvZmZzZXRzKSwgZG9tYWlucywgZG9tYWluTGFiZWxzLCBub25zdGFuZGFyZCwgY2FjaGVEb21haW5JbmRleDoge30sIGNhY2hlU2l0ZUZpeDoge30sIGNhY2hlQ2xlYW51cFRpbWVyOiBudWxsfTtcbn1cblxuZnVuY3Rpb24gbG9va3VwQ29uZmlnVVJMc0luRG9tYWluTGFiZWxzKGRvbWFpbjogc3RyaW5nLCByZWNvcmRJZHM6IG51bWJlcltdLCBjdXJyUmVjb3JkSWRzOiByZWFkb25seSBudW1iZXJbXSwgZ2V0QWxsUmVjb3JkVVJMczogKGlkOiBudW1iZXIpID0+IHJlYWRvbmx5IHN0cmluZ1tdKSB7XG4gICAgZm9yIChjb25zdCByZWNvcmRJZCBvZiBjdXJyUmVjb3JkSWRzKSB7XG4gICAgICAgIGNvbnN0IHJlY29yZFVSTHMgPSBnZXRBbGxSZWNvcmRVUkxzKHJlY29yZElkKTtcbiAgICAgICAgZm9yIChjb25zdCBydWxlVXJsIG9mIHJlY29yZFVSTHMpIHtcbiAgICAgICAgICAgIGNvbnN0IHdpbGRjYXJkID0gZ2V0RG9tYWluKHJ1bGVVcmwpO1xuICAgICAgICAgICAgaWYgKGlzRnVsbHlRdWFsaWZpZWREb21haW5XaWxkY2FyZCh3aWxkY2FyZCkgJiYgZnVsbHlRdWFsaWZpZWREb21haW5NYXRjaGVzV2lsZGNhcmQod2lsZGNhcmQsIGRvbWFpbikpIHtcbiAgICAgICAgICAgICAgICByZWNvcmRJZHMucHVzaChyZWNvcmRJZCk7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIC8vIFNraXAgdGhpcyBydWxlLCBzaW5jZSB0aGUgbGFiZWwgbWF0Y2ggbXVzdCBoYXZlIGNvbWUgZnJvbSBhIGRpZmZlcmVudCBVUkxcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbn1cblxuZnVuY3Rpb24gbG9va3VwQ29uZmlnVVJMcyhkb21haW46IHN0cmluZywgaW5kZXg6IENvbmZpZ0luZGV4LCBnZXRBbGxSZWNvcmRVUkxzOiAoaWQ6IG51bWJlcikgPT4gcmVhZG9ubHkgc3RyaW5nW10pOiBudW1iZXJbXSB7XG4gICAgY29uc3QgbGFiZWxzID0gZG9tYWluLnNwbGl0KCcuJyk7XG4gICAgbGV0IHJlY29yZElkczogbnVtYmVyW10gPSBbXTtcblxuICAgIC8vIENvbW1vbiBmaXhcbiAgICBpZiAoaW5kZXguZG9tYWluTGFiZWxzLmhhc093blByb3BlcnR5KCcqJykpIHtcbiAgICAgICAgcmVjb3JkSWRzID0gcmVjb3JkSWRzLmNvbmNhdChpbmRleC5kb21haW5MYWJlbHNbJyonXSk7XG4gICAgfVxuXG4gICAgLy8gV2lsZGNhcmQgZml4ZXNcbiAgICBmb3IgKGNvbnN0IGxhYmVsIG9mIGxhYmVscykge1xuICAgICAgICAvLyBXZSBuZWVkIHRvIHVzZSBpbiBvcGVyYXRvciBiZWNhdXNlIGlkcyBhcmUgMC1iYXNlZCBhbmQgMCBpcyBmYWxzeVxuICAgICAgICBpZiAoaW5kZXguZG9tYWluTGFiZWxzLmhhc093blByb3BlcnR5KGxhYmVsKSkge1xuICAgICAgICAgICAgY29uc3QgY3VyclJlY29yZElkcyA9IGluZGV4LmRvbWFpbkxhYmVsc1tsYWJlbF07XG4gICAgICAgICAgICBsb29rdXBDb25maWdVUkxzSW5Eb21haW5MYWJlbHMoZG9tYWluLCByZWNvcmRJZHMsIGN1cnJSZWNvcmRJZHMsIGdldEFsbFJlY29yZFVSTHMpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsYWJlbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3Qgc3Vic3RyaW5nID0gbGFiZWxzLnNsaWNlKGkpLmpvaW4oJy4nKTtcbiAgICAgICAgaWYgKGluZGV4LmRvbWFpbnMuaGFzT3duUHJvcGVydHkoc3Vic3RyaW5nKSkge1xuICAgICAgICAgICAgcmVjb3JkSWRzID0gcmVjb3JkSWRzLmNvbmNhdChpbmRleC5kb21haW5zW3N1YnN0cmluZ10pO1xuICAgICAgICB9XG4gICAgICAgIGlmIChpbmRleC5kb21haW5MYWJlbHMuaGFzT3duUHJvcGVydHkoc3Vic3RyaW5nKSkge1xuICAgICAgICAgICAgY29uc3QgY3VyclJlY29yZElkcyA9IGluZGV4LmRvbWFpbkxhYmVsc1tzdWJzdHJpbmddO1xuICAgICAgICAgICAgbG9va3VwQ29uZmlnVVJMc0luRG9tYWluTGFiZWxzKGRvbWFpbiwgcmVjb3JkSWRzLCBjdXJyUmVjb3JkSWRzLCBnZXRBbGxSZWNvcmRVUkxzKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8vIEJhY2t3YXJkcyBjb21wYXRpYmlsaXR5OiBjaGVjayBmb3Igbm9uc3NlbmQgb3ZlciBub25zdGFuZGFyZCBwYXR0ZXJucywgd2hpY2ggd2lsbCBiZSBmaWx0ZXJlZCBvdXRcbiAgICAvLyB2aWEgcmVnZXggaW4gY29udGVudCBzY3JpcHRcbiAgICBpZiAoaW5kZXgubm9uc3RhbmRhcmQpIHtcbiAgICAgICAgZm9yIChjb25zdCBjdXJyUmVjb3JkSWQgb2YgaW5kZXgubm9uc3RhbmRhcmQpIHtcbiAgICAgICAgICAgIGNvbnN0IHVybHMgPSBnZXRBbGxSZWNvcmRVUkxzKGN1cnJSZWNvcmRJZCk7XG4gICAgICAgICAgICBpZiAodXJscy5zb21lKCh1cmwpID0+IGlzVVJMTWF0Y2hlZChkb21haW4sIGdldERvbWFpbih1cmwpKSkpIHtcbiAgICAgICAgICAgICAgICByZWNvcmRJZHMucHVzaChjdXJyUmVjb3JkSWQpO1xuICAgICAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuXG4gICAgLy8gRGVkdXBsaWNhdGUgYXJyYXkgZWxlbWVudHNcbiAgICByZWNvcmRJZHMgPSBBcnJheS5mcm9tKG5ldyBTZXQocmVjb3JkSWRzKSk7XG5cbiAgICByZXR1cm4gcmVjb3JkSWRzO1xufVxuXG4vKipcbiAqIEV4dHJhY3RzIGEgc2luZ2xlIHNpdGUgZml4IGFuZCBwYXJzZXMgaXQgKGNhY2hlZClcbiAqIEBwYXJhbSB0ZXh0IHRoZSBmaXggZmlsZVxuICogQHBhcmFtIGluZGV4IHNpdGUgZml4IGluZGV4XG4gKiBAcGFyYW0gb3B0aW9ucyBmaXggcGFyc2luZyBvcHRpb25zXG4gKiBAcGFyYW0gaWQgbnVtZXJpYyBpbmRleCBvZiB0aGUgZml4XG4gKiBAcmV0dXJucyBhIHNpbmdsZSBmaXhcbiAqL1xuZnVuY3Rpb24gZ2V0U2l0ZUZpeDxUIGV4dGVuZHMgU2l0ZVByb3BzPih0ZXh0OiBzdHJpbmcsIGluZGV4OiBTaXRlUHJvcHNJbmRleDxUPiwgb3B0aW9uczogU2l0ZXNGaXhlc1BhcnNlck9wdGlvbnM8VD4sIGlkOiBudW1iZXIpOiBSZWFkb25seTxUPiB7XG4gICAgaWYgKGluZGV4LmNhY2hlU2l0ZUZpeC5oYXNPd25Qcm9wZXJ0eShpZCkpIHtcbiAgICAgICAgcmV0dXJuIGluZGV4LmNhY2hlU2l0ZUZpeFtpZF07XG4gICAgfVxuXG4gICAgY29uc3QgW2Jsb2NrU3RhcnQsIGJsb2NrRW5kXSA9IGRlY29kZU9mZnNldChpbmRleC5vZmZzZXRzLCBpZCk7XG4gICAgY29uc3QgYmxvY2sgPSB0ZXh0LnN1YnN0cmluZyhibG9ja1N0YXJ0LCBibG9ja0VuZCk7XG4gICAgY29uc3QgZml4ID0gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPFQ+KGJsb2NrLCBvcHRpb25zKVswXTtcbiAgICBpbmRleC5jYWNoZVNpdGVGaXhbaWRdID0gZml4O1xuICAgIHJldHVybiBmaXg7XG59XG5cbi8qKlxuICogVGhpcyBmdW5jdGlvbiB1c2VzIHNldFRpbWVvdXQgaW5zdGVhZCBvZiBBbGFybXMgQVBJIHNvIHRoYXQgYmFja2dyb3VuZCBjb250ZXh0IGNhblxuICogZ28gaW5jYXRpdmUgKHJlc3VsdGluZyBpbiBjbGVhbnVwIG9mIGFsbCBjb250ZXh0IHZhcmlhYmxlcykgYW5kIHRoZW4gbm90IGJlIGF3b2tlblxuICogYnkgdGhlIGFsYXJtLlxuICogQHBhcmFtIGluZGV4XG4gKi9cbmZ1bmN0aW9uIHNjaGVkdWxlQ2FjaGVDbGVhbnVwPFQgZXh0ZW5kcyBTaXRlUHJvcHM+KGluZGV4OiBTaXRlUHJvcHNJbmRleDxUPikge1xuICAgIGlmIChfX1RFU1RfXykge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIGNsZWFyVGltZW91dChpbmRleC5jYWNoZUNsZWFudXBUaW1lcik7XG4gICAgaW5kZXguY2FjaGVDbGVhbnVwVGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgaW5kZXguY2FjaGVDbGVhbnVwVGltZXIgPSBudWxsO1xuICAgICAgICBpbmRleC5jYWNoZURvbWFpbkluZGV4ID0ge307XG4gICAgICAgIGluZGV4LmNhY2hlU2l0ZUZpeCA9IHt9O1xuICAgIH0sIElOREVYX0NBQ0hFX0NMRUFOVVBfSU5URVJWQUxfSU5fTVMpO1xufVxuXG4vKipcbiAqIEdpdmVuIGEgVVJMLCByYXcgZml4ZXMsIGFuZCBhbiBpbmRleCwgZmluZHMgdGhlIGFwcGxpY2FibGUgZml4ZXMuXG4gKiBOb3RlIHRoYXQgZGVwZW5kZW50cyBhc3N1bWUgdGhhdCB0aGUgZmlyc3QgcmV0dXJuZWQgZml4IGlzIGEgZ2VuZXJpYyBmaXggKGhhcyBVUkwgcGF0dGVybiAnKicpLlxuICpcbiAqIFRoaXMgbWV0aG9kIHVzZXMgdHdvIGxldmVscyBvZiBjYWNoaW5nOlxuICogIC0gY2FjaGluZyB0aGUgc2l0ZSBmaXhlcyBrZXllZCBieSBhIG51bWVyaWMgaWQgKHRvIGF2b2lkIHJlLXBhcnNpbmcgdGhlIHNpdGUgZml4ZXMpXG4gKiAgLSBjYWNoaW5nIHRoZSBudW1lcmljIGlkcyBrZXllZCBieSBkb21haW4gKHRvIGF2b2lkIHJlLWNvbXB1dGluZyBsaXN0cyBvZiBzaXRlIGZpeGVzIGZvciB0aGUgc2FtZSBzaXRlLFxuICogICAgd2hpY2ggaXMgdXNlZnVsIGlmIHVzZXIgaGFzIG11bHRpcGxlIHRhYnMgb2YgdGhlIHNhbWUgc2l0ZSBhbmQgdG9nZ2xlcyBEYXJrIFJlYWRlciBvbilcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldFNpdGVzRml4ZXNGb3I8VCBleHRlbmRzIFNpdGVQcm9wcz4odXJsOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgaW5kZXg6IFNpdGVQcm9wc0luZGV4PFQ+LCBvcHRpb25zOiBTaXRlc0ZpeGVzUGFyc2VyT3B0aW9uczxUPik6IEFycmF5PFJlYWRvbmx5PFQ+PiB7XG4gICAgY29uc3QgcmVjb3JkczogVFtdID0gW107XG4gICAgY29uc3QgZG9tYWluID0gZ2V0RG9tYWluKHVybCk7XG5cbiAgICBpZiAoIWluZGV4LmNhY2hlRG9tYWluSW5kZXhbZG9tYWluXSkge1xuICAgICAgICBpbmRleC5jYWNoZURvbWFpbkluZGV4W2RvbWFpbl0gPSBsb29rdXBDb25maWdVUkxzKGRvbWFpbiwgaW5kZXgsIChyZWNvcmRJZCkgPT4gZ2V0U2l0ZUZpeDxUPih0ZXh0LCBpbmRleCwgb3B0aW9ucywgcmVjb3JkSWQpLnVybCk7XG4gICAgfVxuXG4gICAgY29uc3QgcmVjb3JkSWRzID0gaW5kZXguY2FjaGVEb21haW5JbmRleFtkb21haW5dO1xuICAgIGZvciAoY29uc3QgcmVjb3JkSWQgb2YgcmVjb3JkSWRzKSB7XG4gICAgICAgIGNvbnN0IGZpeCA9IGdldFNpdGVGaXg8VD4odGV4dCwgaW5kZXgsIG9wdGlvbnMsIHJlY29yZElkKTtcbiAgICAgICAgcmVjb3Jkcy5wdXNoKGZpeCk7XG4gICAgfVxuXG4gICAgc2NoZWR1bGVDYWNoZUNsZWFudXAoaW5kZXgpO1xuICAgIHJldHVybiByZWNvcmRzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaW5kZXhTaXRlTGlzdENvbmZpZyh0ZXh0OiBzdHJpbmcpOiBTaXRlTGlzdEluZGV4IHtcbiAgICBjb25zdCB1cmxzID0gcGFyc2VBcnJheSh0ZXh0KTtcbiAgICBjb25zdCB1cmxzMkQgPSB1cmxzLm1hcCgodSkgPT4gW3VdKTtcbiAgICBjb25zdCB7ZG9tYWlucywgZG9tYWluTGFiZWxzLCBub25zdGFuZGFyZH0gPSBpbmRleENvbmZpZ1VSTHModXJsczJEKTtcbiAgICByZXR1cm4ge2RvbWFpbnMsIGRvbWFpbkxhYmVscywgbm9uc3RhbmRhcmQsIHVybHN9O1xufVxuXG5mdW5jdGlvbiBnZXRTaXRlTGlzdEZvcih1cmw6IHN0cmluZywgaW5kZXg6IFNpdGVMaXN0SW5kZXgpOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgZG9tYWluID0gZ2V0RG9tYWluKHVybCk7XG4gICAgY29uc3QgcmVjb3JkSWRzID0gbG9va3VwQ29uZmlnVVJMcyhkb21haW4sIGluZGV4LCAocmVjb3JkSWQpID0+IFtpbmRleC51cmxzW3JlY29yZElkXV0pO1xuICAgIGNvbnN0IHJlc3VsdDogc3RyaW5nW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IHJlY29yZElkIG9mIHJlY29yZElkcykge1xuICAgICAgICByZXN1bHQucHVzaChpbmRleC51cmxzW3JlY29yZElkXSk7XG4gICAgfVxuICAgIHJldHVybiByZXN1bHQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTEluU2l0ZUxpc3QodXJsOiBzdHJpbmcsIGluZGV4OiBTaXRlTGlzdEluZGV4IHwgbnVsbCk6IGJvb2xlYW4ge1xuICAgIGlmIChpbmRleCA9PT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IHVybHMgPSBnZXRTaXRlTGlzdEZvcih1cmwsIGluZGV4KTtcbiAgICByZXR1cm4gaXNVUkxJbkxpc3QodXJsLCB1cmxzKTtcbn1cbiIsImltcG9ydCB0eXBlIHtEeW5hbWljVGhlbWVGaXh9IGZyb20gJy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Zm9ybWF0Q1NTfSBmcm9tICcuLi91dGlscy9jc3MtdGV4dC9mb3JtYXQtY3NzJztcbmltcG9ydCB7cGFyc2VBcnJheSwgZm9ybWF0QXJyYXl9IGZyb20gJy4uL3V0aWxzL3RleHQnO1xuaW1wb3J0IHtjb21wYXJlVVJMUGF0dGVybnN9IGZyb20gJy4uL3V0aWxzL3VybCc7XG5cbmltcG9ydCB7Zm9ybWF0U2l0ZXNGaXhlc0NvbmZpZ30gZnJvbSAnLi91dGlscy9mb3JtYXQnO1xuaW1wb3J0IHtwYXJzZVNpdGVzRml4ZXNDb25maWcsIGdldFNpdGVzRml4ZXNGb3IsIGdldERvbWFpbn0gZnJvbSAnLi91dGlscy9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7U2l0ZVByb3BzSW5kZXh9IGZyb20gJy4vdXRpbHMvcGFyc2UnO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbmNvbnN0IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHM6IHsgW2tleTogc3RyaW5nXToga2V5b2YgRHluYW1pY1RoZW1lRml4IH0gPSB7XG4gICAgJ0lOVkVSVCc6ICdpbnZlcnQnLFxuICAgICdDU1MnOiAnY3NzJyxcbiAgICAnSUdOT1JFIElOTElORSBTVFlMRSc6ICdpZ25vcmVJbmxpbmVTdHlsZScsXG4gICAgJ0lHTk9SRSBJTUFHRSBBTkFMWVNJUyc6ICdpZ25vcmVJbWFnZUFuYWx5c2lzJyxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZyk6IER5bmFtaWNUaGVtZUZpeFtdIHtcbiAgICByZXR1cm4gcGFyc2VTaXRlc0ZpeGVzQ29uZmlnPER5bmFtaWNUaGVtZUZpeD4odGV4dCwge1xuICAgICAgICBjb21tYW5kczogT2JqZWN0LmtleXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcyksXG4gICAgICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQpID0+IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgICAgIHBhcnNlQ29tbWFuZFZhbHVlOiAoY29tbWFuZCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kID09PSAnQ1NTJykge1xuICAgICAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXREeW5hbWljVGhlbWVGaXhlcyhkeW5hbWljVGhlbWVGaXhlczogRHluYW1pY1RoZW1lRml4W10pOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpeGVzID0gZHluYW1pY1RoZW1lRml4ZXMuc2xpY2UoKS5zb3J0KChhLCBiKSA9PiBjb21wYXJlVVJMUGF0dGVybnMoYS51cmxbMF0sIGIudXJsWzBdKSk7XG5cbiAgICByZXR1cm4gZm9ybWF0U2l0ZXNGaXhlc0NvbmZpZyhmaXhlcywge1xuICAgICAgICBwcm9wczogT2JqZWN0LnZhbHVlcyhkeW5hbWljVGhlbWVGaXhlc0NvbW1hbmRzKSxcbiAgICAgICAgZ2V0UHJvcENvbW1hbmROYW1lOiAocHJvcCkgPT4gT2JqZWN0LmVudHJpZXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcykuZmluZCgoWywgcF0pID0+IHAgPT09IHByb3ApIVswXSxcbiAgICAgICAgZm9ybWF0UHJvcFZhbHVlOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnY3NzJykge1xuICAgICAgICAgICAgICAgIHJldHVybiBmb3JtYXRDU1ModmFsdWUgYXMgc3RyaW5nKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBmb3JtYXRBcnJheSh2YWx1ZSBhcyBzdHJpbmdbXSkudHJpbSgpO1xuICAgICAgICB9LFxuICAgICAgICBzaG91bGRJZ25vcmVQcm9wOiAocHJvcCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChwcm9wID09PSAnY3NzJykge1xuICAgICAgICAgICAgICAgIHJldHVybiAhdmFsdWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gIShBcnJheS5pc0FycmF5KHZhbHVlKSAmJiB2YWx1ZS5sZW5ndGggPiAwKTtcbiAgICAgICAgfSxcbiAgICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldER5bmFtaWNUaGVtZUZpeGVzRm9yKHVybDogc3RyaW5nLCBpc1RvcEZyYW1lOiBib29sZWFuLCB0ZXh0OiBzdHJpbmcsIGluZGV4OiBTaXRlUHJvcHNJbmRleDxEeW5hbWljVGhlbWVGaXg+LCBlbmFibGVkRm9yUERGOiBib29sZWFuKTogRHluYW1pY1RoZW1lRml4W10gfCBudWxsIHtcbiAgICBjb25zdCBmaXhlcyA9IGdldFNpdGVzRml4ZXNGb3IodXJsLCB0ZXh0LCBpbmRleCwge1xuICAgICAgICBjb21tYW5kczogT2JqZWN0LmtleXMoZHluYW1pY1RoZW1lRml4ZXNDb21tYW5kcyksXG4gICAgICAgIGdldENvbW1hbmRQcm9wTmFtZTogKGNvbW1hbmQpID0+IGR5bmFtaWNUaGVtZUZpeGVzQ29tbWFuZHNbY29tbWFuZF0sXG4gICAgICAgIHBhcnNlQ29tbWFuZFZhbHVlOiAoY29tbWFuZCwgdmFsdWUpID0+IHtcbiAgICAgICAgICAgIGlmIChjb21tYW5kID09PSAnQ1NTJykge1xuICAgICAgICAgICAgICAgIHJldHVybiB2YWx1ZS50cmltKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcGFyc2VBcnJheSh2YWx1ZSk7XG4gICAgICAgIH0sXG4gICAgfSk7XG5cbiAgICBpZiAoZml4ZXMubGVuZ3RoID09PSAwIHx8IGZpeGVzWzBdLnVybFswXSAhPT0gJyonKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGlmIChlbmFibGVkRm9yUERGKSB7XG4gICAgICAgIC8vIENvcHkgcGFydCBvZiBmaXhlcyB3aGljaCB3aWxsIGJlIG11dGF0ZWRcbiAgICAgICAgY29uc3QgY29tbW9uRml4ID0gey4uLmZpeGVzWzBdfTtcbiAgICAgICAgY29uc3QgcGRmRml4ZXM6IER5bmFtaWNUaGVtZUZpeFtdID0gW1xuICAgICAgICAgICAgY29tbW9uRml4LFxuICAgICAgICAgICAgLi4uZml4ZXMuc2xpY2UoMSksXG4gICAgICAgIF07XG5cbiAgICAgICAgY29uc3QgaW52ZXJzaW9uRml4ID0gX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fID9cbiAgICAgICAgICAgICdcXG5lbWJlZFt0eXBlPVwiYXBwbGljYXRpb24vcGRmXCJdW3NyYz1cImFib3V0OmJsYW5rXCJdIHsgZmlsdGVyOiBpbnZlcnQoMTAwJSkgY29udHJhc3QoOTAlKTsgfScgOlxuICAgICAgICAgICAgJ1xcbmVtYmVkW3R5cGU9XCJhcHBsaWNhdGlvbi9wZGZcIl0geyBmaWx0ZXI6IGludmVydCgxMDAlKSBjb250cmFzdCg5MCUpOyB9JztcbiAgICAgICAgaWYgKCFjb21tb25GaXguY3NzLmVuZHNXaXRoKGludmVyc2lvbkZpeCkpIHtcbiAgICAgICAgICAgIGNvbW1vbkZpeC5jc3MgKz0gaW52ZXJzaW9uRml4O1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKFsnZHJpdmUuZ29vZ2xlLmNvbScsICdtYWlsLmdvb2dsZS5jb20nXS5pbmNsdWRlcyhnZXREb21haW4odXJsKSkpIHtcbiAgICAgICAgICAgIGNvbnN0IG5lc3RlZEludmVyc2lvbkZpeCA9ICdkaXZbcm9sZT1cImRpYWxvZ1wiXSBkaXZbcm9sZT1cImRvY3VtZW50XCJdJztcbiAgICAgICAgICAgIGlmIChjb21tb25GaXguaW52ZXJ0LmF0KC0xKSAhPT0gbmVzdGVkSW52ZXJzaW9uRml4KSB7XG4gICAgICAgICAgICAgICAgY29tbW9uRml4LmludmVydC5wdXNoKG5lc3RlZEludmVyc2lvbkZpeCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gcGRmRml4ZXM7XG4gICAgfVxuXG4gICAgcmV0dXJuIGZpeGVzO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7RHluYW1pY1RoZW1lRml4fSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge3BhcnNlRHluYW1pY1RoZW1lRml4ZXMsIGZvcm1hdER5bmFtaWNUaGVtZUZpeGVzfSBmcm9tICcuLi8uLi8uLi9nZW5lcmF0b3JzL2R5bmFtaWMtdGhlbWUnO1xuaW1wb3J0IHtCdXR0b24sIFRleHRCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB0eXBlIHtEZXZ0b29sc1Byb3BzfSBmcm9tICcuLi90eXBlcyc7XG5cbmltcG9ydCB7Q29uZmlnRWRpdG9yfSBmcm9tICcuL2NvbmZpZy1lZGl0b3InO1xuXG5leHBvcnQgZnVuY3Rpb24gRHluYW1pY1BlclNpdGVFZGl0b3IocHJvcHM6IERldnRvb2xzUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlID0gY29udGV4dC5nZXRTdG9yZSh7XG4gICAgICAgIGVycm9yVGV4dDogJycsXG4gICAgICAgIGZpeGVzOiBbXSBhcyBEeW5hbWljVGhlbWVGaXhbXSxcbiAgICAgICAgZml4ZXNMZW5ndGg6IDAsXG4gICAgICAgIHNlYXJjaDogJycsXG4gICAgICAgIGN1cnJlbnRGaXg6IG51bGwgYXMgKER5bmFtaWNUaGVtZUZpeCB8IG51bGwpLFxuICAgIH0pO1xuXG4gICAgY29uc3QgZml4ZXNUZXh0ID0gcHJvcHMuZGV2dG9vbHMuZHluYW1pY0ZpeGVzVGV4dDtcbiAgICBjb25zdCBkaWRGaXhlc0NoYW5nZSA9IHN0b3JlLmZpeGVzTGVuZ3RoICE9PSBmaXhlc1RleHQubGVuZ3RoO1xuICAgIGlmIChkaWRGaXhlc0NoYW5nZSkge1xuICAgICAgICBzdG9yZS5maXhlcyA9IHBhcnNlRHluYW1pY1RoZW1lRml4ZXMoZml4ZXNUZXh0KTtcbiAgICAgICAgc3RvcmUuZml4ZXNMZW5ndGggPSBmaXhlc1RleHQubGVuZ3RoO1xuICAgIH1cblxuICAgIGlmIChzdG9yZS5jdXJyZW50Rml4ICYmICFzdG9yZS5maXhlcy5pbmNsdWRlcyhzdG9yZS5jdXJyZW50Rml4KSkge1xuICAgICAgICBjb25zdCB1MSA9IHN0b3JlLmN1cnJlbnRGaXgudXJsO1xuICAgICAgICBjb25zdCBzYW1lVVJMRml4ID0gc3RvcmUuZml4ZXMuZmluZCgoZikgPT4ge1xuICAgICAgICAgICAgY29uc3QgdTIgPSBmLnVybDtcbiAgICAgICAgICAgIHJldHVybiB1MS5sZW5ndGggPT09IHUyLmxlbmd0aCAmJiB1MS5ldmVyeSgodSwgaSkgPT4gdSA9PT0gdTJbaV0pO1xuICAgICAgICB9KTtcbiAgICAgICAgaWYgKHNhbWVVUkxGaXgpIHtcbiAgICAgICAgICAgIHN0b3JlLmN1cnJlbnRGaXggPSBzYW1lVVJMRml4O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgc3RvcmUuY3VycmVudEZpeCA9IG51bGw7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblNlYXJjaElucHV0KGU6IEV2ZW50KSB7XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgICAgICBzdG9yZS5zZWFyY2ggPSBlbGVtZW50LnZhbHVlO1xuICAgICAgICBzdG9yZS5jdXJyZW50Rml4ID0gbnVsbDtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgYXN5bmMgZnVuY3Rpb24gYXBwbHkodGV4dDogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IFtjaGFuZ2VdID0gcGFyc2VEeW5hbWljVGhlbWVGaXhlcyh0ZXh0KTtcbiAgICAgICAgY29uc3QgaW5kZXggPSBzdG9yZS5maXhlcy5pbmRleE9mKHN0b3JlLmN1cnJlbnRGaXghKTtcbiAgICAgICAgc3RvcmUuZml4ZXNbaW5kZXhdID0gY2hhbmdlO1xuICAgICAgICBzdG9yZS5jdXJyZW50Rml4ID0gY2hhbmdlO1xuICAgICAgICBjb25zdCBjb25maWcgPSBmb3JtYXREeW5hbWljVGhlbWVGaXhlcyhzdG9yZS5maXhlcyk7XG4gICAgICAgIGF3YWl0IHByb3BzLmFjdGlvbnMuYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyhjb25maWcpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGFkZE5ld0ZpeCgpIHtcbiAgICAgICAgY29uc3QgbmV3Rml4VVJMID0gc3RvcmUuc2VhcmNoO1xuICAgICAgICBpZiAoIW5ld0ZpeFVSTCkge1xuICAgICAgICAgICAgKChjb250ZXh0Lm5vZGUgYXMgRWxlbWVudCkucXVlcnlTZWxlY3RvcignLmpzLXNlYXJjaCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQpLmZvY3VzKCk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgbmV3Rml4OiBEeW5hbWljVGhlbWVGaXggPSB7XG4gICAgICAgICAgICB1cmw6IFtuZXdGaXhVUkxdLFxuICAgICAgICAgICAgaW52ZXJ0OiBbXSxcbiAgICAgICAgICAgIGNzczogJycsXG4gICAgICAgICAgICBpZ25vcmVJbWFnZUFuYWx5c2lzOiBbXSxcbiAgICAgICAgICAgIGlnbm9yZUlubGluZVN0eWxlOiBbXSxcbiAgICAgICAgICAgIGRpc2FibGVTdHlsZVNoZWV0c1Byb3h5OiBmYWxzZSxcbiAgICAgICAgICAgIGRpc2FibGVDdXN0b21FbGVtZW50UmVnaXN0cnlQcm94eTogZmFsc2UsXG4gICAgICAgIH07XG4gICAgICAgIHN0b3JlLmZpeGVzLnB1c2gobmV3Rml4KTtcbiAgICAgICAgc3RvcmUuY3VycmVudEZpeCA9IG5ld0ZpeDtcbiAgICAgICAgY29uc3QgY29uZmlnID0gZm9ybWF0RHluYW1pY1RoZW1lRml4ZXMoc3RvcmUuZml4ZXMpO1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmFwcGx5RGV2RHluYW1pY1RoZW1lRml4ZXMoY29uZmlnKTtcbiAgICB9XG5cbiAgICBjb25zdCBmaXhUZXh0ID0gc3RvcmUuY3VycmVudEZpeCA/IGZvcm1hdER5bmFtaWNUaGVtZUZpeGVzKFtzdG9yZS5jdXJyZW50Rml4XSkgOiAnJztcbiAgICBjb25zdCBmaWx0ZXJlZEZpeGVzID0gc3RvcmUuc2VhcmNoID8gc3RvcmUuZml4ZXMuZmlsdGVyKCh7dXJsfSkgPT4gdXJsLnNvbWUoKHUpID0+IHUuaW5jbHVkZXMoc3RvcmUuc2VhcmNoKSkpIDogc3RvcmUuZml4ZXM7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8ZGl2IGNsYXNzPVwiZHluYW1pYy1wZXItc2l0ZVwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImR5bmFtaWMtcGVyLXNpdGVfX3NlYXJjaC13cmFwcGVyXCI+XG4gICAgICAgICAgICAgICAgPFRleHRCb3ggY2xhc3M9XCJkeW5hbWljLXBlci1zaXRlX19zZWFyY2gtaW5wdXQganMtc2VhcmNoXCIgdHlwZT1cInRleHRcIiBvbmlucHV0PXtvblNlYXJjaElucHV0fSBwbGFjZWhvbGRlcj1cIlNlYXJjaCBieSBVUkxcIiAvPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8bGlzdCBjbGFzcz1cImR5bmFtaWMtcGVyLXNpdGVfX3VybHNcIj5cbiAgICAgICAgICAgICAgICB7ZmlsdGVyZWRGaXhlcy5tYXAoKGZpeCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCB0ZXh0ID0gZml4LnVybC5qb2luKCcgJyk7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiA8bGk+XG4gICAgICAgICAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2R5bmFtaWMtcGVyLXNpdGVfX3VybCc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICdkeW5hbWljLXBlci1zaXRlX191cmwtLWFjdGl2ZSc6IGZpeCA9PT0gc3RvcmUuY3VycmVudEZpeCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUuY3VycmVudEZpeCA9IGZpeCA9PT0gc3RvcmUuY3VycmVudEZpeCA/IG51bGwgOiBmaXg7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAge3RleHR9XG4gICAgICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAgPC9saT47XG4gICAgICAgICAgICAgICAgfSl9XG4gICAgICAgICAgICA8L2xpc3Q+XG4gICAgICAgICAgICB7c3RvcmUuY3VycmVudEZpeCA/IChcbiAgICAgICAgICAgICAgICA8Q29uZmlnRWRpdG9yXG4gICAgICAgICAgICAgICAgICAgIHRleHQ9e2ZpeFRleHR9XG4gICAgICAgICAgICAgICAgICAgIGFwcGx5PXthcHBseX1cbiAgICAgICAgICAgICAgICAgICAgcmVzZXQ9eygpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHByb3BzLmFjdGlvbnMucmVzZXREZXZEeW5hbWljVGhlbWVGaXhlcygpO1xuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBkZWxldGU9e2FzeW5jICgpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGluZGV4ID0gc3RvcmUuZml4ZXMuaW5kZXhPZihzdG9yZS5jdXJyZW50Rml4ISk7XG4gICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5maXhlcy5zcGxpY2UoaW5kZXgsIDEpO1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUuY3VycmVudEZpeCA9IG51bGw7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBjb25maWcgPSBmb3JtYXREeW5hbWljVGhlbWVGaXhlcyhzdG9yZS5maXhlcyk7XG4gICAgICAgICAgICAgICAgICAgICAgICBhd2FpdCBwcm9wcy5hY3Rpb25zLmFwcGx5RGV2RHluYW1pY1RoZW1lRml4ZXMoY29uZmlnKTtcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgKSA6IChcbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZHluYW1pYy1wZXItc2l0ZV9fYWRkLWZpeFwiPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIG9uY2xpY2s9e2FkZE5ld0ZpeH0gY2xhc3M9XCJkeW5hbWljLXBlci1zaXRlX19hZGQtZml4X19idXR0b25cIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIENyZWF0ZSBuZXcgZml4XG4gICAgICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgICAgICAgICA8cCBjbGFzcz1cImR5bmFtaWMtcGVyLXNpdGVfX2FkZC1maXhfX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgICAgICBTZWFyY2ggZm9yIGFuIDxzdHJvbmc+ZXhpc3RpbmcgZml4PC9zdHJvbmc+IG9yIGVudGVyIGEgPHN0cm9uZz5kb21haW4gbmFtZTwvc3Ryb25nPjxiciAvPmZvciBhIG5ldyBmaXggYW5kIGNsaWNrIDxzdHJvbmc+Q3JlYXRlPC9zdHJvbmc+XG4gICAgICAgICAgICAgICAgICAgIDwvcD5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICl9XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCBUYWJQYW5lbCBmcm9tICcuLi8uLi9vcHRpb25zL3RhYi1wYW5lbC90YWItcGFuZWwnO1xuaW1wb3J0IHR5cGUge0RldnRvb2xzUHJvcHN9IGZyb20gJy4uL3R5cGVzJztcblxuaW1wb3J0IHtDb25maWdFZGl0b3J9IGZyb20gJy4vY29uZmlnLWVkaXRvcic7XG5pbXBvcnQge0R5bmFtaWNQZXJTaXRlRWRpdG9yfSBmcm9tICcuL2R5bmFtaWMtcGVyLXNpdGUnO1xuXG5leHBvcnQgZnVuY3Rpb24gRHluYW1pY01vZGVFZGl0b3IocHJvcHM6IERldnRvb2xzUHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlID0gY29udGV4dC5nZXRTdG9yZSh7YWN0aXZlVGFiSWQ6ICdmdWxsLWVkaXRvcid9KTtcblxuICAgIGZ1bmN0aW9uIG9uVGFiQ2hhbmdlKHRhYklkOiBzdHJpbmcpIHtcbiAgICAgICAgc3RvcmUuYWN0aXZlVGFiSWQgPSB0YWJJZDtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdiBjbGFzcz1cImR5bmFtaWMtbW9kZS1lZGl0b3JcIj5cbiAgICAgICAgICAgIDxUYWJQYW5lbCBpc1ZlcnRpY2FsIGFjdGl2ZVRhYklkPXtzdG9yZS5hY3RpdmVUYWJJZH0gb25UYWJDaGFuZ2U9e29uVGFiQ2hhbmdlfT5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiZnVsbC1lZGl0b3JcIiBsYWJlbD1cIkZ1bGwgRWRpdG9yXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDb25maWdFZGl0b3JcbiAgICAgICAgICAgICAgICAgICAgICAgIHRleHQ9e3Byb3BzLmRldnRvb2xzLmR5bmFtaWNGaXhlc1RleHR9XG4gICAgICAgICAgICAgICAgICAgICAgICBhcHBseT17KHRleHQpID0+IHByb3BzLmFjdGlvbnMuYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyh0ZXh0KX1cbiAgICAgICAgICAgICAgICAgICAgICAgIHJlc2V0PXsoKSA9PiBwcm9wcy5hY3Rpb25zLnJlc2V0RGV2RHluYW1pY1RoZW1lRml4ZXMoKX1cbiAgICAgICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwicGVyLXNpdGUtZWRpdG9yXCIgbGFiZWw9XCJQZXIgU2l0ZSBFZGl0b3JcIj5cbiAgICAgICAgICAgICAgICAgICAgPER5bmFtaWNQZXJTaXRlRWRpdG9yIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgIDwvVGFiUGFuZWw+XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7VGhlbWVFbmdpbmV9IGZyb20gJy4uLy4uLy4uL2dlbmVyYXRvcnMvdGhlbWUtZW5naW5lcyc7XG5pbXBvcnQge2lzTW9iaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge0J1dHRvbiwgT3ZlcmxheX0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuaW1wb3J0IFRhYlBhbmVsIGZyb20gJy4uLy4uL29wdGlvbnMvdGFiLXBhbmVsL3RhYi1wYW5lbCc7XG5pbXBvcnQge2dldEN1cnJlbnRUaGVtZVByZXNldH0gZnJvbSAnLi4vLi4vcG9wdXAvdGhlbWUvdXRpbHMnO1xuaW1wb3J0IHR5cGUge0RldnRvb2xzUHJvcHN9IGZyb20gJy4uL3R5cGVzJztcblxuaW1wb3J0IHtDb25maWdFZGl0b3J9IGZyb20gJy4vY29uZmlnLWVkaXRvcic7XG5pbXBvcnQge0R5bmFtaWNNb2RlRWRpdG9yfSBmcm9tICcuL2R5bmFtaWMtbW9kZS1lZGl0b3InO1xuXG5kZWNsYXJlIGNvbnN0IF9fUExVU19fOiBib29sZWFuO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCb2R5KHByb3BzOiBEZXZ0b29sc1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3Qge2RhdGEsIGFjdGlvbnMsIGRldnRvb2xzfSA9IHByb3BzO1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG4gICAgY29uc3Qge3RoZW1lfSA9IGdldEN1cnJlbnRUaGVtZVByZXNldCh7ZGF0YSwgYWN0aW9uc30pO1xuICAgIGNvbnN0IGRlZmF1bHRUYWJJZDogc3RyaW5nID0ge1xuICAgICAgICBbVGhlbWVFbmdpbmUuZHluYW1pY1RoZW1lXTogJ2R5bmFtaWMtZWRpdG9yJyxcbiAgICAgICAgW1RoZW1lRW5naW5lLnN0YXRpY1RoZW1lXTogJ3N0YXRpYy1lZGl0b3InLFxuICAgICAgICBbVGhlbWVFbmdpbmUuY3NzRmlsdGVyXTogJ2ZpbHRlci1lZGl0b3InLFxuICAgICAgICBbVGhlbWVFbmdpbmUuc3ZnRmlsdGVyXTogJ2ZpbHRlci1lZGl0b3InLFxuICAgIH1bdGhlbWUuZW5naW5lXTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoe2Vycm9yVGV4dDogJycsIGFjdGl2ZVRhYklkOiBkZWZhdWx0VGFiSWR9KTtcblxuICAgIGZ1bmN0aW9uIG9uVGFiQ2hhbmdlKHRhYklkOiBzdHJpbmcpIHtcbiAgICAgICAgc3RvcmUuYWN0aXZlVGFiSWQgPSB0YWJJZDtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29uc3QgcHJldmlld0J1dHRvblRleHQgPSBkYXRhLnNldHRpbmdzLnByZXZpZXdOZXdEZXNpZ24gPyAnU3dpdGNoIHRvIG9sZCBkZXNpZ24nIDogJ0VuYWJsZSBkZXNpZ24gcHJvdG90eXBlJztcbiAgICBjb25zdCBwcmV2aWV3TmV3ZXN0QnV0dG9uVGV4dCA9IGRhdGEuc2V0dGluZ3MucHJldmlld05ld2VzdERlc2lnbiA/ICdTd2l0Y2ggdG8gb2xkIGRlc2lnbicgOiAnUHJldmlldyBuZXcgZGVzaWduJztcblxuICAgIGZ1bmN0aW9uIHRvZ2dsZURlc2lnbigpOiB2b2lkIHtcbiAgICAgICAgYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7cHJldmlld05ld0Rlc2lnbjogIWRhdGEuc2V0dGluZ3MucHJldmlld05ld0Rlc2lnbiwgcHJldmlld05ld2VzdERlc2lnbjogZmFsc2V9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB0b2dnbGVOZXdlc3REZXNpZ24oKTogdm9pZCB7XG4gICAgICAgIGFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe3ByZXZpZXdOZXdlc3REZXNpZ246ICFkYXRhLnNldHRpbmdzLnByZXZpZXdOZXdlc3REZXNpZ24sIHByZXZpZXdOZXdEZXNpZ246IGZhbHNlfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJvZHk+XG4gICAgICAgICAgICA8aGVhZGVyPlxuICAgICAgICAgICAgICAgIDxpbWcgaWQ9XCJsb2dvXCIgc3JjPVwiLi4vYXNzZXRzL2ltYWdlcy9kYXJrcmVhZGVyLXR5cGUuc3ZnXCIgYWx0PVwiRGFya3l5XCIgLz5cbiAgICAgICAgICAgICAgICA8aDEgaWQ9XCJ0aXRsZVwiPkRldmVsb3BlciBUb29sczwvaDE+XG4gICAgICAgICAgICA8L2hlYWRlcj5cbiAgICAgICAgICAgIDxUYWJQYW5lbCBhY3RpdmVUYWJJZD17c3RvcmUuYWN0aXZlVGFiSWR9IG9uVGFiQ2hhbmdlPXtvblRhYkNoYW5nZX0+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cImR5bmFtaWMtZWRpdG9yXCIgbGFiZWw9XCJEeW5hbWljIFRoZW1lIEVkaXRvclwiPlxuICAgICAgICAgICAgICAgICAgICA8RHluYW1pY01vZGVFZGl0b3Igey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJzdGF0aWMtZWRpdG9yXCIgbGFiZWw9XCJTdGF0aWMgVGhlbWUgRWRpdG9yXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDb25maWdFZGl0b3JcbiAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcj1cIlN0YXRpYyBUaGVtZSBFZGl0b3JcIlxuICAgICAgICAgICAgICAgICAgICAgICAgdGV4dD17ZGV2dG9vbHMuc3RhdGljVGhlbWVzVGV4dH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGFwcGx5PXsodGV4dCkgPT4gYWN0aW9ucy5hcHBseURldlN0YXRpY1RoZW1lcyh0ZXh0KX1cbiAgICAgICAgICAgICAgICAgICAgICAgIHJlc2V0PXsoKSA9PiBhY3Rpb25zLnJlc2V0RGV2U3RhdGljVGhlbWVzKCl9XG4gICAgICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPC9UYWJQYW5lbC5UYWI+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cImZpbHRlci1lZGl0b3JcIiBsYWJlbD1cIkludmVyc2lvbiBGaXggRWRpdG9yXCI+XG4gICAgICAgICAgICAgICAgICAgIDxDb25maWdFZGl0b3JcbiAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcj1cIkludmVyc2lvbiBGaXggRWRpdG9yXCJcbiAgICAgICAgICAgICAgICAgICAgICAgIHRleHQ9e2RldnRvb2xzLmZpbHRlckZpeGVzVGV4dH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGFwcGx5PXsodGV4dCkgPT4gYWN0aW9ucy5hcHBseURldkludmVyc2lvbkZpeGVzKHRleHQpfVxuICAgICAgICAgICAgICAgICAgICAgICAgcmVzZXQ9eygpID0+IGFjdGlvbnMucmVzZXREZXZJbnZlcnNpb25GaXhlcygpfVxuICAgICAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJhZHZhbmNlZFwiIGxhYmVsPVwiQWR2YW5jZWRcIj5cbiAgICAgICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ1dHRvbnNcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIHtpc01vYmlsZSB8fCAoX19QTFVTX18gJiYgIWRhdGEuc2V0dGluZ3MucHJldmlld05ld0Rlc2lnbikgPyBudWxsIDogPEJ1dHRvbiBjbGFzcz1cInByZXZpZXctZGVzaWduLWJ1dHRvblwiIG9uY2xpY2s9e3RvZ2dsZURlc2lnbn0+e3ByZXZpZXdCdXR0b25UZXh0fTwvQnV0dG9uPn1cbiAgICAgICAgICAgICAgICAgICAgICAgIHtfX1BMVVNfXyA/IDxCdXR0b24gY2xhc3M9XCJwcmV2aWV3LWRlc2lnbi1idXR0b25cIiBvbmNsaWNrPXt0b2dnbGVOZXdlc3REZXNpZ259PntwcmV2aWV3TmV3ZXN0QnV0dG9uVGV4dH08L0J1dHRvbj4gOiBudWxsfVxuICAgICAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgIDwvVGFiUGFuZWw+XG4gICAgICAgICAgICA8T3ZlcmxheSAvPlxuICAgICAgICA8L2JvZHk+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge3N5bmN9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge0RldlRvb2xzRGF0YSwgRXh0ZW5zaW9uRGF0YX0gZnJvbSAnLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IENvbm5lY3RvciBmcm9tICcuLi9jb25uZWN0L2Nvbm5lY3Rvcic7XG5cbmltcG9ydCBCb2R5IGZyb20gJy4vY29tcG9uZW50cy9ib2R5JztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG5mdW5jdGlvbiByZW5kZXJCb2R5KGRhdGE6IEV4dGVuc2lvbkRhdGEsIGRldlRvb2xzRGF0YTogRGV2VG9vbHNEYXRhLCBhY3Rpb25zOiBDb25uZWN0b3IpIHtcbiAgICBzeW5jKGRvY3VtZW50LmJvZHksIDxCb2R5IGRhdGE9e2RhdGF9IGRldnRvb2xzPXtkZXZUb29sc0RhdGF9IGFjdGlvbnM9e2FjdGlvbnN9IC8+KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgY29ubmVjdG9yID0gbmV3IENvbm5lY3RvcigpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd1bmxvYWQnLCAoKSA9PiBjb25uZWN0b3IuZGlzY29ubmVjdCgpLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuXG4gICAgbGV0IFtkYXRhLCBkZXZUb29sc0RhdGFdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgICBjb25uZWN0b3IuZ2V0RGF0YSgpLFxuICAgICAgICBjb25uZWN0b3IuZ2V0RGV2VG9vbHNEYXRhKCksXG4gICAgXSk7XG4gICAgcmVuZGVyQm9keShkYXRhLCBkZXZUb29sc0RhdGEsIGNvbm5lY3Rvcik7XG4gICAgY29ubmVjdG9yLnN1YnNjcmliZVRvQ2hhbmdlcyhhc3luYyAoZGF0YV8pID0+IHtcbiAgICAgICAgZGF0YSA9IGRhdGFfO1xuICAgICAgICBkZXZUb29sc0RhdGEgPSBhd2FpdCBjb25uZWN0b3IuZ2V0RGV2VG9vbHNEYXRhKCk7XG4gICAgICAgIHJlbmRlckJvZHkoZGF0YSwgZGV2VG9vbHNEYXRhLCBjb25uZWN0b3IpO1xuICAgIH0pO1xufVxuXG5zdGFydCgpO1xuXG5kZWNsYXJlIGNvbnN0IF9fVEVTVF9fOiBib29sZWFuO1xuaWYgKF9fVEVTVF9fKSB7XG4gICAgY29uc3Qgc29ja2V0ID0gbmV3IFdlYlNvY2tldChgd3M6Ly9sb2NhbGhvc3Q6ODg5NGApO1xuICAgIHNvY2tldC5vbm9wZW4gPSBhc3luYyAoKSA9PiB7XG4gICAgICAgIHNvY2tldC5zZW5kKEpTT04uc3RyaW5naWZ5KHtcbiAgICAgICAgICAgIGRhdGE6IHtcbiAgICAgICAgICAgICAgICB0eXBlOiAnZGV2dG9vbHMnLFxuICAgICAgICAgICAgICAgIHV1aWQ6IGByZWFkeS0ke2RvY3VtZW50LmxvY2F0aW9uLnBhdGhuYW1lfWAsXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgaWQ6IG51bGwsXG4gICAgICAgIH0pKTtcbiAgICB9O1xuICAgIHNvY2tldC5vbm1lc3NhZ2UgPSAoZSkgPT4ge1xuICAgICAgICBjb25zdCByZXNwb25kID0gKG1lc3NhZ2U6IHtpZDogbnVtYmVyOyBkYXRhPzogc3RyaW5nIHwgYm9vbGVhbjsgZXJyb3I/OiBzdHJpbmd9KSA9PiBzb2NrZXQuc2VuZChKU09OLnN0cmluZ2lmeShtZXNzYWdlKSk7XG4gICAgICAgIGNvbnN0IG1lc3NhZ2U6IHt0eXBlOiBzdHJpbmc7IGlkOiBudW1iZXI7IGRhdGE6IHN0cmluZ30gPSBKU09OLnBhcnNlKGUuZGF0YSk7XG4gICAgICAgIGNvbnN0IHt0eXBlLCBpZCwgZGF0YX0gPSBtZXNzYWdlO1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgdGV4dGFyZWE6IEhUTUxUZXh0QXJlYUVsZW1lbnQgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuY29uZmlnLWVkaXRvciB0ZXh0YXJlYS5lZGl0b3InKSE7XG4gICAgICAgICAgICBjb25zdCBbYnV0dG9uUmVzZXQsIGJ1dHRvbkFwcGx5XSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5jb25maWctZWRpdG9yIC5idXR0b25zIGJ1dHRvbicpO1xuICAgICAgICAgICAgc3dpdGNoICh0eXBlKSB7XG4gICAgICAgICAgICAgICAgY2FzZSAnZGV2dG9vbHMtY2xpY2snOiB7XG4gICAgICAgICAgICAgICAgICAgIGxldCBhdHRlbXB0cyA9IDQ7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGNsaWNrID0gKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZWxlbWVudDogSFRNTEVsZW1lbnQgfCBudWxsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlbGVtZW50KSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZWxlbWVudC5jbGljaygpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlc3BvbmQoe2lkLCBkYXRhOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKGF0dGVtcHRzID09PSAwKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCh7aWQsIGRhdGE6IGZhbHNlfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGF0dGVtcHRzLS07XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmVxdWVzdElkbGVDYWxsYmFjayhjbGljaywge3RpbWVvdXQ6IDUwMH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICAgICAgICAgIGNsaWNrKCk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBjYXNlICdkZXZ0b29scy1leGlzdHMnOiB7XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoZSByZXF1aXJlZCBlbGVtZW50IG1heSBub3QgZXhpc3QgeWV0XG4gICAgICAgICAgICAgICAgICAgIGxldCBhdHRlbXB0cyA9IDQ7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGNoZWNrID0gKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZWxlbWVudDogSFRNTEVsZW1lbnQgfCBudWxsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihkYXRhKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlbGVtZW50KSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCh7aWQsIGRhdGE6IHRydWV9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSBpZiAoYXR0ZW1wdHMgPT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXNwb25kKHtpZCwgZGF0YTogZmFsc2V9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgYXR0ZW1wdHMtLTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXF1ZXN0SWRsZUNhbGxiYWNrKGNoZWNrLCB7dGltZW91dDogNTAwfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH07XG5cbiAgICAgICAgICAgICAgICAgICAgY2hlY2soKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgJ2RldnRvb2xzLXBhc3RlJzpcbiAgICAgICAgICAgICAgICAgICAgdGV4dGFyZWEudmFsdWUgPSBkYXRhO1xuICAgICAgICAgICAgICAgICAgICAoYnV0dG9uQXBwbHkgYXMgSFRNTEJ1dHRvbkVsZW1lbnQpLmNsaWNrKCk7XG4gICAgICAgICAgICAgICAgICAgIHJlc3BvbmQoe2lkfSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIGNhc2UgJ2RldnRvb2xzLXJlc2V0JzpcbiAgICAgICAgICAgICAgICAgICAgcmVzcG9uZCh7aWR9KTtcbiAgICAgICAgICAgICAgICAgICAgKGJ1dHRvblJlc2V0IGFzIEhUTUxCdXR0b25FbGVtZW50KS5jbGljaygpO1xuICAgICAgICAgICAgICAgICAgICAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignYnV0dG9uLm1lc3NhZ2UtYm94X19idXR0b24tb2snKSBhcyBIVE1MQnV0dG9uRWxlbWVudCkuY2xpY2soKTtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICAgICAgcmVzcG9uZCh7aWQsIGVycm9yOiBTdHJpbmcoZXJyKX0pO1xuICAgICAgICB9XG4gICAgfTtcbn1cblxuaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAvLyBTZWUgZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpIGZvciBleHBsYW5hdGlvbiBvZiB3aGF0IGl0IGlzXG4gICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlLCBfLCBzZW5kUmVzcG9uc2UpID0+IHtcbiAgICAgICAgaWYgKG1lc3NhZ2UgPT09ICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BpbmcnKSB7XG4gICAgICAgICAgICBzZW5kUmVzcG9uc2UoJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZycpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG4iXSwibmFtZXMiOlsibSIsImNsYXNzZXMiLCJyZW5kZXIiLCJnZXRDb250ZXh0IiwiT3ZlcmxheSIsIlRhYlBhbmVsIl0sIm1hcHBpbmdzIjoiOzs7SUFBQTtJQUNBLFNBQVNBLEdBQUMsQ0FBQyxjQUFjLEVBQUUsS0FBSyxFQUFFLEdBQUcsUUFBUSxFQUFFO0lBQy9DLElBQUksS0FBSyxHQUFHLEtBQUssSUFBSSxFQUFFO0lBQ3ZCLElBQUksSUFBSSxPQUFPLGNBQWMsS0FBSyxRQUFRLEVBQUU7SUFDNUMsUUFBUSxNQUFNLEdBQUcsR0FBRyxjQUFjO0lBQ2xDLFFBQVEsT0FBTyxFQUFFLElBQUksRUFBRSxHQUFHLEVBQUUsS0FBSyxFQUFFLFFBQVEsRUFBRTtJQUM3QyxJQUFJO0lBQ0osSUFBSSxJQUFJLE9BQU8sY0FBYyxLQUFLLFVBQVUsRUFBRTtJQUM5QyxRQUFRLE1BQU0sU0FBUyxHQUFHLGNBQWM7SUFDeEMsUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLFNBQVMsRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQ25ELElBQUk7SUFDSixJQUFJLE1BQU0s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LEVBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFDLENBQUM7SUFDakM7SUFFQSxTQUFTLFFBQVEsQ0FBQyxJQUFZLEVBQUE7UUFDMUIsTUFBTSxDQUFDLEdBQUcsSUFBSSxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7SUFDM0IsSUFBQSxRQUFRLENBQUMsQ0FBQyxNQUFNO0lBQ1osUUFBQSxLQUFLLENBQUM7WUFDTixLQUFLLENBQUMsRUFBRTtJQUNKLFlBQUEsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxRQUFRLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsQ0FBRSxFQUFFLEVBQUUsQ0FBQyxDQUFDO0lBQ3RFLFlBQUEsTUFBTSxDQUFDLEdBQUcsQ0FBQyxDQUFDLE1BQU0sS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLFFBQVEsQ0FBQyxDQUFBLEVBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFBLEVBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFBLENBQUUsRUFBRSxFQUFFLENBQUMsR0FBRyxHQUFHLENBQUM7Z0JBQ3JFLE9BQU8sRUFBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUM7WUFDdkI7SUFDQSxRQUFBLEtBQUssQ0FBQztZQUNOLEtBQUssQ0FBQyxFQUFFO0lBQ0osWUFBQSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLENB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RSxJQUFJO0tBQzVCO0lBRUQsU0FBUyxRQUFRLENBQUMsRUFBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBTyxFQUFBO0lBQzdCLElBQUEsTUFBTSxHQUFHLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUM3QixJQUFBLE1BQU0sR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUM7UUFDN0IsT0FBTztJQUNILFFBQUEsQ0FBQyxFQUFFLFFBQVEsQ0FBQyxFQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFDLENBQUMsQ0FBQyxDQUFDO0lBQ3hCLFFBQUEsQ0FBQyxFQUFFLEdBQUcsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUMsSUFBSSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUM7WUFDcEMsQ0FBQyxFQUFFLEdBQUcsR0FBRyxHQUFHO1NBQ2Y7SUFDTDtJQUVBLFNBQVMsUUFBUSxDQUFDLEVBQUMsQ0FBQyxFQUFFLEdBQUcsRUFBRSxDQUFDLEVBQUUsR0FBRyxFQUFFLENBQUMsRUFBRSxFQUFFLEVBQU0sRUFBQTtJQUMxQyxJQUFBLElBQUksQ0FBMkI7SUFDL0IsSUFBQSxJQUFJLEdBQUcsR0FBRyxFQUFFLEVBQUU7WUFDVixDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLENBQUM7UUFDeEI7SUFBTyxTQUFBLElBQUksR0FBRyxHQUFHLEdBQUcsRUFBRTtJQUNsQixRQUFBLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUNoQztJQUFPLFNBQUEsSUFBSSxHQUFHLEdBQUcsR0FBRyxFQUFFO0lBQ2xCLFFBQUEsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLElBQUksRUFBRSxDQUFDO1FBQ2hDO0lBQU8sU0FBQSxJQUFJLEdBQUcsR0FBRyxHQUFHLEVBQUU7SUFDbEIsUUFBQSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxHQUFHLEdBQUcsR0FBRyxJQUFJLEVBQUUsRUFBRSxDQUFDLENBQUM7UUFDaEM7SUFBTyxTQUFBLElBQUksR0FBRyxHQUFHLEdBQUcsRUFBRTtJQUNsQixRQUFBLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUNoQzthQUFPO0lBQ0gsUUFBQSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxFQUFFLENBQUM7UUFDaEM7UUFFQSxNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDO1FBQzFCLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHO0lBQ2IsU0FBQSxHQUFHLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDO2FBQ3BDLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxDQUFDLEdBQUcsRUFBRTtJQUNqQixTQUFBLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxJQUFJLENBQUMsS0FBSyxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQztRQUVwQyxPQUFPLEVBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQztJQUMxQjtJQUVBLFNBQVMsV0FBVyxDQUFDLEdBQVEsRUFBQTtJQUN6QixJQUFBLE1BQU0sR0FBRyxHQUFHLFFBQVEsQ0FBQyxHQUFHLENBQUM7SUFDekIsSUFBQSxPQUFPLGNBQWMsQ0FBQyxHQUFHLENBQUM7SUFDOUI7SUFFQSxTQUFTLE1BQU0sQ0FBQyxNQUF5QixFQUFFLFFBQXFELEVBQUE7SUFDNUYsSUFBQSxNQUFNLEVBQUMsS0FBSyxFQUFFLE1BQU0sRUFBQyxHQUFHLE1BQU07UUFDOUIsTUFBTSxPQUFPLEdBQUcsTUFBTSxDQUFDLFVBQVUsQ0FBQyxJQUFJLENBQUU7SUFDeEMsSUFBQSxNQUFNLFNBQVMsR0FBRyxPQUFPLENBQUMsWUFBWSxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsS0FBSyxFQUFFLE1BQU0sQ0FBQztJQUMzRCxJQUFBLE1BQU0sQ0FBQyxHQUFHLFNBQVMsQ0FBQyxJQUFJO0lBQ3hCLElBQUEsS0FBSyxJQUFJLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLE1BQU0sRUFBRSxDQUFDLEVBQUUsRUFBRTtJQUM3QixRQUFBLEtBQUssSUFBSSxDQUFDLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxFQUFFLEVBQUU7Z0JBQzVCLE1BQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQztnQkFDN0IsTUFBTSxDQUFDLEdBQUcsUUFBUSxDQUFDLENBQUMsRUFBRSxDQUFDLENBQUM7SUFDeEIsWUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxFQUFFLENBQUMsRUFBRSxFQUFFO29CQUN4QixDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLENBQUM7Z0JBQ25CO1lBQ0o7UUFDSjtRQUNBLE9BQU8sQ0FBQyxZQUFZLENBQUMsU0FBUyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUM7SUFDekM7SUFFQSxTQUFTLFNBQVMsQ0FBQyxNQUF5QixFQUFBO0lBQ3hDLElBQUEsTUFBTSxFQUFDLE1BQU0sRUFBQyxHQUFHLE1BQU07UUFDdkIsTUFBTSxDQUFDLE1BQU0sRUFBRSxDQUFDLENBQUMsRUFBRSxDQUFDLEtBQUk7SUFDcEIsUUFBQSxNQUFNLEdBQUcsR0FBRyxLQUFLLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxNQUFNLEVBQUUsQ0FBQyxFQUFFLEdBQUcsQ0FBQztZQUN2QyxNQUFNLEVBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUMsR0FBRyxRQUFRLENBQUMsRUFBQyxDQUFDLEVBQUUsR0FBRyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQyxDQUFDO0lBQ2hELFFBQUEsT0FBTyxJQUFJLGlCQUFpQixDQUFDLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsR0FBRyxDQUFDLENBQUM7SUFDaEQsSUFBQSxDQUFDLENBQUM7SUFDTjtJQUVBLFNBQVMsUUFBUSxDQUFDLEdBQVcsRUFBRSxNQUF5QixFQUFBO0lBQ3BELElBQUEsTUFBTSxFQUFDLEtBQUssRUFBRSxNQUFNLEVBQUMsR0FBRyxNQUFNO1FBQzlCLE1BQU0sQ0FBQyxNQUFNLEVBQUUsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxLQUFJO0lBQ3BCLFFBQUEsTUFBTSxHQUFHLEdBQUcsS0FBSyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsS0FBSyxHQUFHLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ3hDLFFBQUEsTUFBTSxFQUFFLEdBQUcsS0FBSyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsTUFBTSxHQUFHLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO1lBQ3hDLE1BQU0sRUFBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBQyxHQUFHLFFBQVEsQ0FBQyxFQUFDLENBQUMsRUFBRSxHQUFHLEVBQUUsQ0FBQyxFQUFFLEdBQUcsRUFBRSxDQUFDLEVBQUUsRUFBRSxFQUFDLENBQUM7SUFDbkQsUUFBQSxPQUFPLElBQUksaUJBQWlCLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxHQUFHLENBQUMsQ0FBQztJQUNoRCxJQUFBLENBQUMsQ0FBQztJQUNOO0lBRWMsU0FBVSxTQUFTLENBQUMsS0FBcUIsRUFBQTtJQUNuRCxJQUFBLE1BQU0sT0FBTyxHQUFHRyxtQkFBVSxFQUFFO1FBQzVCLE1BQU0sS0FBSyxHQUFHLE9BQU8sQ0FBQyxRQUFRLENBQUMsaUJBQWlCLENBQUM7SUFDakQsSUFBQSxLQUFLLENBQUMsbUJBQW1CLEdBQUcsS0FBSyxDQUFDLFFBQVE7SUFFMUMsSUFBQSxNQUFNLFNBQVMsR0FBRyxPQUFPLENBQUMsSUFBSSxJQUFJLE9BQU8sQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDLEtBQUs7SUFDMUQsSUFBQSxNQUFNLGVBQWUsR0FBRyxLQUFLLENBQUMsU0FBUyxHQUFHLFdBQVcsQ0FBQyxLQUFLLENBQUMsU0FBUyxDQUFDLEdBQUcsSUFBSTtJQUM3RSxJQUFBLE1BQU0sY0FBYyxHQUFHLEtBQUssQ0FBQyxLQUFLLEtBQUssU0FBUyxJQUFJLEtBQUssQ0FBQyxLQUFLLEtBQUssZUFBZTtJQUNuRixJQUFBLElBQUksU0FBYztRQUNsQixJQUFJLGNBQWMsRUFBRTtZQUNoQixNQUFNLEdBQUcsR0FBRyxtQkFBbUIsQ0FBQyxLQUFLLENBQUMsS0FBSyxDQUFFO0lBQzdDLFFBQUEsU0FBUyxHQUFHLFFBQVEsQ0FBQyxHQUFHLENBQUM7SUFDekIsUUFBQSxLQUFLLENBQUMsU0FBUyxHQUFHLFNBQVM7UUFDL0I7YUFBTztJQUNILFFBQUEsU0FBUyxHQUFHLEtBQUssQ0FBQyxTQUFVO1FBQ2hDO1FBRUEsU0FBUyxnQkFBZ0IsQ0FBQyxNQUF5QixFQUFBO0lBQy9DLFFBQUEsSUFBSSxlQUFlLENBQUMsTUFBTSxDQUFDLEVBQUU7Z0JBQ3pCO1lBQ0o7SUFDQSxRQUFBLE1BQU0sR0FBRyxHQUFHLFNBQVUsQ0FBQyxDQUFDO0lBQ3hCLFFBQUEsTUFBTSxPQUFPLEdBQUcsU0FBUyxJQUFJLFFBQVEsQ0FBQyxtQkFBbUIsQ0FBQyxTQUFTLENBQUUsQ0FBQyxDQUFDLENBQUM7WUFDeEUsSUFBSSxLQUFLLENBQUMsYUFBYSxJQUFJLEdBQUcsS0FBSyxPQUFPLEVBQUU7SUFDeEMsWUFBQSxRQUFRLENBQUMsR0FBRyxFQUFFLE1BQU0sQ0FBQztZQUN6QjtJQUNBLFFBQUEsS0FBSyxDQUFDLGFBQWEsR0FBRyxLQUFLO1FBQy9CO1FBRUEsU0FBUyxpQkFBaUIsQ0FBQyxNQUF5QixFQUFBO1lBQ2hELElBQUksS0FBSyxDQUFDLGlCQUFpQixJQUFJLGVBQWUsQ0FBQyxNQUFNLENBQUMsRUFBRTtnQkFDcEQ7WUFDSjtJQUNBLFFBQUEsS0FBSyxDQUFDLGlCQUFpQixHQUFHLElBQUk7WUFDOUIsU0FBUyxDQUFDLE1BQU0sQ0FBQztRQUNyQjtRQUVBLFNBQVMscUJBQXFCLENBQUMsV0FBNkUsRUFBQTtJQUN4RyxRQUFBLE9BQU8sa0JBQWtCLENBQUMsQ0FBQyxRQUFRLEVBQUUsY0FBYyxLQUFJO2dCQUduRCxNQUFNLElBQUksR0FBSSxjQUFjLENBQUMsYUFBNkIsQ0FBQyxxQkFBcUIsRUFBRTtnQkFFbEYsU0FBUyxhQUFhLENBQUMsQ0FBYSxFQUFBO0lBQ2hDLGdCQUFBLEtBQUssQ0FBQyxTQUFTLEdBQUcsV0FBVyxDQUFDLEVBQUMsR0FBRyxDQUFDLEVBQUUsSUFBSSxFQUFDLENBQUM7b0JBQzNDLEtBQUssQ0FBQyxjQUFjLENBQUMsV0FBVyxDQUFDLEtBQUssQ0FBQyxTQUFTLENBQUMsQ0FBQztvQkFDbEQsT0FBTyxDQUFDLE9BQU8sRUFBRTtnQkFDckI7Z0JBRUEsU0FBUyxXQUFXLENBQUMsQ0FBYSxFQUFBO29CQUM5QixNQUFNLEdBQUcsR0FBRyxXQUFXLENBQUMsRUFBQyxHQUFHLENBQUMsRUFBRSxJQUFJLEVBQUMsQ0FBQztJQUNyQyxnQkFBQSxLQUFLLENBQUMsU0FBUyxHQUFHLEdBQUc7b0JBQ3JCLEtBQUssQ0FBQyxRQUFRLENBQUMsV0FBVyxDQUFDLEdBQUcsQ0FBQyxDQUFDO2dCQUNwQztJQUVBLFlBQUEsS0FBSyxDQUFDLFNBQVMsR0FBRyxXQUFXLENBQUMsRUFBQyxHQUFHLFFBQVEsRUFBRSxJQUFJLEVBQUMsQ0FBQztnQkFDbEQsT0FBTyxDQUFDLE9BQU8sRUFBRTtnQkFFakIsT0FBTztJQUNILGdCQUFBLElBQUksRUFBRSxhQUFhO0lBQ25CLGdCQUFBLEVBQUUsRUFBRSxXQUFXO2lCQUNsQjtJQUNMLFFBQUEsQ0FBQyxDQUFDO1FBQ047SUFFQSxJQUFBLE1BQU0sZUFBZSxHQUFHLHFCQUFxQixDQUFDLENBQUMsRUFBQyxPQUFPLEVBQUUsT0FBTyxFQUFFLElBQUksRUFBQyxLQUFJO1lBQ3ZFLE1BQU0sR0FBRyxHQUFHLEtBQUssQ0FBQyxDQUFDLE9BQU8sR0FBRyxJQUFJLENBQUMsSUFBSSxJQUFJLElBQUksQ0FBQyxLQUFLLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztZQUMzRCxNQUFNLEVBQUUsR0FBRyxLQUFLLENBQUMsQ0FBQyxHQUFHLENBQUMsT0FBTyxHQUFHLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQzlELFFBQUEsT0FBTyxFQUFDLEdBQUcsU0FBUyxFQUFFLENBQUMsRUFBRSxHQUFHLEVBQUUsQ0FBQyxFQUFFLEVBQUUsRUFBQztJQUN4QyxJQUFBLENBQUMsQ0FBQztRQUVGLE1BQU0sZ0JBQWdCLEdBQUcscUJBQXFCLENBQUMsQ0FBQyxFQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUMsS0FBSTtZQUMvRCxNQUFNLEdBQUcsR0FBRyxLQUFLLENBQUMsQ0FBQyxPQUFPLEdBQUcsSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJLENBQUMsTUFBTSxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxHQUFHO1lBQ2pFLE9BQU8sRUFBQyxHQUFHLFNBQVMsRUFBRSxDQUFDLEVBQUUsR0FBRyxFQUFDO0lBQ2pDLElBQUEsQ0FBQyxDQUFDO0lBRUYsSUFBQSxNQUFNLGNBQWMsR0FBRztZQUNuQixrQkFBa0IsRUFBRSxXQUFXLENBQUMsRUFBQyxDQUFDLEVBQUUsU0FBUyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxHQUFTLENBQUMsQ0FBQztJQUNyRSxRQUFBLE1BQU0sRUFBRSxJQUFJO1lBQ1osS0FBSyxFQUFFLEdBQUcsU0FBUyxDQUFDLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFBLENBQUEsQ0FBRztTQUN2QztJQUNELElBQUEsTUFBTSxhQUFhLEdBQUc7SUFDbEIsUUFBQSxrQkFBa0IsRUFBRSxjQUFjLENBQUMsUUFBUSxDQUFDLFNBQVMsQ0FBQyxDQUFDO0lBQ3ZELFFBQUEsTUFBTSxFQUFFLENBQUEsRUFBRyxTQUFTLENBQUMsQ0FBQyxHQUFHLEdBQUcsQ0FBQSxDQUFBLENBQUc7WUFDL0IsS0FBSyxFQUFFLENBQUEsRUFBRyxDQUFDLENBQUMsR0FBRyxTQUFTLENBQUMsQ0FBQyxJQUFJLEdBQUcsQ0FBQSxDQUFBLENBQUc7U0FDdkM7SUFFRCxJQUFBLFFBQ0lILEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUMsWUFBWSxFQUFBO0lBQ3BCLFFBQUFBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFDSSxLQUFLLEVBQUMsMEJBQTBCLEVBQ2hDLFdBQVcsRUFBRSxlQUFlLEVBQzVCLFFBQVEsRUFBRSxDQUFDLEVBQWUsS0FBSTtJQUMxQixnQkFBQSxJQUFJLEtBQUssQ0FBQyxtQkFBbUIsRUFBRTt3QkFDM0IsRUFBRSxDQUFDLG1CQUFtQixDQUFDLFlBQVksRUFBRSxLQUFLLENBQUMsbUJBQW1CLENBQUM7b0JBQ25FO0lBQ0EsZ0JBQUEsRUFBRSxDQUFDLGdCQUFnQixDQUFDLFlBQVksRUFBRSxlQUFlLEVBQUUsRUFBQyxPQUFPLEVBQUUsSUFBSSxFQUFDLENBQUM7SUFDbkUsZ0JBQUEsS0FBSyxDQUFDLG1CQUFtQixHQUFHLGVBQWU7Z0JBQy9DLENBQUMsRUFBQTtJQUVELFlBQUFBLEdBQUEsQ0FBQSxRQUFBLEVBQUEsRUFBUSxLQUFLLEVBQUMsdUJBQXVCLEVBQUMsUUFBUSxFQUFFLGdCQUFnQixFQUFBLENBQUk7Z0JBQ3BFQSxHQUFBLENBQUEsTUFBQSxFQUFBLEVBQU0sS0FBSyxFQUFDLHVCQUF1QixFQUFDLEtBQUssRUFBRSxhQUFhLEdBQVMsQ0FDOUQ7SUFDUCxRQUFBQSxHQUFBLENBQUEsTUFBQSxFQUFBLEVBQ0ksS0FBSyxFQUFDLDJCQUEyQixFQUNqQyxXQUFXLEVBQUUsZ0JBQWdCLEVBQzdCLFFBQVEsRUFBRSxDQUFDLEVBQWUsS0FBSTtJQUMxQixnQkFBQSxJQUFJLEtBQUssQ0FBQyxvQkFBb0IsRUFBRTt3QkFDNUIsRUFBRSxDQUFDLG1CQUFtQixDQUFDLFlBQVksRUFBRSxLQUFLLENBQUMsb0JBQW9CLENBQUM7b0JBQ3BFO0lBQ0EsZ0JBQUEsRUFBRSxDQUFDLGdCQUFnQixDQUFDLFlBQVksRUFBRSxnQkFBZ0IsRUFBRSxFQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUMsQ0FBQztJQUNwRSxnQkFBQSxLQUFLLENBQUMsb0JBQW9CLEdBQUcsZ0JBQWdCO2dCQUNqRCxDQUFDLEVBQUE7SUFFRCxZQUFBQSxHQUFBLENBQUEsUUFBQSxFQUFBLEVBQVEsS0FBSyxFQUFDLHdCQUF3QixFQUFDLFFBQVEsRUFBRSxpQkFBaUIsRUFBQSxDQUFJO2dCQUN0RUEsR0FBQSxDQUFBLE1BQUEsRUFBQSxFQUFNLEtBQUssRUFBQyx3QkFBd0IsRUFBQyxLQUFLLEVBQUUsY0FBYyxFQUFBLENBQVMsQ0FDaEUsQ0FDSjtJQUVmOztJQ3BOQSxTQUFTLFlBQVksQ0FBQyxLQUFhLEVBQUE7SUFDL0IsSUFBQSxPQUFPLE9BQU8sQ0FBQyxtQkFBbUIsQ0FBQyxLQUFLLENBQUMsQ0FBQztJQUM5QztJQUVBLE1BQU0sa0JBQWtCLEdBQUcsSUFBSSxPQUFPLEVBQW9CO0lBRTFELFNBQVMsZ0JBQWdCLENBQUMsSUFBVSxFQUFBO1FBQ2hDLE1BQU0sS0FBSyxHQUFHLGtCQUFrQixDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUU7SUFDM0MsSUFBQSxLQUFLLEVBQUU7SUFDWDtJQUVBLFNBQVMsV0FBVyxDQUFDLEtBQXVCLEVBQUE7SUFDeEMsSUFBQSxNQUFNLE9BQU8sR0FBR0csbUJBQVUsRUFBRTtJQUM1QixJQUFBLE9BQU8sQ0FBQyxRQUFRLENBQUMsQ0FBQyxJQUFJLEtBQUssa0JBQWtCLENBQUMsR0FBRyxDQUFDLElBQUksRUFBRSxLQUFLLENBQUMsQ0FBQztJQUMvRCxJQUFBLE1BQU0sS0FBSyxHQUFxQixPQUFPLENBQUMsS0FBSztRQUU3QyxNQUFNLFlBQVksR0FBRyxZQUFZLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQztRQUU5QyxTQUFTLGNBQWMsQ0FBQyxZQUFvQixFQUFBO1lBQ3hDLEtBQUssQ0FBQyxXQUFXLENBQUMsS0FBSyxDQUFDLGVBQWUsR0FBRyxZQUFZO0lBQ3RELFFBQUEsS0FBSyxDQUFDLFdBQVcsQ0FBQyxLQUFLLEdBQUcsWUFBWTtJQUN0QyxRQUFBLEtBQUssQ0FBQyxXQUFXLENBQUMsSUFBSSxFQUFFO1FBQzVCO1FBRUEsU0FBUyxhQUFhLENBQUMsUUFBZ0IsRUFBQTtJQUNuQyxRQUFBLE1BQU0sS0FBSyxHQUFHLFFBQVEsQ0FBQyxJQUFJLEVBQUU7SUFDN0IsUUFBQSxJQUFJLFlBQVksQ0FBQyxLQUFLLENBQUMsRUFBRTtJQUNyQixZQUFBLEtBQUssQ0FBQyxRQUFRLENBQUMsS0FBSyxDQUFDO1lBQ3pCO2lCQUFPO0lBQ0gsWUFBQSxLQUFLLENBQUMsUUFBUSxDQUFDLEtBQUssQ0FBQyxLQUFLLENBQUM7WUFDL0I7UUFDSjtJQUVBLElBQUEsU0FBUyxLQUFLLEdBQUE7SUFDVixRQUFBLElBQUksS0FBSyxDQUFDLFNBQVMsRUFBRTtnQkFDakI7WUFDSjtJQUNBLFFBQUEsS0FBSyxDQUFDLFNBQVMsR0FBRyxJQUFJO1lBQ3RCLE9BQU8sQ0FBQyxPQUFPLEVBQUU7SUFDakIsUUFBQSxNQUFNLENBQUMsZ0JBQWdCLENBQUMsV0FBVyxFQUFFLFlBQVksRUFBRSxFQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUMsQ0FBQztRQUN2RTtJQUVBLElBQUEsU0FBUyxJQUFJLEdBQUE7SUFDVCxRQUFBLElBQUksQ0FBQyxLQUFLLENBQUMsU0FBUyxFQUFFO2dCQUNsQjtZQUNKO0lBQ0EsUUFBQSxNQUFNLENBQUMsbUJBQW1CLENBQUMsV0FBVyxFQUFFLFlBQVksQ0FBQztJQUNyRCxRQUFBLEtBQUssQ0FBQyxTQUFTLEdBQUcsS0FBSztZQUN2QixPQUFPLENBQUMsT0FBTyxFQUFFO1FBQ3JCO0lBRUEsSUFBQSxTQUFTLFdBQVcsR0FBQTtJQUNoQixRQUFBLElBQUksS0FBSyxDQUFDLFNBQVMsRUFBRTtJQUNqQixZQUFBLElBQUksRUFBRTtZQUNWO2lCQUFPO0lBQ0gsWUFBQSxLQUFLLEVBQUU7WUFDWDtRQUNKO1FBRUEsU0FBUyxZQUFZLENBQUMsQ0FBYSxFQUFBO1lBQy9CLElBQUksQ0FBQyxDQUFDLENBQUMsWUFBWSxFQUFFLENBQUMsSUFBSSxDQUFDLENBQUMsRUFBRSxLQUFLLEVBQUUsS0FBSyxPQUFPLENBQUMsSUFBSSxDQUFDLEVBQUU7SUFDckQsWUFBQSxJQUFJLEVBQUU7WUFDVjtRQUNKO0lBRUEsSUFBQSxNQUFNLE9BQU8sSUFDVEgsR0FBQSxDQUFDLE9BQU8sRUFBQSxFQUNKLEtBQUssRUFBQyxxQkFBcUIsRUFDM0IsUUFBUSxFQUFFLENBQUMsRUFBRSxLQUFJO0lBQ2IsWUFBQSxLQUFLLENBQUMsV0FBVyxHQUFHLEVBQXNCO0lBQzFDLFlBQUEsS0FBSyxDQUFDLFdBQVcsQ0FBQyxLQUFLLEdBQUcsWUFBWSxHQUFHLEtBQUssQ0FBQyxLQUFLLEdBQUcsRUFBRTtJQUM3RCxRQUFBLENBQUMsRUFDRCxVQUFVLEVBQUUsQ0FBQyxDQUFDLEtBQUk7SUFDZCxZQUFBLE1BQU0sS0FBSyxHQUFHLENBQUMsQ0FBQyxNQUEwQjtJQUMxQyxZQUFBLElBQUksQ0FBQyxDQUFDLEdBQUcsS0FBSyxPQUFPLEVBQUU7SUFDbkIsZ0JBQUEsTUFBTSxFQUFDLEtBQUssRUFBQyxHQUFHLEtBQUs7b0JBQ3JCLGFBQWEsQ0FBQyxLQUFLLENBQUM7SUFDcEIsZ0JBQUEsSUFBSSxFQUFFO29CQUNOLGNBQWMsQ0FBQyxLQUFLLENBQUM7Z0JBQ3pCO0lBQ0osUUFBQSxDQUFDLEVBQ0QsT0FBTyxFQUFFLEtBQUssRUFBQSxDQUNoQixDQUNMO0lBRUQsSUFBQSxNQUFNLGNBQWMsSUFDaEJBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFDSSxLQUFLLEVBQUMsdUJBQXVCLEVBQzdCLE9BQU8sRUFBRSxXQUFXLEVBQ3BCLFFBQVEsRUFBRSxDQUFDLEVBQWUsS0FBSTtJQUMxQixZQUFBLEtBQUssQ0FBQyxXQUFXLEdBQUcsRUFBRTtJQUN0QixZQUFBLEVBQUUsQ0FBQyxLQUFLLENBQUMsZUFBZSxHQUFHLFlBQVksR0FBRyxLQUFLLENBQUMsS0FBSyxHQUFHLGFBQWE7WUFDekUsQ0FBQyxFQUFBLENBQ0csQ0FDWDtRQUVELE1BQU0sV0FBVyxHQUFHLEtBQUssQ0FBQyxRQUFRLElBQzlCQSxHQUFBLENBQUEsTUFBQSxFQUFBLEVBQ0ksSUFBSSxFQUFDLFFBQVEsRUFDYixLQUFLLEVBQUMscUJBQXFCLEVBQzNCLE9BQU8sRUFBRSxNQUFLO2dCQUNWLEtBQUssQ0FBQyxPQUFPLEVBQUU7SUFDZixZQUFBLElBQUksRUFBRTtJQUNWLFFBQUEsQ0FBQyxHQUNHLElBQ1IsSUFBSTtJQUVSLElBQUEsTUFBTSxXQUFXLElBQ2JBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUMsNEJBQTRCLEVBQUE7WUFDbkMsT0FBTztZQUNQLGNBQWM7WUFDZCxXQUFXLENBQ1QsQ0FDVjtRQUVELE1BQU0sT0FBTyxHQUFHLFlBQVksSUFDeEJBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUMsd0JBQXdCLEVBQUE7WUFDaENBLEdBQUEsQ0FBQyxTQUFTLElBQ04sS0FBSyxFQUFFLEtBQUssQ0FBQyxLQUFLLEVBQ2xCLFFBQVEsRUFBRSxhQUFhLEVBQ3ZCLGNBQWMsRUFBRSxjQUFjLEVBQUEsQ0FDaEMsQ0FDQyxJQUNQLElBQUk7SUFFUixJQUFBLFFBQ0lBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUUsQ0FBQyxjQUFjLEVBQUUsS0FBSyxDQUFDLFNBQVMsSUFBSSx1QkFBdUIsRUFBRSxLQUFLLENBQUMsS0FBSyxDQUFDLEVBQUE7WUFDbEZBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUMsdUJBQXVCLEVBQUE7Z0JBQzlCLFdBQVc7Z0JBQ1gsT0FBTyxDQUNMLENBQ0o7SUFFZjtJQUVlLE1BQU0sQ0FBQyxNQUFNLENBQUMsV0FBVyxFQUFFLEVBQUMsS0FBSyxFQUFFLGdCQUFnQixFQUFDLENBQUM7O0lDMUpwRSxNQUFNLG1CQUFtQixHQUFHLE1BQU0sRUFBRTtJQUNwQyxNQUFNLFlBQVksR0FBRyxJQUFJLEdBQUcsRUFBb0I7SUFDaEQsTUFBTSxjQUFjLEdBQUcsSUFBSSxPQUFPLEVBQTJCO0lBRTdELFNBQVMsaUJBQWlCLENBQUMsR0FBUSxFQUFBO0lBQy9CLElBQUEsSUFBSSxHQUFHLElBQUksSUFBSSxFQUFFO1lBQ2IsR0FBRyxHQUFHLG1CQUFtQjtRQUM3QjtRQUVBLElBQUksQ0FBQyxZQUFZLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBQyxFQUFFO1lBQ3hCLE1BQU0sSUFBSSxHQUFHLFFBQVEsQ0FBQyxhQUFhLENBQUMsS0FBSyxDQUFDO0lBQzFDLFFBQUEsSUFBSSxDQUFDLFNBQVMsQ0FBQyxHQUFHLENBQUMsU0FBUyxDQUFDO1lBQzdCLElBQUksQ0FBQyxnQkFBZ0IsQ0FBQyxPQUFPLEVBQUUsQ0FBQyxDQUFDLEtBQUk7SUFDakMsWUFBQSxJQUFJLGNBQWMsQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxDQUFDLGFBQWEsS0FBSyxJQUFJLEVBQUU7b0JBQ3RELE1BQU0sUUFBUSxHQUFHLGNBQWMsQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFFO0lBQzFDLGdCQUFBLFFBQVEsRUFBRTtnQkFDZDtJQUNKLFFBQUEsQ0FBQyxFQUFFLEVBQUMsT0FBTyxFQUFFLElBQUksRUFBQyxDQUFDO0lBQ25CLFFBQUEsWUFBWSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDO1FBQy9CO0lBQ0EsSUFBQSxPQUFPLFlBQVksQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDO0lBQ2hDO0lBTUEsU0FBUyxPQUFPLENBQUMsS0FBbUIsRUFBQTtJQUloQyxJQUFBLE9BQU8saUJBQWlCLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQztJQUN2QztJQU9BLFNBQVMsTUFBTSxDQUFDLEtBQXlCLEVBQUUsR0FBRyxPQUF3QixFQUFBO0lBQ2xFLElBQUEsTUFBTSxPQUFPLEdBQUdHLG1CQUFVLEVBQUU7SUFFNUIsSUFBQSxPQUFPLENBQUMsUUFBUSxDQUFDLE1BQUs7WUFDbEIsTUFBTSxJQUFJLEdBQUcsaUJBQWlCLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBRTtJQUMxQyxRQUFBLElBQUksS0FBSyxDQUFDLFlBQVksRUFBRTtnQkFDcEIsY0FBYyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsS0FBSyxDQUFDLFlBQVksQ0FBQztZQUNoRDtpQkFBTztJQUNILFlBQUEsY0FBYyxDQUFDLE1BQU0sQ0FBQyxJQUFJLENBQUM7WUFDL0I7SUFDQSxRQUFBRCxRQUFNLENBQUMsSUFBSSxFQUFFLE9BQU8sQ0FBQztJQUN6QixJQUFBLENBQUMsQ0FBQztJQUVGLElBQUEsT0FBTyxDQUFDLFFBQVEsQ0FBQyxNQUFLO1lBQ2xCLE1BQU0sU0FBUyxHQUFHLGlCQUFpQixDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUU7SUFDL0MsUUFBQUEsUUFBTSxDQUFDLFNBQVMsRUFBRSxJQUFJLENBQUM7SUFDM0IsSUFBQSxDQUFDLENBQUM7SUFFRixJQUFBLE9BQU8sT0FBTyxDQUFDLEtBQUssRUFBRTtJQUMxQjtBQUVBLG9CQUFlLE1BQU0sQ0FBQyxNQUFNLENBQUMsT0FBTyxFQUFFLEVBQUMsTUFBTSxFQUFDLENBQUM7O0lDbERqQyxTQUFVLFVBQVUsQ0FBQyxLQUFzQixFQUFBO0lBQ3JELElBQUEsUUFDSUYsR0FBQSxDQUFDSSxTQUFPLENBQUMsTUFBTSxJQUFDLEdBQUcsRUFBRSxLQUFLLENBQUMsU0FBUyxFQUFFLFlBQVksRUFBRSxLQUFLLENBQUMsUUFBUSxFQUFBO1lBQzlESixHQUFBLENBQUEsS0FBQSxFQUFBLEVBQUssS0FBSyxFQUFDLGFBQWEsRUFBQTtJQUNwQixZQUFBQSxHQUFBLENBQUEsT0FBQSxFQUFBLEVBQU8sS0FBSyxFQUFDLHNCQUFzQixJQUM5QixLQUFLLENBQUMsT0FBTyxDQUNWO2dCQUNSQSxHQUFBLENBQUEsS0FBQSxFQUFBLEVBQUssS0FBSyxFQUFDLHNCQUFzQixFQUFBO29CQUM3QkEsR0FBQSxDQUFDLE1BQU0sRUFBQSxFQUFDLEtBQUssRUFBQyw0Q0FBNEMsRUFBQyxPQUFPLEVBQUUsS0FBSyxDQUFDLElBQUksRUFBQSxFQUFBLElBQUEsQ0FFckU7SUFDUixnQkFBQSxLQUFLLENBQUMsVUFBVSxHQUFHLElBQUk7SUFDcEIsb0JBQUFBLEdBQUEsQ0FBQyxNQUFNLEVBQUEsRUFBQyxLQUFLLEVBQUMsZ0RBQWdELEVBQUMsT0FBTyxFQUFFLEtBQUssQ0FBQyxRQUFRLEVBQUEsRUFBQSxRQUFBLENBRTdFLENBRVgsQ0FDSixDQUNPO0lBRXpCOztJQ2RBLFNBQVMsUUFBUSxDQUFDLEtBQW9CLEVBQUUsR0FBRyxRQUFnRCxFQUFBO0lBQ3ZGLElBQUEsTUFBTSxFQUFDLFdBQVcsRUFBQyxHQUFHLEtBQUs7UUFFM0IsU0FBUyxlQUFlLENBQUMsT0FBd0MsRUFBQTs7SUFDN0QsUUFBQSxNQUFNLEVBQUMsRUFBRSxFQUFFLEtBQUssRUFBRSxJQUFJLEVBQUUsU0FBUyxHQUFHLEVBQUUsRUFBQyxHQUFHLE9BQU8sQ0FBQyxLQUFLO0lBRXZELFFBQUEsU0FBUyxPQUFPLEdBQUE7SUFDWixZQUFBLEtBQUssQ0FBQyxXQUFXLENBQUMsRUFBRSxDQUFDO1lBQ3pCO0lBRUEsUUFBQSxPQUFPQSxHQUFBLENBQUMsTUFBTSxFQUFBLEVBQ1YsS0FBSyxFQUFFO0lBQ0gsZ0JBQUEsNEJBQTRCLEVBQUUsSUFBSTtvQkFDbEMsb0NBQW9DLEVBQUUsV0FBVyxLQUFLLEVBQUU7aUJBQzNELEVBQ0QsT0FBTyxFQUFFLENBQUEsRUFBQSxHQUFBLE9BQU8sQ0FBQyxLQUFLLENBQUMsT0FBTyxNQUFBLElBQUEsSUFBQSxFQUFBLEtBQUEsTUFBQSxHQUFBLEVBQUEsR0FBSSxPQUFPLEVBQUE7SUFFekMsWUFBQUEsR0FBQSxDQUFBLE1BQUEsRUFBQSxFQUFNLEtBQUssRUFBRTtJQUNULG9CQUFBLGtDQUFrQyxFQUFFLElBQUk7SUFDeEMsb0JBQUEsQ0FBQyxTQUFTLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQztJQUNsQyxpQkFBQSxFQUFBLEVBQ0ksSUFBSSxDQUNGO0lBQ04sWUFBQSxLQUFLLENBQ0Q7UUFDYjtJQUVBLElBQUEsUUFDSUEsR0FBQSxDQUFBLEtBQUEsRUFBQSxFQUFLLEtBQUssRUFBRSxFQUFDLG9CQUFvQixFQUFFLElBQUksRUFBRSw4QkFBOEIsRUFBRSxLQUFLLENBQUMsVUFBVSxFQUFDLEVBQUE7WUFDdEZBLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsNkJBQTZCLEVBQUEsRUFBQSxHQUNoQyxRQUFRLENBQUMsR0FBRyxDQUFDLGVBQWUsQ0FBQyxDQUMvQjtZQUNOQSxHQUFBLENBQUEsS0FBQSxFQUFBLEVBQUssS0FBSyxFQUFDLDBCQUEwQixFQUFBLEVBQUEsR0FDN0IsUUFBUSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEtBQUssS0FBSTtJQUN2QixZQUFBLE1BQU0sRUFBQyxFQUFFLEVBQUMsR0FBRyxLQUFLLENBQUMsS0FBSztJQUN4QixZQUFBLE1BQU0sSUFBSSxHQUFvQztJQUMxQyxnQkFBQSxHQUFHLEtBQUs7SUFDUixnQkFBQSxLQUFLLEVBQUU7d0JBQ0gsR0FBRyxLQUFLLENBQUMsS0FBSzt3QkFDZCxRQUFRLEVBQUUsRUFBRSxLQUFLLFdBQVc7SUFDL0IsaUJBQUE7aUJBQ0o7SUFDRCxZQUFBLE9BQU8sSUFBSTtJQUNmLFFBQUEsQ0FBQyxDQUFDLENBQ0EsQ0FDSjtJQUVkO0lBRUEsU0FBUyxHQUFHLENBQUMsS0FBZSxFQUFFLEdBQUcsUUFBeUIsRUFBQTtRQUN0RCxRQUNJQSxHQUFBLENBQUEsS0FBQSxFQUFBLEVBQ0ksS0FBSyxFQUFFO0lBQ0gsWUFBQSx5QkFBeUIsRUFBRSxJQUFJO2dCQUMvQixpQ0FBaUMsRUFBRSxLQUFLLENBQUMsUUFBUTtJQUNwRCxTQUFBLEVBQUEsRUFFQSxLQUFLLENBQUMsUUFBUSxHQUFHLFFBQVEsR0FBRyxJQUFJLENBQy9CO0lBRWQ7QUFFQSxxQkFBZSxNQUFNLENBQUMsTUFBTSxDQUFDLFFBQVEsRUFBRSxFQUFDLEdBQUcsRUFBQyxDQUFDOztJQ2pGdkMsU0FBVSxhQUFhLENBQU8sT0FBc0IsRUFBRSxJQUFZLEVBQUE7SUFDcEUsSUFBQSxNQUFNLEtBQUssR0FBRyxJQUFJLEdBQUcsRUFBUTtRQUU3QixPQUFPLENBQUMsR0FBTSxLQUFJO0lBQ2QsUUFBQSxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLEVBQUU7SUFDaEIsWUFBQSxPQUFPLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFFO1lBQzFCO0lBQ0EsUUFBQSxNQUFNLEtBQUssR0FBRyxPQUFPLENBQUMsR0FBRyxDQUFDO0lBQzFCLFFBQUEsS0FBSyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEVBQUUsS0FBSyxDQUFDO0lBQ3JCLFFBQUEsSUFBSSxLQUFLLENBQUMsSUFBSSxHQUFHLElBQUksRUFBRTtnQkFDbkIsTUFBTSxLQUFLLEdBQUcsS0FBSyxDQUFDLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUs7SUFDdkMsWUFBQSxLQUFLLENBQUMsTUFBTSxDQUFDLEtBQUssQ0FBQztZQUN2QjtJQUNBLFFBQUEsT0FBTyxLQUFLO0lBQ2hCLElBQUEsQ0FBQztJQUNMOztJQ21FTSxTQUFVLGtCQUFrQixDQUFDLENBQVMsRUFBRSxDQUFTLEVBQUE7SUFDbkQsSUFBQSxPQUFPLENBQUMsQ0FBQyxhQUFhLENBQUMsQ0FBQyxDQUFDO0lBQzdCO0lBRUE7Ozs7SUFJRztJQUNHLFNBQVUsV0FBVyxDQUFDLEdBQVcsRUFBRSxJQUFjLEVBQUE7SUFDbkQsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDLEVBQUUsRUFBRTtZQUNsQyxJQUFJLFlBQVksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQyxDQUFDLEVBQUU7SUFDNUIsWUFBQSxPQUFPLElBQUk7WUFDZjtRQUNKO0lBQ0EsSUFBQSxPQUFPLEtBQUs7SUFDaEI7SUFFQTs7OztJQUlHO0lBQ0csU0FBVSxZQUFZLENBQUMsR0FBVyxFQUFFLFdBQW1CLEVBQUE7SUFDekQsSUFBQSxJQUFJLFFBQVEsQ0FBQyxXQUFXLENBQUMsRUFBRTtJQUN2QixRQUFBLE1BQU0sTUFBTSxHQUFHLFlBQVksQ0FBQyxXQUFXLENBQUM7SUFDeEMsUUFBQSxPQUFPLE1BQU0sR0FBRyxNQUFNLENBQUMsSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEtBQUs7UUFDNUM7SUFDQSxJQUFBLE9BQU8sZUFBZSxDQUFDLEdBQUcsRUFBRSxXQUFXLENBQUM7SUFDNUM7SUFFQSxNQUFNLGNBQWMsR0FBRyxFQUFFO0lBQ3pCLE1BQU0sVUFBVSxHQUFHLGFBQWEsQ0FBQyxDQUFDLEdBQVcsS0FBSTtJQUM3QyxJQUFBLElBQUksTUFBVztJQUNmLElBQUEsSUFBSTtJQUNBLFFBQUEsTUFBTSxHQUFHLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQztRQUN6QjtRQUFFLE9BQU8sR0FBRyxFQUFFO0lBQ1YsUUFBQSxPQUFPLElBQUk7UUFDZjtRQUNBLE1BQU0sRUFBQyxRQUFRLEVBQUUsUUFBUSxFQUFFLFFBQVEsRUFBRSxJQUFJLEVBQUMsR0FBRyxNQUFNO1FBQ25ELE1BQU0sU0FBUyxHQUFHLFFBQVEsQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDLENBQUMsT0FBTyxFQUFFO0lBQy9DLElBQUEsTUFBTSxTQUFTLEdBQUcsUUFBUSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFDO1FBQzlDLElBQUksQ0FBQyxTQUFTLENBQUMsU0FBUyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUMsRUFBRTtZQUNsQyxTQUFTLENBQUMsTUFBTSxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUM3QztRQUNBLE9BQU87WUFDSCxTQUFTO1lBQ1QsU0FBUztZQUNULElBQUk7WUFDSixRQUFRO1NBQ1g7SUFDTCxDQUFDLEVBQUUsY0FBYyxDQUFDO0lBRWxCLE1BQU0sb0JBQW9CLEdBQUcsRUFBRSxHQUFHLElBQUk7SUFDdEMsTUFBTSxjQUFjLEdBQUcsYUFBYSxDQUFDLENBQUMsT0FBZSxLQUFJO1FBQ3JELElBQUksQ0FBQyxPQUFPLEVBQUU7SUFDVixRQUFBLE9BQU8sSUFBSTtRQUNmO1FBRUEsTUFBTSxVQUFVLEdBQUcsT0FBTyxDQUFDLFVBQVUsQ0FBQyxHQUFHLENBQUM7UUFDMUMsTUFBTSxRQUFRLEdBQUcsT0FBTyxDQUFDLFFBQVEsQ0FBQyxHQUFHLENBQUM7UUFDdEMsSUFBSSxVQUFVLEVBQUU7SUFDWixRQUFBLE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsQ0FBQztRQUNsQztRQUNBLElBQUksUUFBUSxFQUFFO0lBQ1YsUUFBQSxPQUFPLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7UUFDdEQ7UUFFQSxJQUFJLFFBQVEsR0FBRyxFQUFFO1FBQ2pCLE1BQU0sYUFBYSxHQUFHLE9BQU8sQ0FBQyxPQUFPLENBQUMsS0FBSyxDQUFDO0lBQzVDLElBQUEsSUFBSSxhQUFhLEdBQUcsQ0FBQyxFQUFFO1lBQ25CLFFBQVEsR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxhQUFhLEdBQUcsQ0FBQyxDQUFDO1lBQ2xELE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLGFBQWEsR0FBRyxDQUFDLENBQUM7UUFDbEQ7UUFFQSxNQUFNLFVBQVUsR0FBRyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztRQUN2QyxNQUFNLElBQUksR0FBRyxVQUFVLEdBQUcsQ0FBQyxHQUFHLE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxVQUFVLENBQUM7UUFFeEUsSUFBSSxRQUFRLEdBQUcsSUFBSTtRQUVuQixJQUFJLE1BQU0sR0FBRyxLQUFLO0lBQ2xCLElBQUEsSUFBSSxPQUFPLEdBQUcsRUFBRTtJQUNoQixJQUFBLElBQUksSUFBSSxDQUFDLFVBQVUsQ0FBQyxHQUFHLENBQUMsRUFBRTtJQUN0QixRQUFBLE9BQU8sR0FBRyxJQUFJLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztJQUMzQixRQUFBLElBQUksT0FBTyxHQUFHLENBQUMsRUFBRTtnQkFDYixNQUFNLEdBQUcsSUFBSTtZQUNqQjtRQUNKO1FBRUEsSUFBSSxJQUFJLEdBQUcsR0FBRztRQUNkLE1BQU0sU0FBUyxHQUFHLElBQUksQ0FBQyxXQUFXLENBQUMsR0FBRyxDQUFDO0lBQ3ZDLElBQUEsSUFBSSxTQUFTLElBQUksQ0FBQyxLQUFLLENBQUMsTUFBTSxJQUFJLE9BQU8sR0FBRyxTQUFTLENBQUMsRUFBRTtZQUNwRCxRQUFRLEdBQUcsSUFBSSxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsU0FBUyxDQUFDO1lBQ3ZDLElBQUksR0FBRyxJQUFJLENBQUMsU0FBUyxDQUFDLFNBQVMsR0FBRyxDQUFDLENBQUM7UUFDeEM7UUFFQSxJQUFJLE1BQU0sRUFBRTtJQUNSLFFBQUEsSUFBSTtnQkFDQSxNQUFNLE9BQU8sR0FBRyxJQUFJLEdBQUcsQ0FBQyxDQUFBLE9BQUEsRUFBVSxRQUFRLENBQUEsQ0FBRSxDQUFDO0lBQzdDLFlBQUEsUUFBUSxHQUFHLE9BQU8sQ0FBQyxRQUFRO1lBQy9CO1lBQUUsT0FBTyxHQUFHLEVBQUU7WUFDZDtRQUNKO1FBRUEsTUFBTSxTQUFTLEdBQUcsUUFBUSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsQ0FBQyxPQUFPLEVBQUU7UUFFL0MsTUFBTSxJQUFJLEdBQUcsVUFBVSxHQUFHLENBQUMsR0FBRyxFQUFFLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxVQUFVLEdBQUcsQ0FBQyxDQUFDO1FBQ3BFLE1BQU0sU0FBUyxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDO1FBQ2pDLElBQUksQ0FBQyxTQUFTLENBQUMsU0FBUyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUMsRUFBRTtZQUNsQyxTQUFTLENBQUMsTUFBTSxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUM3QztRQUVBLE9BQU87WUFDSCxTQUFTO1lBQ1QsU0FBUztZQUNULElBQUk7WUFDSixVQUFVO1lBQ1YsUUFBUTtZQUNSLFFBQVE7U0FDWDtJQUNMLENBQUMsRUFBRSxvQkFBb0IsQ0FBQztJQUV4QixTQUFTLGVBQWUsQ0FBQyxHQUFXLEVBQUUsT0FBZSxFQUFBO0lBQ2pELElBQUEsTUFBTSxDQUFDLEdBQUcsVUFBVSxDQUFDLEdBQUcsQ0FBQztJQUN6QixJQUFBLE1BQU0sQ0FBQyxHQUFHLGNBQWMsQ0FBQyxPQUFPLENBQUM7SUFFakMsSUFBQSxJQUNJLEVBQUUsQ0FBQyxJQUFJLENBQUM7Z0JBQ0osQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNO0lBQ3hDLFlBQUMsQ0FBQyxDQUFDLFVBQVUsSUFBSSxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU0sS0FBSyxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU07SUFDMUQsWUFBQyxDQUFDLENBQUMsUUFBUSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTTtJQUN4RCxZQUFDLENBQUMsQ0FBQyxJQUFJLEtBQUssR0FBRyxJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7SUFDcEMsWUFBQyxDQUFDLENBQUMsUUFBUSxJQUFJLENBQUMsQ0FBQyxRQUFRLEtBQUssQ0FBQyxDQUFDLFFBQVEsQ0FBQyxFQUM5QztJQUNFLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBRUEsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxFQUFFLEVBQUU7WUFDekMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsSUFBSSxTQUFTLEtBQUssR0FBRyxJQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUU7SUFDOUMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7UUFDSjtJQUVBLElBQUEsSUFDSSxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU0sSUFBSTtlQUNuQixDQUFDLENBQUMsU0FBUyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsS0FBSztJQUN2QixZQUNDLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHO0lBQ3ZDLGdCQUNDLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHO0lBQ3pDLG1CQUFBLENBQUMsQ0FBQyxTQUFTLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxLQUFLLEtBQUssQ0FDbEMsQ0FDSixFQUNIO0lBQ0UsUUFBQSxPQUFPLEtBQUs7UUFDaEI7UUFFQSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsRUFBRTtJQUMxQixRQUFBLE9BQU8sSUFBSTtRQUNmO0lBRUEsSUFBQSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxFQUFFO0lBQ3pDLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBRUEsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxFQUFFLEVBQUU7WUFDekMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsSUFBSSxTQUFTLEtBQUssR0FBRyxJQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUU7SUFDOUMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7UUFDSjtJQUVBLElBQUEsT0FBTyxJQUFJO0lBQ2Y7SUFFQSxTQUFTLFFBQVEsQ0FBQyxPQUFlLEVBQUE7SUFDN0IsSUFBQSxPQUFPLE9BQU8sQ0FBQyxVQUFVLENBQUMsR0FBRyxDQUFDLElBQUksT0FBTyxDQUFDLFFBQVEsQ0FBQyxHQUFHLENBQUMsSUFBSSxPQUFPLENBQUMsTUFBTSxHQUFHLENBQUM7SUFDakY7SUFFQSxNQUFNLGlCQUFpQixHQUFHLElBQUk7SUFDOUIsTUFBTSxZQUFZLEdBQUcsYUFBYSxDQUFDLENBQUMsT0FBZSxLQUFJO0lBQ25ELElBQUEsSUFBSSxPQUFPLENBQUMsVUFBVSxDQUFDLEdBQUcsQ0FBQyxFQUFFO0lBQ3pCLFFBQUEsT0FBTyxHQUFHLE9BQU8sQ0FBQyxTQUFTLENBQUMsQ0FBQyxDQUFDO1FBQ2xDO0lBQ0EsSUFBQSxJQUFJLE9BQU8sQ0FBQyxRQUFRLENBQUMsR0FBRyxDQUFDLEVBQUU7SUFDdkIsUUFBQSxPQUFPLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7UUFDdEQ7SUFDQSxJQUFBLElBQUk7SUFDQSxRQUFBLE9BQU8sSUFBSSxNQUFNLENBQUMsT0FBTyxDQUFDO1FBQzlCO1FBQUUsT0FBTyxHQUFHLEVBQUU7SUFDVixRQUFBLE9BQU8sSUFBSTtRQUNmO0lBQ0osQ0FBQyxFQUFFLGlCQUFpQixDQUFDOztJQzdRZixTQUFVLHFCQUFxQixDQUFDLEtBQWdCLEVBQUE7SUFDbEQsSUFBQSxNQUFNLE1BQU0sR0FBRyxLQUFLLENBQUMsSUFBSSxDQUFDLFFBQVEsQ0FBQyxZQUFZLENBQUMsSUFBSSxDQUNoRCxDQUFDLEVBQUMsR0FBRyxFQUFDLEtBQUssV0FBVyxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUMsU0FBUyxDQUFDLEdBQUcsRUFBRSxHQUFHLENBQUMsQ0FDeEQ7SUFDRCxJQUFBLE1BQU0sTUFBTSxHQUFHLE1BQU0sR0FBRyxJQUFJLEdBQUcsS0FBSyxDQUFDLElBQUksQ0FBQyxRQUFRLENBQUMsT0FBTyxDQUFDLElBQUksQ0FDM0QsQ0FBQyxFQUFDLElBQUksRUFBQyxLQUFLLFdBQVcsQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLFNBQVMsQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLENBQzFEO0lBQ0QsSUFBQSxJQUFJLEtBQUssR0FBRyxNQUFNO1lBQ2QsTUFBTSxDQUFDLEtBQUs7SUFDWixRQUFBLE1BQU07Z0JBQ0YsTUFBTSxDQUFDLEtBQUs7SUFDWixZQUFBLEtBQUssQ0FBQyxJQUFJLENBQUMsUUFBUSxDQUFDLEtBQUs7SUFDakMsSUFBQSxJQUFJLEtBQUssQ0FBQyxJQUFJLENBQUMsWUFBWSxFQUFFO0lBQ3pCLFFBQUEsTUFBTSxJQUFJLEdBQUcsS0FBSyxDQUFDLElBQUksQ0FBQyxZQUFZLEtBQUssTUFBTSxHQUFHLENBQUMsR0FBRyxDQUFDO0lBQ3ZELFFBQUEsS0FBSyxHQUFHLEVBQUMsR0FBRyxLQUFLLEVBQUUsSUFBSSxFQUFDO1FBQzVCO1FBRUEsU0FBUyxRQUFRLENBQUMsTUFBc0IsRUFBQTtZQUNwQyxJQUFJLE1BQU0sRUFBRTtJQUNSLFlBQUEsTUFBTSxDQUFDLEtBQUssR0FBRyxFQUFDLEdBQUcsTUFBTSxDQUFDLEtBQUssRUFBRSxHQUFHLE1BQU0sRUFBQztJQUMzQyxZQUFBLEtBQUssQ0FBQyxPQUFPLENBQUMsY0FBYyxDQUFDO0lBQ3pCLGdCQUFBLFlBQVksRUFBRSxLQUFLLENBQUMsSUFBSSxDQUFDLFFBQVEsQ0FBQyxZQUFZO0lBQ2pELGFBQUEsQ0FBQztZQUNOO2lCQUFPLElBQUksTUFBTSxFQUFFO0lBQ2YsWUFBQSxNQUFNLENBQUMsS0FBSyxHQUFHLEVBQUMsR0FBRyxNQUFNLENBQUMsS0FBSyxFQUFFLEdBQUcsTUFBTSxFQUFDO0lBQzNDLFlBQUEsS0FBSyxDQUFDLE9BQU8sQ0FBQyxjQUFjLENBQUM7SUFDekIsZ0JBQUEsT0FBTyxFQUFFLEtBQUssQ0FBQyxJQUFJLENBQUMsUUFBUSxDQUFDLE9BQU87SUFDdkMsYUFBQSxDQUFDO1lBQ047aUJBQU87SUFDSCxZQUFBLEtBQUssQ0FBQyxPQUFPLENBQUMsUUFBUSxDQUFDLE1BQU0sQ0FBQztZQUNsQztJQUNBLFFBQUEsSUFDSSxNQUFNLENBQUMsSUFBSSxJQUFJLElBQUk7Z0JBQ25CLEtBQUssQ0FBQyxJQUFJLENBQUMsUUFBUSxDQUFDLFVBQVUsQ0FBQyxRQUFRLEtBQUssUUFBUSxFQUN0RDtJQUNFLFlBQUEsS0FBSyxDQUFDLE9BQU8sQ0FBQyxjQUFjLENBQUM7SUFDekIsZ0JBQUEsVUFBVSxFQUFFLEVBQUMsR0FBRyxLQUFLLENBQUMsSUFBSSxDQUFDLFFBQVEsQ0FBQyxVQUFVLEVBQUUsR0FBRyxFQUFDLE9BQU8sRUFBRSxLQUFLLEVBQUMsRUFBQztJQUN2RSxhQUFBLENBQUM7WUFDTjtRQUNKO1FBRUEsT0FBTztZQUNILEtBQUs7SUFDTCxRQUFBLE1BQU0sRUFBRSxRQUFRO1NBQ25CO0lBQ0w7O0lDdkNNLFNBQVUsWUFBWSxDQUFDLEtBQXdCLEVBQUE7SUFDakQsSUFBQSxNQUFNLE9BQU8sR0FBR0csbUJBQVUsRUFBRTtJQUM1QixJQUFBLE1BQU0sS0FBSyxHQUFHLE9BQU8sQ0FBQyxRQUFRLENBQUM7SUFDM0IsUUFBQSxhQUFhLEVBQUUsRUFBRTtJQUNqQixRQUFBLFlBQVksRUFBRSxJQUEyQjtJQUN6QyxRQUFBLFNBQVMsRUFBRSxFQUFFO0lBQ2hCLEtBQUEsQ0FBQztJQUVGLElBQUEsSUFBSSxRQUE2QjtRQUVqQyxTQUFTLFlBQVksQ0FBQyxJQUF5QixFQUFBO1lBQzNDLFFBQVEsR0FBRyxJQUFJO0lBRWYsUUFBQSxJQUFJLENBQUMsS0FBSyxDQUFDLFNBQVMsRUFBRTtJQUNsQixZQUFBLFFBQVEsQ0FBQyxLQUFLLEdBQUcsS0FBSyxDQUFDLElBQUk7WUFDL0I7SUFFQSxRQUFBLElBQUksQ0FBQyxnQkFBZ0IsQ0FBQyxTQUFTLEVBQUUsQ0FBQyxFQUFDLEdBQUcsRUFBRSxjQUFjLEVBQUMsS0FBSTtJQUN2RCxZQUFBLElBQUksR0FBRyxLQUFLLEtBQUssRUFBRTtJQUNmLGdCQUFBLGNBQWMsRUFBRTtvQkFDaEIsTUFBTSxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sQ0FBQyxDQUFDLENBQUM7b0JBQ2I7O0lBRVgsb0JBQUEsTUFBTSxLQUFLLEdBQUcsSUFBSSxDQUFDLGNBQWM7SUFDakMsb0JBQUEsTUFBTSxHQUFHLEdBQUcsSUFBSSxDQUFDLFlBQVk7SUFDN0Isb0JBQUEsTUFBTSxNQUFNLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxTQUFTLENBQUMsQ0FBQyxFQUFFLEtBQUssQ0FBQzt3QkFDN0MsTUFBTSxLQUFLLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxTQUFTLENBQUMsR0FBRyxDQUFDO3dCQUN2QyxJQUFJLENBQUMsS0FBSyxFQUFFO3dCQUNaLElBQUksQ0FBQyxLQUFLLEdBQUcsQ0FBQSxFQUFHLE1BQU0sR0FBRyxNQUFNLENBQUEsRUFBRyxLQUFLLENBQUEsQ0FBRTtJQUN6QyxvQkFBQSxNQUFNLFNBQVMsR0FBRyxLQUFLLEdBQUcsTUFBTSxDQUFDLE1BQU07SUFDdkMsb0JBQUEsSUFBSSxDQUFDLGlCQUFpQixDQUFDLFNBQVMsRUFBRSxTQUFTLENBQUM7b0JBQ2hEO2dCQUdKO0lBQ0osUUFBQSxDQUFDLENBQUM7UUFDTjtJQUVBLElBQUEsZUFBZSxLQUFLLEdBQUE7SUFDaEIsUUFBQSxNQUFNLElBQUksR0FBRyxRQUFRLENBQUMsS0FBSztJQUMzQixRQUFBLElBQUk7SUFDQSxZQUFBLE1BQU0sS0FBSyxDQUFDLEtBQU0sQ0FBQyxJQUFJLENBQUM7SUFDeEIsWUFBQSxLQUFLLENBQUMsU0FBUyxHQUFHLEVBQUU7WUFDeEI7WUFBRSxPQUFPLEdBQUcsRUFBRTtJQUNWLFlBQUEsS0FBSyxDQUFDLFNBQVMsR0FBRyxNQUFNLENBQUMsR0FBRyxDQUFDO1lBQ2pDO1lBQ0EsT0FBTyxDQUFDLE9BQU8sRUFBRTtRQUNyQjtJQUVBLElBQUEsU0FBUyxVQUFVLENBQUMsT0FBZSxFQUFFLE1BQWtCLEVBQUE7SUFDbkQsUUFBQSxLQUFLLENBQUMsYUFBYSxHQUFHLE9BQU87SUFDN0IsUUFBQSxLQUFLLENBQUMsWUFBWSxHQUFHLE1BQU07WUFDM0IsT0FBTyxDQUFDLE9BQU8sRUFBRTtRQUNyQjtJQUVBLElBQUEsU0FBUyxLQUFLLEdBQUE7SUFDVixRQUFBLEtBQUssQ0FBQyxhQUFhLEdBQUcsRUFBRTtJQUN4QixRQUFBLEtBQUssQ0FBQyxZQUFZLEdBQUcsSUFBSTtJQUN6QixRQUFBLEtBQUssQ0FBQyxTQUFTLEdBQUcsRUFBRTtZQUNwQixLQUFLLENBQUMsS0FBTSxFQUFFO1lBQ2QsT0FBTyxDQUFDLE9BQU8sRUFBRTtRQUNyQjtJQUVBLElBQUEsU0FBUyxlQUFlLEdBQUE7SUFDcEIsUUFBQSxVQUFVLENBQ04scUZBQXFGLEVBQ3JGLEtBQUssQ0FDUjtRQUNMO0lBRUEsSUFBQSxTQUFTLGdCQUFnQixHQUFBO0lBQ3JCLFFBQUEsVUFBVSxDQUNOLDBDQUEwQyxFQUMxQyxLQUFLLENBQUMsTUFBTyxDQUNoQjtRQUNMO0lBRUEsSUFBQSxTQUFTLFVBQVUsR0FBQTtJQUNmLFFBQUEsS0FBSyxDQUFDLGFBQWEsR0FBRyxFQUFFO0lBQ3hCLFFBQUEsS0FBSyxDQUFDLFlBQVksR0FBRyxJQUFJO1lBQ3pCLE9BQU8sQ0FBQyxPQUFPLEVBQUU7UUFDckI7SUFFQSxJQUFBLE1BQU0sTUFBTSxHQUFHLEtBQUssQ0FBQyxhQUFhLElBQUksS0FBSyxDQUFDLFlBQVksSUFDcERILEdBQUEsQ0FBQyxVQUFVLElBQ1AsT0FBTyxFQUFFLEtBQUssQ0FBQyxhQUFhLEVBQzVCLElBQUksRUFBRSxLQUFLLENBQUMsWUFBWSxFQUN4QixRQUFRLEVBQUUsVUFBVSxFQUFBLENBQ3RCLElBQ0YsSUFBSTtJQUVSLElBQUEsUUFDSUEsR0FBQSxDQUFBLEtBQUEsRUFBQSxFQUFLLEtBQUssRUFBQyxlQUFlLEVBQUE7SUFDckIsUUFBQSxLQUFLLENBQUMsTUFBTSxHQUFHQSxZQUFJLEtBQUssRUFBQyxXQUFXLEVBQUEsRUFBRSxLQUFLLENBQUMsTUFBTSxDQUFNLEdBQUcsSUFBSTtZQUNoRUEsR0FBQSxDQUFBLFVBQUEsRUFBQSxFQUNJLEtBQUssRUFBQyxRQUFRLEVBQ2QsUUFBUSxFQUFFLFlBQVksRUFDdEIsVUFBVSxFQUFDLE9BQU8sRUFDbEIsV0FBVyxFQUFDLEtBQUssRUFDakIsWUFBWSxFQUFDLEtBQUssRUFDbEIsY0FBYyxFQUFDLEtBQUssRUFBQSxDQUN0QjtJQUNGLFFBQUFBLEdBQUEsQ0FBQSxPQUFBLEVBQUEsRUFBTyxLQUFLLEVBQUMsWUFBWSxJQUFFLEtBQUssQ0FBQyxTQUFTLENBQVM7WUFDbkRBLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsU0FBUyxFQUFBO0lBQ2YsWUFBQSxLQUFLLENBQUMsTUFBTSxHQUFHQSxHQUFBLENBQUMsTUFBTSxFQUFBLEVBQUMsT0FBTyxFQUFFLGdCQUFnQixFQUFBLEVBQUEsUUFBQSxDQUFpQixHQUFHLElBQUk7SUFDeEUsWUFBQSxLQUFLLENBQUMsS0FBSyxHQUFHQSxHQUFBLENBQUMsTUFBTSxFQUFBLEVBQUMsT0FBTyxFQUFFLGVBQWUsRUFBQSxFQUFBLGVBQUEsQ0FBd0IsR0FBRyxJQUFJO0lBQzdFLFlBQUEsS0FBSyxDQUFDLEtBQUssR0FBR0EsSUFBQyxNQUFNLEVBQUEsRUFBQyxPQUFPLEVBQUUsS0FBSyxFQUFBLEVBQUEsT0FBQSxDQUFnQixHQUFHLElBQUksQ0FDMUQ7WUFDTkEsR0FBQSxDQUFBLEdBQUEsRUFBQSxFQUFHLEtBQUssRUFBQyxhQUFhLEVBQUEsRUFBQSxvRUFBQSxDQUVsQjtZQUNILE1BQU0sQ0FDTDtJQUVkOztJQ2hJQSxNQUFNLGdCQUFnQixHQUFHLG1CQUFtQjtJQUV0QyxTQUFVLGlCQUFpQixDQUFDLE9BQWUsRUFBQTtRQUM3QyxPQUFPLE9BQU8sQ0FBQyxPQUFPLENBQUMsZ0JBQWdCLEVBQUUsRUFBRSxDQUFDO0lBQ2hEOztJQ29CTSxTQUFVLFFBQVEsQ0FBQyxPQUFlLEVBQUE7SUFDcEMsSUFBQSxPQUFPLEdBQUcsaUJBQWlCLENBQUMsT0FBTyxDQUFDO0lBQ3BDLElBQUEsT0FBTyxHQUFHLE9BQU8sQ0FBQyxJQUFJLEVBQUU7UUFDeEIsSUFBSSxDQUFDLE9BQU8sRUFBRTtJQUNWLFFBQUEsT0FBTyxFQUFFO1FBQ2I7UUFFQSxNQUFNLEtBQUssR0FBYyxFQUFFOztJQUczQixJQUFBLE1BQU0sYUFBYSxHQUFHLHVCQUF1QixDQUFDLE9BQU8sQ0FBQztJQUN0RCxJQUFBLE1BQU0sYUFBYSxHQUFHLHFCQUFxQixDQUFDLE9BQU8sRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLGFBQWEsQ0FBQztRQUU3RSxJQUFJLFNBQVMsR0FBRyxDQUFDO0lBQ2pCLElBQUEsYUFBYSxDQUFDLE9BQU8sQ0FBQyxDQUFDLFFBQVEsS0FBSTtJQUMvQixRQUFBLE1BQU0sR0FBRyxHQUFHLE9BQU8sQ0FBQyxTQUFTLENBQUMsU0FBUyxFQUFFLFFBQVEsQ0FBQyxLQUFLLENBQUMsQ0FBQyxJQUFJLEVBQUU7SUFDL0QsUUFBQSxNQUFNLE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLFFBQVEsQ0FBQyxLQUFLLEdBQUcsQ0FBQyxFQUFFLFFBQVEsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0lBRXZFLFFBQUEsSUFBSSxHQUFHLENBQUMsVUFBVSxDQUFDLEdBQUcsQ0FBQyxFQUFFO2dCQUNyQixNQUFNLFlBQVksR0FBRyxHQUFHLENBQUMsTUFBTSxDQUFDLFFBQVEsQ0FBQztJQUN6QyxZQUFBLE1BQU0sSUFBSSxHQUFpQjtJQUN2QixnQkFBQSxJQUFJLEVBQUUsWUFBWSxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsWUFBWSxDQUFDO0lBQzdELGdCQUFBLEtBQUssRUFBRSxZQUFZLEdBQUcsQ0FBQyxHQUFHLEVBQUUsR0FBRyxHQUFHLENBQUMsU0FBUyxDQUFDLFlBQVksQ0FBQyxDQUFDLElBQUksRUFBRTtJQUNqRSxnQkFBQSxLQUFLLEVBQUUsUUFBUSxDQUFDLE9BQU8sQ0FBQztpQkFDM0I7SUFDRCxZQUFBLEtBQUssQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDO1lBQ3BCO2lCQUFPO0lBQ0gsWUFBQSxNQUFNLElBQUksR0FBb0I7SUFDMUIsZ0JBQUEsU0FBUyxFQUFFLGNBQWMsQ0FBQyxHQUFHLENBQUM7SUFDOUIsZ0JBQUEsWUFBWSxFQUFFLGlCQUFpQixDQUFDLE9BQU8sQ0FBQztpQkFDM0M7SUFDRCxZQUFBLEtBQUssQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDO1lBQ3BCO0lBRUEsUUFBQSxTQUFTLEdBQUcsUUFBUSxDQUFDLEdBQUc7SUFDNUIsSUFBQSxDQUFDLENBQUM7SUFFRixJQUFBLE9BQU8sS0FBSztJQUNoQjtJQUVBLFNBQVMscUJBQXFCLENBQzFCLEtBQWEsRUFDYixTQUFpQixFQUNqQixVQUFrQixFQUNsQixhQUFBLEdBQTZCLEVBQUUsRUFBQTtRQUUvQixNQUFNLE1BQU0sR0FBZ0IsRUFBRTtRQUM5QixJQUFJLENBQUMsR0FBRyxDQUFDO0lBQ1QsSUFBQSxJQUFJLEtBQXVCO0lBQzNCLElBQUEsUUFBUSxLQUFLLEdBQUcsaUJBQWlCLENBQUMsS0FBSyxFQUFFLENBQUMsRUFBRSxTQUFTLEVBQUUsVUFBVSxFQUFFLGFBQWEsQ0FBQyxHQUFHO0lBQ2hGLFFBQUEsTUFBTSxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUM7SUFDbEIsUUFBQSxDQUFDLEdBQUcsS0FBSyxDQUFDLEdBQUc7UUFDakI7SUFDQSxJQUFBLE9BQU8sTUFBTTtJQUNqQjtJQUVBLFNBQVMsdUJBQXVCLENBQUMsT0FBZSxFQUFBO0lBQzVDLElBQUEsTUFBTSxvQkFBb0IsR0FBRyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxPQUFPLENBQUMsR0FBRyxDQUFDO1FBQ3hFLE1BQU0sVUFBVSxHQUFHLG9CQUFvQixHQUFHLEdBQUcsR0FBRyxHQUFHO1FBQ25ELE1BQU0sV0FBVyxHQUFHLG9CQUFvQixHQUFHLEdBQUcsR0FBRyxHQUFHO1FBQ3BELE1BQU0sYUFBYSxHQUFnQixxQkFBcUIsQ0FBQyxPQUFPLEVBQUUsVUFBVSxFQUFFLFVBQVUsQ0FBQztJQUN6RixJQUFBLGFBQWEsQ0FBQyxJQUFJLENBQUMsR0FBRyxxQkFBcUIsQ0FBQyxPQUFPLEVBQUUsV0FBVyxFQUFFLFdBQVcsRUFBRSxhQUFhLENBQUMsQ0FBQztJQUM5RixJQUFBLGFBQWEsQ0FBQyxJQUFJLENBQUMsR0FBRyxxQkFBcUIsQ0FBQyxPQUFPLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxhQUFhLENBQUMsQ0FBQztJQUM5RSxJQUFBLGFBQWEsQ0FBQyxJQUFJLENBQUMsR0FBRyxxQkFBcUIsQ0FBQyxPQUFPLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxhQUFhLENBQUMsQ0FBQztJQUM5RSxJQUFBLE9BQU8sYUFBYTtJQUN4QjtJQUVBLFNBQVMsY0FBYyxDQUFDLFlBQW9CLEVBQUE7SUFDeEMsSUFBQSxNQUFNLGFBQWEsR0FBRyx1QkFBdUIsQ0FBQyxZQUFZLENBQUM7UUFDM0QsT0FBTyxjQUFjLENBQUMsWUFBWSxFQUFFLEdBQUcsRUFBRSxhQUFhLENBQUM7SUFDM0Q7SUFFQSxTQUFTLGlCQUFpQixDQUFDLG1CQUEyQixFQUFBO1FBQ2xELE1BQU0sWUFBWSxHQUF3QixFQUFFO0lBQzVDLElBQUEsTUFBTSxhQUFhLEdBQUcsdUJBQXVCLENBQUMsbUJBQW1CLENBQUM7SUFDbEUsSUFBQSxjQUFjLENBQUMsbUJBQW1CLEVBQUUsR0FBRyxFQUFFLGFBQWEsQ0FBQyxDQUFDLE9BQU8sQ0FBQyxDQUFDLElBQUksS0FBSTtZQUNyRSxNQUFNLFVBQVUsR0FBRyxJQUFJLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztJQUNwQyxRQUFBLElBQUksVUFBVSxHQUFHLENBQUMsRUFBRTtnQkFDaEIsTUFBTSxjQUFjLEdBQUcsSUFBSSxDQUFDLE9BQU8sQ0FBQyxZQUFZLENBQUM7Z0JBQ2pELFlBQVksQ0FBQyxJQUFJLENBQUM7b0JBQ2QsUUFBUSxFQUFFLElBQUksQ0FBQyxTQUFTLENBQUMsQ0FBQyxFQUFFLFVBQVUsQ0FBQyxDQUFDLElBQUksRUFBRTtvQkFDOUMsS0FBSyxFQUFFLElBQUksQ0FBQyxTQUFTLENBQUMsVUFBVSxHQUFHLENBQUMsRUFBRSxjQUFjLEdBQUcsQ0FBQyxHQUFHLGNBQWMsR0FBRyxJQUFJLENBQUMsTUFBTSxDQUFDLENBQUMsSUFBSSxFQUFFO29CQUMvRixTQUFTLEVBQUUsY0FBYyxHQUFHLENBQUM7SUFDaEMsYUFBQSxDQUFDO1lBQ047SUFDSixJQUFBLENBQUMsQ0FBQztJQUNGLElBQUEsT0FBTyxZQUFZO0lBQ3ZCO0lBRU0sU0FBVSxpQkFBaUIsQ0FBQyxJQUFvQyxFQUFBO1FBQ2xFLE9BQU8sV0FBVyxJQUFJLElBQUk7SUFDOUI7O0lDaEhNLFNBQVUsU0FBUyxDQUFDLE9BQWUsRUFBQTtJQUNyQyxJQUFBLE1BQU0sTUFBTSxHQUFHLFFBQVEsQ0FBQyxPQUFPLENBQUM7SUFDaEMsSUFBQSxPQUFPLGVBQWUsQ0FBQyxNQUFNLENBQUM7SUFDbEM7SUFFTSxTQUFVLGVBQWUsQ0FBQyxNQUFpQixFQUFBO1FBQzdDLE1BQU0sS0FBSyxHQUFhLEVBQUU7UUFDMUIsTUFBTSxHQUFHLEdBQUcsTUFBTTtJQUVsQixJQUFBLFNBQVMsVUFBVSxDQUFDLElBQW9DLEVBQUUsTUFBYyxFQUFBO0lBQ3BFLFFBQUEsSUFBSSxpQkFBaUIsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUN6QixZQUFBLGVBQWUsQ0FBQyxJQUF1QixFQUFFLE1BQU0sQ0FBQztZQUNwRDtpQkFBTztJQUNILFlBQUEsWUFBWSxDQUFDLElBQUksRUFBRSxNQUFNLENBQUM7WUFDOUI7UUFDSjtRQUVBLFNBQVMsWUFBWSxDQUFDLEVBQUMsSUFBSSxFQUFFLEtBQUssRUFBRSxLQUFLLEVBQWUsRUFBRSxNQUFjLEVBQUE7WUFDcEUsS0FBSyxDQUFDLElBQUksQ0FBQyxDQUFBLEVBQUcsTUFBTSxDQUFBLEVBQUcsSUFBSSxDQUFBLENBQUEsRUFBSSxLQUFLLENBQUEsRUFBQSxDQUFJLENBQUM7SUFDekMsUUFBQSxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsS0FBSyxLQUFLLFVBQVUsQ0FBQyxLQUFLLEVBQUUsR0FBRyxNQUFNLENBQUEsRUFBRyxHQUFHLENBQUEsQ0FBRSxDQUFDLENBQUM7SUFDOUQsUUFBQSxLQUFLLENBQUMsSUFBSSxDQUFDLEdBQUcsTUFBTSxDQUFBLENBQUEsQ0FBRyxDQUFDO1FBQzVCO1FBRUEsU0FBUyxlQUFlLENBQUMsRUFBQyxTQUFTLEVBQUUsWUFBWSxFQUFrQixFQUFFLE1BQWMsRUFBQTtJQUMvRSxRQUFBLE1BQU0saUJBQWlCLEdBQUcsU0FBUyxDQUFDLE1BQU0sR0FBRyxDQUFDO1lBQzlDLFNBQVMsQ0FBQyxPQUFPLENBQUMsQ0FBQyxRQUFRLEVBQUUsQ0FBQyxLQUFJO2dCQUM5QixLQUFLLENBQUMsSUFBSSxDQUFDLENBQUEsRUFBRyxNQUFNLENBQUEsRUFBRyxRQUFRLEdBQUcsQ0FBQyxHQUFHLGlCQUFpQixHQUFHLEdBQUcsR0FBRyxJQUFJLENBQUEsQ0FBRSxDQUFDO0lBQzNFLFFBQUEsQ0FBQyxDQUFDO0lBQ0YsUUFBQSxNQUFNLE1BQU0sR0FBRyxnQkFBZ0IsQ0FBQyxZQUFZLENBQUM7SUFDN0MsUUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLENBQUMsRUFBQyxRQUFRLEVBQUUsS0FBSyxFQUFFLFNBQVMsRUFBQyxLQUFJO2dCQUM1QyxLQUFLLENBQUMsSUFBSSxDQUFDLENBQUEsRUFBRyxNQUFNLENBQUEsRUFBRyxHQUFHLENBQUEsRUFBRyxRQUFRLENBQUEsRUFBQSxFQUFLLEtBQUssR0FBRyxTQUFTLEdBQUcsYUFBYSxHQUFHLEVBQUUsQ0FBQSxDQUFBLENBQUcsQ0FBQztJQUN4RixRQUFBLENBQUMsQ0FBQztJQUNGLFFBQUEsS0FBSyxDQUFDLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQSxDQUFBLENBQUcsQ0FBQztRQUM1QjtRQUVBLGVBQWUsQ0FBQyxNQUFNLENBQUM7SUFDdkIsSUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBSSxLQUFLLFVBQVUsQ0FBQyxJQUFJLEVBQUUsRUFBRSxDQUFDLENBQUM7SUFDOUMsSUFBQSxPQUFPLEtBQUssQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDO0lBQzNCO0lBRUEsU0FBUyxnQkFBZ0IsQ0FBQyxZQUFpQyxFQUFBO1FBQ3ZELE1BQU0sV0FBVyxHQUFHLFVBQVU7SUFDOUIsSUFBQSxPQUFPLENBQUMsR0FBRyxZQUFZLENBQUMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxLQUFJOztJQUNuQyxRQUFBLE1BQU0sS0FBSyxHQUFHLENBQUMsQ0FBQyxRQUFRO0lBQ3hCLFFBQUEsTUFBTSxLQUFLLEdBQUcsQ0FBQyxDQUFDLFFBQVE7SUFDeEIsUUFBQSxNQUFNLE9BQU8sR0FBRyxDQUFBLEVBQUEsR0FBQSxDQUFBLEVBQUEsR0FBQSxLQUFLLENBQUMsS0FBSyxDQUFDLFdBQVcsQ0FBQyxNQUFBLElBQUEsSUFBQSxFQUFBLEtBQUEsTUFBQSxHQUFBLE1BQUEsR0FBQSxFQUFBLENBQUcsQ0FBQyxDQUFDLE1BQUEsSUFBQSxJQUFBLEVBQUEsS0FBQSxNQUFBLEdBQUEsRUFBQSxHQUFJLEVBQUU7SUFDbkQsUUFBQSxNQUFNLE9BQU8sR0FBRyxDQUFBLEVBQUEsR0FBQSxDQUFBLEVBQUEsR0FBQSxLQUFLLENBQUMsS0FBSyxDQUFDLFdBQVcsQ0FBQyxNQUFBLElBQUEsSUFBQSxFQUFBLEtBQUEsTUFBQSxHQUFBLE1BQUEsR0FBQSxFQUFBLENBQUcsQ0FBQyxDQUFDLE1BQUEsSUFBQSxJQUFBLEVBQUEsS0FBQSxNQUFBLEdBQUEsRUFBQSxHQUFJLEVBQUU7SUFDbkQsUUFBQSxNQUFNLEtBQUssR0FBRyxPQUFPLEdBQUcsS0FBSyxDQUFDLE9BQU8sQ0FBQyxXQUFXLEVBQUUsRUFBRSxDQUFDLEdBQUcsS0FBSztJQUM5RCxRQUFBLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxLQUFLLENBQUMsT0FBTyxDQUFDLFdBQVcsRUFBRSxFQUFFLENBQUMsR0FBRyxLQUFLO0lBQzlELFFBQUEsSUFBSSxLQUFLLEtBQUssS0FBSyxFQUFFO0lBQ2pCLFlBQUEsT0FBTyxPQUFPLENBQUMsYUFBYSxDQUFDLE9BQU8sQ0FBQztZQUN6QztJQUNBLFFBQUEsT0FBTyxLQUFLLENBQUMsYUFBYSxDQUFDLEtBQUssQ0FBQztJQUNyQyxJQUFBLENBQUMsQ0FBQztJQUNOO0lBRUEsU0FBUyxlQUFlLENBQUMsS0FBNEMsRUFBQTtJQUNqRSxJQUFBLEtBQUssSUFBSSxDQUFDLEdBQUcsS0FBSyxDQUFDLE1BQU0sR0FBRyxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLEVBQUUsRUFBRTtJQUN4QyxRQUFBLE1BQU0sSUFBSSxHQUFHLEtBQUssQ0FBQyxDQUFDLENBQUM7SUFDckIsUUFBQSxJQUFJLGlCQUFpQixDQUFDLElBQUksQ0FBQyxFQUFFO2dCQUN6QixJQUFJLElBQUksQ0FBQyxZQUFZLENBQUMsTUFBTSxLQUFLLENBQUMsRUFBRTtJQUNoQyxnQkFBQSxLQUFLLENBQUMsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDLENBQUM7Z0JBQ3RCO1lBQ0o7aUJBQU87SUFDSCxZQUFBLGVBQWUsQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDO2dCQUMzQixJQUFJLElBQUksQ0FBQyxLQUFLLENBQUMsTUFBTSxLQUFLLENBQUMsRUFBRTtJQUN6QixnQkFBQSxLQUFLLENBQUMsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDLENBQUM7Z0JBQ3RCO1lBQ0o7UUFDSjtJQUNKOztJQ3pFQSxTQUFTLFdBQVcsQ0FBSSxLQUFpQyxFQUFBO0lBQ3JELElBQUEsT0FBUSxLQUFzQixDQUFDLE1BQU0sSUFBSSxJQUFJO0lBQ2pEO0lBRUE7SUFDQTtJQUNNLFNBQVUsT0FBTyxDQUFJLEtBQTBDLEVBQUUsUUFBMkIsRUFBQTtJQUM5RixJQUFBLElBQUksV0FBVyxDQUFDLEtBQUssQ0FBQyxFQUFFO0lBQ3BCLFFBQUEsS0FBSyxJQUFJLENBQUMsR0FBRyxDQUFDLEVBQUUsR0FBRyxHQUFHLEtBQUssQ0FBQyxNQUFNLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEVBQUUsRUFBRTtJQUM5QyxZQUFBLFFBQVEsQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFDLENBQUM7WUFDdEI7UUFDSjthQUFPO0lBQ0gsUUFBQSxLQUFLLE1BQU0sSUFBSSxJQUFJLEtBQUssRUFBRTtnQkFDdEIsUUFBUSxDQUFDLElBQUksQ0FBQztZQUNsQjtRQUNKO0lBQ0o7SUFFQTtJQUNBO0lBQ00sU0FBVSxJQUFJLENBQUksS0FBVSxFQUFFLFFBQW9DLEVBQUE7SUFDcEUsSUFBQSxPQUFPLENBQUMsUUFBUSxFQUFFLENBQUMsQ0FBQyxLQUFLLEtBQUssQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLENBQUM7SUFDM0M7O0lDUk0sU0FBVSxzQkFBc0IsQ0FBQyxLQUFnQixFQUFFLE9BQWdDLEVBQUE7UUFDckYsTUFBTSxLQUFLLEdBQWEsRUFBRTtRQUUxQixLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsR0FBRyxFQUFFLENBQUMsS0FBSTtJQUNyQixRQUFBLElBQUksQ0FBQyxLQUFLLEVBQUUsR0FBRyxDQUFDLEdBQUcsQ0FBQztZQUNwQixPQUFPLENBQUMsS0FBSyxDQUFDLE9BQU8sQ0FBQyxDQUFDLElBQUksS0FBSTtnQkFDM0IsTUFBTSxPQUFPLEdBQUcsT0FBTyxDQUFDLGtCQUFrQixDQUFDLElBQUksQ0FBQztJQUNoRCxZQUFBLE1BQU0sS0FBSyxHQUFHLEdBQUcsQ0FBQyxJQUFJLENBQUM7Z0JBQ3ZCLElBQUksT0FBTyxDQUFDLGdCQUFnQixDQUFDLElBQUksRUFBRSxLQUFLLENBQUMsRUFBRTtvQkFDdkM7Z0JBQ0o7SUFDQSxZQUFBLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDO0lBQ2QsWUFBQSxLQUFLLENBQUMsSUFBSSxDQUFDLE9BQU8sQ0FBQztnQkFDbkIsTUFBTSxjQUFjLEdBQUcsT0FBTyxDQUFDLGVBQWUsQ0FBQyxJQUFJLEVBQUUsS0FBSyxDQUFDO2dCQUMzRCxJQUFJLGNBQWMsRUFBRTtJQUNoQixnQkFBQSxLQUFLLENBQUMsSUFBSSxDQUFDLGNBQWMsQ0FBQztnQkFDOUI7SUFDSixRQUFBLENBQUMsQ0FBQztZQUNGLElBQUksQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLEdBQUcsQ0FBQyxFQUFFO0lBQ3RCLFlBQUEsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUM7Z0JBQ2QsS0FBSyxDQUFDLElBQUksQ0FBQyxHQUFHLENBQUMsTUFBTSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQzFCLFlBQUEsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUM7WUFDbEI7SUFDSixJQUFBLENBQUMsQ0FBQztJQUVGLElBQUEsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUM7SUFDZCxJQUFBLE9BQU8sS0FBSyxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUM7SUFDM0I7O0lDSU0sU0FBVSxxQkFBcUIsQ0FBc0IsSUFBWSxFQUFFLE9BQW1DLEVBQUE7UUFDeEcsTUFBTSxLQUFLLEdBQVEsRUFBRTtJQUVyQixJQUFBLE1BQU0sTUFBTSxHQUFHLElBQUksQ0FBQyxPQUFPLENBQUMsS0FBSyxFQUFFLEVBQUUsQ0FBQyxDQUFDLEtBQUssQ0FBQyxpQkFBaUIsQ0FBQztJQUMvRCxJQUFBLE1BQU0sQ0FBQyxPQUFPLENBQUMsQ0FBQyxLQUFLLEtBQUk7WUFDckIsTUFBTSxLQUFLLEdBQUcsS0FBSyxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUM7WUFDL0IsTUFBTSxjQUFjLEdBQWEsRUFBRTtZQUNuQyxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsS0FBSTtJQUNwQixZQUFBLElBQUksRUFBRSxDQUFDLEtBQUssQ0FBQyx5QkFBeUIsQ0FBQyxFQUFFO0lBQ3JDLGdCQUFBLGNBQWMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDO2dCQUMxQjtJQUNKLFFBQUEsQ0FBQyxDQUFDO0lBRUYsUUFBQSxJQUFJLGNBQWMsQ0FBQyxNQUFNLEtBQUssQ0FBQyxFQUFFO2dCQUM3QjtZQUNKO0lBRUEsUUFBQSxNQUFNLE9BQU8sR0FBRztJQUNaLFlBQUEsR0FBRyxFQUFFLFVBQVUsQ0FBQyxLQUFLLENBQUMsS0FBSyxDQUFDLENBQUMsRUFBRSxjQUFjLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQXNCO2FBQ2hGO1lBRU4sY0FBYyxDQUFDLE9BQU8sQ0FBQyxDQUFDLFlBQVksRUFBRSxDQUFDLEtBQUk7Z0JBQ3ZDLE1BQU0sT0FBTyxHQUFHLEtBQUssQ0FBQyxZQUFZLENBQUMsQ0FBQyxJQUFJLEVBQUU7SUFDMUMsWUFBQSxNQUFNLFNBQVMsR0FBRyxLQUFLLENBQUMsS0FBSyxDQUFDLFlBQVksR0FBRyxDQUFDLEVBQUUsQ0FBQyxLQUFLLGNBQWMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLEdBQUcsY0FBYyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUM7Z0JBQ2xJLE1BQU0sSUFBSSxHQUFHLE9BQU8sQ0FBQyxrQkFBa0IsQ0FBQyxPQUFPLENBQUM7Z0JBQ2hELElBQUksQ0FBQyxJQUFJLEVBQUU7b0JBQ1A7Z0JBQ0o7Z0JBQ0EsTUFBTSxLQUFLLEdBQUcsT0FBTyxDQUFDLGlCQUFpQixDQUFDLE9BQU8sRUFBRSxTQUFTLENBQUM7SUFDM0QsWUFBQSxPQUFPLENBQUMsSUFBSSxDQUFDLEdBQUcsS0FBSztJQUN6QixRQUFBLENBQUMsQ0FBQztJQUVGLFFBQUEsS0FBSyxDQUFDLElBQUksQ0FBQyxPQUFPLENBQUM7SUFDdkIsSUFBQSxDQUFDLENBQUM7SUFFRixJQUFBLE9BQU8sS0FBSztJQUNoQjs7SUNyRUEsTUFBTSx5QkFBeUIsR0FBNkM7SUFDeEUsSUFBQSxRQUFRLEVBQUUsUUFBUTtJQUNsQixJQUFBLEtBQUssRUFBRSxLQUFLO0lBQ1osSUFBQSxxQkFBcUIsRUFBRSxtQkFBbUI7SUFDMUMsSUFBQSx1QkFBdUIsRUFBRSxxQkFBcUI7S0FDakQ7SUFFSyxTQUFVLHNCQUFzQixDQUFDLElBQVksRUFBQTtRQUMvQyxPQUFPLHFCQUFxQixDQUFrQixJQUFJLEVBQUU7SUFDaEQsUUFBQSxRQUFRLEVBQUUsTUFBTSxDQUFDLElBQUksQ0FBQyx5QkFBeUIsQ0FBQztZQUNoRCxrQkFBa0IsRUFBRSxDQUFDLE9BQU8sS0FBSyx5QkFBeUIsQ0FBQyxPQUFPLENBQUM7SUFDbkUsUUFBQSxpQkFBaUIsRUFBRSxDQUFDLE9BQU8sRUFBRSxLQUFLLEtBQUk7SUFDbEMsWUFBQSxJQUFJLE9BQU8sS0FBSyxLQUFLLEVBQUU7SUFDbkIsZ0JBQUEsT0FBTyxLQUFLLENBQUMsSUFBSSxFQUFFO2dCQUN2QjtJQUNBLFlBQUEsT0FBTyxVQUFVLENBQUMsS0FBSyxDQUFDO1lBQzVCLENBQUM7SUFDSixLQUFBLENBQUM7SUFDTjtJQUVNLFNBQVUsdUJBQXVCLENBQUMsaUJBQW9DLEVBQUE7SUFDeEUsSUFBQSxNQUFNLEtBQUssR0FBRyxpQkFBaUIsQ0FBQyxLQUFLLEVBQUUsQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxLQUFLLGtCQUFrQixDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDO1FBRTlGLE9BQU8sc0JBQXNCLENBQUMsS0FBSyxFQUFFO0lBQ2pDLFFBQUEsS0FBSyxFQUFFLE1BQU0sQ0FBQyxNQUFNLENBQUMseUJBQXlCLENBQUM7SUFDL0MsUUFBQSxrQkFBa0IsRUFBRSxDQUFDLElBQUksS0FBSyxNQUFNLENBQUMsT0FBTyxDQUFDLHlCQUF5QixDQUFDLENBQUMsSUFBSSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsS0FBSyxDQUFDLEtBQUssSUFBSSxDQUFFLENBQUMsQ0FBQyxDQUFDO0lBQ3ZHLFFBQUEsZUFBZSxFQUFFLENBQUMsSUFBSSxFQUFFLEtBQUssS0FBSTtJQUM3QixZQUFBLElBQUksSUFBSSxLQUFLLEtBQUssRUFBRTtJQUNoQixnQkFBQSxPQUFPLFNBQVMsQ0FBQyxLQUFlLENBQUM7Z0JBQ3JDO0lBQ0EsWUFBQSxPQUFPLFdBQVcsQ0FBQyxLQUFpQixDQUFDLENBQUMsSUFBSSxFQUFFO1lBQ2hELENBQUM7SUFDRCxRQUFBLGdCQUFnQixFQUFFLENBQUMsSUFBSSxFQUFFLEtBQUssS0FBSTtJQUM5QixZQUFBLElBQUksSUFBSSxLQUFLLEtBQUssRUFBRTtvQkFDaEIsT0FBTyxDQUFDLEtBQUs7Z0JBQ2pCO0lBQ0EsWUFBQSxPQUFPLEVBQUUsS0FBSyxDQUFDLE9BQU8sQ0FBQyxLQUFLLENBQUMsSUFBSSxLQUFLLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQztZQUN0RCxDQUFDO0lBQ0osS0FBQSxDQUFDO0lBQ047O0lDekNNLFNBQVUsb0JBQW9CLENBQUMsS0FBb0IsRUFBQTtJQUNyRCxJQUFBLE1BQU0sT0FBTyxHQUFHRyxtQkFBVSxFQUFFO0lBQzVCLElBQUEsTUFBTSxLQUFLLEdBQUcsT0FBTyxDQUFDLFFBQVEsQ0FBQztJQUMzQixRQUFBLFNBQVMsRUFBRSxFQUFFO0lBQ2IsUUFBQSxLQUFLLEVBQUUsRUFBdUI7SUFDOUIsUUFBQSxXQUFXLEVBQUUsQ0FBQztJQUNkLFFBQUEsTUFBTSxFQUFFLEVBQUU7SUFDVixRQUFBLFVBQVUsRUFBRSxJQUFnQztJQUMvQyxLQUFBLENBQUM7SUFFRixJQUFBLE1BQU0sU0FBUyxHQUFHLEtBQUssQ0FBQyxRQUFRLENBQUMsZ0JBQWdCO1FBQ2pELE1BQU0sY0FBYyxHQUFHLEtBQUssQ0FBQyxXQUFXLEtBQUssU0FBUyxDQUFDLE1BQU07UUFDN0QsSUFBSSxjQUFjLEVBQUU7SUFDaEIsUUFBQSxLQUFLLENBQUMsS0FBSyxHQUFHLHNCQUFzQixDQUFDLFNBQVMsQ0FBQztJQUMvQyxRQUFBLEtBQUssQ0FBQyxXQUFXLEdBQUcsU0FBUyxDQUFDLE1BQU07UUFDeEM7SUFFQSxJQUFBLElBQUksS0FBSyxDQUFDLFVBQVUsSUFBSSxDQUFDLEtBQUssQ0FBQyxLQUFLLENBQUMsUUFBUSxDQUFDLEtBQUssQ0FBQyxVQUFVLENBQUMsRUFBRTtJQUM3RCxRQUFBLE1BQU0sRUFBRSxHQUFHLEtBQUssQ0FBQyxVQUFVLENBQUMsR0FBRztZQUMvQixNQUFNLFVBQVUsR0FBRyxLQUFLLENBQUMsS0FBSyxDQUFDLElBQUksQ0FBQyxDQUFDLENBQUMsS0FBSTtJQUN0QyxZQUFBLE1BQU0sRUFBRSxHQUFHLENBQUMsQ0FBQyxHQUFHO2dCQUNoQixPQUFPLEVBQUUsQ0FBQyxNQUFNLEtBQUssRUFBRSxDQUFDLE1BQU0sSUFBSSxFQUFFLENBQUMsS0FBSyxDQUFDLENBQUMsQ0FBQyxFQUFFLENBQUMsS0FBSyxDQUFDLEtBQUssRUFBRSxDQUFDLENBQUMsQ0FBQyxDQUFDO0lBQ3JFLFFBQUEsQ0FBQyxDQUFDO1lBQ0YsSUFBSSxVQUFVLEVBQUU7SUFDWixZQUFBLEtBQUssQ0FBQyxVQUFVLEdBQUcsVUFBVTtZQUNqQztpQkFBTztJQUNILFlBQUEsS0FBSyxDQUFDLFVBQVUsR0FBRyxJQUFJO1lBQzNCO1FBQ0o7UUFFQSxTQUFTLGFBQWEsQ0FBQyxDQUFRLEVBQUE7SUFDM0IsUUFBQSxNQUFNLE9BQU8sR0FBRyxDQUFDLENBQUMsTUFBMEI7SUFDNUMsUUFBQSxLQUFLLENBQUMsTUFBTSxHQUFHLE9BQU8sQ0FBQyxLQUFLO0lBQzVCLFFBQUEsS0FBSyxDQUFDLFVBQVUsR0FBRyxJQUFJO1lBQ3ZCLE9BQU8sQ0FBQyxPQUFPLEVBQUU7UUFDckI7UUFFQSxlQUFlLEtBQUssQ0FBQyxJQUFZLEVBQUE7WUFDN0IsTUFBTSxDQUFDLE1BQU0sQ0FBQyxHQUFHLHNCQUFzQixDQUFDLElBQUksQ0FBQztJQUM3QyxRQUFBLE1BQU0sS0FBSyxHQUFHLEtBQUssQ0FBQyxLQUFLLENBQUMsT0FBTyxDQUFDLEtBQUssQ0FBQyxVQUFXLENBQUM7SUFDcEQsUUFBQSxLQUFLLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQyxHQUFHLE1BQU07SUFDM0IsUUFBQSxLQUFLLENBQUMsVUFBVSxHQUFHLE1BQU07WUFDekIsTUFBTSxNQUFNLEdBQUcsdUJBQXVCLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQztZQUNuRCxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMseUJBQXlCLENBQUMsTUFBTSxDQUFDO1FBQ3pEO0lBRUEsSUFBQSxTQUFTLFNBQVMsR0FBQTtJQUNkLFFBQUEsTUFBTSxTQUFTLEdBQUcsS0FBSyxDQUFDLE1BQU07WUFDOUIsSUFBSSxDQUFDLFNBQVMsRUFBRTtnQkFDVixPQUFPLENBQUMsSUFBZ0IsQ0FBQyxhQUFhLENBQUMsWUFBWSxDQUFzQixDQUFDLEtBQUssRUFBRTtnQkFDbkY7WUFDSjtJQUNBLFFBQUEsTUFBTSxNQUFNLEdBQW9CO2dCQUM1QixHQUFHLEVBQUUsQ0FBQyxTQUFTLENBQUM7SUFDaEIsWUFBQSxNQUFNLEVBQUUsRUFBRTtJQUNWLFlBQUEsR0FBRyxFQUFFLEVBQUU7SUFDUCxZQUFBLG1CQUFtQixFQUFFLEVBQUU7SUFDdkIsWUFBQSxpQkFBaUIsRUFBRSxFQUFFO0lBQ3JCLFlBQUEsdUJBQXVCLEVBQUUsS0FBSztJQUM5QixZQUFBLGlDQUFpQyxFQUFFLEtBQUs7YUFDM0M7SUFDRCxRQUFBLEtBQUssQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQztJQUN4QixRQUFBLEtBQUssQ0FBQyxVQUFVLEdBQUcsTUFBTTtZQUN6QixNQUFNLE1BQU0sR0FBRyx1QkFBdUIsQ0FBQyxLQUFLLENBQUMsS0FBSyxDQUFDO0lBQ25ELFFBQUEsS0FBSyxDQUFDLE9BQU8sQ0FBQyx5QkFBeUIsQ0FBQyxNQUFNLENBQUM7UUFDbkQ7UUFFQSxNQUFNLE9BQU8sR0FBRyxLQUFLLENBQUMsVUFBVSxHQUFHLHVCQUF1QixDQUFDLENBQUMsS0FBSyxDQUFDLFVBQVUsQ0FBQyxDQUFDLEdBQUcsRUFBRTtRQUNuRixNQUFNLGFBQWEsR0FBRyxLQUFLLENBQUMsTUFBTSxHQUFHLEtBQUssQ0FBQyxLQUFLLENBQUMsTUFBTSxDQUFDLENBQUMsRUFBQyxHQUFHLEVBQUMsS0FBSyxHQUFHLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxRQUFRLENBQUMsS0FBSyxDQUFDLE1BQU0sQ0FBQyxDQUFDLENBQUMsR0FBRyxLQUFLLENBQUMsS0FBSztJQUUzSCxJQUFBLFFBQ0lILEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsa0JBQWtCLEVBQUE7WUFDekJBLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsa0NBQWtDLEVBQUE7SUFDekMsWUFBQUEsR0FBQSxDQUFDLE9BQU8sRUFBQSxFQUFDLEtBQUssRUFBQywwQ0FBMEMsRUFBQyxJQUFJLEVBQUMsTUFBTSxFQUFDLE9BQU8sRUFBRSxhQUFhLEVBQUUsV0FBVyxFQUFDLGVBQWUsR0FBRyxDQUMxSDtZQUNOQSxHQUFBLENBQUEsTUFBQSxFQUFBLEVBQU0sS0FBSyxFQUFDLHdCQUF3QixFQUFBLEVBQy9CLGFBQWEsQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHLEtBQUk7Z0JBQ3ZCLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLEdBQUcsQ0FBQztnQkFDOUIsT0FBT0EsR0FBQSxDQUFBLElBQUEsRUFBQSxJQUFBO29CQUNIQSxHQUFBLENBQUMsTUFBTSxFQUFBLEVBQ0gsS0FBSyxFQUFFO0lBQ0gsd0JBQUEsdUJBQXVCLEVBQUUsSUFBSTtJQUM3Qix3QkFBQSwrQkFBK0IsRUFBRSxHQUFHLEtBQUssS0FBSyxDQUFDLFVBQVU7eUJBQzVELEVBQ0QsT0FBTyxFQUFFLE1BQUs7SUFDVix3QkFBQSxLQUFLLENBQUMsVUFBVSxHQUFHLEdBQUcsS0FBSyxLQUFLLENBQUMsVUFBVSxHQUFHLElBQUksR0FBRyxHQUFHOzRCQUN4RCxPQUFPLENBQUMsT0FBTyxFQUFFO0lBQ3JCLG9CQUFBLENBQUMsRUFBQSxFQUVBLElBQUksQ0FDQSxDQUNSO0lBQ1QsUUFBQSxDQUFDLENBQUMsQ0FDQztZQUNOLEtBQUssQ0FBQyxVQUFVLElBQ2JBLEdBQUEsQ0FBQyxZQUFZLEVBQUEsRUFDVCxJQUFJLEVBQUUsT0FBTyxFQUNiLEtBQUssRUFBRSxLQUFLLEVBQ1osS0FBSyxFQUFFLE1BQUs7SUFDUixnQkFBQSxLQUFLLENBQUMsT0FBTyxDQUFDLHlCQUF5QixFQUFFO0lBQzdDLFlBQUEsQ0FBQyxFQUNELE1BQU0sRUFBRSxZQUFXO0lBQ2YsZ0JBQUEsTUFBTSxLQUFLLEdBQUcsS0FBSyxDQUFDLEtBQUssQ0FBQyxPQUFPLENBQUMsS0FBSyxDQUFDLFVBQVcsQ0FBQztvQkFDcEQsS0FBSyxDQUFDLEtBQUssQ0FBQyxNQUFNLENBQUMsS0FBSyxFQUFFLENBQUMsQ0FBQztJQUM1QixnQkFBQSxLQUFLLENBQUMsVUFBVSxHQUFHLElBQUk7b0JBQ3ZCLE1BQU0sTUFBTSxHQUFHLHVCQUF1QixDQUFDLEtBQUssQ0FBQyxLQUFLLENBQUM7b0JBQ25ELE1BQU0sS0FBSyxDQUFDLE9BQU8sQ0FBQyx5QkFBeUIsQ0FBQyxNQUFNLENBQUM7Z0JBQ3pELENBQUMsRUFBQSxDQUNILEtBRUZBLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsMkJBQTJCLEVBQUE7Z0JBQ2xDQSxHQUFBLENBQUMsTUFBTSxJQUFDLE9BQU8sRUFBRSxTQUFTLEVBQUUsS0FBSyxFQUFDLG1DQUFtQyxFQUFBLEVBQUEsZ0JBQUEsQ0FFNUQ7Z0JBQ1RBLEdBQUEsQ0FBQSxHQUFBLEVBQUEsRUFBRyxLQUFLLEVBQUMsd0NBQXdDLEVBQUE7O29CQUMvQkEsR0FBQSxDQUFBLFFBQUEsRUFBQSxJQUFBLEVBQUEsY0FBQSxDQUE2Qjs7b0JBQVlBLEdBQUEsQ0FBQSxRQUFBLEVBQUEsSUFBQSxFQUFBLGFBQUEsQ0FBNEI7b0JBQUFBLEdBQUEsQ0FBQSxJQUFBLEVBQUEsSUFBQSxDQUFNOztJQUF3QixnQkFBQUEsR0FBQSxDQUFBLFFBQUEsRUFBQSxJQUFBLEVBQUEsUUFBQSxDQUF1QixDQUN4SSxDQUNGLENBQ1QsQ0FDQztJQUVkOztJQzFITSxTQUFVLGlCQUFpQixDQUFDLEtBQW9CLEVBQUE7SUFDbEQsSUFBQSxNQUFNLE9BQU8sR0FBR0csbUJBQVUsRUFBRTtJQUM1QixJQUFBLE1BQU0sS0FBSyxHQUFHLE9BQU8sQ0FBQyxRQUFRLENBQUMsRUFBQyxXQUFXLEVBQUUsYUFBYSxFQUFDLENBQUM7UUFFNUQsU0FBUyxXQUFXLENBQUMsS0FBYSxFQUFBO0lBQzlCLFFBQUEsS0FBSyxDQUFDLFdBQVcsR0FBRyxLQUFLO1lBQ3pCLE9BQU8sQ0FBQyxPQUFPLEVBQUU7UUFDckI7SUFFQSxJQUFBLFFBQ0lILEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMscUJBQXFCLEVBQUE7SUFDNUIsUUFBQUEsR0FBQSxDQUFDSyxVQUFRLEVBQUEsRUFBQyxVQUFVLEVBQUEsSUFBQSxFQUFDLFdBQVcsRUFBRSxLQUFLLENBQUMsV0FBVyxFQUFFLFdBQVcsRUFBRSxXQUFXLEVBQUE7Z0JBQ3pFTCxHQUFBLENBQUNLLFVBQVEsQ0FBQyxHQUFHLEVBQUEsRUFBQyxFQUFFLEVBQUMsYUFBYSxFQUFDLEtBQUssRUFBQyxhQUFhLEVBQUE7SUFDOUMsZ0JBQUFMLEdBQUEsQ0FBQyxZQUFZLEVBQUEsRUFDVCxJQUFJLEVBQUUsS0FBSyxDQUFDLFFBQVEsQ0FBQyxnQkFBZ0IsRUFDckMsS0FBSyxFQUFFLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxPQUFPLENBQUMseUJBQXlCLENBQUMsSUFBSSxDQUFDLEVBQzlELEtBQUssRUFBRSxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMseUJBQXlCLEVBQUUsR0FDeEQsQ0FDUztnQkFDZkEsR0FBQSxDQUFDSyxVQUFRLENBQUMsR0FBRyxFQUFBLEVBQUMsRUFBRSxFQUFDLGlCQUFpQixFQUFDLEtBQUssRUFBQyxpQkFBaUIsRUFBQTtvQkFDdERMLEdBQUEsQ0FBQyxvQkFBb0IsT0FBSyxLQUFLLEVBQUEsQ0FBSSxDQUN4QixDQUNSLENBQ1Q7SUFFZDs7SUNuQmMsU0FBVSxJQUFJLENBQUMsS0FBb0IsRUFBQTtRQUM3QyxNQUFNLEVBQUMsSUFBSSxFQUFFLE9BQU8sRUFBRSxRQUFRLEVBQUMsR0FBRyxLQUFLO0lBQ3ZDLElBQUEsTUFBTSxPQUFPLEdBQUdHLG1CQUFVLEVBQUU7SUFDNUIsSUFBQSxNQUFNLEVBQUMsS0FBSyxFQUFDLEdBQUcscUJBQXFCLENBQUMsRUFBQyxJQUFJLEVBQUUsT0FBTyxFQUFDLENBQUM7SUFDdEQsSUFBQSxNQUFNLFlBQVksR0FBVztJQUN6QixRQUFBLENBQUMsV0FBVyxDQUFDLFlBQVksR0FBRyxnQkFBZ0I7SUFDNUMsUUFBQSxDQUFDLFdBQVcsQ0FBQyxXQUFXLEdBQUcsZUFBZTtJQUMxQyxRQUFBLENBQUMsV0FBVyxDQUFDLFNBQVMsR0FBRyxlQUFlO0lBQ3hDLFFBQUEsQ0FBQyxXQUFXLENBQUMsU0FBUyxHQUFHLGVBQWU7SUFDM0MsS0FBQSxDQUFDLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDZixJQUFBLE1BQU0sS0FBSyxHQUFHLE9BQU8sQ0FBQyxRQUFRLENBQUMsRUFBQyxTQUFTLEVBQUUsRUFBRSxFQUFFLFdBQVcsRUFBRSxZQUFZLEVBQUMsQ0FBQztRQUUxRSxTQUFTLFdBQVcsQ0FBQyxLQUFhLEVBQUE7SUFDOUIsUUFBQSxLQUFLLENBQUMsV0FBVyxHQUFHLEtBQUs7WUFDekIsT0FBTyxDQUFDLE9BQU8sRUFBRTtRQUNyQjtJQUVBLElBQUEsTUFBTSxpQkFBaUIsR0FBRyxJQUFJLENBQUMsUUFBUSxDQUFDLGdCQUFnQixHQUFHLHNCQUFzQixHQUFHLHlCQUF5QjtJQUM3RyxJQUFnQyxJQUFJLENBQUMsUUFBUSxDQUFDLG1CQUFtQixHQUFHLHNCQUFzQixHQUFHO0lBRTdGLElBQUEsU0FBUyxZQUFZLEdBQUE7SUFDakIsUUFBQSxPQUFPLENBQUMsY0FBYyxDQUFDLEVBQUMsZ0JBQWdCLEVBQUUsQ0FBQyxJQUFJLENBQUMsUUFBUSxDQUFDLGdCQUFnQixFQUFFLG1CQUFtQixFQUFFLEtBQUssRUFBQyxDQUFDO1FBQzNHO0lBTUEsSUFBQSxRQUNJSCxHQUFBLENBQUEsTUFBQSxFQUFBLElBQUE7SUFDSSxRQUFBQSxHQUFBLENBQUEsUUFBQSxFQUFBLElBQUE7Z0JBQ0lBLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxFQUFFLEVBQUMsTUFBTSxFQUFDLEdBQUcsRUFBQyxzQ0FBc0MsRUFBQyxHQUFHLEVBQUMsUUFBUSxFQUFBLENBQUc7SUFDekUsWUFBQUEsR0FBQSxDQUFBLElBQUEsRUFBQSxFQUFJLEVBQUUsRUFBQyxPQUFPLEVBQUEsRUFBQSxpQkFBQSxDQUFxQixDQUM5QjtZQUNUQSxHQUFBLENBQUNLLFVBQVEsRUFBQSxFQUFDLFdBQVcsRUFBRSxLQUFLLENBQUMsV0FBVyxFQUFFLFdBQVcsRUFBRSxXQUFXLEVBQUE7Z0JBQzlETCxHQUFBLENBQUNLLFVBQVEsQ0FBQyxHQUFHLEVBQUEsRUFBQyxFQUFFLEVBQUMsZ0JBQWdCLEVBQUMsS0FBSyxFQUFDLHNCQUFzQixFQUFBO0lBQzFELGdCQUFBTCxHQUFBLENBQUMsaUJBQWlCLEVBQUEsRUFBQSxHQUFLLEtBQUssRUFBQSxDQUFJLENBQ3JCO2dCQUNmQSxHQUFBLENBQUNLLFVBQVEsQ0FBQyxHQUFHLEVBQUEsRUFBQyxFQUFFLEVBQUMsZUFBZSxFQUFDLEtBQUssRUFBQyxxQkFBcUIsRUFBQTtJQUN4RCxnQkFBQUwsR0FBQSxDQUFDLFlBQVksRUFBQSxFQUNULE1BQU0sRUFBQyxxQkFBcUIsRUFDNUIsSUFBSSxFQUFFLFFBQVEsQ0FBQyxnQkFBZ0IsRUFDL0IsS0FBSyxFQUFFLENBQUMsSUFBSSxLQUFLLE9BQU8sQ0FBQyxvQkFBb0IsQ0FBQyxJQUFJLENBQUMsRUFDbkQsS0FBSyxFQUFFLE1BQU0sT0FBTyxDQUFDLG9CQUFvQixFQUFFLEdBQzdDLENBQ1M7Z0JBQ2ZBLEdBQUEsQ0FBQ0ssVUFBUSxDQUFDLEdBQUcsRUFBQSxFQUFDLEVBQUUsRUFBQyxlQUFlLEVBQUMsS0FBSyxFQUFDLHNCQUFzQixFQUFBO0lBQ3pELGdCQUFBTCxHQUFBLENBQUMsWUFBWSxFQUFBLEVBQ1QsTUFBTSxFQUFDLHNCQUFzQixFQUM3QixJQUFJLEVBQUUsUUFBUSxDQUFDLGVBQWUsRUFDOUIsS0FBSyxFQUFFLENBQUMsSUFBSSxLQUFLLE9BQU8sQ0FBQyxzQkFBc0IsQ0FBQyxJQUFJLENBQUMsRUFDckQsS0FBSyxFQUFFLE1BQU0sT0FBTyxDQUFDLHNCQUFzQixFQUFFLEdBQy9DLENBQ1M7Z0JBQ2ZBLEdBQUEsQ0FBQ0ssVUFBUSxDQUFDLEdBQUcsRUFBQSxFQUFDLEVBQUUsRUFBQyxVQUFVLEVBQUMsS0FBSyxFQUFDLFVBQVUsRUFBQTtvQkFDeENMLEdBQUEsQ0FBQSxLQUFBLEVBQUEsRUFBSyxLQUFLLEVBQUMsU0FBUyxFQUFBO0lBQ2Ysb0JBQUEsUUFBUSxLQUFLLEtBQTJDLENBQUMsR0FBRyxJQUFJLEdBQUdBLEdBQUEsQ0FBQyxNQUFNLEVBQUEsRUFBQyxLQUFLLEVBQUMsdUJBQXVCLEVBQUMsT0FBTyxFQUFFLFlBQVksRUFBQSxFQUFHLGlCQUFpQixDQUFVO3dCQUN6QyxJQUFJLENBQ3RILENBQ0ssQ0FDUjtJQUNYLFFBQUFBLEdBQUEsQ0FBQ0ksU0FBTyxFQUFBLElBQUEsQ0FBRyxDQUNSO0lBRWY7O0lDckVBLFNBQVMsVUFBVSxDQUFDLElBQW1CLEVBQUUsWUFBMEIsRUFBRSxPQUFrQixFQUFBO1FBQ25GLElBQUksQ0FBQyxRQUFRLENBQUMsSUFBSSxFQUFFSixHQUFBLENBQUMsSUFBSSxJQUFDLElBQUksRUFBRSxJQUFJLEVBQUUsUUFBUSxFQUFFLFlBQVksRUFBRSxPQUFPLEVBQUUsT0FBTyxFQUFBLENBQUksQ0FBQztJQUN2RjtJQUVBLGVBQWUsS0FBSyxHQUFBO0lBQ2hCLElBQUEsTUFBTSxTQUFTLEdBQUcsSUFBSSxTQUFTLEVBQUU7SUFDakMsSUFBQSxNQUFNLENBQUMsZ0JBQWdCLENBQUMsUUFBUSxFQUFFLE1BQU0sU0FBUyxDQUFDLFVBQVUsRUFBRSxFQUFFLEVBQUMsT0FBTyxFQUFFLElBQUksRUFBQyxDQUFDO1FBRWhGLElBQUksQ0FBQyxJQUFJLEVBQUUsWUFBWSxDQUFDLEdBQUcsTUFBTSxPQUFPLENBQUMsR0FBRyxDQUFDO1lBQ3pDLFNBQVMsQ0FBQyxPQUFPLEVBQUU7WUFDbkIsU0FBUyxDQUFDLGVBQWUsRUFBRTtJQUM5QixLQUFBLENBQUM7SUFDRixJQUFBLFVBQVUsQ0FBQyxJQUFJLEVBQUUsWUFBWSxFQUFFLFNBQVMsQ0FBQztJQUN6QyxJQUFBLFNBQVMsQ0FBQyxrQkFBa0IsQ0FBQyxPQUFPLEtBQUssS0FBSTtZQUN6QyxJQUFJLEdBQUcsS0FBSztJQUNaLFFBQUEsWUFBWSxHQUFHLE1BQU0sU0FBUyxDQUFDLGVBQWUsRUFBRTtJQUNoRCxRQUFBLFVBQVUsQ0FBQyxJQUFJLEVBQUUsWUFBWSxFQUFFLFNBQVMsQ0FBQztJQUM3QyxJQUFBLENBQUMsQ0FBQztJQUNOO0lBRUEsS0FBSyxFQUFFOzs7Ozs7IiwieF9nb29nbGVfaWdub3JlTGlzdCI6WzAsMV19
