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
        var _a;
        return (m$1("svg", { viewBox: "-8 -8 16 16", class: props.class },
            m$1("g", { stroke: (_a = props.color) !== null && _a !== void 0 ? _a : 'currentColor', "stroke-width": "2" },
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
            var _a, _b, _c, _d;
            if (store.checking) {
                return;
            }
            const email = (_b = (_a = store.emailTextElement) === null || _a === void 0 ? void 0 : _a.value.trim()) !== null && _b !== void 0 ? _b : '';
            const key = (_d = (_c = store.keyTextElement) === null || _c === void 0 ? void 0 : _c.value.trim()) !== null && _d !== void 0 ? _d : '';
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
                            var _a;
                            if (e.key === 'Enter') {
                                (_a = store.keyTextElement) === null || _a === void 0 ? void 0 : _a.focus();
                            }
                        } })),
                m$1(ControlGroup$1.Description, null, "Email")),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "activation__key-control" },
                    m$1(TextBox, { class: "activation__key-control__text", placeholder: "XXXX-XXXX-XXXX-XXXX", onchange: (e) => e.target.value, oncreate: (node) => {
                            store.keyTextElement = node;
                        }, onkeypress: (e) => {
                            var _a;
                            if (e.key === 'Enter') {
                                (_a = store.keyTextElement) === null || _a === void 0 ? void 0 : _a.blur();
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
                {
                    props.actions.changeSettings({ enableContextMenus: true });
                    return;
                }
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
            enabled: false,
            mode: AutomationMode.NONE,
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
                            changeAutomationMode(isSystemAutomation ? AutomationMode.NONE : AutomationMode.SYSTEM);
                        } }, getLocalMessage('system_dark_mode'))),
                m$1(ControlGroup$1.Description, null,
                    getLocalMessage('system_dark_mode_description'),
                    null )),
            m$1(ControlGroup$1, null,
                m$1(ControlGroup$1.Control, { class: "automation__behavior" },
                    m$1(DropDown, { onChange: (selected) => changeAutomationBehavior(selected), selected: props.data.settings.automation.behavior, options: [
                            { id: 'OnOff', content: 'Toggle on/off' },
                            { id: 'Scheme', content: 'Toggle dark/light' },
                        ] })),
                m$1(ControlGroup$1.Description, null, "Automation behavior")));
    }

    function ChangeBrowserTheme(props) {
        function onBrowserThemeChange(checked) {
            props.actions.changeSettings({ changeBrowserTheme: checked });
        }
        return (m$1(CheckButton, { checked: props.data.settings.changeBrowserTheme, label: "Change browser theme", description: props.data.settings.changeBrowserTheme ?
                'Custom browser theme is active' :
                'Default browser theme is active', onChange: onBrowserThemeChange }));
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

    function GeneralTab(props) {
        return m$1("div", { class: "settings-tab" },
            m$1(EnabledByDefault, { ...props }),
            m$1(DetectDarkTheme, { ...props }),
            null ,
            m$1(ChangeBrowserTheme, { ...props }) );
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

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy91dGlscy50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9idXR0b24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NoZWNrYm94L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb250cm9sLWdyb3VwL2NvbnRyb2wtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NoZWNrLWJ1dHRvbi9jaGVjay1idXR0b24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgtZXZhbC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9tZWRpYS1xdWVyeS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90ZXh0LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2NvbG9yLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHRib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2hzYi1waWNrZXIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbG9yLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvZHJvcGRvd24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL292ZXJsYXkvaW5kZXgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvbWVzc2FnZS1ib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL25hdi1idXR0b24vaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3Jlc2V0LWJ1dHRvbi9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdmlydHVhbC1zY3JvbGwvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3Nob3J0Y3V0L2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90aW1lLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RpbWUtcmFuZ2UtcGlja2VyL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9sb2NhbGVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2FkdmFuY2VkLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2RlbGV0ZS1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9oZWxwLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL2tleS1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9rZXlib2FyZC1pY29uLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9pY29ucy9saXN0LWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL3NldHRpbmdzLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2ljb25zL3dhdGNoLWljb24udHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvYWJvdXQvdmVyc2lvbi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hYm91dC9hYm91dC10YWIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvYWN0aXZhdGlvbi9hY3RpdmF0aW9uLXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9jb250ZXh0LW1lbnVzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2RldnRvb2xzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2VuYWJsZS1mb3ItcHJvdGVjdGVkLXBhZ2VzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2V4cG9ydC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZ2VuZXJhdG9ycy90aGVtZS1lbmdpbmVzLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2F1dG9tYXRpb24udHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvZGVmYXVsdHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvdmFsaWRhdGlvbi50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2ltcG9ydC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9yZXNldC1zZXR0aW5ncy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9zeW5jLWNvbmZpZy50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hZHZhbmNlZC9zeW5jLXNldHRpbmdzLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2FkdmFuY2VkL2FkdmFuY2VkLXRhYi50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9hdXRvbWF0aW9uL2F1dG9tYXRpb24tdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2dlbmVyYWwvY2hhbmdlLWJyb3dzZXItdGhlbWUudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvZ2VuZXJhbC9kZXRlY3QtZGFyay10aGVtZS50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9nZW5lcmFsL2VuYWJsZWQtYnktZGVmYXVsdC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9nZW5lcmFsL2dlbmVyYWwtdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2hvdGtleXMvaG90a2V5cy10YWIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvc2l0ZS1saXN0L2NsZWFyLXNpdGUtbGlzdC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvb3B0aW9ucy9zaXRlLWxpc3Qvc2l0ZS1saXN0LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL3NpdGUtbGlzdC9zaXRlLWxpc3QtdGFiLnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL3RhYi1wYW5lbC90YWItcGFuZWwudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL29wdGlvbnMvYm9keS9ib2R5LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9vcHRpb25zL2luZGV4LnRzeCJdLCJzb3VyY2VzQ29udGVudCI6WyIvKiBtYWxldmljQDAuMjAuMiAtIEF1ZyAxMCwgMjAyNCAqL1xuZnVuY3Rpb24gbSh0YWdPckNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKSB7XG4gICAgcHJvcHMgPSBwcm9wcyB8fCB7fTtcbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgICBjb25zdCB0YWcgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogdGFnLCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb25zdCBjb21wb25lbnQgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogY29tcG9uZW50LCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbnN1cHBvcnRlZCBzcGVjIHR5cGUnKTtcbn1cblxuZXhwb3J0IHsgbSB9O1xuIiwiLyogbWFsZXZpY0AwLjIwLjIgLSBBdWcgMTAsIDIwMjQgKi9cbmZ1bmN0aW9uIGNyZWF0ZVBsdWdpbnNTdG9yZSgpIHtcbiAgICBjb25zdCBwbHVnaW5zID0gW107XG4gICAgcmV0dXJuIHtcbiAgICAgICAgYWRkKHBsdWdpbikge1xuICAgICAgICAgICAgcGx1Z2lucy5wdXNoKHBsdWdpbik7XG4gICAgICAgICAgICByZXR1cm4gdGhpcztcbiAgICAgICAgfSxcbiAgICAgICAgYXBwbHkocHJvcHMpIHtcbiAgICAgICAgICAgIGxldCByZXN1bHQ7XG4gICAgICAgICAgICBsZXQgcGx1Z2luO1xuICAgICAgICAgICAgY29uc3QgdXNlZFBsdWdpbnMgPSBuZXcgU2V0KCk7XG4gICAgICAgICAgICBmb3IgKGxldCBpID0gcGx1Z2lucy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgIHBsdWdpbiA9IHBsdWdpbnNbaV07XG4gICAgICAgICAgICAgICAgaWYgKHVzZWRQbHVnaW5zLmhhcyhwbHVnaW4pKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXN1bHQgPSBwbHVnaW4ocHJvcHMpO1xuICAgICAgICAgICAgICAgIGlmIChyZXN1bHQgIT0gbnVsbCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB1c2VkUGx1Z2lucy5hZGQocGx1Z2luKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9LFxuICAgICAgICBkZWxldGUocGx1Z2luKSB7XG4gICAgICAgICAgICBmb3IgKGxldCBpID0gcGx1Z2lucy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgIGlmIChwbHVnaW5zW2ldID09PSBwbHVnaW4pIHtcbiAgICAgICAgICAgICAgICAgICAgcGx1Z2lucy5zcGxpY2UoaSwgMSk7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiB0aGlzO1xuICAgICAgICB9LFxuICAgICAgICBlbXB0eSgpIHtcbiAgICAgICAgICAgIHJldHVybiBwbHVnaW5zLmxlbmd0aCA9PT0gMDtcbiAgICAgICAgfSxcbiAgICB9O1xufVxuZnVuY3Rpb24gaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIGl0ZXJhdG9yKSB7XG4gICAgcGFpcnNcbiAgICAgICAgLmZpbHRlcigoW2tleV0pID0+IHR5cGVba2V5XSlcbiAgICAgICAgLmZvckVhY2goKFtrZXksIHBsdWdpbnNdKSA9PiB7XG4gICAgICAgIHJldHVybiB0eXBlW2tleV0uZm9yRWFjaCgocGx1Z2luKSA9PiBpdGVyYXRvcihwbHVnaW5zLCBwbHVnaW4pKTtcbiAgICB9KTtcbn1cbmZ1bmN0aW9uIGFkZENvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMpIHtcbiAgICBpdGVyYXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycywgKHBsdWdpbnMsIHBsdWdpbikgPT4gcGx1Z2lucy5hZGQocGx1Z2luKSk7XG59XG5mdW5jdGlvbiBkZWxldGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzKSB7XG4gICAgaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIChwbHVnaW5zLCBwbHVnaW4pID0+IHBsdWdpbnMuZGVsZXRlKHBsdWdpbikpO1xufVxuZnVuY3Rpb24gY3JlYXRlUGx1Z2luc0FQSShrZXkpIHtcbiAgICBjb25zdCBhcGkgPSB7XG4gICAgICAgIGFkZCh0eXBlLCBwbHVnaW4pIHtcbiAgICAgICAgICAgIGlmICghdHlwZVtrZXldKSB7XG4gICAgICAgICAgICAgICAgdHlwZVtrZXldID0gW107XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0eXBlW2tleV0ucHVzaChwbHVnaW4pO1xuICAgICAgICAgICAgcmV0dXJuIGFwaTtcbiAgICAgICAgfSxcbiAgICB9O1xuICAgIHJldHVybiBhcGk7XG59XG5cbmNvbnN0IFhIVE1MX05TID0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTkveGh0bWwnO1xuY29uc3QgU1ZHX05TID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJztcblxuY29uc3QgUExVR0lOU19DUkVBVEVfRUxFTUVOVCA9IFN5bWJvbCgpO1xuY29uc3QgcGx1Z2luc0NyZWF0ZUVsZW1lbnQgPSBjcmVhdGVQbHVnaW5zU3RvcmUoKTtcbmZ1bmN0aW9uIGNyZWF0ZUVsZW1lbnQoc3BlYywgcGFyZW50KSB7XG4gICAgY29uc3QgcmVzdWx0ID0gcGx1Z2luc0NyZWF0ZUVsZW1lbnQuYXBwbHkoeyBzcGVjLCBwYXJlbnQgfSk7XG4gICAgaWYgKHJlc3VsdCkge1xuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBjb25zdCB0YWcgPSBzcGVjLnR5cGU7XG4gICAgaWYgKHRhZyA9PT0gJ3N2ZycpIHtcbiAgICAgICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhTVkdfTlMsICdzdmcnKTtcbiAgICB9XG4gICAgY29uc3QgbmFtZXNwYWNlID0gcGFyZW50Lm5hbWVzcGFjZVVSSTtcbiAgICBpZiAobmFtZXNwYWNlID09PSBYSFRNTF9OUyB8fCBuYW1lc3BhY2UgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCh0YWcpO1xuICAgIH1cbiAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKG5hbWVzcGFjZSwgdGFnKTtcbn1cblxuZnVuY3Rpb24gY2xhc3NlcyguLi5hcmdzKSB7XG4gICAgY29uc3QgY2xhc3NlcyA9IFtdO1xuICAgIGNvbnN0IHByb2Nlc3MgPSAoYykgPT4ge1xuICAgICAgICBpZiAoIWMpXG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIGlmICh0eXBlb2YgYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaChjKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChBcnJheS5pc0FycmF5KGMpKSB7XG4gICAgICAgICAgICBjLmZvckVhY2gocHJvY2Vzcyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAodHlwZW9mIGMgPT09ICdvYmplY3QnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goLi4uT2JqZWN0LmtleXMoYykuZmlsdGVyKChrZXkpID0+IEJvb2xlYW4oY1trZXldKSkpO1xuICAgICAgICB9XG4gICAgfTtcbiAgICBhcmdzLmZvckVhY2gocHJvY2Vzcyk7XG4gICAgcmV0dXJuIGNsYXNzZXMuam9pbignICcpO1xufVxuZnVuY3Rpb24gc2V0SW5saW5lQ1NTUHJvcGVydHlWYWx1ZShlbGVtZW50LCBwcm9wLCAkdmFsdWUpIHtcbiAgICBpZiAoJHZhbHVlICE9IG51bGwgJiYgJHZhbHVlICE9PSAnJykge1xuICAgICAgICBsZXQgdmFsdWUgPSBTdHJpbmcoJHZhbHVlKTtcbiAgICAgICAgbGV0IGltcG9ydGFudCA9ICcnO1xuICAgICAgICBpZiAodmFsdWUuZW5kc1dpdGgoJyFpbXBvcnRhbnQnKSkge1xuICAgICAgICAgICAgdmFsdWUgPSB2YWx1ZS5zdWJzdHJpbmcoMCwgdmFsdWUubGVuZ3RoIC0gMTApO1xuICAgICAgICAgICAgaW1wb3J0YW50ID0gJ2ltcG9ydGFudCc7XG4gICAgICAgIH1cbiAgICAgICAgZWxlbWVudC5zdHlsZS5zZXRQcm9wZXJ0eShwcm9wLCB2YWx1ZSwgaW1wb3J0YW50KTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGVsZW1lbnQuc3R5bGUucmVtb3ZlUHJvcGVydHkocHJvcCk7XG4gICAgfVxufVxuXG5mdW5jdGlvbiBpc09iamVjdCh2YWx1ZSkge1xuICAgIHJldHVybiB2YWx1ZSAhPSBudWxsICYmIHR5cGVvZiB2YWx1ZSA9PT0gJ29iamVjdCc7XG59XG5cbmNvbnN0IGV2ZW50TGlzdGVuZXJzID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIGFkZEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIGxpc3RlbmVyKSB7XG4gICAgbGV0IGxpc3RlbmVycztcbiAgICBpZiAoZXZlbnRMaXN0ZW5lcnMuaGFzKGVsZW1lbnQpKSB7XG4gICAgICAgIGxpc3RlbmVycyA9IGV2ZW50TGlzdGVuZXJzLmdldChlbGVtZW50KTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGxpc3RlbmVycyA9IG5ldyBNYXAoKTtcbiAgICAgICAgZXZlbnRMaXN0ZW5lcnMuc2V0KGVsZW1lbnQsIGxpc3RlbmVycyk7XG4gICAgfVxuICAgIGlmIChsaXN0ZW5lcnMuZ2V0KGV2ZW50KSAhPT0gbGlzdGVuZXIpIHtcbiAgICAgICAgaWYgKGxpc3RlbmVycy5oYXMoZXZlbnQpKSB7XG4gICAgICAgICAgICBlbGVtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5nZXQoZXZlbnQpKTtcbiAgICAgICAgfVxuICAgICAgICBlbGVtZW50LmFkZEV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVyKTtcbiAgICAgICAgbGlzdGVuZXJzLnNldChldmVudCwgbGlzdGVuZXIpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIHJlbW92ZUV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQpIHtcbiAgICBpZiAoIWV2ZW50TGlzdGVuZXJzLmhhcyhlbGVtZW50KSkge1xuICAgICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGxpc3RlbmVycyA9IGV2ZW50TGlzdGVuZXJzLmdldChlbGVtZW50KTtcbiAgICBlbGVtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5nZXQoZXZlbnQpKTtcbiAgICBsaXN0ZW5lcnMuZGVsZXRlKGV2ZW50KTtcbn1cblxuZnVuY3Rpb24gc2V0Q2xhc3NPYmplY3QoZWxlbWVudCwgY2xhc3NPYmopIHtcbiAgICBjb25zdCBjbHMgPSBBcnJheS5pc0FycmF5KGNsYXNzT2JqKVxuICAgICAgICA/IGNsYXNzZXMoLi4uY2xhc3NPYmopXG4gICAgICAgIDogY2xhc3NlcyhjbGFzc09iaik7XG4gICAgaWYgKGNscykge1xuICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZSgnY2xhc3MnLCBjbHMpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUoJ2NsYXNzJyk7XG4gICAgfVxufVxuZnVuY3Rpb24gbWVyZ2VWYWx1ZXMob2JqLCBvbGQpIHtcbiAgICBjb25zdCB2YWx1ZXMgPSBuZXcgTWFwKCk7XG4gICAgY29uc3QgbmV3UHJvcHMgPSBuZXcgU2V0KE9iamVjdC5rZXlzKG9iaikpO1xuICAgIGNvbnN0IG9sZFByb3BzID0gT2JqZWN0LmtleXMob2xkKTtcbiAgICBvbGRQcm9wc1xuICAgICAgICAuZmlsdGVyKChwcm9wKSA9PiAhbmV3UHJvcHMuaGFzKHByb3ApKVxuICAgICAgICAuZm9yRWFjaCgocHJvcCkgPT4gdmFsdWVzLnNldChwcm9wLCBudWxsKSk7XG4gICAgbmV3UHJvcHMuZm9yRWFjaCgocHJvcCkgPT4gdmFsdWVzLnNldChwcm9wLCBvYmpbcHJvcF0pKTtcbiAgICByZXR1cm4gdmFsdWVzO1xufVxuZnVuY3Rpb24gc2V0U3R5bGVPYmplY3QoZWxlbWVudCwgc3R5bGVPYmosIHByZXYpIHtcbiAgICBsZXQgcHJldk9iajtcbiAgICBpZiAoaXNPYmplY3QocHJldikpIHtcbiAgICAgICAgcHJldk9iaiA9IHByZXY7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBwcmV2T2JqID0ge307XG4gICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdzdHlsZScpO1xuICAgIH1cbiAgICBjb25zdCBkZWNsYXJhdGlvbnMgPSBtZXJnZVZhbHVlcyhzdHlsZU9iaiwgcHJldk9iaik7XG4gICAgZGVjbGFyYXRpb25zLmZvckVhY2goKCR2YWx1ZSwgcHJvcCkgPT4gc2V0SW5saW5lQ1NTUHJvcGVydHlWYWx1ZShlbGVtZW50LCBwcm9wLCAkdmFsdWUpKTtcbn1cbmZ1bmN0aW9uIHNldEV2ZW50TGlzdGVuZXIoZWxlbWVudCwgZXZlbnQsIGxpc3RlbmVyKSB7XG4gICAgaWYgKHR5cGVvZiBsaXN0ZW5lciA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBhZGRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICByZW1vdmVFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50KTtcbiAgICB9XG59XG5jb25zdCBzcGVjaWFsQXR0cnMgPSBuZXcgU2V0KFtcbiAgICAna2V5JyxcbiAgICAnb25jcmVhdGUnLFxuICAgICdvbnVwZGF0ZScsXG4gICAgJ29ucmVuZGVyJyxcbiAgICAnb25yZW1vdmUnLFxuXSk7XG5jb25zdCBQTFVHSU5TX1NFVF9BVFRSSUJVVEUgPSBTeW1ib2woKTtcbmNvbnN0IHBsdWdpbnNTZXRBdHRyaWJ1dGUgPSBjcmVhdGVQbHVnaW5zU3RvcmUoKTtcbmZ1bmN0aW9uIGdldFByb3BlcnR5VmFsdWUob2JqLCBwcm9wKSB7XG4gICAgcmV0dXJuIG9iaiAmJiBvYmouaGFzT3duUHJvcGVydHkocHJvcCkgPyBvYmpbcHJvcF0gOiBudWxsO1xufVxuZnVuY3Rpb24gc3luY0F0dHJzKGVsZW1lbnQsIGF0dHJzLCBwcmV2KSB7XG4gICAgY29uc3QgdmFsdWVzID0gbWVyZ2VWYWx1ZXMoYXR0cnMsIHByZXYgfHwge30pO1xuICAgIHZhbHVlcy5mb3JFYWNoKCh2YWx1ZSwgYXR0cikgPT4ge1xuICAgICAgICBpZiAoIXBsdWdpbnNTZXRBdHRyaWJ1dGUuZW1wdHkoKSkge1xuICAgICAgICAgICAgY29uc3QgcmVzdWx0ID0gcGx1Z2luc1NldEF0dHJpYnV0ZS5hcHBseSh7XG4gICAgICAgICAgICAgICAgZWxlbWVudCxcbiAgICAgICAgICAgICAgICBhdHRyLFxuICAgICAgICAgICAgICAgIHZhbHVlLFxuICAgICAgICAgICAgICAgIGdldCBwcmV2KCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gZ2V0UHJvcGVydHlWYWx1ZShwcmV2LCBhdHRyKTtcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBpZiAocmVzdWx0ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGF0dHIgPT09ICdjbGFzcycgJiYgaXNPYmplY3QodmFsdWUpKSB7XG4gICAgICAgICAgICBzZXRDbGFzc09iamVjdChlbGVtZW50LCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoYXR0ciA9PT0gJ3N0eWxlJyAmJiBpc09iamVjdCh2YWx1ZSkpIHtcbiAgICAgICAgICAgIGNvbnN0IHByZXZWYWx1ZSA9IGdldFByb3BlcnR5VmFsdWUocHJldiwgYXR0cik7XG4gICAgICAgICAgICBzZXRTdHlsZU9iamVjdChlbGVtZW50LCB2YWx1ZSwgcHJldlZhbHVlKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChhdHRyLnN0YXJ0c1dpdGgoJ29uJykpIHtcbiAgICAgICAgICAgIGNvbnN0IGV2ZW50ID0gYXR0ci5zdWJzdHJpbmcoMik7XG4gICAgICAgICAgICBzZXRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoc3BlY2lhbEF0dHJzLmhhcyhhdHRyKSkgO1xuICAgICAgICBlbHNlIGlmICh2YWx1ZSA9PSBudWxsIHx8IHZhbHVlID09PSBmYWxzZSkge1xuICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUoYXR0cik7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZShhdHRyLCB2YWx1ZSA9PT0gdHJ1ZSA/ICcnIDogU3RyaW5nKHZhbHVlKSk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuY2xhc3MgTGlua2VkTGlzdCB7XG4gICAgY29uc3RydWN0b3IoLi4uaXRlbXMpIHtcbiAgICAgICAgdGhpcy5uZXh0cyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgICAgIHRoaXMucHJldnMgPSBuZXcgV2Vha01hcCgpO1xuICAgICAgICB0aGlzLmZpcnN0ID0gbnVsbDtcbiAgICAgICAgdGhpcy5sYXN0ID0gbnVsbDtcbiAgICAgICAgaXRlbXMuZm9yRWFjaCgoaXRlbSkgPT4gdGhpcy5wdXNoKGl0ZW0pKTtcbiAgICB9XG4gICAgZW1wdHkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmZpcnN0ID09IG51bGw7XG4gICAgfVxuICAgIHB1c2goaXRlbSkge1xuICAgICAgICBpZiAodGhpcy5lbXB0eSgpKSB7XG4gICAgICAgICAgICB0aGlzLmZpcnN0ID0gaXRlbTtcbiAgICAgICAgICAgIHRoaXMubGFzdCA9IGl0ZW07XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICB0aGlzLm5leHRzLnNldCh0aGlzLmxhc3QsIGl0ZW0pO1xuICAgICAgICAgICAgdGhpcy5wcmV2cy5zZXQoaXRlbSwgdGhpcy5sYXN0KTtcbiAgICAgICAgICAgIHRoaXMubGFzdCA9IGl0ZW07XG4gICAgICAgIH1cbiAgICB9XG4gICAgaW5zZXJ0QmVmb3JlKG5ld0l0ZW0sIHJlZkl0ZW0pIHtcbiAgICAgICAgY29uc3QgcHJldiA9IHRoaXMuYmVmb3JlKHJlZkl0ZW0pO1xuICAgICAgICB0aGlzLnByZXZzLnNldChuZXdJdGVtLCBwcmV2KTtcbiAgICAgICAgdGhpcy5uZXh0cy5zZXQobmV3SXRlbSwgcmVmSXRlbSk7XG4gICAgICAgIHRoaXMucHJldnMuc2V0KHJlZkl0ZW0sIG5ld0l0ZW0pO1xuICAgICAgICBwcmV2ICYmIHRoaXMubmV4dHMuc2V0KHByZXYsIG5ld0l0ZW0pO1xuICAgICAgICByZWZJdGVtID09PSB0aGlzLmZpcnN0ICYmICh0aGlzLmZpcnN0ID0gbmV3SXRlbSk7XG4gICAgfVxuICAgIGRlbGV0ZShpdGVtKSB7XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLmJlZm9yZShpdGVtKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMuYWZ0ZXIoaXRlbSk7XG4gICAgICAgIHByZXYgJiYgdGhpcy5uZXh0cy5zZXQocHJldiwgbmV4dCk7XG4gICAgICAgIG5leHQgJiYgdGhpcy5wcmV2cy5zZXQobmV4dCwgcHJldik7XG4gICAgICAgIGl0ZW0gPT09IHRoaXMuZmlyc3QgJiYgKHRoaXMuZmlyc3QgPSBuZXh0KTtcbiAgICAgICAgaXRlbSA9PT0gdGhpcy5sYXN0ICYmICh0aGlzLmxhc3QgPSBwcmV2KTtcbiAgICB9XG4gICAgYmVmb3JlKGl0ZW0pIHtcbiAgICAgICAgcmV0dXJuIHRoaXMucHJldnMuZ2V0KGl0ZW0pIHx8IG51bGw7XG4gICAgfVxuICAgIGFmdGVyKGl0ZW0pIHtcbiAgICAgICAgcmV0dXJuIHRoaXMubmV4dHMuZ2V0KGl0ZW0pIHx8IG51bGw7XG4gICAgfVxuICAgIGxvb3AoaXRlcmF0b3IpIHtcbiAgICAgICAgaWYgKHRoaXMuZW1wdHkoKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGxldCBjdXJyZW50ID0gdGhpcy5maXJzdDtcbiAgICAgICAgZG8ge1xuICAgICAgICAgICAgaWYgKGl0ZXJhdG9yKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gd2hpbGUgKChjdXJyZW50ID0gdGhpcy5hZnRlcihjdXJyZW50KSkpO1xuICAgIH1cbiAgICBjb3B5KCkge1xuICAgICAgICBjb25zdCBsaXN0ID0gbmV3IExpbmtlZExpc3QoKTtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBsaXN0LnB1c2goaXRlbSk7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgICAgICByZXR1cm4gbGlzdDtcbiAgICB9XG4gICAgZm9yRWFjaChpdGVyYXRvcikge1xuICAgICAgICB0aGlzLmxvb3AoKGl0ZW0pID0+IHtcbiAgICAgICAgICAgIGl0ZXJhdG9yKGl0ZW0pO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICB9XG4gICAgZmluZChpdGVyYXRvcikge1xuICAgICAgICBsZXQgcmVzdWx0ID0gbnVsbDtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBpZiAoaXRlcmF0b3IoaXRlbSkpIHtcbiAgICAgICAgICAgICAgICByZXN1bHQgPSBpdGVtO1xuICAgICAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgbWFwKGl0ZXJhdG9yKSB7XG4gICAgICAgIGNvbnN0IHJlc3VsdHMgPSBbXTtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICByZXN1bHRzLnB1c2goaXRlcmF0b3IoaXRlbSkpO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIHJlc3VsdHM7XG4gICAgfVxufVxuXG5mdW5jdGlvbiBtYXRjaENoaWxkcmVuKHZub2RlLCBvbGQpIHtcbiAgICBjb25zdCBvbGRDaGlsZHJlbiA9IG9sZC5jaGlsZHJlbigpO1xuICAgIGNvbnN0IG9sZENoaWxkcmVuQnlLZXkgPSBuZXcgTWFwKCk7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW5XaXRob3V0S2V5ID0gW107XG4gICAgb2xkQ2hpbGRyZW4uZm9yRWFjaCgodikgPT4ge1xuICAgICAgICBjb25zdCBrZXkgPSB2LmtleSgpO1xuICAgICAgICBpZiAoa2V5ID09IG51bGwpIHtcbiAgICAgICAgICAgIG9sZENoaWxkcmVuV2l0aG91dEtleS5wdXNoKHYpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgb2xkQ2hpbGRyZW5CeUtleS5zZXQoa2V5LCB2KTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIGNvbnN0IGNoaWxkcmVuID0gdm5vZGUuY2hpbGRyZW4oKTtcbiAgICBjb25zdCBtYXRjaGVzID0gW107XG4gICAgY29uc3QgdW5tYXRjaGVkID0gbmV3IFNldChvbGRDaGlsZHJlbik7XG4gICAgY29uc3Qga2V5cyA9IG5ldyBTZXQoKTtcbiAgICBjaGlsZHJlbi5mb3JFYWNoKCh2KSA9PiB7XG4gICAgICAgIGxldCBtYXRjaCA9IG51bGw7XG4gICAgICAgIGxldCBndWVzcyA9IG51bGw7XG4gICAgICAgIGNvbnN0IGtleSA9IHYua2V5KCk7XG4gICAgICAgIGlmIChrZXkgIT0gbnVsbCkge1xuICAgICAgICAgICAgaWYgKGtleXMuaGFzKGtleSkpIHtcbiAgICAgICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0R1cGxpY2F0ZSBrZXknKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGtleXMuYWRkKGtleSk7XG4gICAgICAgICAgICBpZiAob2xkQ2hpbGRyZW5CeUtleS5oYXMoa2V5KSkge1xuICAgICAgICAgICAgICAgIGd1ZXNzID0gb2xkQ2hpbGRyZW5CeUtleS5nZXQoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmIChvbGRDaGlsZHJlbldpdGhvdXRLZXkubGVuZ3RoID4gMCkge1xuICAgICAgICAgICAgZ3Vlc3MgPSBvbGRDaGlsZHJlbldpdGhvdXRLZXkuc2hpZnQoKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodi5tYXRjaGVzKGd1ZXNzKSkge1xuICAgICAgICAgICAgbWF0Y2ggPSBndWVzcztcbiAgICAgICAgfVxuICAgICAgICBtYXRjaGVzLnB1c2goW3YsIG1hdGNoXSk7XG4gICAgICAgIGlmIChtYXRjaCkge1xuICAgICAgICAgICAgdW5tYXRjaGVkLmRlbGV0ZShtYXRjaCk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4geyBtYXRjaGVzLCB1bm1hdGNoZWQgfTtcbn1cblxuZnVuY3Rpb24gZXhlY3V0ZSh2bm9kZSwgb2xkLCB2ZG9tKSB7XG4gICAgY29uc3QgZGlkTWF0Y2ggPSB2bm9kZSAmJiBvbGQgJiYgdm5vZGUubWF0Y2hlcyhvbGQpO1xuICAgIGlmIChkaWRNYXRjaCAmJiB2bm9kZS5wYXJlbnQoKSA9PT0gb2xkLnBhcmVudCgpKSB7XG4gICAgICAgIHZkb20ucmVwbGFjZVZOb2RlKG9sZCwgdm5vZGUpO1xuICAgIH1cbiAgICBlbHNlIGlmICh2bm9kZSkge1xuICAgICAgICB2ZG9tLmFkZFZOb2RlKHZub2RlKTtcbiAgICB9XG4gICAgY29uc3QgY29udGV4dCA9IHZkb20uZ2V0Vk5vZGVDb250ZXh0KHZub2RlKTtcbiAgICBjb25zdCBvbGRDb250ZXh0ID0gdmRvbS5nZXRWTm9kZUNvbnRleHQob2xkKTtcbiAgICBpZiAob2xkICYmICFkaWRNYXRjaCkge1xuICAgICAgICBvbGQuZGV0YWNoKG9sZENvbnRleHQpO1xuICAgICAgICBvbGQuY2hpbGRyZW4oKS5mb3JFYWNoKCh2KSA9PiBleGVjdXRlKG51bGwsIHYsIHZkb20pKTtcbiAgICAgICAgb2xkLmRldGFjaGVkKG9sZENvbnRleHQpO1xuICAgIH1cbiAgICBpZiAodm5vZGUgJiYgIWRpZE1hdGNoKSB7XG4gICAgICAgIHZub2RlLmF0dGFjaChjb250ZXh0KTtcbiAgICAgICAgdm5vZGUuY2hpbGRyZW4oKS5mb3JFYWNoKCh2KSA9PiBleGVjdXRlKHYsIG51bGwsIHZkb20pKTtcbiAgICAgICAgdm5vZGUuYXR0YWNoZWQoY29udGV4dCk7XG4gICAgfVxuICAgIGlmIChkaWRNYXRjaCkge1xuICAgICAgICBjb25zdCByZXN1bHQgPSB2bm9kZS51cGRhdGUob2xkLCBjb250ZXh0KTtcbiAgICAgICAgaWYgKHJlc3VsdCAhPT0gdmRvbS5MRUFWRSkge1xuICAgICAgICAgICAgY29uc3QgeyBtYXRjaGVzLCB1bm1hdGNoZWQgfSA9IG1hdGNoQ2hpbGRyZW4odm5vZGUsIG9sZCk7XG4gICAgICAgICAgICB1bm1hdGNoZWQuZm9yRWFjaCgodikgPT4gZXhlY3V0ZShudWxsLCB2LCB2ZG9tKSk7XG4gICAgICAgICAgICBtYXRjaGVzLmZvckVhY2goKFt2LCBvXSkgPT4gZXhlY3V0ZSh2LCBvLCB2ZG9tKSk7XG4gICAgICAgICAgICB2bm9kZS51cGRhdGVkKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgfVxufVxuXG5mdW5jdGlvbiBtKHRhZ09yQ29tcG9uZW50LCBwcm9wcywgLi4uY2hpbGRyZW4pIHtcbiAgICBwcm9wcyA9IHByb3BzIHx8IHt9O1xuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgIGNvbnN0IHRhZyA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiB0YWcsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGNvbnN0IGNvbXBvbmVudCA9IHRhZ09yQ29tcG9uZW50O1xuICAgICAgICByZXR1cm4geyB0eXBlOiBjb21wb25lbnQsIHByb3BzLCBjaGlsZHJlbiB9O1xuICAgIH1cbiAgICB0aHJvdyBuZXcgRXJyb3IoJ1Vuc3VwcG9ydGVkIHNwZWMgdHlwZScpO1xufVxuZnVuY3Rpb24gaXNTcGVjKHgpIHtcbiAgICByZXR1cm4gaXNPYmplY3QoeCkgJiYgeC50eXBlICE9IG51bGwgJiYgeC5ub2RlVHlwZSA9PSBudWxsO1xufVxuZnVuY3Rpb24gaXNOb2RlU3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzU3BlYyh4KSAmJiB0eXBlb2YgeC50eXBlID09PSAnc3RyaW5nJztcbn1cbmZ1bmN0aW9uIGlzQ29tcG9uZW50U3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzU3BlYyh4KSAmJiB0eXBlb2YgeC50eXBlID09PSAnZnVuY3Rpb24nO1xufVxuXG5jbGFzcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHBhcmVudCkge1xuICAgICAgICB0aGlzLnBhcmVudFZOb2RlID0gcGFyZW50O1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBwYXJlbnQodm5vZGUpIHtcbiAgICAgICAgaWYgKHZub2RlKSB7XG4gICAgICAgICAgICB0aGlzLnBhcmVudFZOb2RlID0gdm5vZGU7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHRoaXMucGFyZW50Vk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW107XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7IH1cbiAgICBkZXRhY2goY29udGV4dCkgeyB9XG4gICAgdXBkYXRlKG9sZCwgY29udGV4dCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgYXR0YWNoZWQoY29udGV4dCkgeyB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkgeyB9XG4gICAgdXBkYXRlZChjb250ZXh0KSB7IH1cbn1cbmZ1bmN0aW9uIG5vZGVNYXRjaGVzU3BlYyhub2RlLCBzcGVjKSB7XG4gICAgcmV0dXJuIChub2RlIGluc3RhbmNlb2YgRWxlbWVudCAmJlxuICAgICAgICAoKG5vZGUubmFtZXNwYWNlVVJJID09PSBYSFRNTF9OUyAmJlxuICAgICAgICAgICAgc3BlYy50eXBlID09PSBub2RlLnRhZ05hbWUudG9Mb2NhbGVMb3dlckNhc2UoKSkgfHxcbiAgICAgICAgICAgIChub2RlLm5hbWVzcGFjZVVSSSAhPT0gWEhUTUxfTlMgJiYgc3BlYy50eXBlID09PSBub2RlLnRhZ05hbWUpKSk7XG59XG5jb25zdCByZWZpbmVkRWxlbWVudHMgPSBuZXcgV2Vha01hcCgpO1xuZnVuY3Rpb24gbWFya0VsZW1lbnRBc1JlZmluZWQoZWxlbWVudCwgdmRvbSkge1xuICAgIGxldCByZWZpbmVkO1xuICAgIGlmIChyZWZpbmVkRWxlbWVudHMuaGFzKHZkb20pKSB7XG4gICAgICAgIHJlZmluZWQgPSByZWZpbmVkRWxlbWVudHMuZ2V0KHZkb20pO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcmVmaW5lZCA9IG5ldyBXZWFrU2V0KCk7XG4gICAgICAgIHJlZmluZWRFbGVtZW50cy5zZXQodmRvbSwgcmVmaW5lZCk7XG4gICAgfVxuICAgIHJlZmluZWQuYWRkKGVsZW1lbnQpO1xufVxuZnVuY3Rpb24gaXNFbGVtZW50UmVmaW5lZChlbGVtZW50LCB2ZG9tKSB7XG4gICAgcmV0dXJuIHJlZmluZWRFbGVtZW50cy5oYXModmRvbSkgJiYgcmVmaW5lZEVsZW1lbnRzLmdldCh2ZG9tKS5oYXMoZWxlbWVudCk7XG59XG5jbGFzcyBFbGVtZW50Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKHNwZWMsIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiAob3RoZXIgaW5zdGFuY2VvZiBFbGVtZW50Vk5vZGUgJiYgdGhpcy5zcGVjLnR5cGUgPT09IG90aGVyLnNwZWMudHlwZSk7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuc3BlYy5wcm9wcy5rZXk7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBnZXRFeGlzdGluZ0VsZW1lbnQoY29udGV4dCkge1xuICAgICAgICBjb25zdCBwYXJlbnQgPSBjb250ZXh0LnBhcmVudDtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSBjb250ZXh0Lm5vZGU7XG4gICAgICAgIGxldCBlbGVtZW50O1xuICAgICAgICBpZiAobm9kZU1hdGNoZXNTcGVjKGV4aXN0aW5nLCB0aGlzLnNwZWMpKSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gZXhpc3Rpbmc7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoIWlzRWxlbWVudFJlZmluZWQocGFyZW50LCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQocGFyZW50KSkge1xuICAgICAgICAgICAgY29uc3Qgc2libGluZyA9IGNvbnRleHQuc2libGluZztcbiAgICAgICAgICAgIGNvbnN0IGd1ZXNzID0gc2libGluZ1xuICAgICAgICAgICAgICAgID8gc2libGluZy5uZXh0RWxlbWVudFNpYmxpbmdcbiAgICAgICAgICAgICAgICA6IHBhcmVudC5maXJzdEVsZW1lbnRDaGlsZDtcbiAgICAgICAgICAgIGlmIChndWVzcyAmJiAhY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGd1ZXNzKSkge1xuICAgICAgICAgICAgICAgIGlmIChub2RlTWF0Y2hlc1NwZWMoZ3Vlc3MsIHRoaXMuc3BlYykpIHtcbiAgICAgICAgICAgICAgICAgICAgZWxlbWVudCA9IGd1ZXNzO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcGFyZW50LnJlbW92ZUNoaWxkKGd1ZXNzKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGVsZW1lbnQ7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIGxldCBlbGVtZW50O1xuICAgICAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZ2V0RXhpc3RpbmdFbGVtZW50KGNvbnRleHQpO1xuICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgIGVsZW1lbnQgPSBleGlzdGluZztcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGVsZW1lbnQgPSBjcmVhdGVFbGVtZW50KHRoaXMuc3BlYywgY29udGV4dC5wYXJlbnQpO1xuICAgICAgICAgICAgbWFya0VsZW1lbnRBc1JlZmluZWQoZWxlbWVudCwgY29udGV4dC52ZG9tKTtcbiAgICAgICAgfVxuICAgICAgICBzeW5jQXR0cnMoZWxlbWVudCwgdGhpcy5zcGVjLnByb3BzLCBudWxsKTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIHRoaXMuc3BlYy5jaGlsZHJlbiwgdGhpcywgZmFsc2UpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSBwcmV2Q29udGV4dC5ub2RlO1xuICAgICAgICBzeW5jQXR0cnMoZWxlbWVudCwgdGhpcy5zcGVjLnByb3BzLCBwcmV2LnNwZWMucHJvcHMpO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlRE9NVk5vZGUoZWxlbWVudCwgdGhpcy5zcGVjLmNoaWxkcmVuLCB0aGlzLCBmYWxzZSk7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbmNyZWF0ZSwgb25yZW5kZXIgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9uY3JlYXRlKSB7XG4gICAgICAgICAgICBvbmNyZWF0ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvbnJlbmRlcikge1xuICAgICAgICAgICAgb25yZW5kZXIoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBkZXRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb25yZW1vdmUgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9ucmVtb3ZlKSB7XG4gICAgICAgICAgICBvbnJlbW92ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9udXBkYXRlLCBvbnJlbmRlciB9ID0gdGhpcy5zcGVjLnByb3BzO1xuICAgICAgICBpZiAob251cGRhdGUpIHtcbiAgICAgICAgICAgIG9udXBkYXRlKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9ucmVuZGVyKSB7XG4gICAgICAgICAgICBvbnJlbmRlcihjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgfVxufVxuY29uc3Qgc3ltYm9scyA9IHtcbiAgICBDUkVBVEVEOiBTeW1ib2woKSxcbiAgICBSRU1PVkVEOiBTeW1ib2woKSxcbiAgICBVUERBVEVEOiBTeW1ib2woKSxcbiAgICBSRU5ERVJFRDogU3ltYm9sKCksXG4gICAgQUNUSVZFOiBTeW1ib2woKSxcbiAgICBERUZBVUxUU19BU1NJR05FRDogU3ltYm9sKCksXG59O1xuY29uc3QgZG9tUGx1Z2lucyA9IFtcbiAgICBbUExVR0lOU19DUkVBVEVfRUxFTUVOVCwgcGx1Z2luc0NyZWF0ZUVsZW1lbnRdLFxuICAgIFtQTFVHSU5TX1NFVF9BVFRSSUJVVEUsIHBsdWdpbnNTZXRBdHRyaWJ1dGVdLFxuXTtcbmNsYXNzIENvbXBvbmVudFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihzcGVjLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5sb2NrID0gZmFsc2U7XG4gICAgICAgIHRoaXMuc3BlYyA9IHNwZWM7XG4gICAgICAgIHRoaXMucHJldiA9IG51bGw7XG4gICAgICAgIHRoaXMuc3RvcmUgPSB7fTtcbiAgICAgICAgdGhpcy5zdG9yZVtzeW1ib2xzLkFDVElWRV0gPSB0aGlzO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiAob3RoZXIgaW5zdGFuY2VvZiBDb21wb25lbnRWTm9kZSAmJlxuICAgICAgICAgICAgdGhpcy5zcGVjLnR5cGUgPT09IG90aGVyLnNwZWMudHlwZSk7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuc3BlYy5wcm9wcy5rZXk7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBjcmVhdGVDb250ZXh0KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQgfSA9IGNvbnRleHQ7XG4gICAgICAgIGNvbnN0IHsgc3BlYywgcHJldiwgc3RvcmUgfSA9IHRoaXM7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBzcGVjLFxuICAgICAgICAgICAgcHJldixcbiAgICAgICAgICAgIHN0b3JlLFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZXM7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgcGFyZW50LFxuICAgICAgICAgICAgb25DcmVhdGU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuQ1JFQVRFRF0gPSBmbiksXG4gICAgICAgICAgICBvblVwZGF0ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5VUERBVEVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uUmVtb3ZlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlJFTU9WRURdID0gZm4pLFxuICAgICAgICAgICAgb25SZW5kZXI6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuUkVOREVSRURdID0gZm4pLFxuICAgICAgICAgICAgcmVmcmVzaDogKCkgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IGFjdGl2ZVZOb2RlID0gc3RvcmVbc3ltYm9scy5BQ1RJVkVdO1xuICAgICAgICAgICAgICAgIGFjdGl2ZVZOb2RlLnJlZnJlc2goY29udGV4dCk7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgbGVhdmU6ICgpID0+IGNvbnRleHQudmRvbS5MRUFWRSxcbiAgICAgICAgICAgIGdldFN0b3JlOiAoZGVmYXVsdHMpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZGVmYXVsdHMgJiYgIXN0b3JlW3N5bWJvbHMuREVGQVVMVFNfQVNTSUdORURdKSB7XG4gICAgICAgICAgICAgICAgICAgIE9iamVjdC5lbnRyaWVzKGRlZmF1bHRzKS5mb3JFYWNoKChbcHJvcCwgdmFsdWVdKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzdG9yZVtwcm9wXSA9IHZhbHVlO1xuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmVbc3ltYm9scy5ERUZBVUxUU19BU1NJR05FRF0gPSB0cnVlO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gc3RvcmU7XG4gICAgICAgICAgICB9LFxuICAgICAgICB9O1xuICAgIH1cbiAgICB1bmJveChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IENvbXBvbmVudCA9IHRoaXMuc3BlYy50eXBlO1xuICAgICAgICBjb25zdCBwcm9wcyA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgY29uc3QgY2hpbGRyZW4gPSB0aGlzLnNwZWMuY2hpbGRyZW47XG4gICAgICAgIHRoaXMubG9jayA9IHRydWU7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gQ29tcG9uZW50Vk5vZGUuY29udGV4dDtcbiAgICAgICAgQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IHRoaXMuY3JlYXRlQ29udGV4dChjb250ZXh0KTtcbiAgICAgICAgbGV0IHVuYm94ZWQgPSBudWxsO1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgdW5ib3hlZCA9IENvbXBvbmVudChwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgICAgICB9XG4gICAgICAgIGZpbmFsbHkge1xuICAgICAgICAgICAgQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IHByZXZDb250ZXh0O1xuICAgICAgICAgICAgdGhpcy5sb2NrID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHVuYm94ZWQ7XG4gICAgfVxuICAgIHJlZnJlc2goY29udGV4dCkge1xuICAgICAgICBpZiAodGhpcy5sb2NrKSB7XG4gICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NhbGxpbmcgcmVmcmVzaCBkdXJpbmcgdW5ib3hpbmcgY2F1c2VzIGluZmluaXRlIGxvb3AnKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnByZXYgPSB0aGlzLnNwZWM7XG4gICAgICAgIGNvbnN0IGxhdGVzdENvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHRoaXMpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChsYXRlc3RDb250ZXh0KTtcbiAgICAgICAgaWYgKHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByZXZDaGlsZCA9IHRoaXMuY2hpbGQ7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZSh1bmJveGVkLCB0aGlzKTtcbiAgICAgICAgY29udGV4dC52ZG9tLmV4ZWN1dGUodGhpcy5jaGlsZCwgcHJldkNoaWxkKTtcbiAgICAgICAgdGhpcy51cGRhdGVkKGNvbnRleHQpO1xuICAgIH1cbiAgICBhZGRQbHVnaW5zKCkge1xuICAgICAgICBhZGRDb21wb25lbnRQbHVnaW5zKHRoaXMuc3BlYy50eXBlLCBkb21QbHVnaW5zKTtcbiAgICB9XG4gICAgZGVsZXRlUGx1Z2lucygpIHtcbiAgICAgICAgZGVsZXRlQ29tcG9uZW50UGx1Z2lucyh0aGlzLnNwZWMudHlwZSwgZG9tUGx1Z2lucyk7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuYWRkUGx1Z2lucygpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChjb250ZXh0KTtcbiAgICAgICAgY29uc3QgY2hpbGRTcGVjID0gdW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFID8gbnVsbCA6IHVuYm94ZWQ7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShjaGlsZFNwZWMsIHRoaXMpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICB0aGlzLnN0b3JlID0gcHJldi5zdG9yZTtcbiAgICAgICAgdGhpcy5wcmV2ID0gcHJldi5zcGVjO1xuICAgICAgICB0aGlzLnN0b3JlW3N5bWJvbHMuQUNUSVZFXSA9IHRoaXM7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgdGhpcy5hZGRQbHVnaW5zKCk7XG4gICAgICAgIGNvbnN0IHVuYm94ZWQgPSB0aGlzLnVuYm94KHByZXZDb250ZXh0KTtcbiAgICAgICAgbGV0IHJlc3VsdCA9IG51bGw7XG4gICAgICAgIGlmICh1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIHJlc3VsdCA9IHVuYm94ZWQ7XG4gICAgICAgICAgICB0aGlzLmNoaWxkID0gcHJldi5jaGlsZDtcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5hZG9wdFZOb2RlKHRoaXMuY2hpbGQsIHRoaXMpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHVuYm94ZWQsIHRoaXMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIGhhbmRsZShldmVudCwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBmbiA9IHRoaXMuc3RvcmVbZXZlbnRdO1xuICAgICAgICBpZiAoZm4pIHtcbiAgICAgICAgICAgIGNvbnN0IG5vZGVzID0gY29udGV4dC5ub2Rlcy5sZW5ndGggPT09IDAgPyBbbnVsbF0gOiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgZm4oLi4ubm9kZXMpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5kZWxldGVQbHVnaW5zKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuQ1JFQVRFRCwgY29udGV4dCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVOREVSRUQsIGNvbnRleHQpO1xuICAgIH1cbiAgICBkZXRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVNT1ZFRCwgY29udGV4dCk7XG4gICAgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmRlbGV0ZVBsdWdpbnMoKTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5VUERBVEVELCBjb250ZXh0KTtcbiAgICAgICAgdGhpcy5oYW5kbGUoc3ltYm9scy5SRU5ERVJFRCwgY29udGV4dCk7XG4gICAgfVxufVxuQ29tcG9uZW50Vk5vZGUuY29udGV4dCA9IG51bGw7XG5mdW5jdGlvbiBnZXRDb21wb25lbnRDb250ZXh0KCkge1xuICAgIHJldHVybiBDb21wb25lbnRWTm9kZS5jb250ZXh0O1xufVxuY2xhc3MgVGV4dFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3Rvcih0ZXh0LCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy50ZXh0ID0gdGV4dDtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBUZXh0Vk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBnZXRFeGlzdGluZ05vZGUoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IHBhcmVudCB9ID0gY29udGV4dDtcbiAgICAgICAgbGV0IG5vZGU7XG4gICAgICAgIGlmIChjb250ZXh0Lm5vZGUgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgICAgICBub2RlID0gY29udGV4dC5ub2RlO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKCFpc0VsZW1lbnRSZWZpbmVkKHBhcmVudCwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKHBhcmVudCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHNpYmxpbmcgPSBjb250ZXh0LnNpYmxpbmc7XG4gICAgICAgICAgICBjb25zdCBndWVzcyA9IHNpYmxpbmcgPyBzaWJsaW5nLm5leHRTaWJsaW5nIDogcGFyZW50LmZpcnN0Q2hpbGQ7XG4gICAgICAgICAgICBpZiAoZ3Vlc3MgJiZcbiAgICAgICAgICAgICAgICAhY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGd1ZXNzKSAmJlxuICAgICAgICAgICAgICAgIGd1ZXNzIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICAgICAgICAgIG5vZGUgPSBndWVzcztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbm9kZTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmdldEV4aXN0aW5nTm9kZShjb250ZXh0KTtcbiAgICAgICAgbGV0IG5vZGU7XG4gICAgICAgIGlmIChleGlzdGluZykge1xuICAgICAgICAgICAgbm9kZSA9IGV4aXN0aW5nO1xuICAgICAgICAgICAgbm9kZS50ZXh0Q29udGVudCA9IHRoaXMudGV4dDtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIG5vZGUgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZSh0aGlzLnRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShub2RlLCB0aGlzKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICBjb25zdCB7IG5vZGUgfSA9IHByZXZDb250ZXh0O1xuICAgICAgICBpZiAodGhpcy50ZXh0ICE9PSBwcmV2LnRleHQpIHtcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSB0aGlzLnRleHQ7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKG5vZGUsIHRoaXMpO1xuICAgIH1cbn1cbmNsYXNzIElubGluZUZ1bmN0aW9uVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKGZuLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5mbiA9IGZuO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIElubGluZUZ1bmN0aW9uVk5vZGU7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gW3RoaXMuY2hpbGRdO1xuICAgIH1cbiAgICBjYWxsKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZm4gPSB0aGlzLmZuO1xuICAgICAgICBjb25zdCBpbmxpbmVGbkNvbnRleHQgPSB7XG4gICAgICAgICAgICBwYXJlbnQ6IGNvbnRleHQucGFyZW50LFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGNvbnRleHQubm9kZXM7XG4gICAgICAgICAgICB9LFxuICAgICAgICB9O1xuICAgICAgICBjb25zdCByZXN1bHQgPSBmbihpbmxpbmVGbkNvbnRleHQpO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUocmVzdWx0LCB0aGlzKTtcbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5jYWxsKGNvbnRleHQpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIHRoaXMuY2FsbChwcmV2Q29udGV4dCk7XG4gICAgfVxufVxuY2xhc3MgTnVsbFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIE51bGxWTm9kZTtcbiAgICB9XG59XG5jbGFzcyBET01WTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Iobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLm5vZGUgPSBub2RlO1xuICAgICAgICB0aGlzLmNoaWxkU3BlY3MgPSBjaGlsZFNwZWNzO1xuICAgICAgICB0aGlzLmlzTmF0aXZlID0gaXNOYXRpdmU7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgRE9NVk5vZGUgJiYgdGhpcy5ub2RlID09PSBvdGhlci5ub2RlO1xuICAgIH1cbiAgICB3cmFwKCkge1xuICAgICAgICB0aGlzLmNoaWxkVk5vZGVzID0gdGhpcy5jaGlsZFNwZWNzLm1hcCgoc3BlYykgPT4gY3JlYXRlVk5vZGUoc3BlYywgdGhpcykpO1xuICAgIH1cbiAgICBpbnNlcnROb2RlKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQsIHNpYmxpbmcgfSA9IGNvbnRleHQ7XG4gICAgICAgIGNvbnN0IHNob3VsZEluc2VydCA9ICEocGFyZW50ID09PSB0aGlzLm5vZGUucGFyZW50RWxlbWVudCAmJlxuICAgICAgICAgICAgc2libGluZyA9PT0gdGhpcy5ub2RlLnByZXZpb3VzU2libGluZyk7XG4gICAgICAgIGlmIChzaG91bGRJbnNlcnQpIHtcbiAgICAgICAgICAgIGNvbnN0IHRhcmdldCA9IHNpYmxpbmcgPyBzaWJsaW5nLm5leHRTaWJsaW5nIDogcGFyZW50LmZpcnN0Q2hpbGQ7XG4gICAgICAgICAgICBwYXJlbnQuaW5zZXJ0QmVmb3JlKHRoaXMubm9kZSwgdGFyZ2V0KTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICAgICAgdGhpcy5pbnNlcnROb2RlKGNvbnRleHQpO1xuICAgIH1cbiAgICBkZXRhY2goY29udGV4dCkge1xuICAgICAgICBjb250ZXh0LnBhcmVudC5yZW1vdmVDaGlsZCh0aGlzLm5vZGUpO1xuICAgIH1cbiAgICB1cGRhdGUocHJldiwgY29udGV4dCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICAgICAgdGhpcy5pbnNlcnROb2RlKGNvbnRleHQpO1xuICAgIH1cbiAgICBjbGVhbnVwRE9NQ2hpbGRyZW4oY29udGV4dCkge1xuICAgICAgICBjb25zdCBlbGVtZW50ID0gdGhpcy5ub2RlO1xuICAgICAgICBmb3IgKGxldCBjdXJyZW50ID0gZWxlbWVudC5sYXN0Q2hpbGQ7IGN1cnJlbnQgIT0gbnVsbDspIHtcbiAgICAgICAgICAgIGlmIChjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQoY3VycmVudCkpIHtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gY3VycmVudC5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICBjb25zdCBwcmV2ID0gY3VycmVudC5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVDaGlsZChjdXJyZW50KTtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gcHJldjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgIH1cbiAgICByZWZpbmUoY29udGV4dCkge1xuICAgICAgICBpZiAoIXRoaXMuaXNOYXRpdmUpIHtcbiAgICAgICAgICAgIHRoaXMuY2xlYW51cERPTUNoaWxkcmVuKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGVsZW1lbnQgPSB0aGlzLm5vZGU7XG4gICAgICAgIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIGNvbnRleHQudmRvbSk7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBub2RlIH0gPSB0aGlzO1xuICAgICAgICBpZiAobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQgJiZcbiAgICAgICAgICAgICFpc0VsZW1lbnRSZWZpbmVkKG5vZGUsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChub2RlKSkge1xuICAgICAgICAgICAgdGhpcy5yZWZpbmUoY29udGV4dCk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmNoaWxkVk5vZGVzO1xuICAgIH1cbn1cbmZ1bmN0aW9uIGlzRE9NVk5vZGUodikge1xuICAgIHJldHVybiB2IGluc3RhbmNlb2YgRE9NVk5vZGU7XG59XG5mdW5jdGlvbiBjcmVhdGVET01WTm9kZShub2RlLCBjaGlsZFNwZWNzLCBwYXJlbnQsIGlzTmF0aXZlKSB7XG4gICAgcmV0dXJuIG5ldyBET01WTm9kZShub2RlLCBjaGlsZFNwZWNzLCBwYXJlbnQsIGlzTmF0aXZlKTtcbn1cbmNsYXNzIEFycmF5Vk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKGl0ZW1zLCBrZXksIHBhcmVudCkge1xuICAgICAgICBzdXBlcihwYXJlbnQpO1xuICAgICAgICB0aGlzLml0ZW1zID0gaXRlbXM7XG4gICAgICAgIHRoaXMuaWQgPSBrZXk7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgQXJyYXlWTm9kZTtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5pZDtcbiAgICB9XG4gICAgY2hpbGRyZW4oKSB7XG4gICAgICAgIHJldHVybiB0aGlzLmNoaWxkVk5vZGVzO1xuICAgIH1cbiAgICB3cmFwKCkge1xuICAgICAgICB0aGlzLmNoaWxkVk5vZGVzID0gdGhpcy5pdGVtcy5tYXAoKHNwZWMpID0+IGNyZWF0ZVZOb2RlKHNwZWMsIHRoaXMpKTtcbiAgICB9XG4gICAgYXR0YWNoKCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICB9XG4gICAgdXBkYXRlKCkge1xuICAgICAgICB0aGlzLndyYXAoKTtcbiAgICB9XG59XG5mdW5jdGlvbiBjcmVhdGVWTm9kZShzcGVjLCBwYXJlbnQpIHtcbiAgICBpZiAoaXNOb2RlU3BlYyhzcGVjKSkge1xuICAgICAgICByZXR1cm4gbmV3IEVsZW1lbnRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoaXNDb21wb25lbnRTcGVjKHNwZWMpKSB7XG4gICAgICAgIGlmIChzcGVjLnR5cGUgPT09IEFycmF5KSB7XG4gICAgICAgICAgICByZXR1cm4gbmV3IEFycmF5Vk5vZGUoc3BlYy5jaGlsZHJlbiwgc3BlYy5wcm9wcy5rZXksIHBhcmVudCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG5ldyBDb21wb25lbnRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHNwZWMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgIHJldHVybiBuZXcgVGV4dFZOb2RlKHNwZWMsIHBhcmVudCk7XG4gICAgfVxuICAgIGlmIChzcGVjID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBOdWxsVk5vZGUocGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcGVjID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHJldHVybiBuZXcgSW5saW5lRnVuY3Rpb25WTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoc3BlYyBpbnN0YW5jZW9mIE5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZURPTVZOb2RlKHNwZWMsIFtdLCBwYXJlbnQsIHRydWUpO1xuICAgIH1cbiAgICBpZiAoQXJyYXkuaXNBcnJheShzcGVjKSkge1xuICAgICAgICByZXR1cm4gbmV3IEFycmF5Vk5vZGUoc3BlYywgbnVsbCwgcGFyZW50KTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbmFibGUgdG8gY3JlYXRlIHZpcnR1YWwgbm9kZSBmb3Igc3BlYycpO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVWRE9NKHJvb3ROb2RlKSB7XG4gICAgY29uc3QgY29udGV4dHMgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IGh1YnMgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IHBhcmVudE5vZGVzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBwYXNzaW5nTGlua3MgPSBuZXcgV2Vha01hcCgpO1xuICAgIGNvbnN0IGxpbmtlZFBhcmVudHMgPSBuZXcgV2Vha1NldCgpO1xuICAgIGNvbnN0IExFQVZFID0gU3ltYm9sKCk7XG4gICAgZnVuY3Rpb24gZXhlY3V0ZSQxKHZub2RlLCBvbGQpIHtcbiAgICAgICAgZXhlY3V0ZSh2bm9kZSwgb2xkLCB2ZG9tKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHBhcmVudE5vZGVzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnRleHRzLnNldCh2bm9kZSwge1xuICAgICAgICAgICAgcGFyZW50OiBwYXJlbnROb2RlLFxuICAgICAgICAgICAgZ2V0IG5vZGUoKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgbGlua2VkID0gcGFzc2luZ0xpbmtzXG4gICAgICAgICAgICAgICAgICAgIC5nZXQodm5vZGUpXG4gICAgICAgICAgICAgICAgICAgIC5maW5kKChsaW5rKSA9PiBsaW5rLm5vZGUgIT0gbnVsbCk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGxpbmtlZCA/IGxpbmtlZC5ub2RlIDogbnVsbDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgbm9kZXMoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHBhc3NpbmdMaW5rc1xuICAgICAgICAgICAgICAgICAgICAuZ2V0KHZub2RlKVxuICAgICAgICAgICAgICAgICAgICAubWFwKChsaW5rKSA9PiBsaW5rLm5vZGUpXG4gICAgICAgICAgICAgICAgICAgIC5maWx0ZXIoKG5vZGUpID0+IG5vZGUpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGdldCBzaWJsaW5nKCkge1xuICAgICAgICAgICAgICAgIGlmIChwYXJlbnROb2RlID09PSByb290Tm9kZS5wYXJlbnRFbGVtZW50KSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKS5maXJzdC5ub2RlLnByZXZpb3VzU2libGluZztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY29uc3QgaHViID0gaHVicy5nZXQocGFyZW50Tm9kZSk7XG4gICAgICAgICAgICAgICAgbGV0IGN1cnJlbnQgPSBwYXNzaW5nTGlua3MuZ2V0KHZub2RlKS5maXJzdDtcbiAgICAgICAgICAgICAgICB3aGlsZSAoKGN1cnJlbnQgPSBodWIubGlua3MuYmVmb3JlKGN1cnJlbnQpKSkge1xuICAgICAgICAgICAgICAgICAgICBpZiAoY3VycmVudC5ub2RlKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gY3VycmVudC5ub2RlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHZkb20sXG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdGVSb290Vk5vZGVMaW5rcyh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnROb2RlID0gcm9vdE5vZGUucGFyZW50RWxlbWVudCB8fCBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XG4gICAgICAgIGNvbnN0IG5vZGUgPSByb290Tm9kZTtcbiAgICAgICAgY29uc3QgbGlua3MgPSBuZXcgTGlua2VkTGlzdCh7XG4gICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbm9kZSxcbiAgICAgICAgfSk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIGxpbmtzLmNvcHkoKSk7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGh1YnMuc2V0KHBhcmVudE5vZGUsIHtcbiAgICAgICAgICAgIG5vZGU6IHBhcmVudE5vZGUsXG4gICAgICAgICAgICBsaW5rcyxcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0ZVZOb2RlTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gdm5vZGUucGFyZW50KCk7XG4gICAgICAgIGNvbnN0IGlzQnJhbmNoID0gbGlua2VkUGFyZW50cy5oYXMocGFyZW50KTtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IGlzRE9NVk5vZGUocGFyZW50KVxuICAgICAgICAgICAgPyBwYXJlbnQubm9kZVxuICAgICAgICAgICAgOiBwYXJlbnROb2Rlcy5nZXQocGFyZW50KTtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IG5ldyBMaW5rZWRMaXN0KCk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIHZub2RlTGlua3MpO1xuICAgICAgICBpZiAoaXNCcmFuY2gpIHtcbiAgICAgICAgICAgIGNvbnN0IG5ld0xpbmsgPSB7XG4gICAgICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgICAgICBub2RlOiBudWxsLFxuICAgICAgICAgICAgfTtcbiAgICAgICAgICAgIGxldCBjdXJyZW50ID0gdm5vZGU7XG4gICAgICAgICAgICBkbyB7XG4gICAgICAgICAgICAgICAgcGFzc2luZ0xpbmtzLmdldChjdXJyZW50KS5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgICAgICAgIGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudCgpO1xuICAgICAgICAgICAgfSB3aGlsZSAoY3VycmVudCAmJiAhaXNET01WTm9kZShjdXJyZW50KSk7XG4gICAgICAgICAgICBodWJzLmdldChwYXJlbnROb2RlKS5saW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgbGlua2VkUGFyZW50cy5hZGQocGFyZW50KTtcbiAgICAgICAgICAgIGNvbnN0IGxpbmtzID0gaXNET01WTm9kZShwYXJlbnQpXG4gICAgICAgICAgICAgICAgPyBodWJzLmdldChwYXJlbnROb2RlKS5saW5rc1xuICAgICAgICAgICAgICAgIDogcGFzc2luZ0xpbmtzLmdldChwYXJlbnQpO1xuICAgICAgICAgICAgbGlua3MuZm9yRWFjaCgobGluaykgPT4gdm5vZGVMaW5rcy5wdXNoKGxpbmspKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBmdW5jdGlvbiBjb25uZWN0RE9NVk5vZGUodm5vZGUpIHtcbiAgICAgICAgaWYgKGlzRE9NVk5vZGUodm5vZGUpKSB7XG4gICAgICAgICAgICBjb25zdCB7IG5vZGUgfSA9IHZub2RlO1xuICAgICAgICAgICAgaHVicy5zZXQobm9kZSwge1xuICAgICAgICAgICAgICAgIG5vZGUsXG4gICAgICAgICAgICAgICAgbGlua3M6IG5ldyBMaW5rZWRMaXN0KHtcbiAgICAgICAgICAgICAgICAgICAgcGFyZW50Tm9kZTogbm9kZSxcbiAgICAgICAgICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgICAgICAgICB9KSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZm9yRWFjaCgobGluaykgPT4gKGxpbmsubm9kZSA9IG5vZGUpKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBmdW5jdGlvbiBhZGRWTm9kZSh2bm9kZSkge1xuICAgICAgICBjb25zdCBwYXJlbnQgPSB2bm9kZS5wYXJlbnQoKTtcbiAgICAgICAgaWYgKHBhcmVudCA9PSBudWxsKSB7XG4gICAgICAgICAgICBjcmVhdGVSb290Vk5vZGVMaW5rcyh2bm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBjcmVhdGVWTm9kZUxpbmtzKHZub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBjb25uZWN0RE9NVk5vZGUodm5vZGUpO1xuICAgICAgICBjcmVhdFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGdldFZOb2RlQ29udGV4dCh2bm9kZSkge1xuICAgICAgICByZXR1cm4gY29udGV4dHMuZ2V0KHZub2RlKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHBhcmVudE5vZGVzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnN0IGh1YiA9IGh1YnMuZ2V0KHBhcmVudE5vZGUpO1xuICAgICAgICBjb25zdCBhbGxMaW5rcyA9IFtdO1xuICAgICAgICBsZXQgY3VycmVudCA9IHZub2RlO1xuICAgICAgICB3aGlsZSAoKGN1cnJlbnQgPSBjdXJyZW50LnBhcmVudCgpKSAmJiAhaXNET01WTm9kZShjdXJyZW50KSkge1xuICAgICAgICAgICAgYWxsTGlua3MucHVzaChwYXNzaW5nTGlua3MuZ2V0KGN1cnJlbnQpKTtcbiAgICAgICAgfVxuICAgICAgICBhbGxMaW5rcy5wdXNoKGh1Yi5saW5rcyk7XG4gICAgICAgIHJldHVybiBhbGxMaW5rcztcbiAgICB9XG4gICAgZnVuY3Rpb24gcmVwbGFjZVZOb2RlKG9sZCwgdm5vZGUpIHtcbiAgICAgICAgaWYgKHZub2RlLnBhcmVudCgpID09IG51bGwpIHtcbiAgICAgICAgICAgIGFkZFZOb2RlKHZub2RlKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBvbGRDb250ZXh0ID0gY29udGV4dHMuZ2V0KG9sZCk7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50OiBwYXJlbnROb2RlIH0gPSBvbGRDb250ZXh0O1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBjb25zdCBvbGRMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQob2xkKTtcbiAgICAgICAgY29uc3QgbmV3TGluayA9IHtcbiAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICBub2RlOiBudWxsLFxuICAgICAgICB9O1xuICAgICAgICBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkuZm9yRWFjaCgobGlua3MpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IG5leHRMaW5rID0gbGlua3MuYWZ0ZXIob2xkTGlua3MubGFzdCk7XG4gICAgICAgICAgICBvbGRMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5kZWxldGUobGluaykpO1xuICAgICAgICAgICAgaWYgKG5leHRMaW5rKSB7XG4gICAgICAgICAgICAgICAgbGlua3MuaW5zZXJ0QmVmb3JlKG5ld0xpbmssIG5leHRMaW5rKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgICAgIGxpbmtzLnB1c2gobmV3TGluayk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgICBjb25zdCB2bm9kZUxpbmtzID0gbmV3IExpbmtlZExpc3QobmV3TGluayk7XG4gICAgICAgIHBhc3NpbmdMaW5rcy5zZXQodm5vZGUsIHZub2RlTGlua3MpO1xuICAgICAgICBjcmVhdFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGFkb3B0Vk5vZGUodm5vZGUsIHBhcmVudCkge1xuICAgICAgICBjb25zdCB2bm9kZUxpbmtzID0gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSk7XG4gICAgICAgIGNvbnN0IHBhcmVudExpbmtzID0gcGFzc2luZ0xpbmtzLmdldChwYXJlbnQpLmNvcHkoKTtcbiAgICAgICAgdm5vZGUucGFyZW50KHBhcmVudCk7XG4gICAgICAgIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKS5mb3JFYWNoKChsaW5rcykgPT4ge1xuICAgICAgICAgICAgdm5vZGVMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5pbnNlcnRCZWZvcmUobGluaywgcGFyZW50TGlua3MuZmlyc3QpKTtcbiAgICAgICAgICAgIHBhcmVudExpbmtzLmZvckVhY2goKGxpbmspID0+IGxpbmtzLmRlbGV0ZShsaW5rKSk7XG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBpc0RPTU5vZGVDYXB0dXJlZChub2RlKSB7XG4gICAgICAgIHJldHVybiBodWJzLmhhcyhub2RlKSAmJiBub2RlICE9PSByb290Tm9kZS5wYXJlbnRFbGVtZW50O1xuICAgIH1cbiAgICBjb25zdCB2ZG9tID0ge1xuICAgICAgICBleGVjdXRlOiBleGVjdXRlJDEsXG4gICAgICAgIGFkZFZOb2RlLFxuICAgICAgICBnZXRWTm9kZUNvbnRleHQsXG4gICAgICAgIHJlcGxhY2VWTm9kZSxcbiAgICAgICAgYWRvcHRWTm9kZSxcbiAgICAgICAgaXNET01Ob2RlQ2FwdHVyZWQsXG4gICAgICAgIExFQVZFLFxuICAgIH07XG4gICAgcmV0dXJuIHZkb207XG59XG5cbmNvbnN0IHJvb3RzID0gbmV3IFdlYWtNYXAoKTtcbmNvbnN0IHZkb21zID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIHJlYWxpemUobm9kZSwgdm5vZGUpIHtcbiAgICBjb25zdCBvbGQgPSByb290cy5nZXQobm9kZSkgfHwgbnVsbDtcbiAgICByb290cy5zZXQobm9kZSwgdm5vZGUpO1xuICAgIGxldCB2ZG9tO1xuICAgIGlmICh2ZG9tcy5oYXMobm9kZSkpIHtcbiAgICAgICAgdmRvbSA9IHZkb21zLmdldChub2RlKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHZkb20gPSBjcmVhdGVWRE9NKG5vZGUpO1xuICAgICAgICB2ZG9tcy5zZXQobm9kZSwgdmRvbSk7XG4gICAgfVxuICAgIHZkb20uZXhlY3V0ZSh2bm9kZSwgb2xkKTtcbiAgICByZXR1cm4gdmRvbS5nZXRWTm9kZUNvbnRleHQodm5vZGUpO1xufVxuZnVuY3Rpb24gcmVuZGVyKGVsZW1lbnQsIHNwZWMpIHtcbiAgICBjb25zdCB2bm9kZSA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIEFycmF5LmlzQXJyYXkoc3BlYykgPyBzcGVjIDogW3NwZWNdLCBudWxsLCBmYWxzZSk7XG4gICAgcmVhbGl6ZShlbGVtZW50LCB2bm9kZSk7XG4gICAgcmV0dXJuIGVsZW1lbnQ7XG59XG5mdW5jdGlvbiBzeW5jKG5vZGUsIHNwZWMpIHtcbiAgICBjb25zdCB2bm9kZSA9IGNyZWF0ZVZOb2RlKHNwZWMsIG51bGwpO1xuICAgIGNvbnN0IGNvbnRleHQgPSByZWFsaXplKG5vZGUsIHZub2RlKTtcbiAgICBjb25zdCB7IG5vZGVzIH0gPSBjb250ZXh0O1xuICAgIGlmIChub2Rlcy5sZW5ndGggIT09IDEgfHwgbm9kZXNbMF0gIT09IG5vZGUpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdTcGVjIGRvZXMgbm90IG1hdGNoIHRoZSBub2RlJyk7XG4gICAgfVxuICAgIHJldHVybiBub2Rlc1swXTtcbn1cbmZ1bmN0aW9uIHRlYXJkb3duKG5vZGUpIHtcbiAgICByb290cy5kZWxldGUobm9kZSk7XG4gICAgdmRvbXMuZGVsZXRlKG5vZGUpO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVDb21wb25lbnQoZm4pIHtcbiAgICBjb25zdCBjb21wb25lbnQgPSAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb21wb25lbnRDb250ZXh0KCk7XG4gICAgICAgIHJldHVybiBmbihjb250ZXh0LCBwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgIH07XG4gICAgcmV0dXJuIChwcm9wcywgLi4uY2hpbGRyZW4pID0+IHtcbiAgICAgICAgcmV0dXJuIG0oY29tcG9uZW50LCBwcm9wcywgLi4uY2hpbGRyZW4pO1xuICAgIH07XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZShhdHRyc09yQ2hpbGQsIC4uLm90aGVyQ2hpbGRyZW4pIHtcbiAgICBjb25zdCBhdHRycyA9IGlzT2JqZWN0KGF0dHJzT3JDaGlsZCkgJiYgIWlzU3BlYyhhdHRyc09yQ2hpbGQpID8gYXR0cnNPckNoaWxkIDogbnVsbDtcbiAgICBjb25zdCBjaGlsZHJlbiA9IGF0dHJzID09IG51bGxcbiAgICAgICAgPyBbYXR0cnNPckNoaWxkXS5jb25jYXQob3RoZXJDaGlsZHJlbilcbiAgICAgICAgOiBvdGhlckNoaWxkcmVuO1xuICAgIHJldHVybiB7IGF0dHJzLCBjaGlsZHJlbiB9O1xufVxuZnVuY3Rpb24gY3JlYXRlVGFnRnVuY3Rpb24odGFnKSB7XG4gICAgcmV0dXJuIChhdHRyc09yQ2hpbGQsIC4uLm90aGVyQ2hpbGRyZW4pID0+IHtcbiAgICAgICAgY29uc3QgeyBhdHRycywgY2hpbGRyZW4gfSA9IG5vcm1hbGl6ZShhdHRyc09yQ2hpbGQsIG90aGVyQ2hpbGRyZW4pO1xuICAgICAgICByZXR1cm4gbSh0YWcsIGF0dHJzLCBjaGlsZHJlbik7XG4gICAgfTtcbn1cbmNvbnN0IHRhZ3MgPSBuZXcgUHJveHkoe30sIHtcbiAgICBnZXQ6IChfLCB0YWcpID0+IHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZVRhZ0Z1bmN0aW9uKHRhZyk7XG4gICAgfSxcbn0pO1xuXG5mdW5jdGlvbiBzcGVjRnJvbU5vZGUobm9kZSkge1xuICAgIHJldHVybiB3YWxrTm9kZShub2RlKTtcbn1cbmZ1bmN0aW9uIHdhbGtOb2RlKG5vZGUpIHtcbiAgICBpZiAobm9kZSBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgcmV0dXJuIG5vZGUudGV4dENvbnRlbnRcbiAgICAgICAgICAgIC50cmltKClcbiAgICAgICAgICAgIC5yZXBsYWNlQWxsKC9cXHIvZywgJycpXG4gICAgICAgICAgICAucmVwbGFjZUFsbCgvXFxzKj9cXG5cXHMqL2csICdcXG4nKTtcbiAgICB9XG4gICAgaWYgKCEobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQpKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBjb25zdCB0YWcgPSBub2RlLm5hbWVzcGFjZVVSSSA9PT0gWEhUTUxfTlNcbiAgICAgICAgPyBub2RlLnRhZ05hbWUudG9Mb2NhbGVMb3dlckNhc2UoKVxuICAgICAgICA6IG5vZGUudGFnTmFtZTtcbiAgICBjb25zdCBhdHRycyA9IHt9O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbm9kZS5hdHRyaWJ1dGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGF0dHIgPSBub2RlLmF0dHJpYnV0ZXNbaV07XG4gICAgICAgIGF0dHJzW2F0dHIubmFtZV0gPSBTdHJpbmcoYXR0ci52YWx1ZSk7XG4gICAgfVxuICAgIGNvbnN0IGNoaWxkcmVuID0gQXJyYXkuZnJvbShub2RlLmNoaWxkTm9kZXMpXG4gICAgICAgIC5tYXAod2Fsa05vZGUpXG4gICAgICAgIC5maWx0ZXIoKGMpID0+IGMgPT09IG51bGwgfHxcbiAgICAgICAgKHR5cGVvZiBjID09PSAnc3RyaW5nJyAmJiBjICE9PSAnJykgfHxcbiAgICAgICAgdHlwZW9mIGMgPT09ICdvYmplY3QnKTtcbiAgICByZXR1cm4gbSh0YWcsIGF0dHJzLCAuLi5jaGlsZHJlbik7XG59XG5cbmNvbnN0IHBsdWdpbnMgPSB7XG4gICAgY3JlYXRlRWxlbWVudDogY3JlYXRlUGx1Z2luc0FQSShQTFVHSU5TX0NSRUFURV9FTEVNRU5UKSxcbiAgICBzZXRBdHRyaWJ1dGU6IGNyZWF0ZVBsdWdpbnNBUEkoUExVR0lOU19TRVRfQVRUUklCVVRFKSxcbn07XG5cbmV4cG9ydCB7IGNyZWF0ZUNvbXBvbmVudCBhcyBjb21wb25lbnQsIGdldENvbXBvbmVudENvbnRleHQgYXMgZ2V0Q29udGV4dCwgcGx1Z2lucywgcmVuZGVyLCBzcGVjRnJvbU5vZGUsIHN5bmMsIGNyZWF0ZVRhZ0Z1bmN0aW9uIGFzIHRhZywgdGFncywgdGVhcmRvd24gfTtcbiIsImV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlVUl0b0JHIHtcbiAgICBHRVRfREFUQSA9ICd1aS1iZy1nZXQtZGF0YScsXG4gICAgR0VUX0RFVlRPT0xTX0RBVEEgPSAndWktYmctZ2V0LWRldnRvb2xzLWRhdGEnLFxuICAgIFNVQlNDUklCRV9UT19DSEFOR0VTID0gJ3VpLWJnLXN1YnNjcmliZS10by1jaGFuZ2VzJyxcbiAgICBVTlNVQlNDUklCRV9GUk9NX0NIQU5HRVMgPSAndWktYmctdW5zdWJzY3JpYmUtZnJvbS1jaGFuZ2VzJyxcbiAgICBDSEFOR0VfU0VUVElOR1MgPSAndWktYmctY2hhbmdlLXNldHRpbmdzJyxcbiAgICBTRVRfVEhFTUUgPSAndWktYmctc2V0LXRoZW1lJyxcbiAgICBUT0dHTEVfQUNUSVZFX1RBQiA9ICd1aS1iZy10b2dnbGUtYWN0aXZlLXRhYicsXG4gICAgTUFSS19ORVdTX0FTX1JFQUQgPSAndWktYmctbWFyay1uZXdzLWFzLXJlYWQnLFxuICAgIE1BUktfTkVXU19BU19ESVNQTEFZRUQgPSAndWktYmctbWFyay1uZXdzLWFzLWRpc3BsYXllZCcsXG4gICAgTE9BRF9DT05GSUcgPSAndWktYmctbG9hZC1jb25maWcnLFxuICAgIEFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTID0gJ3VpLWJnLWFwcGx5LWRldi1keW5hbWljLXRoZW1lLWZpeGVzJyxcbiAgICBSRVNFVF9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBSRVNFVF9ERVZfSU5WRVJTSU9OX0ZJWEVTID0gJ3VpLWJnLXJlc2V0LWRldi1pbnZlcnNpb24tZml4ZXMnLFxuICAgIEFQUExZX0RFVl9TVEFUSUNfVEhFTUVTID0gJ3VpLWJnLWFwcGx5LWRldi1zdGF0aWMtdGhlbWVzJyxcbiAgICBSRVNFVF9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1yZXNldC1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgU1RBUlRfQUNUSVZBVElPTiA9ICd1aS1iZy1zdGFydC1hY3RpdmF0aW9uJyxcbiAgICBSRVNFVF9BQ1RJVkFUSU9OID0gJ3VpLWJnLXJlc2V0LWFjdGl2YXRpb24nLFxuICAgIENPTE9SX1NDSEVNRV9DSEFOR0UgPSAndWktYmctY29sb3Itc2NoZW1lLWNoYW5nZScsXG4gICAgSElERV9ISUdITElHSFRTID0gJ3VpLWJnLWhpZGUtaGlnaGxpZ2h0cydcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENIQU5HRVMgPSAnYmctdWktY2hhbmdlcydcbn1cblxuZXhwb3J0IGVudW0gRGVidWdNZXNzYWdlVHlwZUJHdG9VSSB7XG4gICAgQ1NTX1VQREFURSA9ICdkZWJ1Zy1iZy11aS1jc3MtdXBkYXRlJyxcbiAgICBVUERBVEUgPSAnZGVidWctYmctdWktdXBkYXRlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUJHdG9DUyB7XG4gICAgQUREX0NTU19GSUxURVIgPSAnYmctY3MtYWRkLWNzcy1maWx0ZXInLFxuICAgIEFERF9EWU5BTUlDX1RIRU1FID0gJ2JnLWNzLWFkZC1keW5hbWljLXRoZW1lJyxcbiAgICBBRERfU1RBVElDX1RIRU1FID0gJ2JnLWNzLWFkZC1zdGF0aWMtdGhlbWUnLFxuICAgIEFERF9TVkdfRklMVEVSID0gJ2JnLWNzLWFkZC1zdmctZmlsdGVyJyxcbiAgICBDTEVBTl9VUCA9ICdiZy1jcy1jbGVhbi11cCcsXG4gICAgRkVUQ0hfUkVTUE9OU0UgPSAnYmctY3MtZmV0Y2gtcmVzcG9uc2UnLFxuICAgIFVOU1VQUE9SVEVEX1NFTkRFUiA9ICdiZy1jcy11bnN1cHBvcnRlZC1zZW5kZXInXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIFJFTE9BRCA9ICdkZWJ1Zy1iZy1jcy1yZWxvYWQnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ2NzLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIERBUktfVEhFTUVfREVURUNURUQgPSAnY3MtYmctZGFyay10aGVtZS1kZXRlY3RlZCcsXG4gICAgREFSS19USEVNRV9OT1RfREVURUNURUQgPSAnY3MtYmctZGFyay10aGVtZS1ub3QtZGV0ZWN0ZWQnLFxuICAgIEZFVENIID0gJ2NzLWJnLWZldGNoJyxcbiAgICBET0NVTUVOVF9DT05ORUNUID0gJ2NzLWJnLWRvY3VtZW50LWNvbm5lY3QnLFxuICAgIERPQ1VNRU5UX0ZPUkdFVCA9ICdjcy1iZy1kb2N1bWVudC1mb3JnZXQnLFxuICAgIERPQ1VNRU5UX0ZSRUVaRSA9ICdjcy1iZy1kb2N1bWVudC1mcmVlemUnLFxuICAgIERPQ1VNRU5UX1JFU1VNRSA9ICdjcy1iZy1kb2N1bWVudC1yZXN1bWUnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVDU3RvQkcge1xuICAgIExPRyA9ICdkZWJ1Zy1jcy1iZy1sb2cnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQ1N0b1VJIHtcbiAgICBFWFBPUlRfQ1NTX1JFU1BPTlNFID0gJ2NzLXVpLWV4cG9ydC1jc3MtcmVzcG9uc2UnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlVUl0b0NTIHtcbiAgICBFWFBPUlRfQ1NTID0gJ3VpLWNzLWV4cG9ydC1jc3MnXG59XG4iLCJkZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fRklSRUZPWF9NVjJfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcblxuaW50ZXJmYWNlIFVzZXJBZ2VudERhdGEge1xuICAgIGJyYW5kczogQXJyYXk8e1xuICAgICAgICBicmFuZDogc3RyaW5nO1xuICAgICAgICB2ZXJzaW9uOiBzdHJpbmc7XG4gICAgfT47XG4gICAgbW9iaWxlOiBib29sZWFuO1xuICAgIHBsYXRmb3JtOiBzdHJpbmc7XG59XG5cbmRlY2xhcmUgZ2xvYmFsIHtcbiAgICBpbnRlcmZhY2UgTmF2aWdhdG9ySUQge1xuICAgICAgICB1c2VyQWdlbnREYXRhOiBVc2VyQWdlbnREYXRhO1xuICAgIH1cbn1cblxuZGVjbGFyZSBjb25zdCBfX1BMVVNfXzogYm9vbGVhbjtcblxuY29uc3QgaXNOYXZpZ2F0b3JEZWZpbmVkID0gdHlwZW9mIG5hdmlnYXRvciAhPT0gJ3VuZGVmaW5lZCc7XG5jb25zdCB1c2VyQWdlbnQgPSBpc05hdmlnYXRvckRlZmluZWQgPyAobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEgJiYgQXJyYXkuaXNBcnJheShuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5icmFuZHMpKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzLm1hcCgoYnJhbmQpID0+IGAke2JyYW5kLmJyYW5kLnRvTG93ZXJDYXNlKCl9ICR7YnJhbmQudmVyc2lvbn1gKS5qb2luKCcgJykgOiBuYXZpZ2F0b3IudXNlckFnZW50LnRvTG93ZXJDYXNlKClcbiAgICA6ICdzb21lIHVzZXJhZ2VudCc7XG5cbmNvbnN0IHBsYXRmb3JtID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIHR5cGVvZiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybSA9PT0gJ3N0cmluZycpID9cbiAgICBuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpIDogbmF2aWdhdG9yLnBsYXRmb3JtLnRvTG93ZXJDYXNlKClcbiAgICA6ICdzb21lIHBsYXRmb3JtJztcblxuLy8gTm90ZTogaWYgeW91IGFyZSB1c2luZyB0aGVzZSBjb25zdGFudHMgaW4gdGVzdHMsIG1ha2Ugc3VyZSB0aGV5IGFyZSBub3QgY29tcGlsZWQgb3V0IGJ5IGFkZGluZyBfX1RFU1RfXyB0byB0aGVtXG5leHBvcnQgY29uc3QgaXNDaHJvbWl1bSA9IF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXyB8fCAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9tZScpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnY2hyb21pdW0nKSkpO1xuZXhwb3J0IGNvbnN0IGlzRmlyZWZveCA9IF9fRklSRUZPWF9NVjJfXyB8fCBfX1RIVU5ERVJCSVJEX18gfHwgKChfX1RFU1RfXyB8fCAoIV9fQ0hST01JVU1fTVYyX18gJiYgIV9fQ0hST01JVU1fTVYzX18pKSAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdmaXJlZm94JykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCd0aHVuZGVyYmlyZCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnbGlicmV3b2xmJykpKTtcbmV4cG9ydCBjb25zdCBpc1ZpdmFsZGkgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygndml2YWxkaScpKTtcbmV4cG9ydCBjb25zdCBpc1lhQnJvd3NlciA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCd5YWJyb3dzZXInKSk7XG5leHBvcnQgY29uc3QgaXNPcGVyYSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnb3ByJykgfHwgdXNlckFnZW50LmluY2x1ZGVzKCdvcGVyYScpKSk7XG5leHBvcnQgY29uc3QgaXNFZGdlID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZycpKTtcbmV4cG9ydCBjb25zdCBpc1NhZmFyaSA9ICFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fICYmICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3NhZmFyaScpICYmICFpc0Nocm9taXVtO1xuZXhwb3J0IGNvbnN0IGlzV2luZG93cyA9IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ3dpbicpO1xuZXhwb3J0IGNvbnN0IGlzTWFjT1MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCdtYWMnKTtcbmV4cG9ydCBjb25zdCBpc01vYmlsZSA9IChpc05hdmlnYXRvckRlZmluZWQgJiYgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEpID8gbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEubW9iaWxlIDogKHVzZXJBZ2VudC5pbmNsdWRlcygnbW9iaWxlJykgfHwgKF9fUExVU19fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygnZWRnaW9zJykpKTtcbmV4cG9ydCBjb25zdCBpc1NoYWRvd0RvbVN1cHBvcnRlZCA9IHR5cGVvZiBTaGFkb3dSb290ID09PSAnZnVuY3Rpb24nO1xuZXhwb3J0IGNvbnN0IGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8IChcbiAgICB0eXBlb2YgTWVkaWFRdWVyeUxpc3QgPT09ICdmdW5jdGlvbicgJiZcbiAgICB0eXBlb2YgTWVkaWFRdWVyeUxpc3QucHJvdG90eXBlLmFkZEV2ZW50TGlzdGVuZXIgPT09ICdmdW5jdGlvbidcbik7XG5leHBvcnQgY29uc3QgaXNMYXllclJ1bGVTdXBwb3J0ZWQgPSB0eXBlb2YgQ1NTTGF5ZXJCbG9ja1J1bGUgPT09ICdmdW5jdGlvbic7XG4vLyBSZXR1cm4gdHJ1ZSBpZiBicm93c2VyIGlzIGtub3duIHRvIGhhdmUgYSBidWcgd2l0aCBNZWRpYSBRdWVyaWVzLCBzcGVjaWZpY2FsbHkgQ2hyb21pdW0gb24gTGludXggYW5kIEtpd2kgb24gQW5kcm9pZFxuLy8gV2UgYXNzdW1lIHRoYXQgaWYgd2UgYXJlIG9uIEFuZHJvaWQsIHRoZW4gd2UgYXJlIHJ1bm5pbmcgaW4gS2l3aSBzaW5jZSBpdCBpcyB0aGUgb25seSBtb2JpbGUgYnJvd3NlciB3ZSBjYW4gaW5zdGFsbCBEYXJrIFJlYWRlciBpblxuZXhwb3J0IGNvbnN0IGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneSA9ICFfX1RFU1RfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKFxuICAgICgoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSAmJiBbJ0xpbnV4JywgJ0FuZHJvaWQnXS5pbmNsdWRlcyhuYXZpZ2F0b3IudXNlckFnZW50RGF0YS5wbGF0Zm9ybSkpXG4gICAgfHwgcGxhdGZvcm0uc3RhcnRzV2l0aCgnbGludXgnKSk7XG4vLyBOb3RlOiBtYWtlIHN1cmUgdGhhdCB0aGlzIHZhbHVlIG1hdGNoZXMgbWFuaWZlc3QuanNvbiBrZXlzXG5leHBvcnQgY29uc3QgaXNOb25QZXJzaXN0ZW50ID0gIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WM19fIHx8IGlzU2FmYXJpKTtcblxuZXhwb3J0IGNvbnN0IGNocm9taXVtVmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvY2hyb20oPzplfGl1bSkoPzpcXC98ICkoW14gXSspLyk7XG4gICAgaWYgKG0gJiYgbVsxXSkge1xuICAgICAgICByZXR1cm4gbVsxXTtcbiAgICB9XG4gICAgcmV0dXJuICcnO1xufSkoKTtcblxuZXhwb3J0IGNvbnN0IGZpcmVmb3hWZXJzaW9uID0gKCgpID0+IHtcbiAgICBjb25zdCBtID0gdXNlckFnZW50Lm1hdGNoKC8oPzpmaXJlZm94fGxpYnJld29sZikoPzpcXC98ICkoW14gXSspLyk7XG4gICAgaWYgKG0gJiYgbVsxXSkge1xuICAgICAgICByZXR1cm4gbVsxXTtcbiAgICB9XG4gICAgcmV0dXJuICcnO1xufSkoKTtcblxuZXhwb3J0IGNvbnN0IGlzRGVmaW5lZFNlbGVjdG9yU3VwcG9ydGVkID0gKCgpID0+IHtcbiAgICB0cnkge1xuICAgICAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCc6ZGVmaW5lZCcpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYXJlQ2hyb21lVmVyc2lvbnMoJGE6IHN0cmluZywgJGI6IHN0cmluZyk6IC0xIHwgMCB8IDEge1xuICAgIGNvbnN0IGEgPSAkYS5zcGxpdCgnLicpLm1hcCgoeCkgPT4gcGFyc2VJbnQoeCkpO1xuICAgIGNvbnN0IGIgPSAkYi5zcGxpdCgnLicpLm1hcCgoeCkgPT4gcGFyc2VJbnQoeCkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYS5sZW5ndGg7IGkrKykge1xuICAgICAgICBpZiAoYVtpXSAhPT0gYltpXSkge1xuICAgICAgICAgICAgcmV0dXJuIGFbaV0gPCBiW2ldID8gLTEgOiAxO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiAwO1xufVxuXG5leHBvcnQgY29uc3QgaXNYTUxIdHRwUmVxdWVzdFN1cHBvcnRlZCA9IHR5cGVvZiBYTUxIdHRwUmVxdWVzdCA9PT0gJ2Z1bmN0aW9uJztcblxuZXhwb3J0IGNvbnN0IGlzRmV0Y2hTdXBwb3J0ZWQgPSB0eXBlb2YgZmV0Y2ggPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0NTU0NvbG9yU2NoZW1lUHJvcFN1cHBvcnRlZCA9IF9fQ0hST01JVU1fTVYzX18gfHwgKCgpID0+IHtcbiAgICB0cnkge1xuICAgICAgICBpZiAodHlwZW9mIGRvY3VtZW50ID09PSAndW5kZWZpbmVkJykge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGlmICghZWwgfHwgdHlwZW9mIGVsLnN0eWxlICE9PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGlmICh0eXBlb2YgZWwuc3R5bGUuY29sb3JTY2hlbWUgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFRPRE86IHJlbW92ZSB0aGUgZm9sbG93aW5nIGNvZGUgYWZ0ZXIgZW5mb3JjaW5nIHN0cm9uZyBDU1AgaW4gYWxsIGJ1aWxkc1xuICAgICAgICAvLyBUaGlzIGZlYXR1cmUgZGV0ZWN0aW9uIG1ldGhvZCByZXF1aXJlcyB3ZWFrIG9yIG1pc3NpbmcgQ1NQIGluIG1hbmlmZXN0Lmpzb25cbiAgICAgICAgZWwuc2V0QXR0cmlidXRlKCdzdHlsZScsICdjb2xvci1zY2hlbWU6IGRhcmsnKTtcbiAgICAgICAgcmV0dXJuIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnZGFyayc7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxufSkoKTtcbiIsImltcG9ydCB0eXBlIHtFeHRlbnNpb25EYXRhLCBFeHRlbnNpb25BY3Rpb25zLCBUaGVtZSwgVXNlclNldHRpbmdzLCBEZXZUb29sc0RhdGEsIE1lc3NhZ2VVSXRvQkcsIE1lc3NhZ2VCR3RvVUl9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7TWVzc2FnZVR5cGVCR3RvVUksIE1lc3NhZ2VUeXBlVUl0b0JHfSBmcm9tICcuLi8uLi91dGlscy9tZXNzYWdlJztcbmltcG9ydCB7aXNGaXJlZm94fSBmcm9tICcuLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5cbmRlY2xhcmUgY29uc3QgYnJvd3Nlcjoge1xuICAgIGNvbW1hbmRzOiB7XG4gICAgICAgIHVwZGF0ZSh7bmFtZSwgc2hvcnRjdXR9OiBjaHJvbWUuY29tbWFuZHMuQ29tbWFuZCk6IFByb21pc2U8dm9pZD47XG4gICAgICAgIGdldEFsbCgpOiBQcm9taXNlPGNocm9tZS5jb21tYW5kcy5Db21tYW5kW10+O1xuICAgIH07XG59O1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBDb25uZWN0b3IgaW1wbGVtZW50cyBFeHRlbnNpb25BY3Rpb25zIHtcbiAgICBwcml2YXRlIGNoYW5nZVN1YnNjcmliZXJzOiBTZXQ8KGRhdGE6IEV4dGVuc2lvbkRhdGEpID0+IHZvaWQ+O1xuXG4gICAgY29uc3RydWN0b3IoKSB7XG4gICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMgPSBuZXcgU2V0KCk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBzZW5kUmVxdWVzdDxUPih0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRywgZGF0YT86IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGUsIGRhdGF9LCAoe2RhdGEsIGVycm9yfTogTWVzc2FnZVVJdG9CRykgPT4ge1xuICAgICAgICAgICAgICAgIGlmIChlcnJvcikge1xuICAgICAgICAgICAgICAgICAgICByZWplY3QoZXJyb3IpO1xuICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHJlc29sdmUoZGF0YSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPFQ+KHR5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLCBkYXRhPzogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gICAgICAgIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICAgICAgICBjb25zdCBkYXRhUG9ydCA9IGNocm9tZS5ydW50aW1lLmNvbm5lY3Qoe25hbWU6IHR5cGV9KTtcbiAgICAgICAgICAgIGRhdGFQb3J0Lm9uRGlzY29ubmVjdC5hZGRMaXN0ZW5lcigoKSA9PiByZWplY3QoKSk7XG4gICAgICAgICAgICBkYXRhUG9ydC5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKHtkYXRhLCBlcnJvcn0pID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkYXRhUG9ydC5kaXNjb25uZWN0KCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIGRhdGEgJiYgZGF0YVBvcnQucG9zdE1lc3NhZ2Uoe2RhdGF9KTtcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgZ2V0RGF0YSgpOiBQcm9taXNlPEV4dGVuc2lvbkRhdGE+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPEV4dGVuc2lvbkRhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9EQVRBKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDxFeHRlbnNpb25EYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQSk7XG4gICAgfVxuXG4gICAgYXN5bmMgZ2V0RGV2VG9vbHNEYXRhKCk6IFByb21pc2U8RGV2VG9vbHNEYXRhPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxEZXZUb29sc0RhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9ERVZUT09MU19EQVRBKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDxEZXZUb29sc0RhdGE+KE1lc3NhZ2VUeXBlVUl0b0JHLkdFVF9ERVZUT09MU19EQVRBKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIG9uQ2hhbmdlc1JlY2VpdmVkID0gKHt0eXBlLCBkYXRhfTogTWVzc2FnZUJHdG9VSSkgPT4ge1xuICAgICAgICBpZiAodHlwZSA9PT0gTWVzc2FnZVR5cGVCR3RvVUkuQ0hBTkdFUykge1xuICAgICAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5mb3JFYWNoKChjYWxsYmFjaykgPT4gY2FsbGJhY2soZGF0YSkpO1xuICAgICAgICB9XG4gICAgfTtcblxuICAgIHN1YnNjcmliZVRvQ2hhbmdlcyhjYWxsYmFjazogKGRhdGE6IEV4dGVuc2lvbkRhdGEpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAgICAgdGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5hZGQoY2FsbGJhY2spO1xuICAgICAgICBpZiAodGhpcy5jaGFuZ2VTdWJzY3JpYmVycy5zaXplID09PSAxKSB7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIodGhpcy5vbkNoYW5nZXNSZWNlaXZlZCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU1VCU0NSSUJFX1RPX0NIQU5HRVN9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8qKlxuICAgICAqXG4gICAgICogQHBhcmFtIGNvbW1hbmQgVGhlIGNvbW1hbmQgdG8gYmUgdXBkYXRlZFxuICAgICAqIEBwYXJhbSBzaG9ydGN1dCBUaGUgbmV3IHNob3J0Y3V0IHBhdHRlcm4gYWZ0ZXIgdGhlIG9wZXJhdGlvbiBjb21wbGV0ZXNcbiAgICAgKi9cbiAgICBhc3luYyBzZXRTaG9ydGN1dChjb21tYW5kOiBzdHJpbmcsIHNob3J0Y3V0OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCAmJiB0eXBlb2YgYnJvd3NlciAhPT0gJ3VuZGVmaW5lZCcgJiYgYnJvd3Nlci5jb21tYW5kcyAmJiBicm93c2VyLmNvbW1hbmRzLnVwZGF0ZSAmJiBicm93c2VyLmNvbW1hbmRzLmdldEFsbCkge1xuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBhd2FpdCBicm93c2VyLmNvbW1hbmRzLnVwZGF0ZSh7bmFtZTogY29tbWFuZCwgc2hvcnRjdXR9KTtcbiAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIC8vIElnbm9yZSB0aGlzIGVycm9yXG4gICAgICAgICAgICB9XG4gICAgICAgICAgICAvLyBRdWVyeSB0aGUgcmVhbCBzaG9ydGN1dCB0byBnZXQgdGhlIGV4YWN0IHZhbHVlIGRpc3BsYXllZCBieSBGaXJlZm94IG9uIGFib3V0OmFkZG9uc1xuICAgICAgICAgICAgLy8gb3IgaW4gY2FzZSB1c2VyIGhhcyBub24tc3RhbmRhcmQga2V5Ym9hcmQgbGF5b3V0XG4gICAgICAgICAgICBjb25zdCBjb21tYW5kcyA9IGF3YWl0IGJyb3dzZXIuY29tbWFuZHMuZ2V0QWxsKCk7XG4gICAgICAgICAgICBjb25zdCBjbWQgPSBjb21tYW5kcy5maW5kKChjbWQpID0+IGNtZC5uYW1lID09PSBjb21tYW5kKTtcbiAgICAgICAgICAgIHJldHVybiBjbWQgJiYgY21kLnNob3J0Y3V0IHx8IG51bGw7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgY2hhbmdlU2V0dGluZ3Moc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPik6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuQ0hBTkdFX1NFVFRJTkdTLCBkYXRhOiBzZXR0aW5nc30pO1xuICAgIH1cblxuICAgIHNldFRoZW1lKHRoZW1lOiBQYXJ0aWFsPFRoZW1lPik6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU0VUX1RIRU1FLCBkYXRhOiB0aGVtZX0pO1xuICAgIH1cblxuICAgIHRvZ2dsZUFjdGl2ZVRhYigpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlRPR0dMRV9BQ1RJVkVfVEFCLCBkYXRhOiB7fX0pO1xuICAgIH1cblxuICAgIG1hcmtOZXdzQXNSZWFkKGlkczogc3RyaW5nW10pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLk1BUktfTkVXU19BU19SRUFELCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBtYXJrTmV3c0FzRGlzcGxheWVkKGlkczogc3RyaW5nW10pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLk1BUktfTkVXU19BU19ESVNQTEFZRUQsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIGxvYWRDb25maWcob3B0aW9uczoge2xvY2FsOiBib29sZWFufSk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuTE9BRF9DT05GSUcsIGRhdGE6IG9wdGlvbnN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldkR5bmFtaWNUaGVtZUZpeGVzKHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLCB0ZXh0KTtcbiAgICB9XG5cbiAgICByZXNldERldkR5bmFtaWNUaGVtZUZpeGVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldkludmVyc2lvbkZpeGVzKHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX0lOVkVSU0lPTl9GSVhFUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZJbnZlcnNpb25GaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9JTlZFUlNJT05fRklYRVN9KTtcbiAgICB9XG5cbiAgICBhc3luYyBhcHBseURldlN0YXRpY1RoZW1lcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9TVEFUSUNfVEhFTUVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZTdGF0aWNUaGVtZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfU1RBVElDX1RIRU1FU30pO1xuICAgIH1cblxuICAgIHN0YXJ0QWN0aXZhdGlvbihlbWFpbDogc3RyaW5nLCBrZXk6IHN0cmluZyk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuU1RBUlRfQUNUSVZBVElPTiwgZGF0YToge2VtYWlsLCBrZXl9fSk7XG4gICAgfVxuXG4gICAgcmVzZXRBY3RpdmF0aW9uKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfQUNUSVZBVElPTn0pO1xuICAgIH1cblxuICAgIGFzeW5jIGhpZGVIaWdobGlnaHRzKGlkczogc3RyaW5nW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkhJREVfSElHSExJR0hUUywgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgZGlzY29ubmVjdCgpOiB2b2lkIHtcbiAgICAgICAgaWYgKHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuc2l6ZSA+IDApIHtcbiAgICAgICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuY2xlYXIoKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLm9uTWVzc2FnZS5yZW1vdmVMaXN0ZW5lcih0aGlzLm9uQ2hhbmdlc1JlY2VpdmVkKTtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5VTlNVQlNDUklCRV9GUk9NX0NIQU5HRVN9KTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiIsImltcG9ydCB7aXNNb2JpbGV9IGZyb20gJy4uL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gY2xhc3NlcyguLi5hcmdzOiBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYm9vbGVhbn0+KTogc3RyaW5nIHtcbiAgICBjb25zdCBjbGFzc2VzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGFyZ3MuZmlsdGVyKChjKSA9PiBCb29sZWFuKGMpKS5mb3JFYWNoKChjKSA9PiB7XG4gICAgICAgIGlmICh0eXBlb2YgYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaChjKTtcbiAgICAgICAgfSBlbHNlIGlmICh0eXBlb2YgYyA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaCguLi5PYmplY3Qua2V5cyhjKS5maWx0ZXIoKGtleSkgPT4gQm9vbGVhbihjW2tleV0pKSk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gY2xhc3Nlcy5qb2luKCcgJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wb3NlPFQgZXh0ZW5kcyBNYWxldmljLkNvbXBvbmVudD4odHlwZTogVCwgLi4ud3JhcHBlcnM6IEFycmF5PCh0OiBUKSA9PiBUPik6IFQge1xuICAgIHJldHVybiB3cmFwcGVycy5yZWR1Y2UoKHQsIHcpID0+IHcodCksIHR5cGUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb3BlbkZpbGUob3B0aW9uczoge2V4dGVuc2lvbnM6IHN0cmluZ1tdfSwgY2FsbGJhY2s6IChjb250ZW50OiBzdHJpbmcpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2lucHV0Jyk7XG4gICAgaW5wdXQudHlwZSA9ICdmaWxlJztcbiAgICBpbnB1dC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIGlmIChvcHRpb25zLmV4dGVuc2lvbnMgJiYgb3B0aW9ucy5leHRlbnNpb25zLmxlbmd0aCA+IDApIHtcbiAgICAgICAgaW5wdXQuYWNjZXB0ID0gb3B0aW9ucy5leHRlbnNpb25zLm1hcCgoZXh0KSA9PiBgLiR7ZXh0fWApLmpvaW4oJywnKTtcbiAgICB9XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IEZpbGVSZWFkZXIoKTtcbiAgICByZWFkZXIub25sb2FkZW5kID0gKCkgPT4gY2FsbGJhY2socmVhZGVyLnJlc3VsdCBhcyBzdHJpbmcpO1xuICAgIGlucHV0Lm9uY2hhbmdlID0gKCkgPT4ge1xuICAgICAgICBpZiAoaW5wdXQuZmlsZXMhWzBdKSB7XG4gICAgICAgICAgICByZWFkZXIucmVhZEFzVGV4dChpbnB1dC5maWxlcyFbMF0pO1xuICAgICAgICAgICAgZG9jdW1lbnQuYm9keS5yZW1vdmVDaGlsZChpbnB1dCk7XG4gICAgICAgIH1cbiAgICB9O1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaW5wdXQpO1xuICAgIGlucHV0LmNsaWNrKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzYXZlRmlsZShuYW1lOiBzdHJpbmcsIGNvbnRlbnQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgYS5ocmVmID0gVVJMLmNyZWF0ZU9iamVjdFVSTChuZXcgQmxvYihbY29udGVudF0pKTtcbiAgICBhLmRvd25sb2FkID0gbmFtZTtcbiAgICBhLmNsaWNrKCk7XG59XG5cbnR5cGUgQW55Vm9pZEZ1bmN0aW9uID0gKC4uLmFyZ3M6IGFueVtdKSA9PiB2b2lkO1xuXG5leHBvcnQgZnVuY3Rpb24gdGhyb3R0bGU8RiBleHRlbmRzIEFueVZvaWRGdW5jdGlvbj4oY2FsbGJhY2s6IEYpOiBGIHtcbiAgICBsZXQgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gICAgcmV0dXJuICgoLi4uYXJnczogYW55W10pID0+IHtcbiAgICAgICAgaWYgKCFmcmFtZUlkKSB7XG4gICAgICAgICAgICBjYWxsYmFjayguLi5hcmdzKTtcbiAgICAgICAgICAgIGZyYW1lSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gKGZyYW1lSWQgPSBudWxsKSk7XG4gICAgICAgIH1cbiAgICB9KSBhcyBGO1xufVxuXG5pbnRlcmZhY2UgU3dpcGVFdmVudE9iamVjdCB7XG4gICAgY2xpZW50WDogbnVtYmVyO1xuICAgIGNsaWVudFk6IG51bWJlcjtcbn1cblxudHlwZSBTd2lwZUV2ZW50SGFuZGxlcjxUID0gdm9pZD4gPSAoZTogU3dpcGVFdmVudE9iamVjdCwgbmF0aXZlRXZlbnQ6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBUO1xudHlwZSBTdGFydFN3aXBlSGFuZGxlciA9IFN3aXBlRXZlbnRIYW5kbGVyPHttb3ZlOiBTd2lwZUV2ZW50SGFuZGxlcjsgdXA6IFN3aXBlRXZlbnRIYW5kbGVyfT47XG5cbmZ1bmN0aW9uIG9uU3dpcGVTdGFydChcbiAgICBzdGFydEV2ZW50T2JqOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCxcbiAgICBzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyLFxuKTogdm9pZCB7XG4gICAgY29uc3QgaXNUb3VjaEV2ZW50ID1cbiAgICAgICAgdHlwZW9mIFRvdWNoRXZlbnQgIT09ICd1bmRlZmluZWQnICYmXG4gICAgICAgIHN0YXJ0RXZlbnRPYmogaW5zdGFuY2VvZiBUb3VjaEV2ZW50O1xuICAgIGNvbnN0IHRvdWNoSWQgPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgPyAoc3RhcnRFdmVudE9iaikuY2hhbmdlZFRvdWNoZXNbMF0uaWRlbnRpZmllclxuICAgICAgICA6IG51bGw7XG4gICAgY29uc3QgcG9pbnRlck1vdmVFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaG1vdmUnIDogJ21vdXNlbW92ZSc7XG4gICAgY29uc3QgcG9pbnRlclVwRXZlbnQgPSBpc1RvdWNoRXZlbnQgPyAndG91Y2hlbmQnIDogJ21vdXNldXAnO1xuXG4gICAgaWYgKCFpc1RvdWNoRXZlbnQpIHtcbiAgICAgICAgc3RhcnRFdmVudE9iai5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGdldFN3aXBlRXZlbnRPYmplY3QoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgY29uc3Qge2NsaWVudFgsIGNsaWVudFl9ID0gaXNUb3VjaEV2ZW50XG4gICAgICAgICAgICA/IGdldFRvdWNoKGUgYXMgVG91Y2hFdmVudClcbiAgICAgICAgICAgIDogZSBhcyBNb3VzZUV2ZW50O1xuICAgICAgICByZXR1cm4ge2NsaWVudFgsIGNsaWVudFl9O1xuICAgIH1cblxuICAgIGNvbnN0IHN0YXJ0U0UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KHN0YXJ0RXZlbnRPYmopO1xuICAgIGNvbnN0IHttb3ZlOiBtb3ZlSGFuZGxlciwgdXA6IHVwSGFuZGxlcn0gPSBzdGFydEhhbmRsZXIoc3RhcnRTRSwgc3RhcnRFdmVudE9iaik7XG5cbiAgICBmdW5jdGlvbiBnZXRUb3VjaChlOiBUb3VjaEV2ZW50KSB7XG4gICAgICAgIHJldHVybiBBcnJheS5mcm9tKGUuY2hhbmdlZFRvdWNoZXMpLmZpbmQoXG4gICAgICAgICAgICAoe2lkZW50aWZpZXI6IGlkfSkgPT4gaWQgPT09IHRvdWNoSWQsXG4gICAgICAgICkhO1xuICAgIH1cblxuICAgIGNvbnN0IG9uUG9pbnRlck1vdmUgPSB0aHJvdHRsZSgoZSkgPT4ge1xuICAgICAgICBjb25zdCBzZSA9IGdldFN3aXBlRXZlbnRPYmplY3QoZSk7XG4gICAgICAgIG1vdmVIYW5kbGVyKHNlLCBlKTtcbiAgICB9KTtcblxuICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgdW5zdWJzY3JpYmUoKTtcbiAgICAgICAgY29uc3Qgc2UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KGUpO1xuICAgICAgICB1cEhhbmRsZXIoc2UsIGUpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHVuc3Vic2NyaWJlKCkge1xuICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlKTtcbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwKTtcbiAgICB9XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCwge3Bhc3NpdmU6IHRydWV9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVN3aXBlSGFuZGxlcihzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyKTogKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiB2b2lkIHtcbiAgICByZXR1cm4gKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBvblN3aXBlU3RhcnQoZSwgc3RhcnRIYW5kbGVyKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEZvbnRMaXN0KCk6IFByb21pc2U8c3RyaW5nW10+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8c3RyaW5nW10+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGlmICghY2hyb21lLmZvbnRTZXR0aW5ncykge1xuICAgICAgICAgICAgLy8gVG9kbzogUmVtb3ZlIGl0IGFzIHNvb24gYXMgRmlyZWZveCBhbmQgRWRnZSBnZXQgc3VwcG9ydC5cbiAgICAgICAgICAgIHJlc29sdmUoW1xuICAgICAgICAgICAgICAgICdzZXJpZicsXG4gICAgICAgICAgICAgICAgJ3NhbnMtc2VyaWYnLFxuICAgICAgICAgICAgICAgICdtb25vc3BhY2UnLFxuICAgICAgICAgICAgICAgICdjdXJzaXZlJyxcbiAgICAgICAgICAgICAgICAnZmFudGFzeScsXG4gICAgICAgICAgICAgICAgJ3N5c3RlbS11aScsXG4gICAgICAgICAgICBdKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjaHJvbWUuZm9udFNldHRpbmdzLmdldEZvbnRMaXN0KChsaXN0KSA9PiB7XG4gICAgICAgICAgICBjb25zdCBmb250cyA9IGxpc3QubWFwKChmKSA9PiBmLmZvbnRJZCk7XG4gICAgICAgICAgICByZXNvbHZlKGZvbnRzKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbnR5cGUgRXh0ZW5zaW9uUGFnZSA9ICdkZXZ0b29scycgfCAnb3B0aW9ucycgfCAnc3R5bGVzaGVldC1lZGl0b3InO1xuXG4vLyBUT0RPKEFudG9uKTogVGhlcmUgbXVzdCBiZSBhIGJldHRlciB3YXkgdG8gZG8gdGhpc1xuLy8gVGhpcyBmdW5jdGlvbiBwaW5nLXBvbmdzIGEgbWVzc2FnZSB0byBwb3NzaWJsZSBEZXZUb29scyBwb3B1cHMuXG4vLyBUaGlzIGZ1bmN0aW9uIHNob3VsZCBoYXZlIHJlYXNvbmFibGUgcGVyZm9ybWFuY2Ugc2luY2UgaXQgc2VuZHNcbi8vIG1lc3NhZ2VzIG9ubHkgdG8gcG9wdXBzIGFuZCBub3QgcmVndWxhciB3aW5kb3dzLlxuYXN5bmMgZnVuY3Rpb24gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLndpbmRvd3MuZ2V0QWxsKHtcbiAgICAgICAgICAgIHBvcHVsYXRlOiB0cnVlLFxuICAgICAgICAgICAgd2luZG93VHlwZXM6IFsncG9wdXAnXSxcbiAgICAgICAgfSwgKHcpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3BvbnNlczogQXJyYXk8UHJvbWlzZTxzdHJpbmc+PiA9IFtdO1xuICAgICAgICAgICAgbGV0IGZvdW5kID0gZmFsc2U7XG4gICAgICAgICAgICBmb3IgKGNvbnN0IHdpbmRvdyBvZiB3KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcmVzcG9uc2UgPSBjaHJvbWUudGFicy5zZW5kTWVzc2FnZTxzdHJpbmcsICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BvbmcnPih3aW5kb3cudGFicyFbMF0hLmlkISwgJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcGluZycsIHtmcmFtZUlkOiAwfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2UudGhlbigocmVzcG9uc2UpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHJlc3BvbnNlID09PSAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19wb25nJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgZm91bmQgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZSh3aW5kb3cudGFicyFbMF0pO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2VzLnB1c2gocmVzcG9uc2UpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgUHJvbWlzZS5hbGwocmVzcG9uc2VzKS50aGVuKCgpID0+ICFmb3VuZCAmJiByZXNvbHZlKG51bGwpKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGdldEV4dGVuc2lvblBhZ2VUYWIodXJsOiBzdHJpbmcpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICByZXR1cm4gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpO1xuICAgIH1cbiAgICByZXR1cm4gbmV3IFByb21pc2U8Y2hyb21lLnRhYnMuVGFiPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUudGFicy5xdWVyeSh7XG4gICAgICAgICAgICB1cmwsXG4gICAgICAgIH0sIChbdGFiXSkgPT4gcmVzb2x2ZSh0YWIgfHwgbnVsbCkpO1xuICAgIH0pO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkV4dGVuc2lvblBhZ2UocGFnZTogRXh0ZW5zaW9uUGFnZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHVybCA9IGNocm9tZS5ydW50aW1lLmdldFVSTChgL3VpLyR7cGFnZX0vaW5kZXguaHRtbGApO1xuICAgIGlmIChpc01vYmlsZSB8fCBwYWdlID09PSAnb3B0aW9ucycpIHtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uUGFnZVRhYiA9IGF3YWl0IGdldEV4dGVuc2lvblBhZ2VUYWIodXJsKTtcbiAgICAgICAgaWYgKGV4dGVuc2lvblBhZ2VUYWIgIT09IG51bGwpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLnVwZGF0ZShleHRlbnNpb25QYWdlVGFiLmlkISwge2FjdGl2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUudGFicy5jcmVhdGUoe3VybH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBleHRlbnNpb25QYWdlVGFiID0gYXdhaXQgZ2V0RXh0ZW5zaW9uUGFnZVRhYih1cmwpO1xuICAgICAgICBpZiAoZXh0ZW5zaW9uUGFnZVRhYiAhPT0gbnVsbCkge1xuICAgICAgICAgICAgY2hyb21lLndpbmRvd3MudXBkYXRlKGV4dGVuc2lvblBhZ2VUYWIud2luZG93SWQsIHtmb2N1c2VkOiB0cnVlfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNocm9tZS53aW5kb3dzLmNyZWF0ZSh7XG4gICAgICAgICAgICAgICAgdHlwZTogJ3BvcHVwJyxcbiAgICAgICAgICAgICAgICB1cmwsXG4gICAgICAgICAgICAgICAgd2lkdGg6IDgwMCxcbiAgICAgICAgICAgICAgICBoZWlnaHQ6IDYwMCxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJpbXBvcnQge2NsYXNzZXN9IGZyb20gJy4uL3V0aWxzJztcblxuZnVuY3Rpb24gdG9BcnJheTxUPih4OiBUIHwgVFtdKTogVFtdIHtcbiAgICByZXR1cm4gQXJyYXkuaXNBcnJheSh4KSA/IHggOiBbeF07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUNsYXNzKFxuICAgIGNsczogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0gfCBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fT4sXG4gICAgcHJvcHNDbHM6IHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9IHwgQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0+IHwgdW5kZWZpbmVkXG4pOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vcm1hbGl6ZWQgPSB0b0FycmF5KGNscykuY29uY2F0KHRvQXJyYXkocHJvcHNDbHMpKTtcbiAgICByZXR1cm4gY2xhc3NlcyguLi5ub3JtYWxpemVkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG9taXRBdHRycyhvbWl0OiBzdHJpbmdbXSwgYXR0cnM6IE1hbGV2aWMuTm9kZUF0dHJzKTogTWFsZXZpYy5Ob2RlQXR0cnM8RWxlbWVudCwgRWxlbWVudD4ge1xuICAgIGNvbnN0IHJlc3VsdDogTWFsZXZpYy5Ob2RlQXR0cnMgPSB7fTtcbiAgICBPYmplY3Qua2V5cyhhdHRycykuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICAgIGlmIChvbWl0LmluZGV4T2Yoa2V5KSA8IDApIHtcbiAgICAgICAgICAgIHJlc3VsdFtrZXldID0gYXR0cnNba2V5XTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiByZXN1bHQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0VsZW1lbnRIaWRkZW4oZWxlbWVudDogSFRNTEVsZW1lbnQpOiBib29sZWFuIHtcbiAgICByZXR1cm4gZWxlbWVudC5vZmZzZXRQYXJlbnQgPT09IG51bGw7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCdXR0b24ocHJvcHM6IE1hbGV2aWMuTm9kZUF0dHJzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygnYnV0dG9uJywgcHJvcHMuY2xhc3MpO1xuICAgIGNvbnN0IGF0dHJzID0gb21pdEF0dHJzKFsnY2xhc3MnXSwgcHJvcHMpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJ1dHRvbiBjbGFzcz17Y2xzfSB7Li4uYXR0cnN9PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJidXR0b25fX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW59XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvYnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBDaGVja0JveChwcm9wczogTWFsZXZpYy5Ob2RlQXR0cnMsIC4uLmNoaWxkcmVuOiBNYWxldmljLkNoaWxkW10pIHtcbiAgICBjb25zdCBjbHMgPSBtZXJnZUNsYXNzKCdjaGVja2JveCcsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJywgJ2NoZWNrZWQnLCAnb25jaGFuZ2UnXSwgcHJvcHMpO1xuICAgIGNvbnN0IGNoZWNrID0gKGRvbU5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IGRvbU5vZGUuY2hlY2tlZCA9IEJvb2xlYW4ocHJvcHMuY2hlY2tlZCk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8bGFiZWwgY2xhc3M9e2Nsc30gey4uLmF0dHJzfT5cbiAgICAgICAgICAgIDxpbnB1dFxuICAgICAgICAgICAgICAgIGNsYXNzPVwiY2hlY2tib3hfX2lucHV0XCJcbiAgICAgICAgICAgICAgICB0eXBlPVwiY2hlY2tib3hcIlxuICAgICAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmNoZWNrZWR9XG4gICAgICAgICAgICAgICAgb25jaGFuZ2U9e3Byb3BzLm9uY2hhbmdlfVxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtjaGVja31cbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNoZWNrYm94X19jaGVja21hcmtcIj48L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNoZWNrYm94X19jb250ZW50XCI+e2NoaWxkcmVufTwvc3Bhbj5cbiAgICAgICAgPC9sYWJlbD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZnVuY3Rpb24gQ29udHJvbEdyb3VwKFxuICAgIHByb3BzOiB7Y2xhc3M/OiBzdHJpbmd9LFxuICAgIGNvbnRyb2w6IE1hbGV2aWMuU3BlYyxcbiAgICBkZXNjcmlwdGlvbjogTWFsZXZpYy5TcGVjLFxuKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICB7Y29udHJvbH1cbiAgICAgICAgICAgIHtkZXNjcmlwdGlvbn1cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmZ1bmN0aW9uIENvbnRyb2wocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2NvbnRyb2wnLCBwcm9wcy5jbGFzc119ID5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gRGVzY3JpcHRpb24ocHJvcHM6IHtjbGFzcz86IHN0cmluZ30sIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSkge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzcGFuIGNsYXNzPXtbJ2NvbnRyb2wtZ3JvdXBfX2Rlc2NyaXB0aW9uJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIHsuLi5jb250ZW50fVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihDb250cm9sR3JvdXAsIHtDb250cm9sLCBEZXNjcmlwdGlvbn0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IENoZWNrQm94IGZyb20gJy4uL2NoZWNrYm94JztcbmltcG9ydCBDb250cm9sR3JvdXAgZnJvbSAnLi4vY29udHJvbC1ncm91cC9jb250cm9sLWdyb3VwJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQ2hlY2tCdXR0b24ocHJvcHM6IHtjaGVja2VkOiBib29sZWFuOyBsYWJlbDogc3RyaW5nOyBkZXNjcmlwdGlvbjogc3RyaW5nOyBvbkNoYW5nZTogKGNoZWNrZWQ6IGJvb2xlYW4pID0+IHZvaWR9KSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cCBjbGFzcz1cImNoZWNrLWJ1dHRvblwiPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImNoZWNrLWJ1dHRvbl9fY2hlY2tib3hcIlxuICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5jaGVja2VkfVxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBwcm9wcy5vbkNoYW5nZShlLnRhcmdldC5jaGVja2VkKX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIHtwcm9wcy5sYWJlbH1cbiAgICAgICAgICAgICAgICA8L0NoZWNrQm94PlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24gY2xhc3M9XCJjaGVjay1idXR0b25fX2Rlc2NyaXB0aW9uXCI+XG4gICAgICAgICAgICAgICAge3Byb3BzLmRlc2NyaXB0aW9ufVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICk7XG59XG4iLCIvLyBldmFsTWF0aCBpcyBhIGZ1bmN0aW9uIHRoYXQncyBhYmxlIHRvIGV2YWx1YXRlcyBhIG1hdGhlbWF0aWNhbCBleHByZXNzaW9uIGFuZCByZXR1cm4gaXQncyBvdXRwdXQuXG4vL1xuLy8gSW50ZXJuYWxseSBpdCB1c2VzIHRoZSBTaHVudGluZyBZYXJkIGFsZ29yaXRobS4gRmlyc3QgaXQgcHJvZHVjZXMgYSByZXZlcnNlIHBvbGlzaCBub3RhdGlvbihSUE4pIHN0YWNrLlxuLy8gRXhhbXBsZTogMSArIDIgKiAzIC0+IFsxLCAyLCAzLCAqLCArXSB3aGljaCB3aXRoIHBhcmVudGhlc2VzIG1lYW5zIDEgKDIgMyAqKSArXG4vL1xuLy8gVGhlbiBpdCBldmFsdWF0ZXMgdGhlIFJQTiBzdGFjayBhbmQgcmV0dXJucyB0aGUgb3V0cHV0LlxuZXhwb3J0IGZ1bmN0aW9uIGV2YWxNYXRoKGV4cHJlc3Npb246IHN0cmluZyk6IG51bWJlciB7XG4gICAgLy8gU3RhY2sgd2hlcmUgb3BlcmF0b3JzICYgbnVtYmVycyBhcmUgc3RvcmVkIGluIFJQTi5cbiAgICBjb25zdCBycG5TdGFjazogc3RyaW5nW10gPSBbXTtcbiAgICAvLyBUaGUgd29ya2luZyBzdGFjayB3aGVyZSBuZXcgdG9rZW5zIGFyZSBwdXNoZWQuXG4gICAgY29uc3Qgd29ya2luZ1N0YWNrOiBzdHJpbmdbXSA9IFtdO1xuXG4gICAgbGV0IGxhc3RUb2tlbjogc3RyaW5nIHwgdW5kZWZpbmVkO1xuICAgIC8vIEl0ZXJhdGUgb3ZlciB0aGUgZXhwcmVzc2lvbi5cbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gZXhwcmVzc2lvbi5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCB0b2tlbiA9IGV4cHJlc3Npb25baV07XG5cbiAgICAgICAgLy8gU2tpcCBpZiB0aGUgdG9rZW4gaXMgZW1wdHkgb3IgYSB3aGl0ZXNwYWNlLlxuICAgICAgICBpZiAoIXRva2VuIHx8IHRva2VuID09PSAnICcpIHtcbiAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSXMgdGhlIHRva2VuIGEgb3BlcmF0b3I/XG4gICAgICAgIGlmIChvcGVyYXRvcnMuaGFzKHRva2VuKSkge1xuICAgICAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHRva2VuKTtcblxuICAgICAgICAgICAgLy8gR28gdHJvdWdoIHRoZSB3b3JraW5nc3RhY2sgYW5kIGRldGVybWluZSBpdCdzIHBsYWNlIGluIHRoZSB3b3JraW5nU3RhY2tcbiAgICAgICAgICAgIHdoaWxlICh3b3JraW5nU3RhY2subGVuZ3RoKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgY3VycmVudE9wID0gb3BlcmF0b3JzLmdldCh3b3JraW5nU3RhY2tbMF0pO1xuICAgICAgICAgICAgICAgIGlmICghY3VycmVudE9wKSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIC8vIElzIHRoZSBjdXJyZW50IG9wZXJhdGlvbiBlcXVhbCBvciBsZXNzIHRoYW4gdGhlIGN1cnJlbnQgb3BlcmF0aW9uP1xuICAgICAgICAgICAgICAgIC8vIFRoZW4gbW92ZSB0aGF0IG9wZXJhdGlvbiB0byB0aGUgcnBuU3RhY2suXG4gICAgICAgICAgICAgICAgaWYgKG9wIS5sZXNzT3JFcXVhbFRoYW4oY3VycmVudE9wKSkge1xuICAgICAgICAgICAgICAgICAgICBycG5TdGFjay5wdXNoKHdvcmtpbmdTdGFjay5zaGlmdCgpISk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gQWRkIHRoZSBvcGVyYXRpb24gdG8gdGhlIHdvcmtpbmdTdGFjay5cbiAgICAgICAgICAgIHdvcmtpbmdTdGFjay51bnNoaWZ0KHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIHdhcyB0aGUgbGFzdCB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICB9IGVsc2UgaWYgKCFsYXN0VG9rZW4gfHwgb3BlcmF0b3JzLmhhcyhsYXN0VG9rZW4pKSB7XG4gICAgICAgICAgICBycG5TdGFjay5wdXNoKHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIGp1c3QgYXBwZW5kIHRoZSByZXN1bHQgdG8gdGhlIGxhc3QgdG9rZW4oZS5nLiBtdWx0aXBsZSBkaWdpdHMgbnVtYmVycykuXG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBycG5TdGFja1tycG5TdGFjay5sZW5ndGggLSAxXSArPSB0b2tlbjtcbiAgICAgICAgfVxuICAgICAgICAvLyBTZXQgdGhlIGxhc3QgdG9rZW4uXG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2VuO1xuICAgIH1cblxuICAgIC8vIFB1c2ggdGhlIHdvcmtpbmcgc3RhY2sgb24gdG9wIG9mIHRoZSBycG5TdGFjay5cbiAgICBycG5TdGFjay5wdXNoKC4uLndvcmtpbmdTdGFjayk7XG5cbiAgICAvLyBOb3cgZXZhbHVhdGUgdGhlIHJwblN0YWNrLlxuICAgIGNvbnN0IHN0YWNrOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBycG5TdGFjay5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBvcCA9IG9wZXJhdG9ycy5nZXQocnBuU3RhY2tbaV0pO1xuICAgICAgICBpZiAob3ApIHtcbiAgICAgICAgICAgIC8vIEdldCB0aGUgYXJndW1lbnRzIG9mIGZvciB0aGUgb3BlcmF0aW9uKGZpcnN0IHR3byBpbiB0aGUgc3RhY2spLlxuICAgICAgICAgICAgY29uc3QgYXJncyA9IHN0YWNrLnNwbGljZSgwLCAyKTtcbiAgICAgICAgICAgIC8vIEV4Y3V0ZSBpdCwgYmVjYXVzZSBvZiByZXZlcnNlIG5vdGF0aW9uIHdlIGZpcnN0IHBhc3Mgc2Vjb25kIGl0ZW0gdGhlbiB0aGUgZmlyc3QgaXRlbS5cbiAgICAgICAgICAgIHN0YWNrLnB1c2gob3AuZXhlYyhhcmdzWzFdLCBhcmdzWzBdKSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBBZGQgdGhlIG51bWJlciB0byB0aGUgc3RhY2suXG4gICAgICAgICAgICBzdGFjay51bnNoaWZ0KHBhcnNlRmxvYXQocnBuU3RhY2tbaV0pKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBzdGFja1swXTtcbn1cblxuLy8gT3BlcmF0b3IgY2xhc3MgIGRlZmluZXMgYSBvcGVyYXRvciB0aGF0IGNhbiBiZSBwYXJzZWQgJiBldmFsdWF0ZWQgYnkgZXZhbE1hdGguXG5jbGFzcyBPcGVyYXRvciB7XG4gICAgcHJpdmF0ZSBwcmVjZW5kY2U6IG51bWJlcjtcbiAgICBwcml2YXRlIGV4ZWNNZXRob2Q6IChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpID0+IG51bWJlcjtcblxuICAgIGNvbnN0cnVjdG9yKHByZWNlZGVuY2U6IG51bWJlciwgbWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXIpIHtcbiAgICAgICAgdGhpcy5wcmVjZW5kY2UgPSBwcmVjZWRlbmNlO1xuICAgICAgICB0aGlzLmV4ZWNNZXRob2QgPSBtZXRob2Q7XG4gICAgfVxuXG4gICAgZXhlYyhsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIge1xuICAgICAgICByZXR1cm4gdGhpcy5leGVjTWV0aG9kKGxlZnQsIHJpZ2h0KTtcbiAgICB9XG5cbiAgICBsZXNzT3JFcXVhbFRoYW4ob3A6IE9wZXJhdG9yKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZWNlbmRjZSA8PSBvcC5wcmVjZW5kY2U7XG4gICAgfVxufVxuXG5jb25zdCBvcGVyYXRvcnM6IFJlYWRvbmx5PE1hcDxzdHJpbmcsIE9wZXJhdG9yPj4gPSBuZXcgTWFwKFtcbiAgICBbJysnLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICsgcmlnaHQpXSxcbiAgICBbJy0nLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC0gcmlnaHQpXSxcbiAgICBbJyonLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICogcmlnaHQpXSxcbiAgICBbJy8nLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC8gcmlnaHQpXSxcbl0pO1xuIiwiaW1wb3J0IHtpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkfSBmcm9tICcuL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcbmxldCBvdmVycmlkZTogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuXG5sZXQgcXVlcnk6IE1lZGlhUXVlcnlMaXN0IHwgbnVsbCA9IG51bGw7XG5jb25zdCBvbkNoYW5nZTogKHttYXRjaGVzfToge21hdGNoZXM6IGJvb2xlYW59KSA9PiB2b2lkID0gKHttYXRjaGVzfSkgPT4gbGlzdGVuZXJzLmZvckVhY2goKGxpc3RlbmVyKSA9PiBsaXN0ZW5lcihtYXRjaGVzKSk7XG5jb25zdCBsaXN0ZW5lcnMgPSBuZXcgU2V0PChpc0Rhcms6IGJvb2xlYW4pID0+IHZvaWQ+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBydW5Db2xvclNjaGVtZUNoYW5nZURldGVjdG9yKGNhbGxiYWNrOiAoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgbGlzdGVuZXJzLmFkZChjYWxsYmFjayk7XG4gICAgaWYgKHF1ZXJ5KSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgcXVlcnkgPSBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJyk7XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgLy8gTWVkaWFRdWVyeUxpc3QgY2hhbmdlIGV2ZW50IGlzIG5vdCBjYW5jZWxsYWJsZSBhbmQgZG9lcyBub3QgYnViYmxlXG4gICAgICAgIHF1ZXJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIG9uQ2hhbmdlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBxdWVyeS5hZGRMaXN0ZW5lcihvbkNoYW5nZSk7XG4gICAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RvcENvbG9yU2NoZW1lQ2hhbmdlRGV0ZWN0b3IoKTogdm9pZCB7XG4gICAgaWYgKCFxdWVyeSB8fCAhb25DaGFuZ2UpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoaXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZCkge1xuICAgICAgICBxdWVyeS5yZW1vdmVFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbiAgICBsaXN0ZW5lcnMuY2xlYXIoKTtcbiAgICBxdWVyeSA9IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlbXVsYXRlQ29sb3JTY2hlbWUoY29sb3JTY2hlbWU6ICdsaWdodCcgfCAnZGFyaycpOiB2b2lkIHtcbiAgICBpZiAoX19URVNUX18pIHtcbiAgICAgICAgY29uc3QgaXNEYXJrID0gY29sb3JTY2hlbWUgPT09ICdkYXJrJztcbiAgICAgICAgb3ZlcnJpZGUgPSBpc0Rhcms7XG4gICAgICAgIGxpc3RlbmVycy5mb3JFYWNoKChsKSA9PiBsKGlzRGFyaykpO1xuICAgIH1cbn1cblxuZXhwb3J0IGNvbnN0IGlzU3lzdGVtRGFya01vZGVFbmFibGVkID0gKCk6IGJvb2xlYW4gPT4gKF9fVEVTVF9fICYmIHR5cGVvZiBvdmVycmlkZSA9PT0gJ2Jvb2xlYW4nKSA/IG92ZXJyaWRlIDogKHF1ZXJ5IHx8IG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKSkubWF0Y2hlcztcbiIsImV4cG9ydCBpbnRlcmZhY2UgVGV4dFJhbmdlIHtcbiAgICBzdGFydDogbnVtYmVyO1xuICAgIGVuZDogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dFBvc2l0aW9uTWVzc2FnZSh0ZXh0OiBzdHJpbmcsIGluZGV4OiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGlmICghaXNGaW5pdGUoaW5kZXgpKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgV3JvbmcgY2hhciBpbmRleCAke2luZGV4fWApO1xuICAgIH1cbiAgICBsZXQgbWVzc2FnZSA9ICcnO1xuICAgIGxldCBsaW5lID0gMDtcbiAgICBsZXQgcHJldkxuOiBudW1iZXI7XG4gICAgbGV0IG5leHRMbiA9IDA7XG4gICAgZG8ge1xuICAgICAgICBsaW5lKys7XG4gICAgICAgIHByZXZMbiA9IG5leHRMbjtcbiAgICAgICAgbmV4dExuID0gdGV4dC5pbmRleE9mKCdcXG4nLCBwcmV2TG4gKyAxKTtcbiAgICB9IHdoaWxlIChuZXh0TG4gPj0gMCAmJiBuZXh0TG4gPD0gaW5kZXgpO1xuICAgIGNvbnN0IGNvbHVtbiA9IGluZGV4IC0gcHJldkxuO1xuICAgIG1lc3NhZ2UgKz0gYGxpbmUgJHtsaW5lfSwgY29sdW1uICR7Y29sdW1ufWA7XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBpZiAoaW5kZXggPCB0ZXh0Lmxlbmd0aCkge1xuICAgICAgICBtZXNzYWdlICs9IHRleHQuc3Vic3RyaW5nKHByZXZMbiArIDEsIG5leHRMbik7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyh0ZXh0Lmxhc3RJbmRleE9mKCdcXG4nKSArIDEpO1xuICAgIH1cbiAgICBtZXNzYWdlICs9ICdcXG4nO1xuICAgIG1lc3NhZ2UgKz0gYCR7bmV3IEFycmF5KGNvbHVtbikuam9pbignLScpfV5gO1xuICAgIHJldHVybiBtZXNzYWdlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dERpZmZJbmRleChhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gICAgY29uc3Qgc2hvcnQgPSBNYXRoLm1pbihhLmxlbmd0aCwgYi5sZW5ndGgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2hvcnQ7IGkrKykge1xuICAgICAgICBpZiAoYVtpXSAhPT0gYltpXSkge1xuICAgICAgICAgICAgcmV0dXJuIGk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgaWYgKGEubGVuZ3RoICE9PSBiLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gc2hvcnQ7XG4gICAgfVxuICAgIHJldHVybiAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQXJyYXkodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICAgIHJldHVybiB0ZXh0LnJlcGxhY2UoL1xcci9nLCAnJylcbiAgICAgICAgLnNwbGl0KCdcXG4nKVxuICAgICAgICAubWFwKChzKSA9PiBzLnRyaW0oKSlcbiAgICAgICAgLmZpbHRlcigocykgPT4gcyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRBcnJheShhcnI6IHJlYWRvbmx5IHN0cmluZ1tdKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYXJyLmNvbmNhdCgnJykuam9pbignXFxuJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBtYXRjaGVzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKG1bZ3JvdXBdKTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzV2l0aE9mZnNldHMocmVnZXg6IFJlZ0V4cCwgaW5wdXQ6IHN0cmluZywgZ3JvdXAgPSAwKTogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiB7XG4gICAgY29uc3QgbWF0Y2hlczogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKHt0ZXh0OiBtW2dyb3VwXSwgb2Zmc2V0OiBtLmluZGV4IX0pO1xuICAgIH1cbiAgICByZXR1cm4gbWF0Y2hlcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFN0cmluZ1NpemUodmFsdWU6IHN0cmluZyk6IG51bWJlciB7XG4gICAgcmV0dXJuIHZhbHVlLmxlbmd0aCAqIDI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRIYXNoQ29kZSh0ZXh0OiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IGxlbiA9IHRleHQubGVuZ3RoO1xuICAgIGxldCBoYXNoID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgICAgIGhhc2ggPSAoKGhhc2ggPDwgNSkgLSBoYXNoICsgYykgJiA0Mjk0OTY3Mjk1O1xuICAgIH1cbiAgICByZXR1cm4gaGFzaDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVzY2FwZVJlZ0V4cFNwZWNpYWxDaGFycyhpbnB1dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gaW5wdXQucmVwbGFjZUFsbCgvW1xcXiQuKis/XFwoXFwpXFxbXFxde318XFwtXFxcXF0vZywgJ1xcXFwkJicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0UGFyZW50aGVzZXNSYW5nZShpbnB1dDogc3RyaW5nLCBzZWFyY2hTdGFydEluZGV4ID0gMCk6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIHJldHVybiBnZXRPcGVuQ2xvc2VSYW5nZShpbnB1dCwgc2VhcmNoU3RhcnRJbmRleCwgJygnLCAnKScsIFtdKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldE9wZW5DbG9zZVJhbmdlKFxuICAgIGlucHV0OiBzdHJpbmcsXG4gICAgc2VhcmNoU3RhcnRJbmRleDogbnVtYmVyLFxuICAgIG9wZW5Ub2tlbjogc3RyaW5nLFxuICAgIGNsb3NlVG9rZW46IHN0cmluZyxcbiAgICBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSxcbik6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIGxldCBpbmRleE9mOiAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IG51bWJlcjtcbiAgICBpZiAoZXhjbHVkZVJhbmdlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5wdXQuaW5kZXhPZih0b2tlbiwgcG9zKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBpbmRleE9mID0gKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCB0b2tlbiwgcG9zLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG5cbiAgICBjb25zdCB7bGVuZ3RofSA9IGlucHV0O1xuICAgIGxldCBkZXB0aCA9IDA7XG4gICAgbGV0IGZpcnN0T3BlbkluZGV4ID0gLTE7XG4gICAgZm9yIChsZXQgaSA9IHNlYXJjaFN0YXJ0SW5kZXg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBmaXJzdE9wZW5JbmRleCA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc3QgY2xvc2VJbmRleCA9IGluZGV4T2YoY2xvc2VUb2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAoY2xvc2VJbmRleCA8IDApIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwIHx8IGNsb3NlSW5kZXggPD0gb3BlbkluZGV4KSB7XG4gICAgICAgICAgICAgICAgZGVwdGgtLTtcbiAgICAgICAgICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHtzdGFydDogZmlyc3RPcGVuSW5kZXgsIGVuZDogY2xvc2VJbmRleCArIDF9O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBpID0gY2xvc2VJbmRleDtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgZGVwdGgrKztcbiAgICAgICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBpbmRleE9mRXhjbHVkaW5nKGlucHV0OiBzdHJpbmcsIHNlYXJjaDogc3RyaW5nLCBwb3NpdGlvbjogbnVtYmVyLCBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSkge1xuICAgIGNvbnN0IGkgPSBpbnB1dC5pbmRleE9mKHNlYXJjaCwgcG9zaXRpb24pO1xuICAgIGNvbnN0IGV4Y2x1c2lvbiA9IGV4Y2x1ZGVSYW5nZXMuZmluZCgocikgPT4gaSA+PSByLnN0YXJ0ICYmIGkgPCByLmVuZCk7XG4gICAgaWYgKGV4Y2x1c2lvbikge1xuICAgICAgICByZXR1cm4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VhcmNoLCBleGNsdXNpb24uZW5kLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG4gICAgcmV0dXJuIGk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdEV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZXBhcmF0b3I6IHN0cmluZywgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgcGFydHM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IGNvbW1hSW5kZXggPSAtMTtcbiAgICBsZXQgY3VyckluZGV4ID0gMDtcbiAgICB3aGlsZSAoKGNvbW1hSW5kZXggPSBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCBzZXBhcmF0b3IsIGN1cnJJbmRleCwgZXhjbHVkZVJhbmdlcykpID49IDApIHtcbiAgICAgICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4LCBjb21tYUluZGV4KS50cmltKCkpO1xuICAgICAgICBjdXJySW5kZXggPSBjb21tYUluZGV4ICsgMTtcbiAgICB9XG4gICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4KS50cmltKCkpO1xuICAgIHJldHVybiBwYXJ0cztcbn1cbiIsImltcG9ydCB7ZXZhbE1hdGh9IGZyb20gJy4vbWF0aC1ldmFsJztcbmltcG9ydCB7aXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWR9IGZyb20gJy4vbWVkaWEtcXVlcnknO1xuaW1wb3J0IHtnZXRQYXJlbnRoZXNlc1JhbmdlfSBmcm9tICcuL3RleHQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJHQkEge1xuICAgIHI6IG51bWJlcjtcbiAgICBnOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSFNMQSB7XG4gICAgaDogbnVtYmVyO1xuICAgIHM6IG51bWJlcjtcbiAgICBsOiBudW1iZXI7XG4gICAgYT86IG51bWJlcjtcbn1cblxuY29uc3QgaHNsYVBhcnNlQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgSFNMQT4oKTtcbmNvbnN0IHJnYmFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFJHQkE+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbG9yV2l0aENhY2hlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgICRjb2xvciA9ICRjb2xvci50cmltKCk7XG4gICAgaWYgKHJnYmFQYXJzZUNhY2hlLmhhcygkY29sb3IpKSB7XG4gICAgICAgIHJldHVybiByZ2JhUGFyc2VDYWNoZS5nZXQoJGNvbG9yKSE7XG4gICAgfVxuICAgIC8vIFdlIGNhbm5vdCBfcmVhbGx5XyBwYXJzZSBhbnkgY29sb3Igd2hpY2ggaGFzIHRoZSBjYWxjKCkgZXhwcmVzc2lvbixcbiAgICAvLyBzbyB3ZSB0cnkgb3VyIGJlc3QgdG8gcmVtb3ZlIHRob3NlIGFuZCB0aGVuIHBhcnNlIHRoZSB2YWx1ZS5cbiAgICBpZiAoJGNvbG9yLmluY2x1ZGVzKCdjYWxjKCcpKSB7XG4gICAgICAgICRjb2xvciA9IGxvd2VyQ2FsY0V4cHJlc3Npb24oJGNvbG9yKTtcbiAgICB9XG4gICAgY29uc3QgY29sb3IgPSBwYXJzZSgkY29sb3IpO1xuICAgIGlmIChjb2xvcikge1xuICAgICAgICByZ2JhUGFyc2VDYWNoZS5zZXQoJGNvbG9yLCBjb2xvcik7XG4gICAgICAgIHJldHVybiBjb2xvcjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVRvSFNMV2l0aENhY2hlKGNvbG9yOiBzdHJpbmcpOiBIU0xBIHwgbnVsbCB7XG4gICAgaWYgKGhzbGFQYXJzZUNhY2hlLmhhcyhjb2xvcikpIHtcbiAgICAgICAgcmV0dXJuIGhzbGFQYXJzZUNhY2hlLmdldChjb2xvcikhO1xuICAgIH1cbiAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKGNvbG9yKTtcbiAgICBpZiAoIXJnYikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgaHNsID0gcmdiVG9IU0wocmdiKTtcbiAgICBoc2xhUGFyc2VDYWNoZS5zZXQoY29sb3IsIGhzbCk7XG4gICAgcmV0dXJuIGhzbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JDYWNoZSgpOiB2b2lkIHtcbiAgICBoc2xhUGFyc2VDYWNoZS5jbGVhcigpO1xuICAgIHJnYmFQYXJzZUNhY2hlLmNsZWFyKCk7XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9SR0Ioe2gsIHMsIGwsIGEgPSAxfTogSFNMQSk6IFJHQkEge1xuICAgIGlmIChzID09PSAwKSB7XG4gICAgICAgIGNvbnN0IFtyLCBiLCBnXSA9IFtsLCBsLCBsXS5tYXAoKHgpID0+IE1hdGgucm91bmQoeCAqIDI1NSkpO1xuICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgIH1cblxuICAgIGNvbnN0IGMgPSAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpICogcztcbiAgICBjb25zdCB4ID0gYyAqICgxIC0gTWF0aC5hYnMoKGggLyA2MCkgJSAyIC0gMSkpO1xuICAgIGNvbnN0IG0gPSBsIC0gYyAvIDI7XG4gICAgY29uc3QgW3IsIGcsIGJdID0gKFxuICAgICAgICBoIDwgNjAgPyBbYywgeCwgMF0gOlxuICAgICAgICAgICAgaCA8IDEyMCA/IFt4LCBjLCAwXSA6XG4gICAgICAgICAgICAgICAgaCA8IDE4MCA/IFswLCBjLCB4XSA6XG4gICAgICAgICAgICAgICAgICAgIGggPCAyNDAgPyBbMCwgeCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgaCA8IDMwMCA/IFt4LCAwLCBjXSA6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgW2MsIDAsIHhdXG4gICAgKS5tYXAoKG4pID0+IE1hdGgucm91bmQoKG4gKyBtKSAqIDI1NSkpO1xuXG4gICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbn1cblxuLy8gaHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvSFNMX2FuZF9IU1ZcbmV4cG9ydCBmdW5jdGlvbiByZ2JUb0hTTCh7cjogcjI1NSwgZzogZzI1NSwgYjogYjI1NSwgYSA9IDF9OiBSR0JBKTogSFNMQSB7XG4gICAgY29uc3QgciA9IHIyNTUgLyAyNTU7XG4gICAgY29uc3QgZyA9IGcyNTUgLyAyNTU7XG4gICAgY29uc3QgYiA9IGIyNTUgLyAyNTU7XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heChyLCBnLCBiKTtcbiAgICBjb25zdCBtaW4gPSBNYXRoLm1pbihyLCBnLCBiKTtcbiAgICBjb25zdCBjID0gbWF4IC0gbWluO1xuXG4gICAgY29uc3QgbCA9IChtYXggKyBtaW4pIC8gMjtcblxuICAgIGlmIChjID09PSAwKSB7XG4gICAgICAgIHJldHVybiB7aDogMCwgczogMCwgbCwgYX07XG4gICAgfVxuXG4gICAgbGV0IGggPSAoXG4gICAgICAgIG1heCA9PT0gciA/ICgoKGcgLSBiKSAvIGMpICUgNikgOlxuICAgICAgICAgICAgbWF4ID09PSBnID8gKChiIC0gcikgLyBjICsgMikgOlxuICAgICAgICAgICAgICAgICgociAtIGcpIC8gYyArIDQpXG4gICAgKSAqIDYwO1xuICAgIGlmIChoIDwgMCkge1xuICAgICAgICBoICs9IDM2MDtcbiAgICB9XG5cbiAgICBjb25zdCBzID0gYyAvICgxIC0gTWF0aC5hYnMoMiAqIGwgLSAxKSk7XG5cbiAgICByZXR1cm4ge2gsIHMsIGwsIGF9O1xufVxuXG5mdW5jdGlvbiB0b0ZpeGVkKG46IG51bWJlciwgZGlnaXRzID0gMCk6IHN0cmluZyB7XG4gICAgY29uc3QgZml4ZWQgPSBuLnRvRml4ZWQoZGlnaXRzKTtcbiAgICBpZiAoZGlnaXRzID09PSAwKSB7XG4gICAgICAgIHJldHVybiBmaXhlZDtcbiAgICB9XG4gICAgY29uc3QgZG90ID0gZml4ZWQuaW5kZXhPZignLicpO1xuICAgIGlmIChkb3QgPj0gMCkge1xuICAgICAgICBjb25zdCB6ZXJvc01hdGNoID0gZml4ZWQubWF0Y2goLzArJC8pO1xuICAgICAgICBpZiAoemVyb3NNYXRjaCkge1xuICAgICAgICAgICAgaWYgKHplcm9zTWF0Y2guaW5kZXggPT09IGRvdCArIDEpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIGRvdCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIHplcm9zTWF0Y2guaW5kZXgpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBmaXhlZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvU3RyaW5nKHJnYjogUkdCQSk6IHN0cmluZyB7XG4gICAgY29uc3Qge3IsIGcsIGIsIGF9ID0gcmdiO1xuICAgIGlmIChhICE9IG51bGwgJiYgYSA8IDEpIHtcbiAgICAgICAgcmV0dXJuIGByZ2JhKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0sICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGByZ2IoJHt0b0ZpeGVkKHIpfSwgJHt0b0ZpeGVkKGcpfSwgJHt0b0ZpeGVkKGIpfSlgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IZXhTdHJpbmcoe3IsIGcsIGIsIGF9OiBSR0JBKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCMkeyhhICE9IG51bGwgJiYgYSA8IDEgPyBbciwgZywgYiwgTWF0aC5yb3VuZChhICogMjU1KV0gOiBbciwgZywgYl0pLm1hcCgoeCkgPT4ge1xuICAgICAgICByZXR1cm4gYCR7eCA8IDE2ID8gJzAnIDogJyd9JHt4LnRvU3RyaW5nKDE2KX1gO1xuICAgIH0pLmpvaW4oJycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBoc2xUb1N0cmluZyhoc2w6IEhTTEEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtoLCBzLCBsLCBhfSA9IGhzbDtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgaHNsYSgke3RvRml4ZWQoaCl9LCAke3RvRml4ZWQocyAqIDEwMCl9JSwgJHt0b0ZpeGVkKGwgKiAxMDApfSUsICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGBoc2woJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lKWA7XG59XG5cbmNvbnN0IHJnYk1hdGNoID0gL15yZ2JhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhzbE1hdGNoID0gL15oc2xhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhleE1hdGNoID0gL14jWzAtOWEtZl0rJC9pO1xuXG5jb25zdCBzdXBwb3J0ZWRDb2xvckZ1bmNzID0gW1xuICAgICdjb2xvcicsXG4gICAgJ2NvbG9yLW1peCcsXG4gICAgJ2h3YicsXG4gICAgJ2xhYicsXG4gICAgJ2xjaCcsXG4gICAgJ29rbGFiJyxcbiAgICAnb2tsY2gnLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IGMgPSAkY29sb3IudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgaWYgKGMuaW5jbHVkZXMoJyhmcm9tICcpKSB7XG4gICAgICAgIGlmIChjLmluZGV4T2YoJyhmcm9tJykgIT09IGMubGFzdEluZGV4T2YoJyhmcm9tJykpIHtcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKHJnYk1hdGNoKSkge1xuICAgICAgICBpZiAoYy5zdGFydHNXaXRoKCdyZ2IoIycpIHx8IGMuc3RhcnRzV2l0aCgncmdiYSgjJykpIHtcbiAgICAgICAgICAgIGlmIChjLmxhc3RJbmRleE9mKCdyZ2InKSA+IDApIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBwYXJzZVJHQihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoc2xNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSFNMKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKGhleE1hdGNoKSkge1xuICAgICAgICByZXR1cm4gcGFyc2VIZXgoYyk7XG4gICAgfVxuXG4gICAgaWYgKGtub3duQ29sb3JzLmhhcyhjKSkge1xuICAgICAgICByZXR1cm4gZ2V0Q29sb3JCeU5hbWUoYyk7XG4gICAgfVxuXG4gICAgaWYgKHN5c3RlbUNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldFN5c3RlbUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjID09PSAndHJhbnNwYXJlbnQnKSB7XG4gICAgICAgIHJldHVybiB7cjogMCwgZzogMCwgYjogMCwgYTogMH07XG4gICAgfVxuXG4gICAgaWYgKFxuICAgICAgICBjLmVuZHNXaXRoKCcpJykgJiZcbiAgICAgICAgc3VwcG9ydGVkQ29sb3JGdW5jcy5zb21lKFxuICAgICAgICAgICAgKGZuKSA9PiBjLnN0YXJ0c1dpdGgoZm4pICYmIGNbZm4ubGVuZ3RoXSA9PT0gJygnICYmIGMubGFzdEluZGV4T2YoZm4pID09PSAwXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGRvbVBhcnNlQ29sb3IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMuc3RhcnRzV2l0aCgnbGlnaHQtZGFyaygnKSAmJiBjLmVuZHNXaXRoKCcpJykpIHtcbiAgICAgICAgLy8gbGlnaHQtZGFyayhbY29sb3IoKV0sIFtjb2xvcigpXSlcbiAgICAgICAgY29uc3QgbWF0Y2ggPSBjLm1hdGNoKC9ebGlnaHQtZGFya1xcKFxccyooW2Etel0rKFxcKC4qXFwpKT8pLFxccyooW2Etel0rKFxcKC4qXFwpKT8pXFxzKlxcKSQvKTtcbiAgICAgICAgaWYgKG1hdGNoKSB7XG4gICAgICAgICAgICBjb25zdCBzY2hlbWVDb2xvciA9IGlzU3lzdGVtRGFya01vZGVFbmFibGVkKCkgPyBtYXRjaFszXSA6IG1hdGNoWzFdO1xuICAgICAgICAgICAgcmV0dXJuIHBhcnNlKHNjaGVtZUNvbG9yKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgY29uc3QgbnVtYmVyczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgcHJldlBvcyA9IDA7XG4gICAgbGV0IGlzTWluaW5nID0gZmFsc2U7XG4gICAgLy8gR2V0IHRoZSBmaXJzdCBgKGAuXG4gICAgY29uc3Qgc3RhcnRJbmRleCA9ICRjb2xvci5pbmRleE9mKCcoJyk7XG4gICAgJGNvbG9yID0gJGNvbG9yLnN1YnN0cmluZyhzdGFydEluZGV4ICsgMSwgJGNvbG9yLmxlbmd0aCAtIDEpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgJGNvbG9yLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSAkY29sb3JbaV07XG4gICAgICAgIC8vIENoZWNrIGlmIGBjYCBpcyBhIGRpZ2l0LlxuICAgICAgICBpZiAoYyA+PSAnMCcgJiYgYyA8PSAnOScgfHwgYyA9PT0gJy4nIHx8IGMgPT09ICcrJyB8fCBjID09PSAnLScpIHtcbiAgICAgICAgICAgIC8vIEVuYWJsZSB0aGUgbWluaW5nIGZsYWcuXG4gICAgICAgICAgICBpc01pbmluZyA9IHRydWU7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNNaW5pbmcgJiYgKGMgPT09ICcgJyB8fCBjID09PSAnLCcgfHwgYyA9PT0gJy8nKSkge1xuICAgICAgICAgICAgLy8gaXNNaW5pbmcgaXMgdHJ1ZSBhbmQgd2UgZ290IGEgdGVybWluYXRpbmdcbiAgICAgICAgICAgIC8vIGNoYXJhY3Rlci4gU28gd2UgY2FuIHB1c2ggdGhlIGN1cnJlbnQgbnVtYmVyXG4gICAgICAgICAgICAvLyBpbnRvIHRoZSBhcnJheS5cbiAgICAgICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsIGkpKTtcbiAgICAgICAgICAgIC8vIERpc2FibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSBmYWxzZTtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9IGVsc2UgaWYgKCFpc01pbmluZykge1xuICAgICAgICAgICAgLy8gRW5zdXJlIHRoZSBwcmV2UG9zIGlzIGNvcnJlY3QuXG4gICAgICAgICAgICBwcmV2UG9zID0gaSArIDE7XG4gICAgICAgIH1cbiAgICB9XG4gICAgLy8gUHVzaCB0aGUgbGFzdCBudW1iZXIuXG4gICAgaWYgKGlzTWluaW5nKSB7XG4gICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsICRjb2xvci5sZW5ndGgpKTtcbiAgICB9XG4gICAgcmV0dXJuIG51bWJlcnM7XG59XG5cbmZ1bmN0aW9uIGdldE51bWJlcnNGcm9tU3RyaW5nKHN0cjogc3RyaW5nLCByYW5nZTogbnVtYmVyW10sIHVuaXRzOiB7W3VuaXQ6IHN0cmluZ106IG51bWJlcn0pIHtcbiAgICBjb25zdCByYXcgPSBnZXROdW1iZXJzKHN0cik7XG4gICAgY29uc3QgdW5pdHNMaXN0ID0gT2JqZWN0LmVudHJpZXModW5pdHMpO1xuICAgIGNvbnN0IG51bWJlcnMgPSByYXcubWFwKChyKSA9PiByLnRyaW0oKSkubWFwKChyLCBpKSA9PiB7XG4gICAgICAgIGxldCBuOiBudW1iZXI7XG4gICAgICAgIGNvbnN0IHVuaXQgPSB1bml0c0xpc3QuZmluZCgoW3VdKSA9PiByLmVuZHNXaXRoKHUpKTtcbiAgICAgICAgaWYgKHVuaXQpIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIuc3Vic3RyaW5nKDAsIHIubGVuZ3RoIC0gdW5pdFswXS5sZW5ndGgpKSAvIHVuaXRbMV0gKiByYW5nZVtpXTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyYW5nZVtpXSA+IDEpIHtcbiAgICAgICAgICAgIHJldHVybiBNYXRoLnJvdW5kKG4pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuO1xuICAgIH0pO1xuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5jb25zdCByZ2JSYW5nZSA9IFsyNTUsIDI1NSwgMjU1LCAxXTtcbmNvbnN0IHJnYlVuaXRzID0geyclJzogMTAwfTtcblxuZnVuY3Rpb24gcGFyc2VSR0IoJHJnYjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtyLCBnLCBiLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkcmdiLCByZ2JSYW5nZSwgcmdiVW5pdHMpO1xuICAgIGlmIChyID09IG51bGwgfHwgZyA9PSBudWxsIHx8IGIgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbmNvbnN0IGhzbFJhbmdlID0gWzM2MCwgMSwgMSwgMV07XG5jb25zdCBoc2xVbml0cyA9IHsnJSc6IDEwMCwgJ2RlZyc6IDM2MCwgJ3JhZCc6IDIgKiBNYXRoLlBJLCAndHVybic6IDF9O1xuXG5mdW5jdGlvbiBwYXJzZUhTTCgkaHNsOiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgW2gsIHMsIGwsIGEgPSAxXSA9IGdldE51bWJlcnNGcm9tU3RyaW5nKCRoc2wsIGhzbFJhbmdlLCBoc2xVbml0cyk7XG4gICAgaWYgKGggPT0gbnVsbCB8fCBzID09IG51bGwgfHwgbCA9PSBudWxsIHx8IGEgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcmV0dXJuIGhzbFRvUkdCKHtoLCBzLCBsLCBhfSk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlSGV4KCRoZXg6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBoID0gJGhleC5zdWJzdHJpbmcoMSk7XG4gICAgc3dpdGNoIChoLmxlbmd0aCkge1xuICAgICAgICBjYXNlIDM6XG4gICAgICAgIGNhc2UgNDoge1xuICAgICAgICAgICAgY29uc3QgW3IsIGcsIGJdID0gWzAsIDEsIDJdLm1hcCgoaSkgPT4gcGFyc2VJbnQoYCR7aFtpXX0ke2hbaV19YCwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gMyA/IDEgOiAocGFyc2VJbnQoYCR7aFszXX0ke2hbM119YCwgMTYpIC8gMjU1KTtcbiAgICAgICAgICAgIHJldHVybiB7ciwgZywgYiwgYX07XG4gICAgICAgIH1cbiAgICAgICAgY2FzZSA2OlxuICAgICAgICBjYXNlIDg6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAyLCA0XS5tYXAoKGkpID0+IHBhcnNlSW50KGguc3Vic3RyaW5nKGksIGkgKyAyKSwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gNiA/IDEgOiAocGFyc2VJbnQoaC5zdWJzdHJpbmcoNiwgOCksIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXRDb2xvckJ5TmFtZSgkY29sb3I6IHN0cmluZyk6IFJHQkEge1xuICAgIGNvbnN0IG4gPSBrbm93bkNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gZ2V0U3lzdGVtQ29sb3IoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0gc3lzdGVtQ29sb3JzLmdldCgkY29sb3IpITtcbiAgICByZXR1cm4ge1xuICAgICAgICByOiAobiA+PiAxNikgJiAyNTUsXG4gICAgICAgIGc6IChuID4+IDgpICYgMjU1LFxuICAgICAgICBiOiAobiA+PiAwKSAmIDI1NSxcbiAgICAgICAgYTogMSxcbiAgICB9O1xufVxuXG4vLyBsb3dlckNhbGNFeHByZXNzaW9uIGlzIGEgaGVscGVyIGZ1bmN0aW9uIHRoYXQgdHJpZXMgdG8gcmVtb3ZlIGBjYWxjKC4uLilgXG4vLyBleHByZXNzaW9ucyBmcm9tIHRoZSBnaXZlbiBzdHJpbmcuIEl0IGNhbiBvbmx5IGxvd2VyIGV4cHJlc3Npb25zIHRvIGEgY2VydGFpblxuLy8gZGVncmVlIHNvIHdlIGNhbiBrZWVwIHRoaXMgZnVuY3Rpb24gZWFzeSBhbmQgc2ltcGxlIHRvIHVuZGVyc3RhbmQuXG5leHBvcnQgZnVuY3Rpb24gbG93ZXJDYWxjRXhwcmVzc2lvbihjb2xvcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICAvLyBzZWFyY2hJbmRleCB3aWxsIGJlIHVzZWQgYXMgc2VhcmNoSW5kZXggYW5kIGFzIGEgXCJjdXJzb3JcIiB3aXRoaW5cbiAgICAvLyB0aGUgY2FsYyguLi4pIGV4cHJlc3Npb24uXG4gICAgbGV0IHNlYXJjaEluZGV4ID0gMDtcblxuICAgIC8vIFJlcGxhY2UgdGhlIGNvbnRlbnQgYmV0d2VlbiB0d28gaW5kaWNlcy5cbiAgICBjb25zdCByZXBsYWNlQmV0d2VlbkluZGljZXMgPSAoc3RhcnQ6IG51bWJlciwgZW5kOiBudW1iZXIsIHJlcGxhY2VtZW50OiBzdHJpbmcpID0+IHtcbiAgICAgICAgY29sb3IgPSBjb2xvci5zdWJzdHJpbmcoMCwgc3RhcnQpICsgcmVwbGFjZW1lbnQgKyBjb2xvci5zdWJzdHJpbmcoZW5kKTtcbiAgICB9O1xuXG4gICAgLy8gUnVuIHRoaXMgY29kZSB1bnRpbCBpdCBkb2Vzbid0IGZpbmQgYW55IGBjYWxjKC4uLilgLlxuICAgIHdoaWxlICgoc2VhcmNoSW5kZXggPSBjb2xvci5pbmRleE9mKCdjYWxjKCcpKSAhPT0gLTEpIHtcbiAgICAgICAgLy8gR2V0IHRoZSBwYXJlbnRoZXNlcyByYW5nZXMgb2YgYGNhbGMoLi4uKWAuXG4gICAgICAgIGNvbnN0IHJhbmdlID0gZ2V0UGFyZW50aGVzZXNSYW5nZShjb2xvciwgc2VhcmNoSW5kZXgpO1xuICAgICAgICBpZiAoIXJhbmdlKSB7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEdldCB0aGUgY29udGVudCBiZXR3ZWVuIHRoZSBwYXJlbnRoZXNlcy5cbiAgICAgICAgbGV0IHNsaWNlID0gY29sb3Iuc2xpY2UocmFuZ2Uuc3RhcnQgKyAxLCByYW5nZS5lbmQgLSAxKTtcbiAgICAgICAgLy8gRG9lcyB0aGUgY29udGVudCBpbmNsdWRlIGEgcGVyY2VudGFnZT9cbiAgICAgICAgY29uc3QgaW5jbHVkZXNQZXJjZW50YWdlID0gc2xpY2UuaW5jbHVkZXMoJyUnKTtcbiAgICAgICAgLy8gUmVtb3ZlIGFsbCBwZXJjZW50YWdlcy5cbiAgICAgICAgc2xpY2UgPSBzbGljZS5zcGxpdCgnJScpLmpvaW4oJycpO1xuXG4gICAgICAgIC8vIFBhc3MgdGhlIGNvbnRlbnQgdG8gdGhlIGV2YWxNYXRoIGxpYnJhcnkgYW5kIHJvdW5kIGl0cyBvdXRwdXQuXG4gICAgICAgIGNvbnN0IG91dHB1dCA9IE1hdGgucm91bmQoZXZhbE1hdGgoc2xpY2UpKTtcblxuICAgICAgICAvLyBSZXBsYWNlIGBjYWxjKC4uLilgIHdpdGggdGhlIHJlc3VsdC5cbiAgICAgICAgcmVwbGFjZUJldHdlZW5JbmRpY2VzKHJhbmdlLnN0YXJ0IC0gNCwgcmFuZ2UuZW5kLCBvdXRwdXQgKyAoaW5jbHVkZXNQZXJjZW50YWdlID8gJyUnIDogJycpKTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbG9yO1xufVxuXG5jb25zdCBrbm93bkNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIGFsaWNlYmx1ZTogMHhmMGY4ZmYsXG4gICAgYW50aXF1ZXdoaXRlOiAweGZhZWJkNyxcbiAgICBhcXVhOiAweDAwZmZmZixcbiAgICBhcXVhbWFyaW5lOiAweDdmZmZkNCxcbiAgICBhenVyZTogMHhmMGZmZmYsXG4gICAgYmVpZ2U6IDB4ZjVmNWRjLFxuICAgIGJpc3F1ZTogMHhmZmU0YzQsXG4gICAgYmxhY2s6IDB4MDAwMDAwLFxuICAgIGJsYW5jaGVkYWxtb25kOiAweGZmZWJjZCxcbiAgICBibHVlOiAweDAwMDBmZixcbiAgICBibHVldmlvbGV0OiAweDhhMmJlMixcbiAgICBicm93bjogMHhhNTJhMmEsXG4gICAgYnVybHl3b29kOiAweGRlYjg4NyxcbiAgICBjYWRldGJsdWU6IDB4NWY5ZWEwLFxuICAgIGNoYXJ0cmV1c2U6IDB4N2ZmZjAwLFxuICAgIGNob2NvbGF0ZTogMHhkMjY5MWUsXG4gICAgY29yYWw6IDB4ZmY3ZjUwLFxuICAgIGNvcm5mbG93ZXJibHVlOiAweDY0OTVlZCxcbiAgICBjb3Juc2lsazogMHhmZmY4ZGMsXG4gICAgY3JpbXNvbjogMHhkYzE0M2MsXG4gICAgY3lhbjogMHgwMGZmZmYsXG4gICAgZGFya2JsdWU6IDB4MDAwMDhiLFxuICAgIGRhcmtjeWFuOiAweDAwOGI4YixcbiAgICBkYXJrZ29sZGVucm9kOiAweGI4ODYwYixcbiAgICBkYXJrZ3JheTogMHhhOWE5YTksXG4gICAgZGFya2dyZXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmVlbjogMHgwMDY0MDAsXG4gICAgZGFya2toYWtpOiAweGJkYjc2YixcbiAgICBkYXJrbWFnZW50YTogMHg4YjAwOGIsXG4gICAgZGFya29saXZlZ3JlZW46IDB4NTU2YjJmLFxuICAgIGRhcmtvcmFuZ2U6IDB4ZmY4YzAwLFxuICAgIGRhcmtvcmNoaWQ6IDB4OTkzMmNjLFxuICAgIGRhcmtyZWQ6IDB4OGIwMDAwLFxuICAgIGRhcmtzYWxtb246IDB4ZTk5NjdhLFxuICAgIGRhcmtzZWFncmVlbjogMHg4ZmJjOGYsXG4gICAgZGFya3NsYXRlYmx1ZTogMHg0ODNkOGIsXG4gICAgZGFya3NsYXRlZ3JheTogMHgyZjRmNGYsXG4gICAgZGFya3NsYXRlZ3JleTogMHgyZjRmNGYsXG4gICAgZGFya3R1cnF1b2lzZTogMHgwMGNlZDEsXG4gICAgZGFya3Zpb2xldDogMHg5NDAwZDMsXG4gICAgZGVlcHBpbms6IDB4ZmYxNDkzLFxuICAgIGRlZXBza3libHVlOiAweDAwYmZmZixcbiAgICBkaW1ncmF5OiAweDY5Njk2OSxcbiAgICBkaW1ncmV5OiAweDY5Njk2OSxcbiAgICBkb2RnZXJibHVlOiAweDFlOTBmZixcbiAgICBmaXJlYnJpY2s6IDB4YjIyMjIyLFxuICAgIGZsb3JhbHdoaXRlOiAweGZmZmFmMCxcbiAgICBmb3Jlc3RncmVlbjogMHgyMjhiMjIsXG4gICAgZnVjaHNpYTogMHhmZjAwZmYsXG4gICAgZ2FpbnNib3JvOiAweGRjZGNkYyxcbiAgICBnaG9zdHdoaXRlOiAweGY4ZjhmZixcbiAgICBnb2xkOiAweGZmZDcwMCxcbiAgICBnb2xkZW5yb2Q6IDB4ZGFhNTIwLFxuICAgIGdyYXk6IDB4ODA4MDgwLFxuICAgIGdyZXk6IDB4ODA4MDgwLFxuICAgIGdyZWVuOiAweDAwODAwMCxcbiAgICBncmVlbnllbGxvdzogMHhhZGZmMmYsXG4gICAgaG9uZXlkZXc6IDB4ZjBmZmYwLFxuICAgIGhvdHBpbms6IDB4ZmY2OWI0LFxuICAgIGluZGlhbnJlZDogMHhjZDVjNWMsXG4gICAgaW5kaWdvOiAweDRiMDA4MixcbiAgICBpdm9yeTogMHhmZmZmZjAsXG4gICAga2hha2k6IDB4ZjBlNjhjLFxuICAgIGxhdmVuZGVyOiAweGU2ZTZmYSxcbiAgICBsYXZlbmRlcmJsdXNoOiAweGZmZjBmNSxcbiAgICBsYXduZ3JlZW46IDB4N2NmYzAwLFxuICAgIGxlbW9uY2hpZmZvbjogMHhmZmZhY2QsXG4gICAgbGlnaHRibHVlOiAweGFkZDhlNixcbiAgICBsaWdodGNvcmFsOiAweGYwODA4MCxcbiAgICBsaWdodGN5YW46IDB4ZTBmZmZmLFxuICAgIGxpZ2h0Z29sZGVucm9keWVsbG93OiAweGZhZmFkMixcbiAgICBsaWdodGdyYXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JleTogMHhkM2QzZDMsXG4gICAgbGlnaHRncmVlbjogMHg5MGVlOTAsXG4gICAgbGlnaHRwaW5rOiAweGZmYjZjMSxcbiAgICBsaWdodHNhbG1vbjogMHhmZmEwN2EsXG4gICAgbGlnaHRzZWFncmVlbjogMHgyMGIyYWEsXG4gICAgbGlnaHRza3libHVlOiAweDg3Y2VmYSxcbiAgICBsaWdodHNsYXRlZ3JheTogMHg3Nzg4OTksXG4gICAgbGlnaHRzbGF0ZWdyZXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c3RlZWxibHVlOiAweGIwYzRkZSxcbiAgICBsaWdodHllbGxvdzogMHhmZmZmZTAsXG4gICAgbGltZTogMHgwMGZmMDAsXG4gICAgbGltZWdyZWVuOiAweDMyY2QzMixcbiAgICBsaW5lbjogMHhmYWYwZTYsXG4gICAgbWFnZW50YTogMHhmZjAwZmYsXG4gICAgbWFyb29uOiAweDgwMDAwMCxcbiAgICBtZWRpdW1hcXVhbWFyaW5lOiAweDY2Y2RhYSxcbiAgICBtZWRpdW1ibHVlOiAweDAwMDBjZCxcbiAgICBtZWRpdW1vcmNoaWQ6IDB4YmE1NWQzLFxuICAgIG1lZGl1bXB1cnBsZTogMHg5MzcwZGIsXG4gICAgbWVkaXVtc2VhZ3JlZW46IDB4M2NiMzcxLFxuICAgIG1lZGl1bXNsYXRlYmx1ZTogMHg3YjY4ZWUsXG4gICAgbWVkaXVtc3ByaW5nZ3JlZW46IDB4MDBmYTlhLFxuICAgIG1lZGl1bXR1cnF1b2lzZTogMHg0OGQxY2MsXG4gICAgbWVkaXVtdmlvbGV0cmVkOiAweGM3MTU4NSxcbiAgICBtaWRuaWdodGJsdWU6IDB4MTkxOTcwLFxuICAgIG1pbnRjcmVhbTogMHhmNWZmZmEsXG4gICAgbWlzdHlyb3NlOiAweGZmZTRlMSxcbiAgICBtb2NjYXNpbjogMHhmZmU0YjUsXG4gICAgbmF2YWpvd2hpdGU6IDB4ZmZkZWFkLFxuICAgIG5hdnk6IDB4MDAwMDgwLFxuICAgIG9sZGxhY2U6IDB4ZmRmNWU2LFxuICAgIG9saXZlOiAweDgwODAwMCxcbiAgICBvbGl2ZWRyYWI6IDB4NmI4ZTIzLFxuICAgIG9yYW5nZTogMHhmZmE1MDAsXG4gICAgb3JhbmdlcmVkOiAweGZmNDUwMCxcbiAgICBvcmNoaWQ6IDB4ZGE3MGQ2LFxuICAgIHBhbGVnb2xkZW5yb2Q6IDB4ZWVlOGFhLFxuICAgIHBhbGVncmVlbjogMHg5OGZiOTgsXG4gICAgcGFsZXR1cnF1b2lzZTogMHhhZmVlZWUsXG4gICAgcGFsZXZpb2xldHJlZDogMHhkYjcwOTMsXG4gICAgcGFwYXlhd2hpcDogMHhmZmVmZDUsXG4gICAgcGVhY2hwdWZmOiAweGZmZGFiOSxcbiAgICBwZXJ1OiAweGNkODUzZixcbiAgICBwaW5rOiAweGZmYzBjYixcbiAgICBwbHVtOiAweGRkYTBkZCxcbiAgICBwb3dkZXJibHVlOiAweGIwZTBlNixcbiAgICBwdXJwbGU6IDB4ODAwMDgwLFxuICAgIHJlYmVjY2FwdXJwbGU6IDB4NjYzMzk5LFxuICAgIHJlZDogMHhmZjAwMDAsXG4gICAgcm9zeWJyb3duOiAweGJjOGY4ZixcbiAgICByb3lhbGJsdWU6IDB4NDE2OWUxLFxuICAgIHNhZGRsZWJyb3duOiAweDhiNDUxMyxcbiAgICBzYWxtb246IDB4ZmE4MDcyLFxuICAgIHNhbmR5YnJvd246IDB4ZjRhNDYwLFxuICAgIHNlYWdyZWVuOiAweDJlOGI1NyxcbiAgICBzZWFzaGVsbDogMHhmZmY1ZWUsXG4gICAgc2llbm5hOiAweGEwNTIyZCxcbiAgICBzaWx2ZXI6IDB4YzBjMGMwLFxuICAgIHNreWJsdWU6IDB4ODdjZWViLFxuICAgIHNsYXRlYmx1ZTogMHg2YTVhY2QsXG4gICAgc2xhdGVncmF5OiAweDcwODA5MCxcbiAgICBzbGF0ZWdyZXk6IDB4NzA4MDkwLFxuICAgIHNub3c6IDB4ZmZmYWZhLFxuICAgIHNwcmluZ2dyZWVuOiAweDAwZmY3ZixcbiAgICBzdGVlbGJsdWU6IDB4NDY4MmI0LFxuICAgIHRhbjogMHhkMmI0OGMsXG4gICAgdGVhbDogMHgwMDgwODAsXG4gICAgdGhpc3RsZTogMHhkOGJmZDgsXG4gICAgdG9tYXRvOiAweGZmNjM0NyxcbiAgICB0dXJxdW9pc2U6IDB4NDBlMGQwLFxuICAgIHZpb2xldDogMHhlZTgyZWUsXG4gICAgd2hlYXQ6IDB4ZjVkZWIzLFxuICAgIHdoaXRlOiAweGZmZmZmZixcbiAgICB3aGl0ZXNtb2tlOiAweGY1ZjVmNSxcbiAgICB5ZWxsb3c6IDB4ZmZmZjAwLFxuICAgIHllbGxvd2dyZWVuOiAweDlhY2QzMixcbn0pKTtcblxuY29uc3Qgc3lzdGVtQ29sb3JzOiBNYXA8c3RyaW5nLCBudW1iZXI+ID0gbmV3IE1hcChPYmplY3QuZW50cmllcyh7XG4gICAgQWN0aXZlQm9yZGVyOiAweDNiOTlmYyxcbiAgICBBY3RpdmVDYXB0aW9uOiAweDAwMDAwMCxcbiAgICBBcHBXb3Jrc3BhY2U6IDB4YWFhYWFhLFxuICAgIEJhY2tncm91bmQ6IDB4NjM2M2NlLFxuICAgIEJ1dHRvbkZhY2U6IDB4ZmZmZmZmLFxuICAgIEJ1dHRvbkhpZ2hsaWdodDogMHhlOWU5ZTksXG4gICAgQnV0dG9uU2hhZG93OiAweDlmYTA5ZixcbiAgICBCdXR0b25UZXh0OiAweDAwMDAwMCxcbiAgICBDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgR3JheVRleHQ6IDB4N2Y3ZjdmLFxuICAgIEhpZ2hsaWdodDogMHhiMmQ3ZmYsXG4gICAgSGlnaGxpZ2h0VGV4dDogMHgwMDAwMDAsXG4gICAgSW5hY3RpdmVCb3JkZXI6IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvbjogMHhmZmZmZmYsXG4gICAgSW5hY3RpdmVDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgSW5mb0JhY2tncm91bmQ6IDB4ZmJmY2M1LFxuICAgIEluZm9UZXh0OiAweDAwMDAwMCxcbiAgICBNZW51OiAweGY2ZjZmNixcbiAgICBNZW51VGV4dDogMHhmZmZmZmYsXG4gICAgU2Nyb2xsYmFyOiAweGFhYWFhYSxcbiAgICBUaHJlZUREYXJrU2hhZG93OiAweDAwMDAwMCxcbiAgICBUaHJlZURGYWNlOiAweGMwYzBjMCxcbiAgICBUaHJlZURIaWdobGlnaHQ6IDB4ZmZmZmZmLFxuICAgIFRocmVlRExpZ2h0U2hhZG93OiAweGZmZmZmZixcbiAgICBUaHJlZURTaGFkb3c6IDB4MDAwMDAwLFxuICAgIFdpbmRvdzogMHhlY2VjZWMsXG4gICAgV2luZG93RnJhbWU6IDB4YWFhYWFhLFxuICAgIFdpbmRvd1RleHQ6IDB4MDAwMDAwLFxuICAgICctd2Via2l0LWZvY3VzLXJpbmctY29sb3InOiAweGU1OTcwMCxcbn0pLm1hcCgoW2tleSwgdmFsdWVdKSA9PiBba2V5LnRvTG93ZXJDYXNlKCksIHZhbHVlXSBhcyBbc3RyaW5nLCBudW1iZXJdKSk7XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL1JlbGF0aXZlX2x1bWluYW5jZVxuZXhwb3J0IGZ1bmN0aW9uIGdldFNSR0JMaWdodG5lc3MocjogbnVtYmVyLCBnOiBudW1iZXIsIGI6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICgwLjIxMjYgKiByICsgMC43MTUyICogZyArIDAuMDcyMiAqIGIpIC8gMjU1O1xufVxuXG5sZXQgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbmxldCBjb250ZXh0OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG5cbmZ1bmN0aW9uIGRvbVBhcnNlQ29sb3IoJGNvbG9yOiBzdHJpbmcpIHtcbiAgICBpZiAoIWNvbnRleHQpIHtcbiAgICAgICAgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgICAgIGNhbnZhcy53aWR0aCA9IDE7XG4gICAgICAgIGNhbnZhcy5oZWlnaHQgPSAxO1xuICAgICAgICBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJywge3dpbGxSZWFkRnJlcXVlbnRseTogdHJ1ZX0pITtcbiAgICB9XG4gICAgY29udGV4dC5maWxsU3R5bGUgPSAkY29sb3I7XG4gICAgY29udGV4dC5maWxsUmVjdCgwLCAwLCAxLCAxKTtcbiAgICBjb25zdCBkID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgMSwgMSkuZGF0YTtcbiAgICBjb25zdCBjb2xvciA9IGByZ2JhKCR7ZFswXX0sICR7ZFsxXX0sICR7ZFsyXX0sICR7KGRbM10gLyAyNTUpLnRvRml4ZWQoMil9KWA7XG4gICAgcmV0dXJuIHBhcnNlUkdCKGNvbG9yKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7bWVyZ2VDbGFzcywgb21pdEF0dHJzfSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBUZXh0Qm94UHJvcHMgZXh0ZW5kcyBNYWxldmljLk5vZGVBdHRycyB7XG4gICAgdHlwZT86ICd0ZXh0JyB8ICd0aW1lJztcbiAgICBvbmlucHV0PzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG4gICAgb25jaGFuZ2U/OiAoZTogRXZlbnQgJiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dEJveChwcm9wczogVGV4dEJveFByb3BzKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygndGV4dGJveCcsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJywgJ3R5cGUnXSwgcHJvcHMpO1xuICAgIGNvbnN0IHR5cGUgPSBwcm9wcy50eXBlIHx8ICd0ZXh0JztcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxpbnB1dCBjbGFzcz17Y2xzfSB0eXBlPXt0eXBlfSBzcGVsbGNoZWNrPVwiZmFsc2VcIiB7Li4uYXR0cnN9IC8+XG4gICAgKTtcbn1cbiIsImV4cG9ydCB0eXBlIE1hdHJpeDV4NSA9IFtcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeDV4MSA9IFtcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXVxuXTtcblxuZXhwb3J0IHR5cGUgTWF0cml4ID0gTWF0cml4NXg1IHwgTWF0cml4NXgxO1xuXG5leHBvcnQgZnVuY3Rpb24gc2NhbGUoeDogbnVtYmVyLCBpbkxvdzogbnVtYmVyLCBpbkhpZ2g6IG51bWJlciwgb3V0TG93OiBudW1iZXIsIG91dEhpZ2g6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICh4IC0gaW5Mb3cpICogKG91dEhpZ2ggLSBvdXRMb3cpIC8gKGluSGlnaCAtIGluTG93KSArIG91dExvdztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsYW1wKHg6IG51bWJlciwgbWluOiBudW1iZXIsIG1heDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5taW4obWF4LCBNYXRoLm1heChtaW4sIHgpKTtcbn1cblxuLy8gTm90ZTogdGhlIGNhbGxlciBpcyByZXNwb25zaWJsZSBmb3IgZW5zdXJpbmcgdGhhdCBtYXRyaXggZGltZW5zaW9ucyBtYWtlIHNlbnNlXG5leHBvcnQgZnVuY3Rpb24gbXVsdGlwbHlNYXRyaWNlczxNIGV4dGVuZHMgTWF0cml4PihtMTogTWF0cml4NXg1LCBtMjogTWF0cml4NXg1IHwgTWF0cml4NXgxKTogTSB7XG4gICAgY29uc3QgcmVzdWx0OiBudW1iZXJbXVtdID0gW107XG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IG0xLmxlbmd0aDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIHJlc3VsdFtpXSA9IFtdO1xuICAgICAgICBmb3IgKGxldCBqID0gMCwgbGVuMiA9IG0yWzBdLmxlbmd0aDsgaiA8IGxlbjI7IGorKykge1xuICAgICAgICAgICAgbGV0IHN1bSA9IDA7XG4gICAgICAgICAgICBmb3IgKGxldCBrID0gMCwgbGVuMyA9IG0xWzBdLmxlbmd0aDsgayA8IGxlbjM7IGsrKykge1xuICAgICAgICAgICAgICAgIHN1bSArPSBtMVtpXVtrXSAqIG0yW2tdW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmVzdWx0W2ldW2pdID0gc3VtO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiByZXN1bHQgYXMgTTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1JHQkF9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZSwgcmdiVG9IU0wsIGhzbFRvU3RyaW5nLCByZ2JUb0hleFN0cmluZ30gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtjbGFtcCwgc2NhbGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL21hdGgnO1xuaW1wb3J0IHtjcmVhdGVTd2lwZUhhbmRsZXJ9IGZyb20gJy4uLy4uL3V0aWxzJztcbmltcG9ydCB7aXNFbGVtZW50SGlkZGVufSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBIU0Ige1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgSFNCUGlja2VyUHJvcHMge1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIG9uQ29sb3JQcmV2aWV3OiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclN0YXRlIHtcbiAgICB3YXNQcmV2SGlkZGVuOiBib29sZWFuO1xuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBib29sZWFuO1xuICAgIGFjdGl2ZUhTQjogSFNCIHwgbnVsbDtcbiAgICBhY3RpdmVDaGFuZ2VIYW5kbGVyOiAoKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQpIHwgbnVsbDtcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG59XG5cbmNvbnN0IGhzYlBpY2tlckRlZmF1bHRzOiBIU0JQaWNrZXJTdGF0ZSA9IHtcbiAgICB3YXNQcmV2SGlkZGVuOiB0cnVlLFxuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBmYWxzZSxcbiAgICBhY3RpdmVIU0I6IG51bGwsXG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogbnVsbCxcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbiAgICBzYlRvdWNoU3RhcnRIYW5kbGVyOiBudWxsLFxufTtcblxuZnVuY3Rpb24gcmdiVG9IU0Ioe3IsIGcsIGJ9OiBSR0JBKSB7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgaDogcmdiVG9IU0woe3IsIGcsIGJ9KS5oLFxuICAgICAgICBzOiBtYXggPT09IDAgPyAwIDogKDEgLSAobWluIC8gbWF4KSksXG4gICAgICAgIGI6IG1heCAvIDI1NSxcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfTogSFNCKTogUkdCQSB7XG4gICAgbGV0IGM6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXTtcbiAgICBpZiAoaHVlIDwgNjApIHtcbiAgICAgICAgYyA9IFsxLCBodWUgLyA2MCwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxMjApIHtcbiAgICAgICAgYyA9IFsoMTIwIC0gaHVlKSAvIDYwLCAxLCAwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDE4MCkge1xuICAgICAgICBjID0gWzAsIDEsIChodWUgLSAxMjApIC8gNjBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMjQwKSB7XG4gICAgICAgIGMgPSBbMCwgKDI0MCAtIGh1ZSkgLyA2MCwgMV07XG4gICAgfSBlbHNlIGlmIChodWUgPCAzMDApIHtcbiAgICAgICAgYyA9IFsoaHVlIC0gMjQwKSAvIDYwLCAwLCAxXTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBjID0gWzEsIDAsICgzNjAgLSBodWUpIC8gNjBdO1xuICAgIH1cblxuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KC4uLmMpO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IGNcbiAgICAgICAgLm1hcCgodikgPT4gdiArIChtYXggLSB2KSAqICgxIC0gc2F0KSlcbiAgICAgICAgLm1hcCgodikgPT4gdiAqIGJyKVxuICAgICAgICAubWFwKCh2KSA9PiBNYXRoLnJvdW5kKHYgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYTogMX07XG59XG5cbmZ1bmN0aW9uIGhzYlRvU3RyaW5nKGhzYjogSFNCKSB7XG4gICAgY29uc3QgcmdiID0gaHNiVG9SR0IoaHNiKTtcbiAgICByZXR1cm4gcmdiVG9IZXhTdHJpbmcocmdiKTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIGdldFBpeGVsOiAoeDogbnVtYmVyLCB5OiBudW1iZXIpID0+IFVpbnQ4Q2xhbXBlZEFycmF5KSB7XG4gICAgY29uc3Qge3dpZHRoLCBoZWlnaHR9ID0gY2FudmFzO1xuICAgIGNvbnN0IGNvbnRleHQgPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY29uc3QgaW1hZ2VEYXRhID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG4gICAgY29uc3QgZCA9IGltYWdlRGF0YS5kYXRhO1xuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgaGVpZ2h0OyB5KyspIHtcbiAgICAgICAgZm9yIChsZXQgeCA9IDA7IHggPCB3aWR0aDsgeCsrKSB7XG4gICAgICAgICAgICBjb25zdCBpID0gNCAqICh5ICogd2lkdGggKyB4KTtcbiAgICAgICAgICAgIGNvbnN0IGMgPSBnZXRQaXhlbCh4LCB5KTtcbiAgICAgICAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgNDsgaisrKSB7XG4gICAgICAgICAgICAgICAgZFtpICsgal0gPSBjW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIGNvbnRleHQucHV0SW1hZ2VEYXRhKGltYWdlRGF0YSwgMCwgMCk7XG59XG5cbmZ1bmN0aW9uIHJlbmRlckh1ZShjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgY29uc3Qge2hlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKF8sIHkpID0+IHtcbiAgICAgICAgY29uc3QgaHVlID0gc2NhbGUoeSwgMCwgaGVpZ2h0LCAwLCAzNjApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiAxLCBiOiAxfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5mdW5jdGlvbiByZW5kZXJTQihodWU6IG51bWJlciwgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICByZW5kZXIoY2FudmFzLCAoeCwgeSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBzY2FsZSh4LCAwLCB3aWR0aCAtIDEsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IHNjYWxlKHksIDAsIGhlaWdodCAtIDEsIDEsIDApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBIU0JQaWNrZXIocHJvcHM6IEhTQlBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoaHNiUGlja2VyRGVmYXVsdHMpO1xuICAgIHN0b3JlLmFjdGl2ZUNoYW5nZUhhbmRsZXIgPSBwcm9wcy5vbkNoYW5nZTtcblxuICAgIGNvbnN0IHByZXZDb2xvciA9IGNvbnRleHQucHJldiAmJiBjb250ZXh0LnByZXYucHJvcHMuY29sb3I7XG4gICAgY29uc3QgcHJldkFjdGl2ZUNvbG9yID0gc3RvcmUuYWN0aXZlSFNCID8gaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSA6IG51bGw7XG4gICAgY29uc3QgZGlkQ29sb3JDaGFuZ2UgPSBwcm9wcy5jb2xvciAhPT0gcHJldkNvbG9yICYmIHByb3BzLmNvbG9yICE9PSBwcmV2QWN0aXZlQ29sb3I7XG4gICAgbGV0IGFjdGl2ZUhTQjogSFNCO1xuICAgIGlmIChkaWRDb2xvckNoYW5nZSkge1xuICAgICAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKHByb3BzLmNvbG9yKSE7XG4gICAgICAgIGFjdGl2ZUhTQiA9IHJnYlRvSFNCKHJnYik7XG4gICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGFjdGl2ZUhTQjtcbiAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmVIU0IgPSBzdG9yZS5hY3RpdmVIU0IhO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU0JDYW52YXNSZW5kZXIoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgICAgICBpZiAoaXNFbGVtZW50SGlkZGVuKGNhbnZhcykpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBodWUgPSBhY3RpdmVIU0IhLmg7XG4gICAgICAgIGNvbnN0IHByZXZIdWUgPSBwcmV2Q29sb3IgJiYgcmdiVG9IU0IocGFyc2VDb2xvcldpdGhDYWNoZShwcmV2Q29sb3IpISkuaDtcbiAgICAgICAgaWYgKHN0b3JlLndhc1ByZXZIaWRkZW4gfHwgaHVlICE9PSBwcmV2SHVlKSB7XG4gICAgICAgICAgICByZW5kZXJTQihodWUsIGNhbnZhcyk7XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUud2FzUHJldkhpZGRlbiA9IGZhbHNlO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uSHVlQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkIHx8IGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUuaHVlQ2FudmFzUmVuZGVyZWQgPSB0cnVlO1xuICAgICAgICByZW5kZXJIdWUoY2FudmFzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoZ2V0RXZlbnRIU0I6IChlOiB7Y2xpZW50WDogbnVtYmVyOyBjbGllbnRZOiBudW1iZXI7IHJlY3Q6IENsaWVudFJlY3R9KSA9PiBIU0IpIHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZVN3aXBlSGFuZGxlcigoc3RhcnRFdnQsIHN0YXJ0TmF0aXZlRXZ0KSA9PiB7XG4gICAgICAgICAgICB0eXBlIFN3aXBlRXZlbnQgPSB0eXBlb2Ygc3RhcnRFdnQ7XG5cbiAgICAgICAgICAgIGNvbnN0IHJlY3QgPSAoc3RhcnROYXRpdmVFdnQuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlck1vdmUoZTogU3dpcGVFdmVudCkge1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5lLCByZWN0fSk7XG4gICAgICAgICAgICAgICAgcHJvcHMub25Db2xvclByZXZpZXcoaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSk7XG4gICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBoc2IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGhzYjtcbiAgICAgICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShoc2JUb1N0cmluZyhoc2IpKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgc3RvcmUuYWN0aXZlSFNCID0gZ2V0RXZlbnRIU0Ioey4uLnN0YXJ0RXZ0LCByZWN0fSk7XG4gICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcblxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBtb3ZlOiBvblBvaW50ZXJNb3ZlLFxuICAgICAgICAgICAgICAgIHVwOiBvblBvaW50ZXJVcCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGNvbnN0IG9uU0JQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFgsIGNsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IHNhdCA9IGNsYW1wKChjbGllbnRYIC0gcmVjdC5sZWZ0KSAvIHJlY3Qud2lkdGgsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IGNsYW1wKDEgLSAoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKTtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIHM6IHNhdCwgYjogYnJ9O1xuICAgIH0pO1xuXG4gICAgY29uc3Qgb25IdWVQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IGNsYW1wKChjbGllbnRZIC0gcmVjdC50b3ApIC8gcmVjdC5oZWlnaHQsIDAsIDEpICogMzYwO1xuICAgICAgICByZXR1cm4gey4uLmFjdGl2ZUhTQiwgaDogaHVlfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IGh1ZUN1cnNvclN0eWxlID0ge1xuICAgICAgICAnYmFja2dyb3VuZC1jb2xvcic6IGhzbFRvU3RyaW5nKHtoOiBhY3RpdmVIU0IuaCwgczogMSwgbDogMC41LCBhOiAxfSksXG4gICAgICAgICdsZWZ0JzogJzAlJyxcbiAgICAgICAgJ3RvcCc6IGAke2FjdGl2ZUhTQi5oIC8gMzYwICogMTAwfSVgLFxuICAgIH07XG4gICAgY29uc3Qgc2JDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiByZ2JUb0hleFN0cmluZyhoc2JUb1JHQihhY3RpdmVIU0IpKSxcbiAgICAgICAgJ2xlZnQnOiBgJHthY3RpdmVIU0IucyAqIDEwMH0lYCxcbiAgICAgICAgJ3RvcCc6IGAkeygxIC0gYWN0aXZlSFNCLmIpICogMTAwfSVgLFxuICAgIH07XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJcIj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jb250YWluZXJcIlxuICAgICAgICAgICAgICAgIG9ubW91c2Vkb3duPXtvblNCUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLnNiVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgb25TQlBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyID0gb25TQlBvaW50ZXJEb3duO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgPGNhbnZhcyBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWNhbnZhc1wiIG9ucmVuZGVyPXtvblNCQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY3Vyc29yXCIgc3R5bGU9e3NiQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25IdWVQb2ludGVyRG93bn1cbiAgICAgICAgICAgICAgICBvbnVwZGF0ZT17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBpZiAoc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uSHVlUG9pbnRlckRvd24sIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyID0gb25IdWVQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY2FudmFzXCIgb25yZW5kZXI9e29uSHVlQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWN1cnNvclwiIHN0eWxlPXtodWVDdXJzb3JTdHlsZX0+PC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtwYXJzZUNvbG9yV2l0aENhY2hlfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcblxuaW1wb3J0IEhTQlBpY2tlciBmcm9tICcuL2hzYi1waWNrZXInO1xuXG5pbnRlcmZhY2UgQ29sb3JQaWNrZXJQcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgY29sb3I6IHN0cmluZztcbiAgICBvbkNoYW5nZTogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG4gICAgY2FuUmVzZXQ6IGJvb2xlYW47XG4gICAgb25SZXNldDogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIENvbG9yUGlja2VyU3RvcmUge1xuICAgIGlzRm9jdXNlZDogYm9vbGVhbjtcbiAgICB0ZXh0Qm94Tm9kZTogSFRNTElucHV0RWxlbWVudDtcbiAgICBwcmV2aWV3Tm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmZ1bmN0aW9uIGlzVmFsaWRDb2xvcihjb2xvcjogc3RyaW5nKSB7XG4gICAgcmV0dXJuIEJvb2xlYW4ocGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcikpO1xufVxuXG5jb25zdCBjb2xvclBpY2tlckZvY3VzZXMgPSBuZXcgV2Vha01hcDxOb2RlLCAoKSA9PiB2b2lkPigpO1xuXG5mdW5jdGlvbiBmb2N1c0NvbG9yUGlja2VyKG5vZGU6IE5vZGUpIHtcbiAgICBjb25zdCBmb2N1cyA9IGNvbG9yUGlja2VyRm9jdXNlcy5nZXQobm9kZSkhO1xuICAgIGZvY3VzKCk7XG59XG5cbmZ1bmN0aW9uIENvbG9yUGlja2VyKHByb3BzOiBDb2xvclBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb250ZXh0Lm9uUmVuZGVyKChub2RlKSA9PiBjb2xvclBpY2tlckZvY3VzZXMuc2V0KG5vZGUsIGZvY3VzKSk7XG4gICAgY29uc3Qgc3RvcmU6IENvbG9yUGlja2VyU3RvcmUgPSBjb250ZXh0LnN0b3JlO1xuXG4gICAgY29uc3QgaXNDb2xvclZhbGlkID0gaXNWYWxpZENvbG9yKHByb3BzLmNvbG9yKTtcblxuICAgIGZ1bmN0aW9uIG9uQ29sb3JQcmV2aWV3KHByZXZpZXdDb2xvcjogc3RyaW5nKSB7XG4gICAgICAgIHN0b3JlLnByZXZpZXdOb2RlLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IHByZXZpZXdDb2xvcjtcbiAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLmJsdXIoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yQ2hhbmdlKHJhd1ZhbHVlOiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgdmFsdWUgPSByYXdWYWx1ZS50cmltKCk7XG4gICAgICAgIGlmIChpc1ZhbGlkQ29sb3IodmFsdWUpKSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShwcm9wcy5jb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGJsdXIoKSB7XG4gICAgICAgIGlmICghc3RvcmUuaXNGb2N1c2VkKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljayk7XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB0b2dnbGVGb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZm9jdXMoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uT3V0ZXJDbGljayhlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGlmICghZS5jb21wb3NlZFBhdGgoKS5zb21lKChlbCkgPT4gZWwgPT09IGNvbnRleHQubm9kZSkpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHRleHRCb3ggPSAoXG4gICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9faW5wdXRcIlxuICAgICAgICAgICAgb25yZW5kZXI9eyhlbCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnRleHRCb3hOb2RlID0gZWwgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS52YWx1ZSA9IGlzQ29sb3JWYWxpZCA/IHByb3BzLmNvbG9yIDogJyc7XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHt2YWx1ZX0gPSBpbnB1dDtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvckNoYW5nZSh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXcodmFsdWUpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmZvY3VzPXtmb2N1c31cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgY29uc3QgcHJldmlld0VsZW1lbnQgPSAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcHJldmlld1wiXG4gICAgICAgICAgICBvbmNsaWNrPXt0b2dnbGVGb2N1c31cbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgc3RvcmUucHJldmlld05vZGUgPSBlbDtcbiAgICAgICAgICAgICAgICBlbC5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICd0cmFuc3BhcmVudCc7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCByZXNldEJ1dHRvbiA9IHByb3BzLmNhblJlc2V0ID8gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgcm9sZT1cImJ1dHRvblwiXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcmVzZXRcIlxuICAgICAgICAgICAgb25jbGljaz17KCkgPT4ge1xuICAgICAgICAgICAgICAgIHByb3BzLm9uUmVzZXQoKTtcbiAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgY29uc3QgdGV4dEJveExpbmUgPSAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX190ZXh0Ym94LWxpbmVcIj5cbiAgICAgICAgICAgIHt0ZXh0Qm94fVxuICAgICAgICAgICAge3ByZXZpZXdFbGVtZW50fVxuICAgICAgICAgICAge3Jlc2V0QnV0dG9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcblxuICAgIGNvbnN0IGhzYkxpbmUgPSBpc0NvbG9yVmFsaWQgPyAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX19oc2ItbGluZVwiPlxuICAgICAgICAgICAgPEhTQlBpY2tlclxuICAgICAgICAgICAgICAgIGNvbG9yPXtwcm9wcy5jb2xvcn1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25Db2xvckNoYW5nZX1cbiAgICAgICAgICAgICAgICBvbkNvbG9yUHJldmlldz17b25Db2xvclByZXZpZXd9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKSA6IG51bGw7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb2xvci1waWNrZXInLCBzdG9yZS5pc0ZvY3VzZWQgJiYgJ2NvbG9yLXBpY2tlci0tZm9jdXNlZCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fd3JhcHBlclwiPlxuICAgICAgICAgICAgICAgIHt0ZXh0Qm94TGluZX1cbiAgICAgICAgICAgICAgICB7aHNiTGluZX1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oQ29sb3JQaWNrZXIsIHtmb2N1czogZm9jdXNDb2xvclBpY2tlcn0pO1xuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5leHBvcnQgdHlwZSBEcm9wRG93bk9wdGlvbjxUPiA9IHtpZDogVDsgY29udGVudDogTWFsZXZpYy5DaGlsZH07XG5cbmludGVyZmFjZSBEcm9wRG93blByb3BzPFQ+IHtcbiAgICBjbGFzcz86IHN0cmluZztcbiAgICBzZWxlY3RlZDogVDtcbiAgICBvcHRpb25zOiBBcnJheTxEcm9wRG93bk9wdGlvbjxUPj47XG4gICAgb25DaGFuZ2U6ICh2YWx1ZTogVCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIERyb3BEb3duU3RvcmUge1xuICAgIGlzT3BlbjogYm9vbGVhbjtcbiAgICBsaXN0Tm9kZTogSFRNTEVsZW1lbnQ7XG4gICAgc2VsZWN0ZWROb2RlOiBIVE1MRWxlbWVudDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gRHJvcERvd248VD4ocHJvcHM6IERyb3BEb3duUHJvcHM8VD4pIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBEcm9wRG93blN0b3JlID0gY29udGV4dC5zdG9yZTtcblxuICAgIGlmIChjb250ZXh0LnByZXYpIHtcbiAgICAgICAgY29uc3QgY3Vyck9wdGlvbnMgPSBwcm9wcy5vcHRpb25zLm1hcCgobykgPT4gby5pZCk7XG4gICAgICAgIGNvbnN0IHByZXZPcHRpb25zID0gKGNvbnRleHQucHJldi5wcm9wcy5vcHRpb25zIGFzIEFycmF5PERyb3BEb3duT3B0aW9uPFQ+PikubWFwKChvKSA9PiBvLmlkKTtcbiAgICAgICAgaWYgKGN1cnJPcHRpb25zLmxlbmd0aCAhPT0gcHJldk9wdGlvbnMubGVuZ3RoIHx8IGN1cnJPcHRpb25zLnNvbWUoKG8sIGkpID0+IG8gIT09IHByZXZPcHRpb25zW2ldKSkge1xuICAgICAgICAgICAgc3RvcmUuaXNPcGVuID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzYXZlTGlzdE5vZGUoZWw6IEhUTUxFbGVtZW50KSB7XG4gICAgICAgIHN0b3JlLmxpc3ROb2RlID0gZWw7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2F2ZVNlbGVjdGVkTm9kZShlbDogSFRNTEVsZW1lbnQpIHtcbiAgICAgICAgc3RvcmUuc2VsZWN0ZWROb2RlID0gZWw7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25TZWxlY3RlZENsaWNrKCkge1xuICAgICAgICBzdG9yZS5pc09wZW4gPSAhc3RvcmUuaXNPcGVuO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcblxuICAgICAgICBpZiAoc3RvcmUuaXNPcGVuKSB7XG4gICAgICAgICAgICBjb25zdCBvbk91dGVyQ2xpY2sgPSAoZTogTW91c2VFdmVudCkgPT4ge1xuICAgICAgICAgICAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBvbk91dGVyQ2xpY2spO1xuXG4gICAgICAgICAgICAgICAgY29uc3QgbGlzdFJlY3QgPSBzdG9yZS5saXN0Tm9kZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgICAgICAgICAgICBjb25zdCBleCA9IGUuY2xpZW50WDtcbiAgICAgICAgICAgICAgICBjb25zdCBleSA9IGUuY2xpZW50WTtcbiAgICAgICAgICAgICAgICBpZiAoXG4gICAgICAgICAgICAgICAgICAgIGV4IDwgbGlzdFJlY3QubGVmdCB8fFxuICAgICAgICAgICAgICAgICAgICBleCA+IGxpc3RSZWN0LnJpZ2h0IHx8XG4gICAgICAgICAgICAgICAgICAgIGV5IDwgbGlzdFJlY3QudG9wIHx8XG4gICAgICAgICAgICAgICAgICAgIGV5ID4gbGlzdFJlY3QuYm90dG9tXG4gICAgICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmlzT3BlbiA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9O1xuXG4gICAgICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY3JlYXRlTGlzdEl0ZW0odmFsdWU6IERyb3BEb3duT3B0aW9uPFQ+KSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICdkcm9wZG93bl9fbGlzdF9faXRlbSc6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICdkcm9wZG93bl9fbGlzdF9faXRlbS0tc2VsZWN0ZWQnOiB2YWx1ZS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQsXG4gICAgICAgICAgICAgICAgICAgIFtwcm9wcy5jbGFzcyFdOiBCb29sZWFuKHByb3BzLmNsYXNzKSxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIG9uY2xpY2s9eygpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgc3RvcmUuaXNPcGVuID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICAgICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZS5pZCk7XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgID5cbiAgICAgICAgICAgICAgICB7dmFsdWUuY29udGVudH1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBzZWxlY3RlZENvbnRlbnQgPSBwcm9wcy5vcHRpb25zLmZpbmQoKHZhbHVlKSA9PiB2YWx1ZS5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQpIS5jb250ZW50O1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ2Ryb3Bkb3duJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnZHJvcGRvd24tLW9wZW4nOiBzdG9yZS5pc09wZW4sXG4gICAgICAgICAgICAgICAgW3Byb3BzLmNsYXNzIV06IEJvb2xlYW4ocHJvcHMuY2xhc3MpLFxuICAgICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW5cbiAgICAgICAgICAgICAgICBjbGFzcz1cImRyb3Bkb3duX19saXN0XCJcbiAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZUxpc3ROb2RlfVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIHtwcm9wcy5vcHRpb25zXG4gICAgICAgICAgICAgICAgICAgIC5zbGljZSgpXG4gICAgICAgICAgICAgICAgICAgIC5zb3J0KChhLCBiKSA9PiBhLmlkID09PSBwcm9wcy5zZWxlY3RlZCA/IC0xIDogYi5pZCA9PT0gcHJvcHMuc2VsZWN0ZWQgPyAxIDogMClcbiAgICAgICAgICAgICAgICAgICAgLm1hcChjcmVhdGVMaXN0SXRlbSl9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8c3BhblxuICAgICAgICAgICAgICAgIGNsYXNzPVwiZHJvcGRvd25fX3NlbGVjdGVkXCJcbiAgICAgICAgICAgICAgICBvbmNyZWF0ZT17c2F2ZVNlbGVjdGVkTm9kZX1cbiAgICAgICAgICAgICAgICBvbmNsaWNrPXtvblNlbGVjdGVkQ2xpY2t9XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJkcm9wZG93bl9fc2VsZWN0ZWRfX3RleHRcIj5cbiAgICAgICAgICAgICAgICAgICAge3NlbGVjdGVkQ29udGVudH1cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvc3BhbiA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7Z2V0Q29udGV4dCwgcmVuZGVyfSBmcm9tICdtYWxldmljL2RvbSc7XG5pbXBvcnQge2lzU3RyaW5naWZ5aW5nfSBmcm9tICdtYWxldmljL3N0cmluZyc7XG5cbmNvbnN0IERFRkFVTFRfT1ZFUkxBWV9LRVkgPSBTeW1ib2woKTtcbmNvbnN0IG92ZXJsYXlOb2RlcyA9IG5ldyBNYXA8YW55LCBIVE1MRWxlbWVudD4oKTtcbmNvbnN0IGNsaWNrTGlzdGVuZXJzID0gbmV3IFdlYWtNYXA8SFRNTEVsZW1lbnQsICgpID0+IHZvaWQ+KCk7XG5cbmZ1bmN0aW9uIGdldE92ZXJsYXlET01Ob2RlKGtleTogYW55KSB7XG4gICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgIGtleSA9IERFRkFVTFRfT1ZFUkxBWV9LRVk7XG4gICAgfVxuXG4gICAgaWYgKCFvdmVybGF5Tm9kZXMuaGFzKGtleSkpIHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBub2RlLmNsYXNzTGlzdC5hZGQoJ292ZXJsYXknKTtcbiAgICAgICAgbm9kZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgICAgICBpZiAoY2xpY2tMaXN0ZW5lcnMuaGFzKG5vZGUpICYmIGUuY3VycmVudFRhcmdldCA9PT0gbm9kZSkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpc3RlbmVyID0gY2xpY2tMaXN0ZW5lcnMuZ2V0KG5vZGUpITtcbiAgICAgICAgICAgICAgICBsaXN0ZW5lcigpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9LCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICBvdmVybGF5Tm9kZXMuc2V0KGtleSwgbm9kZSk7XG4gICAgfVxuICAgIHJldHVybiBvdmVybGF5Tm9kZXMuZ2V0KGtleSk7XG59XG5cbmludGVyZmFjZSBPdmVybGF5UHJvcHMge1xuICAgIGtleT86IGFueTtcbn1cblxuZnVuY3Rpb24gT3ZlcmxheShwcm9wczogT3ZlcmxheVByb3BzKSB7XG4gICAgaWYgKGlzU3RyaW5naWZ5aW5nKCkpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpO1xufVxuXG5pbnRlcmZhY2UgT3ZlcmxheVBvcnRhbFByb3BzIHtcbiAgICBrZXk/OiBhbnk7XG4gICAgb25PdXRlckNsaWNrPzogKCkgPT4gdm9pZDtcbn1cblxuZnVuY3Rpb24gUG9ydGFsKHByb3BzOiBPdmVybGF5UG9ydGFsUHJvcHMsIC4uLmNvbnRlbnQ6IE1hbGV2aWMuQ2hpbGRbXSk6IHZvaWQge1xuICAgIGNvbnN0IGNvbnRleHQgPSBnZXRDb250ZXh0KCk7XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKCgpID0+IHtcbiAgICAgICAgY29uc3Qgbm9kZSA9IGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSkhO1xuICAgICAgICBpZiAocHJvcHMub25PdXRlckNsaWNrKSB7XG4gICAgICAgICAgICBjbGlja0xpc3RlbmVycy5zZXQobm9kZSwgcHJvcHMub25PdXRlckNsaWNrKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNsaWNrTGlzdGVuZXJzLmRlbGV0ZShub2RlKTtcbiAgICAgICAgfVxuICAgICAgICByZW5kZXIobm9kZSwgY29udGVudCk7XG4gICAgfSk7XG5cbiAgICBjb250ZXh0Lm9uUmVtb3ZlKCgpID0+IHtcbiAgICAgICAgY29uc3QgY29udGFpbmVyID0gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KSE7XG4gICAgICAgIHJlbmRlcihjb250YWluZXIsIG51bGwpO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIGNvbnRleHQubGVhdmUoKTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgT2JqZWN0LmFzc2lnbihPdmVybGF5LCB7UG9ydGFsfSk7XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5pbXBvcnQgT3ZlcmxheSBmcm9tICcuLi9vdmVybGF5JztcblxuaW50ZXJmYWNlIE1lc3NhZ2VCb3hQcm9wcyB7XG4gICAgY2FwdGlvbjogc3RyaW5nO1xuICAgIG9uT0s/OiAoKSA9PiB2b2lkO1xuICAgIG9uQ2FuY2VsPzogKCkgPT4gdm9pZDtcbiAgICBoaWRlQ2FuY2VsPzogYm9vbGVhbjtcbiAgICBwb3J0YWxLZXk/OiBhbnk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIE1lc3NhZ2VCb3gocHJvcHM6IE1lc3NhZ2VCb3hQcm9wcykge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxPdmVybGF5LlBvcnRhbCBrZXk9e3Byb3BzLnBvcnRhbEtleX0gb25PdXRlckNsaWNrPXtwcm9wcy5vbkNhbmNlbH0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibWVzc2FnZS1ib3hcIj5cbiAgICAgICAgICAgICAgICA8bGFiZWwgY2xhc3M9XCJtZXNzYWdlLWJveF9fY2FwdGlvblwiPlxuICAgICAgICAgICAgICAgICAgICB7cHJvcHMuY2FwdGlvbn1cbiAgICAgICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uc1wiPlxuICAgICAgICAgICAgICAgICAgICA8QnV0dG9uIGNsYXNzPVwibWVzc2FnZS1ib3hfX2J1dHRvbiBtZXNzYWdlLWJveF9fYnV0dG9uLW9rXCIgb25jbGljaz17cHJvcHMub25PS30+XG4gICAgICAgICAgICAgICAgICAgICAgICBPS1xuICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAge3Byb3BzLmhpZGVDYW5jZWwgPyBudWxsIDpcbiAgICAgICAgICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uIG1lc3NhZ2UtYm94X19idXR0b24tY2FuY2VsXCIgb25jbGljaz17cHJvcHMub25DYW5jZWx9PlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIENhbmNlbFxuICAgICAgICAgICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L092ZXJsYXkuUG9ydGFsPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmludGVyZmFjZSBOYXZCdXR0b25Qcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgb25DbGljazogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gUmVzZXRCdXR0b24ocHJvcHM6IE5hdkJ1dHRvblByb3BzLCAuLi5jb250ZW50OiBNYWxldmljLkNoaWxkW10pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICBjbGFzcz17WyduYXYtYnV0dG9uJywgcHJvcHMuY2xhc3NdfVxuICAgICAgICAgICAgb25jbGljaz17cHJvcHMub25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJuYXYtYnV0dG9uX19jb250ZW50XCI+XG4gICAgICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvQnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgQnV0dG9uIGZyb20gJy4uL2J1dHRvbic7XG5cbmludGVyZmFjZSBSZXNldEJ1dHRvblByb3BzIHtcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBSZXNldEJ1dHRvbihwcm9wczogUmVzZXRCdXR0b25Qcm9wcywgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgY2xhc3M9XCJyZXNldC1idXR0b25cIlxuICAgICAgICAgICAgb25jbGljaz17cHJvcHMub25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJyZXNldC1idXR0b25fX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInJlc2V0LWJ1dHRvbl9faWNvblwiPjwvc3Bhbj5cbiAgICAgICAgICAgICAgICB7Li4uY29udGVudH1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9CdXR0b24+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge3JlbmRlciwgZ2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbnRlcmZhY2UgVmlydHVhbFNjcm9sbFByb3BzIHtcbiAgICByb290OiBNYWxldmljLlNwZWM7XG4gICAgaXRlbXM6IE1hbGV2aWMuU3BlY1tdO1xuICAgIHNjcm9sbFRvSW5kZXg/OiBudW1iZXIgfCBudWxsIHwgdW5kZWZpbmVkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBWaXJ0dWFsU2Nyb2xsKHByb3BzOiBWaXJ0dWFsU2Nyb2xsUHJvcHMpIHtcbiAgICBpZiAocHJvcHMuaXRlbXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHJldHVybiBwcm9wcy5yb290O1xuICAgIH1cblxuICAgIGNvbnN0IHtzdG9yZX0gPSBnZXRDb250ZXh0KCk7XG5cbiAgICBmdW5jdGlvbiByZW5kZXJDb250ZW50KHJvb3Q6IEVsZW1lbnQsIHNjcm9sbFRvSW5kZXg6IG51bWJlcikge1xuICAgICAgICBpZiAocm9vdC5jbGllbnRXaWR0aCA9PT0gMCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKHN0b3JlLml0ZW1IZWlnaHQgPT0gbnVsbCkge1xuICAgICAgICAgICAgY29uc3QgdGVtcEl0ZW0gPSB7XG4gICAgICAgICAgICAgICAgLi4ucHJvcHMuaXRlbXNbMF0sXG4gICAgICAgICAgICAgICAgcHJvcHM6IHtcbiAgICAgICAgICAgICAgICAgICAgLi4ucHJvcHMuaXRlbXNbMF0ucHJvcHMsXG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlOiBudWxsLFxuICAgICAgICAgICAgICAgICAgICBvbnVwZGF0ZTogbnVsbCxcbiAgICAgICAgICAgICAgICAgICAgb25yZW5kZXI6IG51bGwsXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBjb25zdCB0ZW1wTm9kZSA9IHJlbmRlcihyb290LCB0ZW1wSXRlbSkuZmlyc3RFbGVtZW50Q2hpbGQhO1xuICAgICAgICAgICAgc3RvcmUuaXRlbUhlaWdodCA9IHRlbXBOb2RlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmhlaWdodDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB7aXRlbUhlaWdodH0gPSBzdG9yZTtcblxuICAgICAgICBjb25zdCB3cmFwcGVyID0gcmVuZGVyKHJvb3QsIChcbiAgICAgICAgICAgIDxkaXZcbiAgICAgICAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgICAgICAgICAnZmxleCc6ICdub25lJyxcbiAgICAgICAgICAgICAgICAgICAgJ2hlaWdodCc6IGAke3Byb3BzLml0ZW1zLmxlbmd0aCAqIGl0ZW1IZWlnaHR9cHhgLFxuICAgICAgICAgICAgICAgICAgICAnb3ZlcmZsb3cnOiAnaGlkZGVuJyxcbiAgICAgICAgICAgICAgICAgICAgJ3Bvc2l0aW9uJzogJ3JlbGF0aXZlJyxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgLz5cbiAgICAgICAgKSkuZmlyc3RFbGVtZW50Q2hpbGQ7XG5cbiAgICAgICAgaWYgKHNjcm9sbFRvSW5kZXggPj0gMCkge1xuICAgICAgICAgICAgcm9vdC5zY3JvbGxUb3AgPSBzY3JvbGxUb0luZGV4ICogaXRlbUhlaWdodDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBjb250YWluZXJIZWlnaHQgPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xpZW50SGVpZ2h0IC0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3A7IC8vIFVzZSB0aGlzIGhlaWdodCBhcyBhIGZpeCBmb3IgYW5pbWF0ZWQgaGVpZ2h0XG5cbiAgICAgICAgLy8gUHJldmVudCByZW1vdmluZyBmb2N1c2VkIGVsZW1lbnRcbiAgICAgICAgbGV0IGZvY3VzZWRJbmRleCA9IC0xO1xuICAgICAgICBpZiAoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCkge1xuICAgICAgICAgICAgbGV0IGN1cnJlbnQgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50O1xuICAgICAgICAgICAgd2hpbGUgKGN1cnJlbnQgJiYgY3VycmVudC5wYXJlbnRFbGVtZW50ICE9PSB3cmFwcGVyKSB7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucGFyZW50RWxlbWVudCE7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3VycmVudCkge1xuICAgICAgICAgICAgICAgIGZvY3VzZWRJbmRleCA9IHN0b3JlLm5vZGVzSW5kaWNlcy5nZXQoY3VycmVudCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBzdG9yZS5ub2Rlc0luZGljZXMgPSBzdG9yZS5ub2Rlc0luZGljZXMgfHwgbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgY29uc3Qgc2F2ZU5vZGVJbmRleCA9IChub2RlOiBFbGVtZW50LCBpbmRleDogbnVtYmVyKSA9PiBzdG9yZS5ub2Rlc0luZGljZXMuc2V0KG5vZGUsIGluZGV4KTtcblxuICAgICAgICBjb25zdCBpdGVtcyA9IHByb3BzLml0ZW1zXG4gICAgICAgICAgICAubWFwKChpdGVtLCBpbmRleCkgPT4ge1xuICAgICAgICAgICAgICAgIHJldHVybiB7aXRlbSwgaW5kZXh9O1xuICAgICAgICAgICAgfSlcbiAgICAgICAgICAgIC5maWx0ZXIoKHtpbmRleH0pID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBlVG9wID0gaW5kZXggKiBpdGVtSGVpZ2h0O1xuICAgICAgICAgICAgICAgIGNvbnN0IGVCb3R0b20gPSAoaW5kZXggKyAxKSAqIGl0ZW1IZWlnaHQ7XG4gICAgICAgICAgICAgICAgY29uc3QgclRvcCA9IHJvb3Quc2Nyb2xsVG9wO1xuICAgICAgICAgICAgICAgIGNvbnN0IHJCb3R0b20gPSByb290LnNjcm9sbFRvcCArIGNvbnRhaW5lckhlaWdodDtcbiAgICAgICAgICAgICAgICBjb25zdCBpc1RvcEJvdW5kVmlzaWJsZSA9IGVUb3AgPj0gclRvcCAmJiBlVG9wIDw9IHJCb3R0b207XG4gICAgICAgICAgICAgICAgY29uc3QgaXNCb3R0b21Cb3VuZFZpc2libGUgPSBlQm90dG9tID49IHJUb3AgJiYgZUJvdHRvbSA8PSByQm90dG9tO1xuICAgICAgICAgICAgICAgIHJldHVybiBpc1RvcEJvdW5kVmlzaWJsZSB8fCBpc0JvdHRvbUJvdW5kVmlzaWJsZSB8fCBmb2N1c2VkSW5kZXggPT09IGluZGV4O1xuICAgICAgICAgICAgfSlcbiAgICAgICAgICAgIC5tYXAoKHtpdGVtLCBpbmRleH0pID0+IChcbiAgICAgICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgICAgIGtleT17aW5kZXh9XG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyPXsobm9kZSkgPT4gc2F2ZU5vZGVJbmRleChub2RlLCBpbmRleCl9XG4gICAgICAgICAgICAgICAgICAgIHN0eWxlPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnbGVmdCc6ICcwJyxcbiAgICAgICAgICAgICAgICAgICAgICAgICdwb3NpdGlvbic6ICdhYnNvbHV0ZScsXG4gICAgICAgICAgICAgICAgICAgICAgICAndG9wJzogYCR7aW5kZXggKiBpdGVtSGVpZ2h0fXB4YCxcbiAgICAgICAgICAgICAgICAgICAgICAgICd3aWR0aCc6ICcxMDAlJyxcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIHtpdGVtfVxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgKSk7XG5cbiAgICAgICAgcmVuZGVyKHdyYXBwZXIhLCBpdGVtcyk7XG4gICAgfVxuXG4gICAgbGV0IHJvb3ROb2RlOiBFbGVtZW50O1xuICAgIGxldCBwcmV2U2Nyb2xsVG9wOiBudW1iZXI7XG4gICAgY29uc3Qgcm9vdERpZE1vdW50ID0gcHJvcHMucm9vdC5wcm9wcy5vbmNyZWF0ZTtcbiAgICBjb25zdCByb290RGlkVXBkYXRlID0gcHJvcHMucm9vdC5wcm9wcy5vbnVwZGF0ZTtcbiAgICBjb25zdCByb290RGlkUmVuZGVyID0gcHJvcHMucm9vdC5wcm9wcy5vbnJlbmRlcjtcblxuICAgIHJldHVybiB7XG4gICAgICAgIC4uLnByb3BzLnJvb3QsXG4gICAgICAgIHByb3BzOiB7XG4gICAgICAgICAgICAuLi5wcm9wcy5yb290LnByb3BzLFxuICAgICAgICAgICAgb25jcmVhdGU6IHJvb3REaWRNb3VudCxcbiAgICAgICAgICAgIG9udXBkYXRlOiByb290RGlkVXBkYXRlLFxuICAgICAgICAgICAgb25yZW5kZXI6IChub2RlKSA9PiB7XG4gICAgICAgICAgICAgICAgcm9vdE5vZGUgPSBub2RlO1xuICAgICAgICAgICAgICAgIHJvb3REaWRSZW5kZXIgJiYgcm9vdERpZFJlbmRlcihyb290Tm9kZSk7XG4gICAgICAgICAgICAgICAgLy8gVE9ETzogcmVtb3ZlIHR5cGUgY2FzdCBhZnRlciBkZXBlbmRlbmN5IHVwZGF0ZVxuICAgICAgICAgICAgICAgIHJlbmRlckNvbnRlbnQocm9vdE5vZGUsIGlzTmFOKHByb3BzLnNjcm9sbFRvSW5kZXghKSA/IC0xIDogcHJvcHMuc2Nyb2xsVG9JbmRleCEpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIG9uc2Nyb2xsOiAoKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKHJvb3ROb2RlLnNjcm9sbFRvcCA9PT0gcHJldlNjcm9sbFRvcCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIHByZXZTY3JvbGxUb3AgPSByb290Tm9kZS5zY3JvbGxUb3A7XG4gICAgICAgICAgICAgICAgcmVuZGVyQ29udGVudChyb290Tm9kZSwgLTEpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgICAgY2hpbGRyZW46IFtdLFxuICAgIH0gYXMgTWFsZXZpYy5TcGVjO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1Nob3J0Y3V0c30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc0ZpcmVmb3gsIGlzRWRnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuaW1wb3J0IHttZXJnZUNsYXNzfSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBTaG9ydGN1dExpbmtQcm9wcyB7XG4gICAgY2xhc3M/OiBzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fTtcbiAgICBjb21tYW5kTmFtZTogc3RyaW5nO1xuICAgIHNob3J0Y3V0czogU2hvcnRjdXRzO1xuICAgIHRleHRUZW1wbGF0ZTogKHNob3J0Y3V0OiBzdHJpbmcgfCBudWxsKSA9PiBzdHJpbmc7XG4gICAgb25TZXRTaG9ydGN1dDogKHNob3J0Y3V0OiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG59XG5cbi8qKlxuICogRGlzcGxheXMgYSBzaG9ydGN1dCBhbmQgbmF2aWdhdGVzXG4gKiB0byBDaHJvbWUgQ29tbWFuZHMgcGFnZSBvbiBjbGljay5cbiAqL1xuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gU2hvcnRjdXRMaW5rKHByb3BzOiBTaG9ydGN1dExpbmtQcm9wcykge1xuICAgIGNvbnN0IHNob3J0Y3V0ID0gcHJvcHMuc2hvcnRjdXRzW3Byb3BzLmNvbW1hbmROYW1lXTtcbiAgICBjb25zdCBzaG9ydGN1dE1lc3NhZ2UgPSBwcm9wcy50ZXh0VGVtcGxhdGUoc2hvcnRjdXQpO1xuICAgIGNvbnN0IGNscyA9IG1lcmdlQ2xhc3MoJ3Nob3J0Y3V0JywgW3Nob3J0Y3V0ID8gJ3Nob3J0Y3V0LS1zZXQnIDogbnVsbCwgcHJvcHMuY2xhc3NdKTtcblxuICAgIGxldCBlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcyA9IGZhbHNlO1xuXG4gICAgZnVuY3Rpb24gc3RhcnRFbnRlcmluZ1Nob3J0Y3V0KG5vZGU6IEhUTUxBbmNob3JFbGVtZW50KSB7XG4gICAgICAgIGlmIChlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcykge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gdHJ1ZTtcblxuICAgICAgICBjb25zdCBpbml0aWFsVGV4dCA9IG5vZGUudGV4dENvbnRlbnQ7XG4gICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSAnLi4u4oyoJztcblxuICAgICAgICAvLyBOb3RlOiB0aGVzZSB2YXJpYWJsZXMgYXJlIGZ1bmN0aW9uLWdsb2JhbCB0byBiZSBhYmxlIHRvIHVwZGF0ZSBzaG9ydGN1dCBkaXNwbGF5LFxuICAgICAgICAvLyBidXQgdGhleSBhcmUgb3ZlcndyaXR0ZW4gcmlnaHQgYmVmb3JlIHNob3J0Y3V0IGlzIHNldC5cbiAgICAgICAgbGV0IGN0cmwgPSBmYWxzZSwgYWx0ID0gZmFsc2UsIGNvbW1hbmQgPSBmYWxzZSwgc2hpZnQgPSBmYWxzZSwga2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblxuICAgICAgICBmdW5jdGlvbiB1cGRhdGVTaG9ydGN1dCgpIHtcbiAgICAgICAgICAgIGlmICghZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zdCBzaG9ydGN1dCA9IGAke2N0cmwgPyAnQ3RybCsnIDogJyd9JHthbHQgPyAnQWx0KycgOiBjb21tYW5kID8gJ0NvbW1hbmQrJyA6ICcnfSR7c2hpZnQgPyAnU2hpZnQrJyA6ICcnfSR7a2V5ID8ga2V5IDogJyd9YDtcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSBzaG9ydGN1dDtcbiAgICAgICAgfVxuXG4gICAgICAgIGZ1bmN0aW9uIG9uS2V5RG93bihlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgICBjdHJsID0gZS5jdHJsS2V5O1xuICAgICAgICAgICAgYWx0ID0gZS5hbHRLZXk7XG4gICAgICAgICAgICBjb21tYW5kID0gZS5tZXRhS2V5O1xuICAgICAgICAgICAgc2hpZnQgPSBlLnNoaWZ0S2V5O1xuXG4gICAgICAgICAgICBrZXkgPSBudWxsO1xuICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnLicpIHtcbiAgICAgICAgICAgICAgICBrZXkgPSAnUGVyaW9kJztcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICcsJykge1xuICAgICAgICAgICAgICAgIGtleSA9ICdDb21tYSc7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKC9eRGlnaXRbMC05XSQvLnRlc3QoZS5jb2RlKSkge1xuICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBkaWdpdCBrZXlcbiAgICAgICAgICAgICAgICAvLyBlLmtleSBjYW4gYmUgaW5hY2N1cmF0ZSBpZiBTaGlmdCBpcyBhbHNvIHByZXNzZWRcbiAgICAgICAgICAgICAgICBrZXkgPSBlLmNvZGUuc3Vic3RyaW5nKDUsIDYpO1xuICAgICAgICAgICAgfSBlbHNlIGlmICgvXktleVtBLVpdJC8udGVzdChlLmNvZGUpKSB7XG4gICAgICAgICAgICAgICAgLy8gVGhpcyBpcyBhIGxldHRlciBrZXlcbiAgICAgICAgICAgICAgICBpZiAoL15bQS1aYS16XSQvLnRlc3QoZS5rZXkpKSB7XG4gICAgICAgICAgICAgICAgICAgIC8vIFRoaXMgaXMgYSBsZXR0ZXIga2V5LCBvbiBhIExhdGluLWxpa2UgbGF5b3V0LCBhbmQgaGFzIG5vIGFjY2VudHNcbiAgICAgICAgICAgICAgICAgICAgLy8gSXQgY2FuIGJlIHVzZWQgYXMgYSBzaG9ydGN1dCwgYnV0IGUuY29kZSBkb2VzIG5vdCBoYXZlIHRvIG1hdGNoIGUua2V5XG4gICAgICAgICAgICAgICAgICAgIC8vIGUua2V5IG1hdGNoZXMgd2hhdCBGaXJlZm94IGRpc3BsYXlzIG9uIGFib3V0OmFkZG9ucyBhbmQgaXQgcmVwcmVzZW50cyB0aGUgc29mdHdhcmVcbiAgICAgICAgICAgICAgICAgICAgLy8gaW50ZXJwcmV0YXRpb24gb2YgdGhlIGtleSBjb25zaWRlcmluZyB0aGUgYWN0aXZlIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgICAgICAgICAvLyBlLmNvZGUgcmVwcmVzZW50cyB0aGUgcGh5c2ljYWwgbG9jYXRpb24gb2YgdGhlIGtleSwgaWdub3JpbmcgdGhlIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgICAgICAgICAvLyBUaGVyZWZvcmUgd2UgdXNlIHRoZSBlLmtleSBjb252ZXJ0ZWQgdG8gdXBwZXIgY2FzZS5cbiAgICAgICAgICAgICAgICAgICAga2V5ID0gZS5rZXkudG9VcHBlckNhc2UoKTtcbiAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5Q29kZSAhPT0gMCkge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGlzIGlzIGEgbGV0dGVyIGtleSBvbiBhIG5vbi1sYXRpbiBsYXlvdXQgb3Igb24gTGF0aW4gbGF5b3V0IHdpdGggYWNjZW50cyxcbiAgICAgICAgICAgICAgICAgICAgLy8gYnV0IGl0IGlzIGludGVybmFsbHkgcmVwcm9kdWNpYmxlIGJ5IEZpcmVmb3hcbiAgICAgICAgICAgICAgICAgICAgLy8gVGhpcyBjaGVjayByZWxpZXMgb24gZGVwcmVjYXRlZCBlLmtleUNvZGUgYmVjYXVzZSBpdCBhY3R1YWxseSByZXByZXNlbnRzIHRoZSBpbnRlcm5hbFxuICAgICAgICAgICAgICAgICAgICAvLyBpbXBsZW1lbnRhdGlvbi1kZXBlbmRlbnQgdmFsdWUuIFRoZSBhY3R1YWwga2V5IGNvbWVzIGZyb20gbm9uLWRlcHJlY2F0ZWQgZS5jb2RlXG4gICAgICAgICAgICAgICAgICAgIC8vIEZvciBkZXRhaWxzIHNlZSBodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy9kb2NzL1dlYi9BUEkvS2V5Ym9hcmRFdmVudC9rZXlDb2RlXG4gICAgICAgICAgICAgICAgICAgIGtleSA9IGUuY29kZS5zdWJzdHJpbmcoMyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIC8vIFRoaXMgbGV0dGVyIGlzIG5vdCB3ZWxsLXJlcHJlc2VudGVkIGJ5IEZpcmVmb3gsIHByb2JhYmx5IGJlY2F1c2UgaXQgaXMgYSBMYXRpbi1saWtlXG4gICAgICAgICAgICAgICAgLy8ga2V5IHdpdGggYWNjZW50LiBUaGlzIGtleSB3aWxsIG5vdCB3b3JrLCBldmVuIGlmIHNldCB2aWEgYWJvdXQ6YWRkb25zXG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHVwZGF0ZVNob3J0Y3V0KCk7XG5cbiAgICAgICAgICAgIGlmICgoY3RybCB8fCBhbHQgfHwgY29tbWFuZCB8fCBzaGlmdCkgJiYga2V5KSB7XG4gICAgICAgICAgICAgICAgcmVtb3ZlTGlzdGVuZXJzKCk7XG4gICAgICAgICAgICAgICAgbm9kZS5ibHVyKCk7XG4gICAgICAgICAgICAgICAgY29uc3Qgc2hvcnRjdXQgPSBgJHtjdHJsID8gJ0N0cmwrJyA6ICcnfSR7YWx0ID8gJ0FsdCsnIDogY29tbWFuZCA/ICdDb21tYW5kKycgOiAnJ30ke3NoaWZ0ID8gJ1NoaWZ0KycgOiAnJ30ke2tleSA/IGtleSA6ICcnfWA7XG4gICAgICAgICAgICAgICAgcHJvcHMub25TZXRTaG9ydGN1dChzaG9ydGN1dCkudGhlbigoc2hvcnRjdXQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgZW50ZXJpbmdTaG9ydGN1dEluUHJvZ3Jlc3MgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgbm9kZS5jbGFzc0xpc3QucmVtb3ZlKCdzaG9ydGN1dC0tZWRpdCcpO1xuICAgICAgICAgICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gcHJvcHMudGV4dFRlbXBsYXRlKHNob3J0Y3V0KTtcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIC8vIE5vdGU6IHRlY2huaWNhbGx5LCB0aGVyZSBhcmUgbGVmdCBhbmQgcmlnaHQga2V5cyBmb3IgYWxsIG9mIHRoZXNlLFxuICAgICAgICAvLyBidXQgbW9zdCBwZW9wbGUgd29uJ3QgY2xpY2sgdHdvIGlkZW50aWNhbCBrZXlzIGF0IG9uY2VcbiAgICAgICAgZnVuY3Rpb24gb25LZXlVcChlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdDb250cm9sJykge1xuICAgICAgICAgICAgICAgIGN0cmwgPSBmYWxzZTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdBbHQnKSB7XG4gICAgICAgICAgICAgICAgYWx0ID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQ29tbWFuZCcpIHtcbiAgICAgICAgICAgICAgICBjb21tYW5kID0gZmFsc2U7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnU2hpZnQnKSB7XG4gICAgICAgICAgICAgICAgc2hpZnQgPSBmYWxzZTtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAga2V5ID0gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHVwZGF0ZVNob3J0Y3V0KCk7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiBvbkJsdXIoKSB7XG4gICAgICAgICAgICByZW1vdmVMaXN0ZW5lcnMoKTtcbiAgICAgICAgICAgIG5vZGUuY2xhc3NMaXN0LnJlbW92ZSgnc2hvcnRjdXQtLWVkaXQnKTtcbiAgICAgICAgICAgIGlmIChlbnRlcmluZ1Nob3J0Y3V0SW5Qcm9ncmVzcykge1xuICAgICAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSBpbml0aWFsVGV4dDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGVudGVyaW5nU2hvcnRjdXRJblByb2dyZXNzID0gZmFsc2U7XG4gICAgICAgIH1cblxuICAgICAgICBmdW5jdGlvbiByZW1vdmVMaXN0ZW5lcnMoKSB7XG4gICAgICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uS2V5RG93biwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleXVwJywgb25LZXlVcCwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0gYXMgRXZlbnRMaXN0ZW5lck9wdGlvbnMpO1xuICAgICAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2JsdXInLCBvbkJsdXIsIHtjYXB0dXJlOiB0cnVlLCBvbmNlOiB0cnVlfSBhcyBFdmVudExpc3RlbmVyT3B0aW9ucyk7XG4gICAgICAgIH1cblxuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uS2V5RG93biwge2NhcHR1cmU6IHRydWUsIHBhc3NpdmU6IGZhbHNlLCBvbmNlOiBmYWxzZX0pO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5dXAnLCBvbktleVVwLCB7Y2FwdHVyZTogdHJ1ZSwgcGFzc2l2ZTogZmFsc2UsIG9uY2U6IGZhbHNlfSk7XG4gICAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgb25CbHVyLCB7Y2FwdHVyZTogdHJ1ZSwgb25jZTogdHJ1ZX0pO1xuICAgICAgICBub2RlLmNsYXNzTGlzdC5hZGQoJ3Nob3J0Y3V0LS1lZGl0Jyk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gb25DbGljayhlOiBFdmVudCkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHN0YXJ0RW50ZXJpbmdTaG9ydGN1dChlLnRhcmdldCBhcyBIVE1MQW5jaG9yRWxlbWVudCk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGlzRWRnZSkge1xuICAgICAgICAgICAgY2hyb21lLnRhYnMuY3JlYXRlKHtcbiAgICAgICAgICAgICAgICB1cmw6IGBlZGdlOi8vZXh0ZW5zaW9ucy9zaG9ydGN1dHNgLFxuICAgICAgICAgICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNocm9tZS50YWJzLmNyZWF0ZSh7XG4gICAgICAgICAgICB1cmw6IGBjaHJvbWU6Ly9leHRlbnNpb25zL2NvbmZpZ3VyZUNvbW1hbmRzI2NvbW1hbmQtJHtjaHJvbWUucnVudGltZS5pZH0tJHtwcm9wcy5jb21tYW5kTmFtZX1gLFxuICAgICAgICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvblJlbmRlcihub2RlOiBIVE1MQW5jaG9yRWxlbWVudCkge1xuICAgICAgICBub2RlLnRleHRDb250ZW50ID0gc2hvcnRjdXRNZXNzYWdlO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxhXG4gICAgICAgICAgICBjbGFzcz17Y2xzfVxuICAgICAgICAgICAgaHJlZj1cIiNcIlxuICAgICAgICAgICAgb25jbGljaz17b25DbGlja31cbiAgICAgICAgICAgIG9uY3JlYXRlPXtvblJlbmRlcn1cbiAgICAgICAgPjwvYT5cbiAgICApO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIHBhcnNlVGltZSgkdGltZTogc3RyaW5nKTogW251bWJlciwgbnVtYmVyXSB7XG4gICAgY29uc3QgcGFydHMgPSAkdGltZS5zcGxpdCgnOicpLnNsaWNlKDAsIDIpO1xuICAgIGNvbnN0IGxvd2VyY2FzZWQgPSAkdGltZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBpc0FNID0gbG93ZXJjYXNlZC5lbmRzV2l0aCgnYW0nKSB8fCBsb3dlcmNhc2VkLmVuZHNXaXRoKCdhLm0uJyk7XG4gICAgY29uc3QgaXNQTSA9IGxvd2VyY2FzZWQuZW5kc1dpdGgoJ3BtJykgfHwgbG93ZXJjYXNlZC5lbmRzV2l0aCgncC5tLicpO1xuXG4gICAgbGV0IGhvdXJzID0gcGFydHMubGVuZ3RoID4gMCA/IHBhcnNlSW50KHBhcnRzWzBdKSA6IDA7XG4gICAgaWYgKGlzTmFOKGhvdXJzKSB8fCBob3VycyA+IDIzKSB7XG4gICAgICAgIGhvdXJzID0gMDtcbiAgICB9XG4gICAgaWYgKGlzQU0gJiYgaG91cnMgPT09IDEyKSB7XG4gICAgICAgIGhvdXJzID0gMDtcbiAgICB9XG4gICAgaWYgKGlzUE0gJiYgaG91cnMgPCAxMikge1xuICAgICAgICBob3VycyArPSAxMjtcbiAgICB9XG5cbiAgICBsZXQgbWludXRlcyA9IHBhcnRzLmxlbmd0aCA+IDEgPyBwYXJzZUludChwYXJ0c1sxXSkgOiAwO1xuICAgIGlmIChpc05hTihtaW51dGVzKSB8fCBtaW51dGVzID4gNTkpIHtcbiAgICAgICAgbWludXRlcyA9IDA7XG4gICAgfVxuXG4gICAgcmV0dXJuIFtob3VycywgbWludXRlc107XG59XG5cbmZ1bmN0aW9uIHBhcnNlMjRIVGltZSh0aW1lOiBzdHJpbmcpOiBudW1iZXJbXSB7XG4gICAgcmV0dXJuIHRpbWUuc3BsaXQoJzonKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbn1cblxuZnVuY3Rpb24gY29tcGFyZVRpbWUodGltZTE6IG51bWJlcltdLCB0aW1lMjogbnVtYmVyW10pOiAtMSB8IDAgfCAxIHtcbiAgICBpZiAodGltZTFbMF0gPT09IHRpbWUyWzBdICYmIHRpbWUxWzFdID09PSB0aW1lMlsxXSkge1xuICAgICAgICByZXR1cm4gMDtcbiAgICB9XG4gICAgaWYgKHRpbWUxWzBdIDwgdGltZTJbMF0gfHwgKHRpbWUxWzBdID09PSB0aW1lMlswXSAmJiB0aW1lMVsxXSA8IHRpbWUyWzFdKSkge1xuICAgICAgICByZXR1cm4gLTE7XG4gICAgfVxuICAgIHJldHVybiAxO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbmV4dFRpbWVJbnRlcnZhbCh0aW1lMDogc3RyaW5nLCB0aW1lMTogc3RyaW5nLCBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSk6IG51bWJlciB8IG51bGwge1xuICAgIGNvbnN0IGEgPSBwYXJzZTI0SFRpbWUodGltZTApO1xuICAgIGNvbnN0IGIgPSBwYXJzZTI0SFRpbWUodGltZTEpO1xuICAgIGNvbnN0IHQgPSBbZGF0ZS5nZXRIb3VycygpLCBkYXRlLmdldE1pbnV0ZXMoKV07XG5cbiAgICAvLyBFbnN1cmUgYSA8PSBiXG4gICAgaWYgKGNvbXBhcmVUaW1lKGEsIGIpID4gMCkge1xuICAgICAgICByZXR1cm4gbmV4dFRpbWVJbnRlcnZhbCh0aW1lMSwgdGltZTAsIGRhdGUpO1xuICAgIH1cblxuICAgIGlmIChjb21wYXJlVGltZShhLCBiKSA9PT0gMCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBpZiAoY29tcGFyZVRpbWUodCwgYSkgPCAwKSB7XG4gICAgICAgIC8vIHQgPCBhIDw9IGJcbiAgICAgICAgLy8gU2NoZWR1bGUgZm9yIHRvZGF0ZSBhdCB0aW1lIGFcbiAgICAgICAgZGF0ZS5zZXRIb3VycyhhWzBdKTtcbiAgICAgICAgZGF0ZS5zZXRNaW51dGVzKGFbMV0pO1xuICAgICAgICBkYXRlLnNldFNlY29uZHMoMCk7XG4gICAgICAgIGRhdGUuc2V0TWlsbGlzZWNvbmRzKDApO1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCk7XG4gICAgfVxuXG4gICAgaWYgKGNvbXBhcmVUaW1lKHQsIGIpIDwgMCkge1xuICAgICAgICAvLyBhIDw9IHQgPCBiXG4gICAgICAgIC8vIFNjaGVkdWxlIGZvciB0b2RheSBhdCB0aW1lIGJcbiAgICAgICAgZGF0ZS5zZXRIb3VycyhiWzBdKTtcbiAgICAgICAgZGF0ZS5zZXRNaW51dGVzKGJbMV0pO1xuICAgICAgICBkYXRlLnNldFNlY29uZHMoMCk7XG4gICAgICAgIGRhdGUuc2V0TWlsbGlzZWNvbmRzKDApO1xuICAgICAgICByZXR1cm4gZGF0ZS5nZXRUaW1lKCk7XG4gICAgfVxuXG4gICAgLy8gYSA8PSBiIDw9IHRcbiAgICAvLyBTY2hlZHVsZSBmb3IgdG9tb3Jyb3cgYXQgdGltZSBhXG4gICAgcmV0dXJuIChuZXcgRGF0ZShkYXRlLmdldEZ1bGxZZWFyKCksIGRhdGUuZ2V0TW9udGgoKSwgZGF0ZS5nZXREYXRlKCkgKyAxLCBhWzBdLCBhWzFdKSkuZ2V0VGltZSgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNJblRpbWVJbnRlcnZhbExvY2FsKHRpbWUwOiBzdHJpbmcsIHRpbWUxOiBzdHJpbmcsIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpKTogYm9vbGVhbiB7XG4gICAgY29uc3QgYSA9IHBhcnNlMjRIVGltZSh0aW1lMCk7XG4gICAgY29uc3QgYiA9IHBhcnNlMjRIVGltZSh0aW1lMSk7XG4gICAgY29uc3QgdCA9IFtkYXRlLmdldEhvdXJzKCksIGRhdGUuZ2V0TWludXRlcygpXTtcbiAgICBpZiAoY29tcGFyZVRpbWUoYSwgYikgPiAwKSB7XG4gICAgICAgIHJldHVybiBjb21wYXJlVGltZShhLCB0KSA8PSAwIHx8IGNvbXBhcmVUaW1lKHQsIGIpIDwgMDtcbiAgICB9XG4gICAgcmV0dXJuIGNvbXBhcmVUaW1lKGEsIHQpIDw9IDAgJiYgY29tcGFyZVRpbWUodCwgYikgPCAwO1xufVxuXG5mdW5jdGlvbiBpc0luVGltZUludGVydmFsVVRDKHRpbWUwOiBudW1iZXIsIHRpbWUxOiBudW1iZXIsIHRpbWVzdGFtcDogbnVtYmVyKTogYm9vbGVhbiB7XG4gICAgaWYgKHRpbWUxIDwgdGltZTApIHtcbiAgICAgICAgcmV0dXJuIHRpbWVzdGFtcCA8PSB0aW1lMSB8fCB0aW1lMCA8PSB0aW1lc3RhbXA7XG4gICAgfVxuICAgIHJldHVybiB0aW1lMCA8IHRpbWVzdGFtcCAmJiB0aW1lc3RhbXAgPCB0aW1lMTtcbn1cblxuaW50ZXJmYWNlIER1cmF0aW9uIHtcbiAgICBkYXlzPzogbnVtYmVyO1xuICAgIGhvdXJzPzogbnVtYmVyO1xuICAgIG1pbnV0ZXM/OiBudW1iZXI7XG4gICAgc2Vjb25kcz86IG51bWJlcjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldER1cmF0aW9uKHRpbWU6IER1cmF0aW9uKTogbnVtYmVyIHtcbiAgICBsZXQgZHVyYXRpb24gPSAwO1xuICAgIGlmICh0aW1lLnNlY29uZHMpIHtcbiAgICAgICAgZHVyYXRpb24gKz0gdGltZS5zZWNvbmRzICogMTAwMDtcbiAgICB9XG4gICAgaWYgKHRpbWUubWludXRlcykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLm1pbnV0ZXMgKiA2MCAqIDEwMDA7XG4gICAgfVxuICAgIGlmICh0aW1lLmhvdXJzKSB7XG4gICAgICAgIGR1cmF0aW9uICs9IHRpbWUuaG91cnMgKiA2MCAqIDYwICogMTAwMDtcbiAgICB9XG4gICAgaWYgKHRpbWUuZGF5cykge1xuICAgICAgICBkdXJhdGlvbiArPSB0aW1lLmRheXMgKiAyNCAqIDYwICogNjAgKiAxMDAwO1xuICAgIH1cbiAgICByZXR1cm4gZHVyYXRpb247XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXREdXJhdGlvbkluTWludXRlcyh0aW1lOiBEdXJhdGlvbik6IG51bWJlciB7XG4gICAgcmV0dXJuIGdldER1cmF0aW9uKHRpbWUpIC8gMTAwMCAvIDYwO1xufVxuXG5mdW5jdGlvbiBnZXRTdW5zZXRTdW5yaXNlVVRDVGltZShcbiAgICBsYXRpdHVkZTogbnVtYmVyLFxuICAgIGxvbmdpdHVkZTogbnVtYmVyLFxuICAgIGRhdGU6IERhdGUsXG4pIHtcbiAgICBjb25zdCBkZWMzMSA9IERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgMCwgMCwgMCwgMCwgMCwgMCk7XG4gICAgY29uc3Qgb25lRGF5ID0gZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICBjb25zdCBkYXlPZlllYXIgPSBNYXRoLmZsb29yKChkYXRlLmdldFRpbWUoKSAtIGRlYzMxKSAvIG9uZURheSk7XG5cbiAgICBjb25zdCB6ZW5pdGggPSA5MC44MzMzMzMzMzMzMzMzMztcbiAgICBjb25zdCBEMlIgPSBNYXRoLlBJIC8gMTgwO1xuICAgIGNvbnN0IFIyRCA9IDE4MCAvIE1hdGguUEk7XG5cbiAgICAvLyBjb252ZXJ0IHRoZSBsb25naXR1ZGUgdG8gaG91ciB2YWx1ZSBhbmQgY2FsY3VsYXRlIGFuIGFwcHJveGltYXRlIHRpbWVcbiAgICBjb25zdCBsbkhvdXIgPSBsb25naXR1ZGUgLyAxNTtcblxuICAgIGZ1bmN0aW9uIGdldFRpbWUoaXNTdW5yaXNlOiBib29sZWFuKSB7XG4gICAgICAgIGNvbnN0IHQgPSBkYXlPZlllYXIgKyAoKChpc1N1bnJpc2UgPyA2IDogMTgpIC0gbG5Ib3VyKSAvIDI0KTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIG1lYW4gYW5vbWFseVxuICAgICAgICBjb25zdCBNID0gKDAuOTg1NiAqIHQpIC0gMy4yODk7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyB0cnVlIGxvbmdpdHVkZVxuICAgICAgICBsZXQgTCA9IE0gKyAoMS45MTYgKiBNYXRoLnNpbihNICogRDJSKSkgKyAoMC4wMjAgKiBNYXRoLnNpbigyICogTSAqIEQyUikpICsgMjgyLjYzNDtcbiAgICAgICAgaWYgKEwgPiAzNjApIHtcbiAgICAgICAgICAgIEwgLT0gMzYwO1xuICAgICAgICB9IGVsc2UgaWYgKEwgPCAwKSB7XG4gICAgICAgICAgICBMICs9IDM2MDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGNhbGN1bGF0ZSB0aGUgU3VuJ3MgcmlnaHQgYXNjZW5zaW9uXG4gICAgICAgIGxldCBSQSA9IFIyRCAqIE1hdGguYXRhbigwLjkxNzY0ICogTWF0aC50YW4oTCAqIEQyUikpO1xuICAgICAgICBpZiAoUkEgPiAzNjApIHtcbiAgICAgICAgICAgIFJBIC09IDM2MDtcbiAgICAgICAgfSBlbHNlIGlmIChSQSA8IDApIHtcbiAgICAgICAgICAgIFJBICs9IDM2MDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIHJpZ2h0IGFzY2Vuc2lvbiB2YWx1ZSBuZWVkcyB0byBiZSBpbiB0aGUgc2FtZSBxdWFcbiAgICAgICAgY29uc3QgTHF1YWRyYW50ID0gKE1hdGguZmxvb3IoTCAvICg5MCkpKSAqIDkwO1xuICAgICAgICBjb25zdCBSQXF1YWRyYW50ID0gKE1hdGguZmxvb3IoUkEgLyA5MCkpICogOTA7XG4gICAgICAgIFJBICs9IChMcXVhZHJhbnQgLSBSQXF1YWRyYW50KTtcblxuICAgICAgICAvLyByaWdodCBhc2NlbnNpb24gdmFsdWUgbmVlZHMgdG8gYmUgY29udmVydGVkIGludG8gaG91cnNcbiAgICAgICAgUkEgLz0gMTU7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIHRoZSBTdW4ncyBkZWNsaW5hdGlvblxuICAgICAgICBjb25zdCBzaW5EZWMgPSAwLjM5NzgyICogTWF0aC5zaW4oTCAqIEQyUik7XG4gICAgICAgIGNvbnN0IGNvc0RlYyA9IE1hdGguY29zKE1hdGguYXNpbihzaW5EZWMpKTtcblxuICAgICAgICAvLyBjYWxjdWxhdGUgdGhlIFN1bidzIGxvY2FsIGhvdXIgYW5nbGVcbiAgICAgICAgY29uc3QgY29zSCA9IChNYXRoLmNvcyh6ZW5pdGggKiBEMlIpIC0gKHNpbkRlYyAqIE1hdGguc2luKGxhdGl0dWRlICogRDJSKSkpIC8gKGNvc0RlYyAqIE1hdGguY29zKGxhdGl0dWRlICogRDJSKSk7XG4gICAgICAgIGlmIChjb3NIID4gMSkge1xuICAgICAgICAgICAgLy8gYWx3YXlzIG5pZ2h0XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IHRydWUsXG4gICAgICAgICAgICAgICAgdGltZTogMCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH0gZWxzZSBpZiAoY29zSCA8IC0xKSB7XG4gICAgICAgICAgICAvLyBhbHdheXMgZGF5XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgIGFsd2F5c0RheTogdHJ1ZSxcbiAgICAgICAgICAgICAgICBhbHdheXNOaWdodDogZmFsc2UsXG4gICAgICAgICAgICAgICAgdGltZTogMCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBIID0gKGlzU3VucmlzZSA/ICgzNjAgLSBSMkQgKiBNYXRoLmFjb3MoY29zSCkpIDogKFIyRCAqIE1hdGguYWNvcyhjb3NIKSkpIC8gMTU7XG5cbiAgICAgICAgLy8gY2FsY3VsYXRlIGxvY2FsIG1lYW4gdGltZSBvZiByaXNpbmcvc2V0dGluZ1xuICAgICAgICBjb25zdCBUID0gSCArIFJBIC0gKDAuMDY1NzEgKiB0KSAtIDYuNjIyO1xuXG4gICAgICAgIC8vIGFkanVzdCBiYWNrIHRvIFVUQ1xuICAgICAgICBsZXQgVVQgPSBUIC0gbG5Ib3VyO1xuICAgICAgICBpZiAoVVQgPiAyNCkge1xuICAgICAgICAgICAgVVQgLT0gMjQ7XG4gICAgICAgIH0gZWxzZSBpZiAoVVQgPCAwKSB7XG4gICAgICAgICAgICBVVCArPSAyNDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGNvbnZlcnQgdG8gbWlsbGlzZWNvbmRzXG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICBhbHdheXNEYXk6IGZhbHNlLFxuICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgdGltZTogTWF0aC5yb3VuZChVVCAqIGdldER1cmF0aW9uKHtob3VyczogMX0pKSxcbiAgICAgICAgfTtcbiAgICB9XG5cbiAgICBjb25zdCBzdW5yaXNlVGltZSA9IGdldFRpbWUodHJ1ZSk7XG4gICAgY29uc3Qgc3Vuc2V0VGltZSA9IGdldFRpbWUoZmFsc2UpO1xuXG4gICAgaWYgKHN1bnJpc2VUaW1lLmFsd2F5c0RheSB8fCBzdW5zZXRUaW1lLmFsd2F5c0RheSkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiB0cnVlLFxuICAgICAgICAgICAgYWx3YXlzTmlnaHQ6IGZhbHNlLFxuICAgICAgICAgICAgc3VucmlzZVRpbWU6IDAsXG4gICAgICAgICAgICBzdW5zZXRUaW1lOiAwLFxuICAgICAgICB9O1xuICAgIH0gZWxzZSBpZiAoc3VucmlzZVRpbWUuYWx3YXlzTmlnaHQgfHwgc3Vuc2V0VGltZS5hbHdheXNOaWdodCkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgYWx3YXlzRGF5OiBmYWxzZSxcbiAgICAgICAgICAgIGFsd2F5c05pZ2h0OiB0cnVlLFxuICAgICAgICAgICAgc3VucmlzZVRpbWU6IDAsXG4gICAgICAgICAgICBzdW5zZXRUaW1lOiAwLFxuICAgICAgICB9O1xuICAgIH1cblxuICAgIHJldHVybiB7XG4gICAgICAgIGFsd2F5c0RheTogZmFsc2UsXG4gICAgICAgIGFsd2F5c05pZ2h0OiBmYWxzZSxcbiAgICAgICAgc3VucmlzZVRpbWU6IHN1bnJpc2VUaW1lLnRpbWUsXG4gICAgICAgIHN1bnNldFRpbWU6IHN1bnNldFRpbWUudGltZSxcbiAgICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNOaWdodEF0TG9jYXRpb24oXG4gICAgbGF0aXR1ZGU6IG51bWJlcixcbiAgICBsb25naXR1ZGU6IG51bWJlcixcbiAgICBkYXRlOiBEYXRlID0gbmV3IERhdGUoKSxcbik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHRpbWUgPSBnZXRTdW5zZXRTdW5yaXNlVVRDVGltZShsYXRpdHVkZSwgbG9uZ2l0dWRlLCBkYXRlKTtcblxuICAgIGlmICh0aW1lLmFsd2F5c0RheSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBlbHNlIGlmICh0aW1lLmFsd2F5c05pZ2h0KSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGNvbnN0IHN1bnJpc2VUaW1lID0gdGltZS5zdW5yaXNlVGltZTtcbiAgICBjb25zdCBzdW5zZXRUaW1lID0gdGltZS5zdW5zZXRUaW1lO1xuICAgIGNvbnN0IGN1cnJlbnRUaW1lID0gKFxuICAgICAgICBkYXRlLmdldFVUQ0hvdXJzKCkgKiBnZXREdXJhdGlvbih7aG91cnM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWludXRlcygpICogZ2V0RHVyYXRpb24oe21pbnV0ZXM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDU2Vjb25kcygpICogZ2V0RHVyYXRpb24oe3NlY29uZHM6IDF9KSArXG4gICAgICAgIGRhdGUuZ2V0VVRDTWlsbGlzZWNvbmRzKClcbiAgICApO1xuXG4gICAgcmV0dXJuIGlzSW5UaW1lSW50ZXJ2YWxVVEMoc3Vuc2V0VGltZSwgc3VucmlzZVRpbWUsIGN1cnJlbnRUaW1lKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5leHRUaW1lQ2hhbmdlQXRMb2NhdGlvbihcbiAgICBsYXRpdHVkZTogbnVtYmVyLFxuICAgIGxvbmdpdHVkZTogbnVtYmVyLFxuICAgIGRhdGU6IERhdGUgPSBuZXcgRGF0ZSgpLFxuKTogbnVtYmVyIHtcbiAgICBjb25zdCB0aW1lID0gZ2V0U3Vuc2V0U3VucmlzZVVUQ1RpbWUobGF0aXR1ZGUsIGxvbmdpdHVkZSwgZGF0ZSk7XG5cbiAgICBpZiAodGltZS5hbHdheXNEYXkpIHtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpICsgZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICB9IGVsc2UgaWYgKHRpbWUuYWx3YXlzTmlnaHQpIHtcbiAgICAgICAgcmV0dXJuIGRhdGUuZ2V0VGltZSgpICsgZ2V0RHVyYXRpb24oe2RheXM6IDF9KTtcbiAgICB9XG5cbiAgICBjb25zdCBbZmlyc3RUaW1lT25EYXksIGxhc3RUaW1lT25EYXldID0gdGltZS5zdW5yaXNlVGltZSA8IHRpbWUuc3Vuc2V0VGltZSA/IFt0aW1lLnN1bnJpc2VUaW1lLCB0aW1lLnN1bnNldFRpbWVdIDogW3RpbWUuc3Vuc2V0VGltZSwgdGltZS5zdW5yaXNlVGltZV07XG4gICAgY29uc3QgY3VycmVudFRpbWUgPSAoXG4gICAgICAgIGRhdGUuZ2V0VVRDSG91cnMoKSAqIGdldER1cmF0aW9uKHtob3VyczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaW51dGVzKCkgKiBnZXREdXJhdGlvbih7bWludXRlczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENTZWNvbmRzKCkgKiBnZXREdXJhdGlvbih7c2Vjb25kczogMX0pICtcbiAgICAgICAgZGF0ZS5nZXRVVENNaWxsaXNlY29uZHMoKVxuICAgICk7XG5cbiAgICBpZiAoY3VycmVudFRpbWUgPD0gZmlyc3RUaW1lT25EYXkhKSB7XG4gICAgICAgIC8vIFRpbWVsaW5lOlxuICAgICAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAgICAgLy8gIF5cbiAgICAgICAgLy8gQ3VycmVudCB0aW1lXG4gICAgICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCksIDAsIDAsIDAsIGZpcnN0VGltZU9uRGF5KTtcbiAgICB9XG4gICAgaWYgKGN1cnJlbnRUaW1lIDw9IGxhc3RUaW1lT25EYXkhKSB7XG4gICAgICAgIC8vIFRpbWVsaW5lOlxuICAgICAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAgICAgLy8gICAgICAgICAgICAgICAgICAgICAgXlxuICAgICAgICAvLyAgICAgICAgICAgICAgICAgQ3VycmVudCB0aW1lXG4gICAgICAgIHJldHVybiBEYXRlLlVUQyhkYXRlLmdldFVUQ0Z1bGxZZWFyKCksIGRhdGUuZ2V0VVRDTW9udGgoKSwgZGF0ZS5nZXRVVENEYXRlKCksIDAsIDAsIDAsIGxhc3RUaW1lT25EYXkpO1xuICAgIH1cbiAgICAvLyBUaW1lbGluZTpcbiAgICAvLyAtLS0gZmlyc3RUaW1lT25EYXkgPC0tLT4gbGFzdFRpbWVPbkRheSAtLS1cbiAgICAvLyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgXlxuICAgIC8vICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgQ3VycmVudCB0aW1lXG4gICAgcmV0dXJuIERhdGUuVVRDKGRhdGUuZ2V0VVRDRnVsbFllYXIoKSwgZGF0ZS5nZXRVVENNb250aCgpLCBkYXRlLmdldFVUQ0RhdGUoKSArIDEsIDAsIDAsIDAsIGZpcnN0VGltZU9uRGF5KTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7cGFyc2VUaW1lfSBmcm9tICcuLi8uLi8uLi91dGlscy90aW1lJztcbmltcG9ydCBUZXh0Qm94IGZyb20gJy4uL3RleHRib3gnO1xuXG5pbnRlcmZhY2UgVGltZVBpY2tlclByb3BzIHtcbiAgICBzdGFydFRpbWU6IHN0cmluZztcbiAgICBlbmRUaW1lOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChbc3RhcnQsIGVuZF06IFtzdHJpbmcsIHN0cmluZ10pID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIHRvTG9uZzI0SFRpbWUoJHRpbWU6IHN0cmluZykge1xuICAgIGNvbnN0IFtob3VycywgbWludXRlc10gPSBwYXJzZVRpbWUoJHRpbWUpO1xuICAgIGNvbnN0IGhoID0gYCR7aG91cnMgPCAxMCA/ICcwJyA6ICcnfSR7aG91cnN9YDtcbiAgICBjb25zdCBtbSA9IGAke21pbnV0ZXMgPCAxMCA/ICcwJyA6ICcnfSR7bWludXRlc31gO1xuICAgIHJldHVybiBgJHtoaH06JHttbX1gO1xufVxuXG5mdW5jdGlvbiB0bzI0SFRpbWUoJHRpbWU6IHN0cmluZykge1xuICAgIGNvbnN0IFtob3VycywgbWludXRlc10gPSBwYXJzZVRpbWUoJHRpbWUpO1xuICAgIGNvbnN0IG1tID0gYCR7bWludXRlcyA8IDEwID8gJzAnIDogJyd9JHttaW51dGVzfWA7XG4gICAgcmV0dXJuIGAke2hvdXJzfToke21tfWA7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIFRpbWVSYW5nZVBpY2tlcihwcm9wczogVGltZVBpY2tlclByb3BzKSB7XG4gICAgZnVuY3Rpb24gb25TdGFydFRpbWVDaGFuZ2UoJHN0YXJ0VGltZTogc3RyaW5nKSB7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKFt0bzI0SFRpbWUoJHN0YXJ0VGltZSksIHByb3BzLmVuZFRpbWVdKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkVuZFRpbWVDaGFuZ2UoJGVuZFRpbWU6IHN0cmluZykge1xuICAgICAgICBwcm9wcy5vbkNoYW5nZShbcHJvcHMuc3RhcnRUaW1lLCB0bzI0SFRpbWUoJGVuZFRpbWUpXSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gc2V0U3RhcnRUaW1lKG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS52YWx1ZSA9IHRvTG9uZzI0SFRpbWUocHJvcHMuc3RhcnRUaW1lKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBzZXRFbmRUaW1lKG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpIHtcbiAgICAgICAgbm9kZS52YWx1ZSA9IHRvTG9uZzI0SFRpbWUocHJvcHMuZW5kVGltZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aW1lLXJhbmdlLXBpY2tlclwiPlxuICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICBjbGFzcz1cInRpbWUtcmFuZ2UtcGlja2VyX19pbnB1dCB0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQtLXN0YXJ0XCJcbiAgICAgICAgICAgICAgICB0eXBlPVwidGltZVwiXG4gICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCIxODowMFwiXG4gICAgICAgICAgICAgICAgb25yZW5kZXI9e3NldFN0YXJ0VGltZX1cbiAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGUpID0+IG9uU3RhcnRUaW1lQ2hhbmdlKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSl9XG4gICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICBpbnB1dC5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBvblN0YXJ0VGltZUNoYW5nZShpbnB1dC52YWx1ZSk7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9fVxuXG4gICAgICAgICAgICAvPlxuICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICBjbGFzcz1cInRpbWUtcmFuZ2UtcGlja2VyX19pbnB1dCB0aW1lLXJhbmdlLXBpY2tlcl9faW5wdXQtLWVuZFwiXG4gICAgICAgICAgICAgICAgdHlwZT1cInRpbWVcIlxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiMDk6MDBcIlxuICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtzZXRFbmRUaW1lfVxuICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZSkgPT4gb25FbmRUaW1lQ2hhbmdlKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSl9XG4gICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICBpbnB1dC5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBvbkVuZFRpbWVDaGFuZ2UoaW5wdXQudmFsdWUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgIC8+XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuIiwiZXhwb3J0IGZ1bmN0aW9uIGdldExvY2FsTWVzc2FnZShtZXNzYWdlTmFtZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gY2hyb21lLmkxOG4uZ2V0TWVzc2FnZShtZXNzYWdlTmFtZSkgfHwgbWVzc2FnZU5hbWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRVSUxhbmd1YWdlKCk6IHN0cmluZyB7XG4gICAgbGV0IGNvZGU6IHN0cmluZztcbiAgICBpZiAoJ2kxOG4nIGluIGNocm9tZSAmJiAnZ2V0VUlMYW5ndWFnZScgaW4gY2hyb21lLmkxOG4gJiYgdHlwZW9mIGNocm9tZS5pMThuLmdldFVJTGFuZ3VhZ2UgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29kZSA9IGNocm9tZS5pMThuLmdldFVJTGFuZ3VhZ2UoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICAvLyBCYWNrZ3JvdW5kIHNlcnZpY2Ugd29ya2VycyBkbyBub3QgaGF2ZSBhY2Nlc3MgdG8gXCJmb3JlZ3JvdW5kXCIgQVBJcyBsaWtlIGNocm9tZS5pMThuXG4gICAgICAgIGNvZGUgPSBuYXZpZ2F0b3IubGFuZ3VhZ2Uuc3BsaXQoJy0nKVswXTtcbiAgICB9XG4gICAgaWYgKGNvZGUuZW5kc1dpdGgoJy1tYWMnKSkge1xuICAgICAgICByZXR1cm4gY29kZS5zdWJzdHJpbmcoMCwgY29kZS5sZW5ndGggLSA0KTtcbiAgICB9XG4gICAgcmV0dXJuIGNvZGU7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5leHBvcnQgZnVuY3Rpb24gQWR2YW5jZWRJY29uKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPGRlZnM+XG4gICAgICAgICAgICAgICAgPHBhdGggaWQ9XCJjb2dcIiBkPVwiTS0xLjI1LC02LjUgaDIuNSBsMSwzIGgtNC41IHpcIiAvPlxuICAgICAgICAgICAgICAgIDxnIGlkPVwiY29nd2hlZWxcIj5cbiAgICAgICAgICAgICAgICAgICAgPHBhdGggZD1cIk0wLC01IGE1LDUgMCAwIDEgMCwxMCBhNSw1IDAgMCAxIDAsLTEwIHogTTAsLTMgYTMsMyAwIDAgMCAwLDYgYTMsMyAwIDAgMCAwLC02IHpcIiAvPlxuICAgICAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgLz5cbiAgICAgICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSg2MClcIiAvPlxuICAgICAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDEyMClcIiAvPlxuICAgICAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDE4MClcIiAvPlxuICAgICAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDI0MClcIiAvPlxuICAgICAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDMwMClcIiAvPlxuICAgICAgICAgICAgICAgIDwvZz5cbiAgICAgICAgICAgIDwvZGVmcz5cbiAgICAgICAgICAgIDxnIGZpbGw9XCJjdXJyZW50Q29sb3JcIj5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nd2hlZWxcIiB0cmFuc2Zvcm09XCJ0cmFuc2xhdGUoOCA0KSBzY2FsZSgwLjUpXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nd2hlZWxcIiB0cmFuc2Zvcm09XCJ0cmFuc2xhdGUoNCAxMSkgc2NhbGUoMC41KVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ3doZWVsXCIgdHJhbnNmb3JtPVwidHJhbnNsYXRlKDEyIDExKSBzY2FsZSgwLjUpXCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBEZWxldGVJY29uKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPHBhdGggZmlsbD1cImN1cnJlbnRDb2xvclwiIGQ9XCJNNS41IDUuNUEuNS41IDAgMCAxIDYgNnY2YS41LjUgMCAwIDEtMSAwVjZhLjUuNSAwIDAgMSAuNS0uNXptMi41IDBhLjUuNSAwIDAgMSAuNS41djZhLjUuNSAwIDAgMS0xIDBWNmEuNS41IDAgMCAxIC41LS41em0zIC41YS41LjUgMCAwIDAtMSAwdjZhLjUuNSAwIDAgMCAxIDBWNnpcIiAvPlxuICAgICAgICAgICAgPHBhdGggZmlsbD1cImN1cnJlbnRDb2xvclwiIGZpbGwtcnVsZT1cImV2ZW5vZGRcIiBkPVwiTTE0LjUgM2ExIDEgMCAwIDEtMSAxSDEzdjlhMiAyIDAgMCAxLTIgMkg1YTIgMiAwIDAgMS0yLTJWNGgtLjVhMSAxIDAgMCAxLTEtMVYyYTEgMSAwIDAgMSAxLTFINmExIDEgMCAwIDEgMS0xaDJhMSAxIDAgMCAxIDEgMWgzLjVhMSAxIDAgMCAxIDEgMXYxek00LjExOCA0IDQgNC4wNTlWMTNhMSAxIDAgMCAwIDEgMWg2YTEgMSAwIDAgMCAxLTFWNC4wNTlMMTEuODgyIDRINC4xMTh6TTIuNSAzVjJoMTF2MWgtMTF6XCIgLz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBIZWxwSWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxjaXJjbGUgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxXCIgY3g9XCI4XCIgY3k9XCI4XCIgcj1cIjdcIiAvPlxuICAgICAgICAgICAgPHRleHQgZmlsbD1cImN1cnJlbnRDb2xvclwiIHg9XCI4XCIgeT1cIjEyXCIgdGV4dC1hbmNob3I9XCJtaWRkbGVcIiBmb250LXNpemU9XCIxMlwiIGZvbnQtd2VpZ2h0PVwiYm9sZFwiPlxuICAgICAgICAgICAgICAgID9cbiAgICAgICAgICAgIDwvdGV4dD5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBLZXlJY29uUHJvcHMge1xuICAgIGNsYXNzPzogc3RyaW5nO1xuICAgIGNvbG9yPzogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gS2V5SWNvbihwcm9wczogS2V5SWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiLTggLTggMTYgMTZcIiBjbGFzcz17cHJvcHMuY2xhc3N9PlxuICAgICAgICAgICAgPGcgc3Ryb2tlPXtwcm9wcy5jb2xvciA/PyAnY3VycmVudENvbG9yJ30gc3Ryb2tlLXdpZHRoPVwiMlwiPlxuICAgICAgICAgICAgICAgIDxjaXJjbGUgcj1cIjNcIiBjeD1cIi00XCIgY3k9XCIwXCIgLz5cbiAgICAgICAgICAgICAgICA8cGF0aCBkPVwiTS0xLDAgaDYgdjNcIiAvPlxuICAgICAgICAgICAgICAgIDxwYXRoIGQ9XCJNNCwwIHYyLjVcIiAvPlxuICAgICAgICAgICAgPC9nPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGZ1bmN0aW9uIEtleWJvYXJkSWNvbigpOiBNYWxldmljLkNoaWxkIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3ZnIHZpZXdCb3g9XCIwIDAgMTYgMTZcIj5cbiAgICAgICAgICAgIDxyZWN0IGZpbGw9XCJub25lXCIgc3Ryb2tlPVwidmFyKC0taWNvbi1jb2xvciwgY3VycmVudENvbG9yKVwiIHN0cm9rZS13aWR0aD1cIjFcIiB4PVwiMlwiIHk9XCI0XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjhcIiAvPlxuICAgICAgICAgICAgPGcgc3Ryb2tlPVwidmFyKC0taWNvbi1jb2xvciwgY3VycmVudENvbG9yKVwiIHN0cm9rZS13aWR0aD1cIjFcIj5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjRcIiB5MT1cIjEwXCIgeDI9XCIxMlwiIHkyPVwiMTBcIiAvPlxuICAgICAgICAgICAgICAgIDxsaW5lIHgxPVwiNFwiIHkxPVwiNlwiIHgyPVwiNlwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI3XCIgeTE9XCI2XCIgeDI9XCI5XCIgeTI9XCI2XCIgLz5cbiAgICAgICAgICAgICAgICA8bGluZSB4MT1cIjEwXCIgeTE9XCI2XCIgeDI9XCIxMlwiIHkyPVwiNlwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI1LjVcIiB5MT1cIjhcIiB4Mj1cIjcuNVwiIHkyPVwiOFwiIC8+XG4gICAgICAgICAgICAgICAgPGxpbmUgeDE9XCI4LjVcIiB5MT1cIjhcIiB4Mj1cIjEwLjVcIiB5Mj1cIjhcIiAvPlxuICAgICAgICAgICAgPC9nPlxuICAgICAgICA8L3N2Zz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuZXhwb3J0IGZ1bmN0aW9uIExpc3RJY29uKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiA8c3ZnIHZpZXdCb3g9XCItMSAtMSAxMCAxMFwiPlxuICAgICAgICA8cGF0aCBkPVwiTTAsMCBoMSB2MSBoLTEgeiBtMiwwIGg2IHYxIGgtNiB6IG0tMiwzLjI1IGgxIHYxIGgtMSB6IG0yLDAgaDYgdjEgaC02IHogbS0yLDMuMjUgaDEgdjEgaC0xIHogbTIsMCBoNiB2MSBoLTYgelwiIGZpbGw9XCJjdXJyZW50Q29sb3JcIiAvPlxuICAgIDwvc3ZnPjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBTZXR0aW5nc0ljb25Qcm9wcyB7XG4gICAgY2xhc3M/OiBzdHJpbmc7XG4gICAgY29sb3I/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBTZXR0aW5nc0ljb24ocHJvcHM6IFNldHRpbmdzSWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHN2ZyB2aWV3Qm94PVwiMCAwIDE2IDE2XCIgY2xhc3M9e3Byb3BzLmNsYXNzfT5cbiAgICAgICAgICAgIDxkZWZzPlxuICAgICAgICAgICAgICAgIDxwYXRoIGlkPVwiY29nXCIgZD1cIk0tMS4yNSwtNi41IGgyLjUgbDEsMyBoLTQuNSB6XCIgLz5cbiAgICAgICAgICAgIDwvZGVmcz5cbiAgICAgICAgICAgIDxnIHRyYW5zZm9ybT1cInRyYW5zbGF0ZSg4IDgpXCIgZmlsbD17cHJvcHMuY29sb3IgPz8gJ2N1cnJlbnRDb2xvcid9PlxuICAgICAgICAgICAgICAgIDxwYXRoIGQ9XCJNMCwtNSBhNSw1IDAgMCAxIDAsMTAgYTUsNSAwIDAgMSAwLC0xMCB6IE0wLC0zIGEzLDMgMCAwIDAgMCw2IGEzLDMgMCAwIDAgMCwtNiB6XCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDYwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgxMjApXCIgLz5cbiAgICAgICAgICAgICAgICA8dXNlIGhyZWY9XCIjY29nXCIgdHJhbnNmb3JtPVwicm90YXRlKDE4MClcIiAvPlxuICAgICAgICAgICAgICAgIDx1c2UgaHJlZj1cIiNjb2dcIiB0cmFuc2Zvcm09XCJyb3RhdGUoMjQwKVwiIC8+XG4gICAgICAgICAgICAgICAgPHVzZSBocmVmPVwiI2NvZ1wiIHRyYW5zZm9ybT1cInJvdGF0ZSgzMDApXCIgLz5cbiAgICAgICAgICAgIDwvZz5cbiAgICAgICAgPC9zdmc+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmludGVyZmFjZSBXYXRjaEljb25Qcm9wcyB7XG4gICAgY29sb3I/OiBzdHJpbmc7XG4gICAgaG91cnM6IG51bWJlcjtcbiAgICBtaW51dGVzOiBudW1iZXI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBXYXRjaEljb24ocHJvcHM6IFdhdGNoSWNvblByb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3Qge2hvdXJzLCBtaW51dGVzLCBjb2xvciA9ICd3aGl0ZSd9ID0gcHJvcHM7XG4gICAgY29uc3QgY3ggPSA4O1xuICAgIGNvbnN0IGN5ID0gOC41O1xuICAgIGNvbnN0IGxlbkhvdXIgPSAzO1xuICAgIGNvbnN0IGxlbk1pbnV0ZSA9IDQ7XG4gICAgY29uc3QgY2xvY2tSID0gNS41O1xuICAgIGNvbnN0IGJ0blNpemUgPSAyO1xuICAgIGNvbnN0IGJ0blBhZCA9IDEuNTtcbiAgICBjb25zdCBhaCA9ICgoaG91cnMgPiAxMSA/IGhvdXJzIC0gMTIgOiBob3VycykgKyBtaW51dGVzIC8gNjApIC8gMTIgKiBNYXRoLlBJICogMjtcbiAgICBjb25zdCBhbSA9IG1pbnV0ZXMgLyA2MCAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IGh4ID0gY3ggKyBsZW5Ib3VyICogTWF0aC5zaW4oYWgpO1xuICAgIGNvbnN0IGh5ID0gY3kgLSBsZW5Ib3VyICogTWF0aC5jb3MoYWgpO1xuICAgIGNvbnN0IG14ID0gY3ggKyBsZW5NaW51dGUgKiBNYXRoLnNpbihhbSk7XG4gICAgY29uc3QgbXkgPSBjeSAtIGxlbk1pbnV0ZSAqIE1hdGguY29zKGFtKTtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxzdmcgdmlld0JveD1cIjAgMCAxNiAxNlwiPlxuICAgICAgICAgICAgPGNpcmNsZSBmaWxsPVwibm9uZVwiIHN0cm9rZT17Y29sb3J9IHN0cm9rZS13aWR0aD1cIjEuNVwiIGN4PXtjeH0gY3k9e2N5fSByPXtjbG9ja1J9IC8+XG4gICAgICAgICAgICA8bGluZSBzdHJva2U9e2NvbG9yfSBzdHJva2Utd2lkdGg9XCIxLjVcIiB4MT17Y3h9IHkxPXtjeX0geDI9e2h4fSB5Mj17aHl9IC8+XG4gICAgICAgICAgICA8bGluZSBzdHJva2U9e2NvbG9yfSBzdHJva2Utd2lkdGg9XCIxLjVcIiBvcGFjaXR5PVwiMC42N1wiIHgxPXtjeH0geTE9e2N5fSB4Mj17bXh9IHkyPXtteX0gLz5cbiAgICAgICAgICAgIHtbMzAsIC0zMF0ubWFwKChhbmdsZSkgPT4ge1xuICAgICAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgICAgICAgIDxwYXRoXG4gICAgICAgICAgICAgICAgICAgICAgICBmaWxsPXtjb2xvcn1cbiAgICAgICAgICAgICAgICAgICAgICAgIHRyYW5zZm9ybT17YHJvdGF0ZSgke2FuZ2xlfSlgfVxuICAgICAgICAgICAgICAgICAgICAgICAgdHJhbnNmb3JtLW9yaWdpbj17YCR7Y3h9ICR7Y3l9YH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGQ9e2BNJHtjeCAtIGJ0blNpemV9LCR7Y3kgLSBjbG9ja1IgLSBidG5QYWR9IGEke2J0blNpemV9LCR7YnRuU2l6ZX0gMCAwIDEgJHsyICogYnRuU2l6ZX0sMCB6YH0gLz5cbiAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgfSl9XG4gICAgICAgIDwvc3ZnPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5cbmxldCBhcHBWZXJzaW9uOiBzdHJpbmc7XG5cbmV4cG9ydCBmdW5jdGlvbiBBcHBWZXJzaW9uKCk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGlmICghYXBwVmVyc2lvbikge1xuICAgICAgICBhcHBWZXJzaW9uID0gY2hyb21lLnJ1bnRpbWUuZ2V0TWFuaWZlc3QoKS52ZXJzaW9uO1xuICAgIH1cbiAgICByZXR1cm4gKFxuICAgICAgICA8bGFiZWwgY2xhc3M9XCJkYXJrcmVhZGVyLXZlcnNpb25cIj57Z2V0TG9jYWxNZXNzYWdlKCd2ZXJzaW9uJyl9IHthcHBWZXJzaW9ufTwvbGFiZWw+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcblxuaW1wb3J0IHtBcHBWZXJzaW9ufSBmcm9tICcuL3ZlcnNpb24nO1xuXG5pbnRlcmZhY2UgQWJvdXRUYWJQcm9wcyB7XG4gICAgcGx1cz86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBBYm91dFRhYihwcm9wczogVmlld1Byb3BzICYgQWJvdXRUYWJQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIHJldHVybiA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiIGFib3V0LXRhYlwiPlxuICAgICAgICA8QXBwVmVyc2lvbiAvPlxuICAgIDwvZGl2Pjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuLy8gaW1wb3J0IHtnZXRMb2NhbE1lc3NhZ2V9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2xvY2FsZXMnO1xuaW1wb3J0IHtCdXR0b24sIENvbnRyb2xHcm91cCwgVGV4dEJveH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gQWN0aXZhdGlvblRhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoe1xuICAgICAgICBlbWFpbFRleHRFbGVtZW50OiBudWxsIGFzIChIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCksXG4gICAgICAgIGtleVRleHRFbGVtZW50OiBudWxsIGFzIChIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCksXG4gICAgICAgIGVycm9yTWVzc2FnZTogJycsXG4gICAgICAgIGNoZWNraW5nOiBmYWxzZSxcbiAgICB9KTtcblxuICAgIGlmICghcHJvcHMuZGF0YS51aUhpZ2hsaWdodHMuaW5jbHVkZXMoJ2Fubml2ZXJzYXJ5JykpIHtcbiAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgIDxkaXZcbiAgICAgICAgICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAgICAgJ2FjdGl2YXRpb24tdGFiJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJhY3RpdmF0aW9uX19zdWNjZXNzLW1lc3NhZ2VcIj5cbiAgICAgICAgICAgICAgICAgICAgQWN0aXZhdGlvbiB3YXMgc3VjY2Vzc2Z1bFxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImFjdGl2YXRpb25fX3Jlc2V0LWNvbnRyb2xcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImFjdGl2YXRpb25fX3Jlc2V0LWNvbnRyb2xfX2J1dHRvblwiXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgb25jbGljaz17KCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5jaGVja2luZyA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlLmVycm9yTWVzc2FnZSA9ICcnO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5yZXNldEFjdGl2YXRpb24oKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUuY2hlY2tpbmcgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIFJlc2V0XG4gICAgICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYWN0aXZhdGlvbl9fdGh1bWItdXBcIj5cbiAgICAgICAgICAgICAgICAgICAgPGltZyBzcmM9XCIuLi9hc3NldHMvaW1hZ2VzL2RhcmtyZWFkZXItdGh1bWItdXAuc3ZnXCIgLz5cbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICApO1xuICAgIH1cblxuICAgIGNvbnN0IGFjdGl2YXRlID0gKCkgPT4ge1xuICAgICAgICBpZiAoc3RvcmUuY2hlY2tpbmcpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IGVtYWlsID0gc3RvcmUuZW1haWxUZXh0RWxlbWVudD8udmFsdWUudHJpbSgpID8/ICcnO1xuICAgICAgICBjb25zdCBrZXkgPSBzdG9yZS5rZXlUZXh0RWxlbWVudD8udmFsdWUudHJpbSgpID8/ICcnO1xuXG4gICAgICAgIHN0b3JlLmVycm9yTWVzc2FnZSA9ICcnO1xuICAgICAgICBzdG9yZS5jaGVja2luZyA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICBwcm9wcy5hY3Rpb25zLnN0YXJ0QWN0aXZhdGlvbihlbWFpbCwga2V5KTtcbiAgICAgICAgc3RvcmUuZXJyb3JNZXNzYWdlID0gJ1BsZWFzZSBjaGVjayB5b3VyIGVtYWlsIGFuZCBrZXknO1xuICAgICAgICBzdG9yZS5jaGVja2luZyA9IGZhbHNlO1xuICAgIH07XG5cbiAgICByZXR1cm4gPGRpdlxuICAgICAgICBjbGFzcz17e1xuICAgICAgICAgICAgJ3NldHRpbmdzLXRhYic6IHRydWUsXG4gICAgICAgICAgICAnYWN0aXZhdGlvbi10YWInOiB0cnVlLFxuICAgICAgICAgICAgJ2FjdGl2YXRpb24tdGFiLS1jaGVja2luZyc6IHN0b3JlLmNoZWNraW5nLFxuICAgICAgICB9fVxuICAgID5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImFjdGl2YXRpb25fX2VtYWlsLWNvbnRyb2xcIj5cbiAgICAgICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImFjdGl2YXRpb25fX2VtYWlsLWNvbnRyb2xfX3RleHRcIlxuICAgICAgICAgICAgICAgICAgICBwbGFjZWhvbGRlcj1cImV4YW1wbGVAZ21haWwuY29tXCJcbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gZS50YXJnZXQudmFsdWV9XG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXsobm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmUuZW1haWxUZXh0RWxlbWVudCA9IG5vZGU7XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBzdG9yZS5rZXlUZXh0RWxlbWVudD8uZm9jdXMoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgRW1haWxcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImFjdGl2YXRpb25fX2tleS1jb250cm9sXCI+XG4gICAgICAgICAgICAgICAgPFRleHRCb3hcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhY3RpdmF0aW9uX19rZXktY29udHJvbF9fdGV4dFwiXG4gICAgICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiWFhYWC1YWFhYLVhYWFgtWFhYWFwiXG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IGUudGFyZ2V0LnZhbHVlfVxuICAgICAgICAgICAgICAgICAgICBvbmNyZWF0ZT17KG5vZGU6IEhUTUxJbnB1dEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlLmtleVRleHRFbGVtZW50ID0gbm9kZTtcbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHN0b3JlLmtleVRleHRFbGVtZW50Py5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgYWN0aXZhdGUoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgQ29kZVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sIGNsYXNzPVwiYWN0aXZhdGlvbl9fYWN0aXZhdGUtY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxCdXR0b25cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhY3RpdmF0aW9uX19hY3RpdmF0ZS1jb250cm9sX19idXR0b25cIlxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXthY3RpdmF0ZX1cbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIEFjdGl2YXRlXG4gICAgICAgICAgICAgICAgPC9CdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBBY3RpdmF0ZSB0aGUgY29kZVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJhY3RpdmF0aW9uX19lcnJvclwiPlxuICAgICAgICAgICAgICAgICAgICB7c3RvcmUuZXJyb3JNZXNzYWdlfVxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgPC9kaXY+O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc0ZpcmVmb3gsIGlzTW9iaWxlfSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge0NoZWNrQnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBDb250ZXh0TWVudXMocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uQ29udGV4dE1lbnVzQ2hhbmdlKGNoZWNrZWQ6IGJvb2xlYW4pIHtcbiAgICAgICAgaWYgKGNoZWNrZWQpIHtcbiAgICAgICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVDb250ZXh0TWVudXM6IHRydWV9KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICAvLyBXZSBoYXZlIHRvIHJlcXVlc3QgcGVybWlzc2lvbnMgaW4gZm9yZWdyb3VuZCBjb250ZXh0IGluIHJlc3BvbnNlIHRvIHVzZXIgYWN0aW9uLlxuICAgICAgICAgICAgLy8gJ2NvbnRleHRNZW51cycgcGVybWlzc2lvbiBpcyBncmFudGVkIGF1dG9tYXRpY2FsbHkgd2l0aG91dCBhbnkgcGVybWlzc2lvbiBwcm9tcHRzLlxuICAgICAgICAgICAgY2hyb21lLnBlcm1pc3Npb25zLnJlcXVlc3Qoe3Blcm1pc3Npb25zOiBbJ2NvbnRleHRNZW51cyddfSwgKGhhc1Blcm1pc3Npb246IGJvb2xlYW4pID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoaGFzUGVybWlzc2lvbikge1xuICAgICAgICAgICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtlbmFibGVDb250ZXh0TWVudXM6IHRydWV9KTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAvLyBUaGlzIGJyYW5jaCBpcyBuZXZlciBhY3R1YWxseSB0YWtlbi5cbiAgICAgICAgICAgICAgICAgICAgLy8gUGVybWlzc2lvbiByZXF1ZXN0IHdhcyBkZWNsaW5lZCwgd2UgY2FuIG5vdCB1c2UgY29udGV4dCBtZW51c1xuICAgICAgICAgICAgICAgICAgICAvLyBUT0RPOiB0b2dnbGUgYmFjayBvZmZcbiAgICAgICAgICAgICAgICAgICAgY29uc29sZS53YXJuKCdVc2VyIGRlY2xpbmVkIGNvbnRleHRNZW51cyBwZXJtaXNzaW9uIHByb21wdC4nKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZUNvbnRleHRNZW51czogZmFsc2V9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBpc01vYmlsZSA/IG51bGwgOiAoXG4gICAgICAgIDxDaGVja0J1dHRvblxuICAgICAgICAgICAgY2hlY2tlZD17cHJvcHMuZGF0YS5zZXR0aW5ncy5lbmFibGVDb250ZXh0TWVudXN9XG4gICAgICAgICAgICBsYWJlbD1cIlVzZSBjb250ZXh0IG1lbnVzXCJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPXtwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZUNvbnRleHRNZW51cyA/XG4gICAgICAgICAgICAgICAgJ0NvbnRleHQgbWVudSBpbnRlZ3JhdGlvbiBpcyBlbmFibGVkJyA6XG4gICAgICAgICAgICAgICAgJ0NvbnRleHQgbWVudSBpbnRlZ3JhdGlvbiBpcyBkaXNhYmxlZCd9XG4gICAgICAgICAgICBvbkNoYW5nZT17b25Db250ZXh0TWVudXNDaGFuZ2V9XG4gICAgICAgIC8+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBOYXZCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7b3BlbkV4dGVuc2lvblBhZ2V9IGZyb20gJy4uLy4uL3V0aWxzJztcblxuYXN5bmMgZnVuY3Rpb24gb3BlbkRldlRvb2xzKCkge1xuICAgIGF3YWl0IG9wZW5FeHRlbnNpb25QYWdlKCdkZXZ0b29scycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gRGV2VG9vbHMoKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8TmF2QnV0dG9uIG9uQ2xpY2s9e29wZW5EZXZUb29sc30gY2xhc3M9XCJhZHZhbmNlZF9fZGV2LXRvb2xzLWJ1dHRvblwiPlxuICAgICAgICAgICAgICAgICAgICDwn5ugIHtnZXRMb2NhbE1lc3NhZ2UoJ29wZW5fZGV2X3Rvb2xzJyl9XG4gICAgICAgICAgICAgICAgPC9OYXZCdXR0b24+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICBNYWtlIGEgZml4IGZvciBhIHdlYnNpdGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtDaGVja0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gRW5hYmxlRm9yUHJvdGVjdGVkUGFnZXMocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uRW5hYmxlRm9yUHJvdGVjdGVkUGFnZXModmFsdWU6IGJvb2xlYW4pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7ZW5hYmxlRm9yUHJvdGVjdGVkUGFnZXM6IHZhbHVlfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uRW5hYmxlRm9yUHJvdGVjdGVkUGFnZXN9XG4gICAgICAgICAgICBsYWJlbD17J0VuYWJsZSBvbiByZXN0cmljdGVkIHBhZ2VzJ31cbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPXtwcm9wcy5kYXRhLnNldHRpbmdzLmVuYWJsZUZvclByb3RlY3RlZFBhZ2VzID9cbiAgICAgICAgICAgICAgICAnWW91IHNob3VsZCBlbmFibGUgaXQgaW4gYnJvd3NlciBmbGFncyB0b28nIDpcbiAgICAgICAgICAgICAgICAnRGlzYWJsZWQgZm9yIHdlYiBzdG9yZSBhbmQgb3RoZXIgcGFnZXMnfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0J1dHRvbiwgQ29udHJvbEdyb3VwfSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge3NhdmVGaWxlfSBmcm9tICcuLi8uLi91dGlscyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBFeHBvcnRTZXR0aW5ncyhwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgZnVuY3Rpb24gZXhwb3J0U2V0dGluZ3MoKSB7XG4gICAgICAgIHNhdmVGaWxlKCdEYXJrLVJlYWRlci1TZXR0aW5ncy5qc29uJywgSlNPTi5zdHJpbmdpZnkocHJvcHMuZGF0YS5zZXR0aW5ncywgbnVsbCwgNCkpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXA+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICAgICAgPEJ1dHRvblxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXtleHBvcnRTZXR0aW5nc31cbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJhZHZhbmNlZF9fZXhwb3J0LXNldHRpbmdzLWJ1dHRvblwiXG4gICAgICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgICAgICBFeHBvcnQgU2V0dGluZ3NcbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIFNhdmUgc2V0dGluZ3MgdG8gYSBKU09OIGZpbGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiZXhwb3J0IGVudW0gVGhlbWVFbmdpbmUge1xuICAgIGNzc0ZpbHRlciA9ICdjc3NGaWx0ZXInLFxuICAgIHN2Z0ZpbHRlciA9ICdzdmdGaWx0ZXInLFxuICAgIHN0YXRpY1RoZW1lID0gJ3N0YXRpY1RoZW1lJyxcbiAgICBkeW5hbWljVGhlbWUgPSAnZHluYW1pY1RoZW1lJ1xufVxuIiwiZXhwb3J0IGVudW0gQXV0b21hdGlvbk1vZGUge1xuICAgIE5PTkUgPSAnJyxcbiAgICBUSU1FID0gJ3RpbWUnLFxuICAgIFNZU1RFTSA9ICdzeXN0ZW0nLFxuICAgIExPQ0FUSU9OID0gJ2xvY2F0aW9uJ1xufVxuIiwiaW1wb3J0IHtleHRlbmRUaGVtZURlZmF1bHRzfSBmcm9tICdAcGx1cy9kZWZhdWx0cyc7XG5pbXBvcnQgdHlwZSB7VGhlbWUsIFVzZXJTZXR0aW5nc30gZnJvbSAnLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge1RoZW1lRW5naW5lfSBmcm9tICcuL2dlbmVyYXRvcnMvdGhlbWUtZW5naW5lcyc7XG5pbXBvcnQge0F1dG9tYXRpb25Nb2RlfSBmcm9tICcuL3V0aWxzL2F1dG9tYXRpb24nO1xuaW1wb3J0IHR5cGUge1BhcnNlZENvbG9yU2NoZW1lQ29uZmlnfSBmcm9tICcuL3V0aWxzL2NvbG9yc2NoZW1lLXBhcnNlcic7XG5pbXBvcnQge2lzTWFjT1MsIGlzV2luZG93cywgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQsIGlzRWRnZSwgaXNNb2JpbGV9IGZyb20gJy4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fUExVU19fOiBib29sZWFuO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9DT0xPUlMgPSB7XG4gICAgZGFya1NjaGVtZToge1xuICAgICAgICBiYWNrZ3JvdW5kOiAnIzE4MWExYicsXG4gICAgICAgIHRleHQ6ICcjZThlNmUzJyxcbiAgICB9LFxuICAgIGxpZ2h0U2NoZW1lOiB7XG4gICAgICAgIGJhY2tncm91bmQ6ICcjZGNkYWQ3JyxcbiAgICAgICAgdGV4dDogJyMxODFhMWInLFxuICAgIH0sXG59O1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9USEVNRTogVGhlbWUgPSB7XG4gICAgbW9kZTogMSxcbiAgICBicmlnaHRuZXNzOiAxMDAsXG4gICAgY29udHJhc3Q6IDEwMCxcbiAgICBncmF5c2NhbGU6IDAsXG4gICAgc2VwaWE6IDAsXG4gICAgdXNlRm9udDogZmFsc2UsXG4gICAgZm9udEZhbWlseTogaXNNYWNPUyA/ICdIZWx2ZXRpY2EgTmV1ZScgOiBpc1dpbmRvd3MgPyAnU2Vnb2UgVUknIDogJ09wZW4gU2FucycsXG4gICAgdGV4dFN0cm9rZTogMCxcbiAgICBlbmdpbmU6IFRoZW1lRW5naW5lLmR5bmFtaWNUaGVtZSxcbiAgICBzdHlsZXNoZWV0OiAnJyxcbiAgICBkYXJrU2NoZW1lQmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLmJhY2tncm91bmQsXG4gICAgZGFya1NjaGVtZVRleHRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS50ZXh0LFxuICAgIGxpZ2h0U2NoZW1lQmFja2dyb3VuZENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS5iYWNrZ3JvdW5kLFxuICAgIGxpZ2h0U2NoZW1lVGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5saWdodFNjaGVtZS50ZXh0LFxuICAgIHNjcm9sbGJhckNvbG9yOiAnJyxcbiAgICBzZWxlY3Rpb25Db2xvcjogJ2F1dG8nLFxuICAgIHN0eWxlU3lzdGVtQ29udHJvbHM6IF9fQ0hST01JVU1fTVYzX18gPyBmYWxzZSA6ICFpc0NTU0NvbG9yU2NoZW1lUHJvcFN1cHBvcnRlZCxcbiAgICBsaWdodENvbG9yU2NoZW1lOiAnRGVmYXVsdCcsXG4gICAgZGFya0NvbG9yU2NoZW1lOiAnRGVmYXVsdCcsXG4gICAgaW1tZWRpYXRlTW9kaWZ5OiBmYWxzZSxcbn07XG5cbmlmIChfX1BMVVNfXykge1xuICAgIGV4dGVuZFRoZW1lRGVmYXVsdHMoREVGQVVMVF9USEVNRSk7XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX0NPTE9SU0NIRU1FOiBQYXJzZWRDb2xvclNjaGVtZUNvbmZpZyA9IHtcbiAgICBsaWdodDoge1xuICAgICAgICBEZWZhdWx0OiB7XG4gICAgICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLmJhY2tncm91bmQsXG4gICAgICAgICAgICB0ZXh0Q29sb3I6IERFRkFVTFRfQ09MT1JTLmxpZ2h0U2NoZW1lLnRleHQsXG4gICAgICAgIH0sXG4gICAgfSxcbiAgICBkYXJrOiB7XG4gICAgICAgIERlZmF1bHQ6IHtcbiAgICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogREVGQVVMVF9DT0xPUlMuZGFya1NjaGVtZS5iYWNrZ3JvdW5kLFxuICAgICAgICAgICAgdGV4dENvbG9yOiBERUZBVUxUX0NPTE9SUy5kYXJrU2NoZW1lLnRleHQsXG4gICAgICAgIH0sXG4gICAgfSxcbn07XG5cbmNvbnN0IGZpbHRlck1vZGVTaXRlcyA9IFtcbiAgICAnKi5vZmZpY2VhcHBzLmxpdmUuY29tJyxcbiAgICAnKi5zaGFyZXBvaW50LmNvbScsXG4gICAgJ2RvY3MuZ29vZ2xlLmNvbScsXG4gICAgJ29uZWRyaXZlLmxpdmUuY29tJyxcbl07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NFVFRJTkdTOiBVc2VyU2V0dGluZ3MgPSB7XG4gICAgc2NoZW1lVmVyc2lvbjogMCxcbiAgICBlbmFibGVkOiB0cnVlLFxuICAgIGZldGNoTmV3czogdHJ1ZSxcbiAgICB0aGVtZTogREVGQVVMVF9USEVNRSxcbiAgICBwcmVzZXRzOiBbXSxcbiAgICBjdXN0b21UaGVtZXM6IGZpbHRlck1vZGVTaXRlcy5tYXAoKHVybCkgPT4ge1xuICAgICAgICBjb25zdCBlbmdpbmU6IFRoZW1lRW5naW5lID0gVGhlbWVFbmdpbmUuY3NzRmlsdGVyO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgdXJsOiBbdXJsXSxcbiAgICAgICAgICAgIHRoZW1lOiB7Li4uREVGQVVMVF9USEVNRSwgZW5naW5lfSxcbiAgICAgICAgICAgIGJ1aWx0SW46IHRydWUsXG4gICAgICAgIH07XG4gICAgfSksXG4gICAgZW5hYmxlZEJ5RGVmYXVsdDogdHJ1ZSxcbiAgICBlbmFibGVkRm9yOiBbXSxcbiAgICBkaXNhYmxlZEZvcjogW10sXG4gICAgY2hhbmdlQnJvd3NlclRoZW1lOiBmYWxzZSxcbiAgICBzeW5jU2V0dGluZ3M6IHRydWUsXG4gICAgc3luY1NpdGVzRml4ZXM6IGZhbHNlLFxuICAgIGF1dG9tYXRpb246IHtcbiAgICAgICAgZW5hYmxlZDogaXNFZGdlICYmIGlzTW9iaWxlID8gdHJ1ZSA6IGZhbHNlLFxuICAgICAgICBtb2RlOiBpc0VkZ2UgJiYgaXNNb2JpbGUgPyBBdXRvbWF0aW9uTW9kZS5TWVNURU0gOiBBdXRvbWF0aW9uTW9kZS5OT05FLFxuICAgICAgICBiZWhhdmlvcjogJ09uT2ZmJyxcbiAgICB9LFxuICAgIHRpbWU6IHtcbiAgICAgICAgYWN0aXZhdGlvbjogJzE4OjAwJyxcbiAgICAgICAgZGVhY3RpdmF0aW9uOiAnOTowMCcsXG4gICAgfSxcbiAgICBsb2NhdGlvbjoge1xuICAgICAgICBsYXRpdHVkZTogbnVsbCxcbiAgICAgICAgbG9uZ2l0dWRlOiBudWxsLFxuICAgIH0sXG4gICAgcHJldmlld05ld0Rlc2lnbjogZmFsc2UsXG4gICAgcHJldmlld05ld2VzdERlc2lnbjogZmFsc2UsXG4gICAgZW5hYmxlRm9yUERGOiB0cnVlLFxuICAgIGVuYWJsZUZvclByb3RlY3RlZFBhZ2VzOiBmYWxzZSxcbiAgICBlbmFibGVDb250ZXh0TWVudXM6IGZhbHNlLFxuICAgIGRldGVjdERhcmtUaGVtZTogdHJ1ZSxcbn07XG4iLCJpbXBvcnQge0RFRkFVTFRfU0VUVElOR1MsIERFRkFVTFRfVEhFTUV9IGZyb20gJy4uL2RlZmF1bHRzJztcbmltcG9ydCB0eXBlIHtVc2VyU2V0dGluZ3MsIFRoZW1lLCBUaGVtZVByZXNldCwgQ3VzdG9tU2l0ZUNvbmZpZywgVGltZVNldHRpbmdzLCBMb2NhdGlvblNldHRpbmdzLCBBdXRvbWF0aW9ufSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7QXV0b21hdGlvbk1vZGV9IGZyb20gJy4vYXV0b21hdGlvbic7XG5cbmZ1bmN0aW9uIGlzQm9vbGVhbih4OiBhbnkpOiB4IGlzIGJvb2xlYW4ge1xuICAgIHJldHVybiB0eXBlb2YgeCA9PT0gJ2Jvb2xlYW4nO1xufVxuXG5mdW5jdGlvbiBpc1BsYWluT2JqZWN0KHg6IGFueSk6IHggaXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB0eXBlb2YgeCA9PT0gJ29iamVjdCcgJiYgeCAhPSBudWxsICYmICFBcnJheS5pc0FycmF5KHgpO1xufVxuXG5mdW5jdGlvbiBpc0FycmF5KHg6IGFueSkge1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KHgpO1xufVxuXG5mdW5jdGlvbiBpc1N0cmluZyh4OiBhbnkpOiB4IGlzIHN0cmluZyB7XG4gICAgcmV0dXJuIHR5cGVvZiB4ID09PSAnc3RyaW5nJztcbn1cblxuZnVuY3Rpb24gaXNOb25FbXB0eVN0cmluZyh4OiBhbnkpOiB4IGlzIHN0cmluZyB7XG4gICAgcmV0dXJuIHggJiYgaXNTdHJpbmcoeCk7XG59XG5cbmZ1bmN0aW9uIGlzTm9uRW1wdHlBcnJheU9mTm9uRW1wdHlTdHJpbmdzKHg6IGFueSk6IHggaXMgYW55W10ge1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KHgpICYmIHgubGVuZ3RoID4gMCAmJiB4LmV2ZXJ5KChzKSA9PiBpc05vbkVtcHR5U3RyaW5nKHMpKTtcbn1cblxuZnVuY3Rpb24gaXNSZWdFeHBNYXRjaChyZWdleHA6IFJlZ0V4cCkge1xuICAgIHJldHVybiAoeDogYW55KTogeCBpcyBzdHJpbmcgPT4ge1xuICAgICAgICByZXR1cm4gaXNTdHJpbmcoeCkgJiYgeC5tYXRjaChyZWdleHApICE9IG51bGw7XG4gICAgfTtcbn1cblxuY29uc3QgaXNUaW1lID0gaXNSZWdFeHBNYXRjaCgvXigoMD9bMC05XSl8KDFbMC05XSl8KDJbMC0zXSkpOihbMC01XVswLTldKSQvKTtcbmZ1bmN0aW9uIGlzTnVtYmVyKHg6IGFueSk6IHggaXMgbnVtYmVyIHtcbiAgICByZXR1cm4gdHlwZW9mIHggPT09ICdudW1iZXInICYmICFpc05hTih4KTtcbn1cblxuZnVuY3Rpb24gaXNOdW1iZXJCZXR3ZWVuKG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcikge1xuICAgIHJldHVybiAoeDogYW55KTogeCBpcyBudW1iZXIgPT4ge1xuICAgICAgICByZXR1cm4gaXNOdW1iZXIoeCkgJiYgeCA+PSBtaW4gJiYgeCA8PSBtYXg7XG4gICAgfTtcbn1cblxuZnVuY3Rpb24gaXNPbmVPZiguLi52YWx1ZXM6IGFueVtdKSB7XG4gICAgcmV0dXJuICh4OiBhbnkpID0+IHZhbHVlcy5pbmNsdWRlcyh4KTtcbn1cblxuZnVuY3Rpb24gaGFzUmVxdWlyZWRQcm9wZXJ0aWVzPFQgZXh0ZW5kcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4ob2JqOiBULCBrZXlzOiBBcnJheTxrZXlvZiBUPikge1xuICAgIHJldHVybiBrZXlzLmV2ZXJ5KChrZXkpID0+IG9iai5oYXNPd25Qcm9wZXJ0eShrZXkpKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVmFsaWRhdG9yKCkge1xuICAgIGNvbnN0IGVycm9yczogc3RyaW5nW10gPSBbXTtcblxuICAgIGZ1bmN0aW9uIHZhbGlkYXRlUHJvcGVydHk8VCBleHRlbmRzIFJlY29yZDxzdHJpbmcsIHVua25vd24+PihvYmo6IFQsIGtleToga2V5b2YgVCwgdmFsaWRhdG9yOiAoeDogYW55KSA9PiBib29sZWFuLCBmYWxsYmFjazogVCkge1xuICAgICAgICBpZiAoIW9iai5oYXNPd25Qcm9wZXJ0eShrZXkpIHx8IHZhbGlkYXRvcihvYmpba2V5XSkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBlcnJvcnMucHVzaChgVW5leHBlY3RlZCB2YWx1ZSBmb3IgXCIke2tleSBhcyBzdHJpbmd9XCI6ICR7SlNPTi5zdHJpbmdpZnkob2JqW2tleV0pfWApO1xuICAgICAgICBvYmpba2V5XSA9IGZhbGxiYWNrW2tleV07XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gdmFsaWRhdGVBcnJheTxUIGV4dGVuZHMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4sIFY+KG9iajogVCwga2V5OiBrZXlvZiBULCB2YWxpZGF0b3I6ICh4OiBWKSA9PiBib29sZWFuKSB7XG4gICAgICAgIGlmICghb2JqLmhhc093blByb3BlcnR5KGtleSkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB3cm9uZ1ZhbHVlcyA9IG5ldyBTZXQoKTtcbiAgICAgICAgY29uc3QgYXJyOiBhbnlbXSA9IG9ialtrZXldIGFzIGFueTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBhcnIubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgIGlmICghdmFsaWRhdG9yKGFycltpXSkpIHtcbiAgICAgICAgICAgICAgICB3cm9uZ1ZhbHVlcy5hZGQoYXJyW2ldKTtcbiAgICAgICAgICAgICAgICBhcnIuc3BsaWNlKGksIDEpO1xuICAgICAgICAgICAgICAgIGktLTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAod3JvbmdWYWx1ZXMuc2l6ZSA+IDApIHtcbiAgICAgICAgICAgIGVycm9ycy5wdXNoKGBBcnJheSBcIiR7a2V5IGFzIHN0cmluZ31cIiBoYXMgd3JvbmcgdmFsdWVzOiAke0FycmF5LmZyb20od3JvbmdWYWx1ZXMpLm1hcCgodikgPT4gSlNPTi5zdHJpbmdpZnkodikpLmpvaW4oJzsgJyl9YCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4ge3ZhbGlkYXRlUHJvcGVydHksIHZhbGlkYXRlQXJyYXksIGVycm9yc307XG59XG5cbmludGVyZmFjZSBTZXR0aW5nVmFsaWRhdGlvblJlc3VsdCB7XG4gICAgc2V0dGluZ3M6IFBhcnRpYWw8VXNlclNldHRpbmdzPjtcbiAgICBlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVTZXR0aW5ncyhzZXR0aW5nczogUGFydGlhbDxVc2VyU2V0dGluZ3M+KTogU2V0dGluZ1ZhbGlkYXRpb25SZXN1bHQge1xuICAgIGlmICghaXNQbGFpbk9iamVjdChzZXR0aW5ncykpIHtcbiAgICAgICAgcmV0dXJuIHtlcnJvcnM6IFsnU2V0dGluZ3MgYXJlIG5vdCBhIHBsYWluIG9iamVjdCddLCBzZXR0aW5nczogREVGQVVMVF9TRVRUSU5HU307XG4gICAgfVxuXG4gICAgY29uc3Qge3ZhbGlkYXRlUHJvcGVydHksIHZhbGlkYXRlQXJyYXksIGVycm9yc30gPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICBjb25zdCBpc1ZhbGlkUHJlc2V0VGhlbWUgPSAodGhlbWU6IFRoZW1lKSA9PiB7XG4gICAgICAgIGlmICghaXNQbGFpbk9iamVjdCh0aGVtZSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB7ZXJyb3JzOiB0aGVtZUVycm9yc30gPSB2YWxpZGF0ZVRoZW1lKHRoZW1lKTtcbiAgICAgICAgcmV0dXJuIHRoZW1lRXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9O1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ3NjaGVtZVZlcnNpb24nLCBpc051bWJlciwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlZCcsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2ZldGNoTmV3cycsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAndGhlbWUnLCBpc1BsYWluT2JqZWN0LCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICBjb25zdCB7ZXJyb3JzOiB0aGVtZUVycm9yc30gPSB2YWxpZGF0ZVRoZW1lKHNldHRpbmdzLnRoZW1lKTtcbiAgICBlcnJvcnMucHVzaCguLi50aGVtZUVycm9ycyk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAncHJlc2V0cycsIGlzQXJyYXksIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlQXJyYXkoc2V0dGluZ3MsICdwcmVzZXRzJywgKHByZXNldDogVGhlbWVQcmVzZXQpID0+IHtcbiAgICAgICAgY29uc3QgcHJlc2V0VmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIGlmICghKGlzUGxhaW5PYmplY3QocHJlc2V0KSAmJiBoYXNSZXF1aXJlZFByb3BlcnRpZXMocHJlc2V0LCBbJ2lkJywgJ25hbWUnLCAndXJscycsICd0aGVtZSddKSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICdpZCcsIGlzTm9uRW1wdHlTdHJpbmcsIHByZXNldCk7XG4gICAgICAgIHByZXNldFZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KHByZXNldCwgJ25hbWUnLCBpc05vbkVtcHR5U3RyaW5nLCBwcmVzZXQpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShwcmVzZXQsICd1cmxzJywgaXNOb25FbXB0eUFycmF5T2ZOb25FbXB0eVN0cmluZ3MsIHByZXNldCk7XG4gICAgICAgIHByZXNldFZhbGlkYXRvci52YWxpZGF0ZVByb3BlcnR5KHByZXNldCwgJ3RoZW1lJywgaXNWYWxpZFByZXNldFRoZW1lLCBwcmVzZXQpO1xuICAgICAgICByZXR1cm4gcHJlc2V0VmFsaWRhdG9yLmVycm9ycy5sZW5ndGggPT09IDA7XG4gICAgfSk7XG5cbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnY3VzdG9tVGhlbWVzJywgaXNBcnJheSwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVBcnJheShzZXR0aW5ncywgJ2N1c3RvbVRoZW1lcycsIChjdXN0b206IEN1c3RvbVNpdGVDb25maWcpID0+IHtcbiAgICAgICAgaWYgKCEoaXNQbGFpbk9iamVjdChjdXN0b20pICYmIGhhc1JlcXVpcmVkUHJvcGVydGllcyhjdXN0b20sIFsndXJsJywgJ3RoZW1lJ10pKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByZXNldFZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBwcmVzZXRWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShjdXN0b20sICd1cmwnLCBpc05vbkVtcHR5QXJyYXlPZk5vbkVtcHR5U3RyaW5ncywgY3VzdG9tKTtcbiAgICAgICAgcHJlc2V0VmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoY3VzdG9tLCAndGhlbWUnLCBpc1ZhbGlkUHJlc2V0VGhlbWUsIGN1c3RvbSk7XG4gICAgICAgIHJldHVybiBwcmVzZXRWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9KTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVkRm9yJywgaXNBcnJheSwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVBcnJheShzZXR0aW5ncywgJ2VuYWJsZWRGb3InLCBpc05vbkVtcHR5U3RyaW5nKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZGlzYWJsZWRGb3InLCBpc0FycmF5LCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZUFycmF5KHNldHRpbmdzLCAnZGlzYWJsZWRGb3InLCBpc05vbkVtcHR5U3RyaW5nKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdlbmFibGVkQnlEZWZhdWx0JywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnY2hhbmdlQnJvd3NlclRoZW1lJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnc3luY1NldHRpbmdzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnc3luY1NpdGVzRml4ZXMnLCBpc0Jvb2xlYW4sIERFRkFVTFRfU0VUVElOR1MpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdhdXRvbWF0aW9uJywgKGF1dG9tYXRpb246IEF1dG9tYXRpb24pID0+IHtcbiAgICAgICAgaWYgKCFpc1BsYWluT2JqZWN0KGF1dG9tYXRpb24pKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBhdXRvbWF0aW9uVmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIGF1dG9tYXRpb25WYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShhdXRvbWF0aW9uLCAnZW5hYmxlZCcsIGlzQm9vbGVhbiwgYXV0b21hdGlvbik7XG4gICAgICAgIGF1dG9tYXRpb25WYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eShhdXRvbWF0aW9uLCAnbW9kZScsIGlzT25lT2YoQXV0b21hdGlvbk1vZGUuU1lTVEVNLCBBdXRvbWF0aW9uTW9kZS5USU1FLCBBdXRvbWF0aW9uTW9kZS5MT0NBVElPTiwgQXV0b21hdGlvbk1vZGUuTk9ORSksIGF1dG9tYXRpb24pO1xuICAgICAgICBhdXRvbWF0aW9uVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkoYXV0b21hdGlvbiwgJ2JlaGF2aW9yJywgaXNPbmVPZignT25PZmYnLCAnU2NoZW1lJyksIGF1dG9tYXRpb24pO1xuICAgICAgICByZXR1cm4gYXV0b21hdGlvblZhbGlkYXRvci5lcnJvcnMubGVuZ3RoID09PSAwO1xuICAgIH0sIERFRkFVTFRfU0VUVElOR1MpO1xuXG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgQXV0b21hdGlvbk1vZGUuVElNRSwgKHRpbWU6IFRpbWVTZXR0aW5ncykgPT4ge1xuICAgICAgICBpZiAoIWlzUGxhaW5PYmplY3QodGltZSkpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB0aW1lVmFsaWRhdG9yID0gY3JlYXRlVmFsaWRhdG9yKCk7XG4gICAgICAgIHRpbWVWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eSh0aW1lLCAnYWN0aXZhdGlvbicsIGlzVGltZSwgdGltZSk7XG4gICAgICAgIHRpbWVWYWxpZGF0b3IudmFsaWRhdGVQcm9wZXJ0eSh0aW1lLCAnZGVhY3RpdmF0aW9uJywgaXNUaW1lLCB0aW1lKTtcbiAgICAgICAgcmV0dXJuIHRpbWVWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9LCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsIEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OLCAobG9jYXRpb246IExvY2F0aW9uU2V0dGluZ3MpID0+IHtcbiAgICAgICAgaWYgKCFpc1BsYWluT2JqZWN0KGxvY2F0aW9uKSkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGxvY1ZhbGlkYXRvciA9IGNyZWF0ZVZhbGlkYXRvcigpO1xuICAgICAgICBjb25zdCBpc1ZhbGlkTG9jID0gKHg6IGFueSkgPT4geCA9PT0gbnVsbCB8fCBpc051bWJlcih4KTtcbiAgICAgICAgbG9jVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkobG9jYXRpb24sICdsYXRpdHVkZScsIGlzVmFsaWRMb2MsIGxvY2F0aW9uKTtcbiAgICAgICAgbG9jVmFsaWRhdG9yLnZhbGlkYXRlUHJvcGVydHkobG9jYXRpb24sICdsb25naXR1ZGUnLCBpc1ZhbGlkTG9jLCBsb2NhdGlvbik7XG4gICAgICAgIHJldHVybiBsb2NWYWxpZGF0b3IuZXJyb3JzLmxlbmd0aCA9PT0gMDtcbiAgICB9LCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHZhbGlkYXRlUHJvcGVydHkoc2V0dGluZ3MsICdwcmV2aWV3TmV3RGVzaWduJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAncHJldmlld05ld2VzdERlc2lnbicsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZUZvclBERicsIGlzQm9vbGVhbiwgREVGQVVMVF9TRVRUSU5HUyk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eShzZXR0aW5ncywgJ2VuYWJsZUZvclByb3RlY3RlZFBhZ2VzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZW5hYmxlQ29udGV4dE1lbnVzJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHNldHRpbmdzLCAnZGV0ZWN0RGFya1RoZW1lJywgaXNCb29sZWFuLCBERUZBVUxUX1NFVFRJTkdTKTtcblxuICAgIHJldHVybiB7ZXJyb3JzLCBzZXR0aW5nc307XG59XG5cbmludGVyZmFjZSBUaGVtZVZhbGlkYXRpb25SZXN1bHQge1xuICAgIHRoZW1lOiBQYXJ0aWFsPFRoZW1lPjtcbiAgICBlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVUaGVtZSh0aGVtZTogUGFydGlhbDxUaGVtZT4gfCBudWxsIHwgdW5kZWZpbmVkKTogVGhlbWVWYWxpZGF0aW9uUmVzdWx0IHtcbiAgICBpZiAoIWlzUGxhaW5PYmplY3QodGhlbWUpKSB7XG4gICAgICAgIHJldHVybiB7ZXJyb3JzOiBbJ1RoZW1lIGlzIG5vdCBhIHBsYWluIG9iamVjdCddLCB0aGVtZTogREVGQVVMVF9USEVNRX07XG4gICAgfVxuXG4gICAgY29uc3Qge3ZhbGlkYXRlUHJvcGVydHksIGVycm9yc30gPSBjcmVhdGVWYWxpZGF0b3IoKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnbW9kZScsIGlzT25lT2YoMCwgMSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdicmlnaHRuZXNzJywgaXNOdW1iZXJCZXR3ZWVuKDAsIDIwMCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdjb250cmFzdCcsIGlzTnVtYmVyQmV0d2VlbigwLCAyMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZ3JheXNjYWxlJywgaXNOdW1iZXJCZXR3ZWVuKDAsIDEwMCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzZXBpYScsIGlzTnVtYmVyQmV0d2VlbigwLCAxMDApLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAndXNlRm9udCcsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2ZvbnRGYW1pbHknLCBpc05vbkVtcHR5U3RyaW5nLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAndGV4dFN0cm9rZScsIGlzTnVtYmVyQmV0d2VlbigwLCAxKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2VuZ2luZScsIGlzT25lT2YoJ2R5bmFtaWNUaGVtZScsICdzdGF0aWNUaGVtZScsICdjc3NGaWx0ZXInLCAnc3ZnRmlsdGVyJyksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzdHlsZXNoZWV0JywgaXNTdHJpbmcsIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdkYXJrU2NoZW1lQmFja2dyb3VuZENvbG9yJywgaXNSZWdFeHBNYXRjaCgvXiNbMC05YS1mXXs2fSQvaSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdkYXJrU2NoZW1lVGV4dENvbG9yJywgaXNSZWdFeHBNYXRjaCgvXiNbMC05YS1mXXs2fSQvaSksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdsaWdodFNjaGVtZUJhY2tncm91bmRDb2xvcicsIGlzUmVnRXhwTWF0Y2goL14jWzAtOWEtZl17Nn0kL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnbGlnaHRTY2hlbWVUZXh0Q29sb3InLCBpc1JlZ0V4cE1hdGNoKC9eI1swLTlhLWZdezZ9JC9pKSwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ3Njcm9sbGJhckNvbG9yJywgKHg6IGFueSkgPT4geCA9PT0gJycgfHwgaXNSZWdFeHBNYXRjaCgvXihhdXRvKXwoI1swLTlhLWZdezZ9KSQvaSkoeCksIERFRkFVTFRfVEhFTUUpO1xuICAgIHZhbGlkYXRlUHJvcGVydHkodGhlbWUsICdzZWxlY3Rpb25Db2xvcicsIGlzUmVnRXhwTWF0Y2goL14oYXV0byl8KCNbMC05YS1mXXs2fSkkL2kpLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnc3R5bGVTeXN0ZW1Db250cm9scycsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2xpZ2h0Q29sb3JTY2hlbWUnLCBpc05vbkVtcHR5U3RyaW5nLCBERUZBVUxUX1RIRU1FKTtcbiAgICB2YWxpZGF0ZVByb3BlcnR5KHRoZW1lLCAnZGFya0NvbG9yU2NoZW1lJywgaXNOb25FbXB0eVN0cmluZywgREVGQVVMVF9USEVNRSk7XG4gICAgdmFsaWRhdGVQcm9wZXJ0eSh0aGVtZSwgJ2ltbWVkaWF0ZU1vZGlmeScsIGlzQm9vbGVhbiwgREVGQVVMVF9USEVNRSk7XG5cbiAgICByZXR1cm4ge2Vycm9ycywgdGhlbWV9O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7Z2V0Q29udGV4dH0gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7VXNlclNldHRpbmdzLCBWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7dmFsaWRhdGVTZXR0aW5nc30gZnJvbSAnLi4vLi4vLi4vdXRpbHMvdmFsaWRhdGlvbic7XG5pbXBvcnQge0J1dHRvbiwgQ29udHJvbEdyb3VwLCBNZXNzYWdlQm94fSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge29wZW5GaWxlfSBmcm9tICcuLi8uLi91dGlscyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBJbXBvcnRTZXR0aW5ncyhwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2coY2FwdGlvbjogc3RyaW5nKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuY2FwdGlvbiA9IGNhcHRpb247XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gaGlkZURpYWxvZygpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29uc3QgZGlhbG9nID0gY29udGV4dCAmJiBjb250ZXh0LnN0b3JlLmlzRGlhbG9nVmlzaWJsZSA/IChcbiAgICAgICAgPE1lc3NhZ2VCb3hcbiAgICAgICAgICAgIGNhcHRpb249e2NvbnRleHQuc3RvcmUuY2FwdGlvbn1cbiAgICAgICAgICAgIG9uT0s9e2hpZGVEaWFsb2d9XG4gICAgICAgICAgICBvbkNhbmNlbD17aGlkZURpYWxvZ31cbiAgICAgICAgICAgIGhpZGVDYW5jZWw9e3RydWV9XG4gICAgICAgIC8+XG4gICAgKSA6IG51bGw7XG5cbiAgICBmdW5jdGlvbiBzaG93V2FybmluZ0RpYWxvZygpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc1dhcm5pbmdEaWFsb2dWaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gaGlkZVdhcm5pbmdEaWFsb2coKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNXYXJuaW5nRGlhbG9nVmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBjb25zdCB3YXJuaW5nRGlhbG9nID0gY29udGV4dC5zdG9yZS5pc1dhcm5pbmdEaWFsb2dWaXNpYmxlID8gKFxuICAgICAgICA8TWVzc2FnZUJveFxuICAgICAgICAgICAgY2FwdGlvbj1cIldhcm5pbmchIFlvdXIgY3VycmVudCBzZXR0aW5ncyB3aWxsIGJlIG92ZXJ3cml0dGVuLiBDbGljayBPSyB0byBwcm9jZWVkLlwiXG4gICAgICAgICAgICBvbk9LPXtpbXBvcnRTZXR0aW5nc31cbiAgICAgICAgICAgIG9uQ2FuY2VsPXtoaWRlV2FybmluZ0RpYWxvZ31cbiAgICAgICAgLz5cbiAgICApIDogbnVsbDtcblxuICAgIGZ1bmN0aW9uIGltcG9ydFNldHRpbmdzKCkge1xuICAgICAgICBvcGVuRmlsZSh7ZXh0ZW5zaW9uczogWydqc29uJ119LCAocmVzdWx0OiBzdHJpbmcpID0+IHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgY29udGVudDogVXNlclNldHRpbmdzID0gSlNPTi5wYXJzZShyZXN1bHQpO1xuICAgICAgICAgICAgICAgIGNvbnN0IHtzZXR0aW5ncywgZXJyb3JzfSA9IHZhbGlkYXRlU2V0dGluZ3MoY29udGVudCk7XG4gICAgICAgICAgICAgICAgY29uc3QgY291bnQgPSBlcnJvcnMubGVuZ3RoO1xuICAgICAgICAgICAgICAgIGlmIChjb3VudCkge1xuICAgICAgICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKCdDb3VsZCBub3QgdmFsaWRhdGUgaW1wb3J0ZWQgc2V0dGluZ3MnLCBlcnJvcnMsIHJlc3VsdCwgY29udGVudCk7XG4gICAgICAgICAgICAgICAgICAgIHNob3dEaWFsb2coYFRoZSBnaXZlbiBmaWxlIGhhcyBpbmNvcnJlY3QgSlNPTjogJHtjb3VudCA+IDEgPyBgJHtjb3VudH0gZXJyb3JzLCBpbmNsdWRpbmcgJHtlcnJvcnNbMF19YCA6IGVycm9yc1swXX1gKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHNldHRpbmdzKTtcbiAgICAgICAgICAgICAgICBzaG93RGlhbG9nKCdTZXR0aW5ncyBpbXBvcnRlZCcpO1xuICAgICAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcihlcnIpO1xuICAgICAgICAgICAgICAgIHNob3dEaWFsb2coJ0ZhaWxlZCB0byByZWFkIGZpbGUnKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e3Nob3dXYXJuaW5nRGlhbG9nfVxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImFkdmFuY2VkX19pbXBvcnQtc2V0dGluZ3MtYnV0dG9uXCJcbiAgICAgICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgICAgIEltcG9ydCBTZXR0aW5nc1xuICAgICAgICAgICAgICAgICAgICB7ZGlhbG9nfVxuICAgICAgICAgICAgICAgICAgICB7d2FybmluZ0RpYWxvZ31cbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIE9wZW4gc2V0dGluZ3MgZnJvbSBhIEpTT04gZmlsZVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB7REVGQVVMVF9TRVRUSU5HU30gZnJvbSAnLi4vLi4vLi4vZGVmYXVsdHMnO1xuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtDb250cm9sR3JvdXAsIE1lc3NhZ2VCb3gsIFJlc2V0QnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBSZXNldFNldHRpbmdzKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuXG4gICAgZnVuY3Rpb24gc2hvd0RpYWxvZygpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSB0cnVlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBoaWRlRGlhbG9nKCkge1xuICAgICAgICBjb250ZXh0LnN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZXNldCgpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyhERUZBVUxUX1NFVFRJTkdTKTtcbiAgICB9XG5cbiAgICBjb25zdCBkaWFsb2cgPSBjb250ZXh0LnN0b3JlLmlzRGlhbG9nVmlzaWJsZSA/IChcbiAgICAgICAgPE1lc3NhZ2VCb3hcbiAgICAgICAgICAgIGNhcHRpb249XCJBcmUgeW91IHN1cmUgeW91IHdhbnQgdG8gcmVtb3ZlIGFsbCB5b3VyIHNldHRpbmdzPyBZb3UgY2Fubm90IHJlc3RvcmUgdGhlbSBsYXRlclwiXG4gICAgICAgICAgICBvbk9LPXtyZXNldH1cbiAgICAgICAgICAgIG9uQ2FuY2VsPXtoaWRlRGlhbG9nfVxuICAgICAgICAvPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8UmVzZXRCdXR0b24gb25DbGljaz17c2hvd0RpYWxvZ30+XG4gICAgICAgICAgICAgICAgICAgIFJlc2V0IHNldHRpbmdzXG4gICAgICAgICAgICAgICAgICAgIHtkaWFsb2d9XG4gICAgICAgICAgICAgICAgPC9SZXNldEJ1dHRvbj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIFJlc3RvcmUgc2V0dGluZ3MgdG8gZGVmYXVsdHNcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtDaGVja0J1dHRvbn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gU3luY0NvbmZpZyhwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgZnVuY3Rpb24gc3luY0NvbmZpZyhzeW5jU2l0ZXNGaXhlczogYm9vbGVhbikge1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtzeW5jU2l0ZXNGaXhlc30pO1xuICAgICAgICBwcm9wcy5hY3Rpb25zLmxvYWRDb25maWcoe2xvY2FsOiAhc3luY1NpdGVzRml4ZXN9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q2hlY2tCdXR0b25cbiAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmRhdGEuc2V0dGluZ3Muc3luY1NpdGVzRml4ZXN9XG4gICAgICAgICAgICBsYWJlbD1cIlN5bmNocm9uaXplIHNpdGVzIGZpeGVzXCJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uPVwiTG9hZCB0aGUgbGF0ZXN0IHNpdGVzIGZpeGVzIGZyb20gYSByZW1vdGUgc2VydmVyXCJcbiAgICAgICAgICAgIG9uQ2hhbmdlPXtzeW5jQ29uZmlnfSAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0NoZWNrQnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBTeW5jU2V0dGluZ3MocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uU3luY1NldHRpbmdzQ2hhbmdlKGNoZWNrZWQ6IGJvb2xlYW4pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7c3luY1NldHRpbmdzOiBjaGVja2VkfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLnN5bmNTZXR0aW5nc31cbiAgICAgICAgICAgIGxhYmVsPVwiRW5hYmxlIHNldHRpbmdzIHN5bmNcIlxuICAgICAgICAgICAgZGVzY3JpcHRpb249e3Byb3BzLmRhdGEuc2V0dGluZ3Muc3luY1NldHRpbmdzID9cbiAgICAgICAgICAgICAgICAnU3luY2hyb25pemVkIGFjcm9zcyBkZXZpY2VzJyA6XG4gICAgICAgICAgICAgICAgJ05vdCBzeW5jaHJvbml6ZWQgYWNyb3NzIGRldmljZXMnfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uU3luY1NldHRpbmdzQ2hhbmdlfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7Q29udGV4dE1lbnVzfSBmcm9tICcuL2NvbnRleHQtbWVudXMnO1xuaW1wb3J0IHtEZXZUb29sc30gZnJvbSAnLi9kZXZ0b29scyc7XG5pbXBvcnQge0VuYWJsZUZvclByb3RlY3RlZFBhZ2VzfSBmcm9tICcuL2VuYWJsZS1mb3ItcHJvdGVjdGVkLXBhZ2VzJztcbmltcG9ydCB7RXhwb3J0U2V0dGluZ3N9IGZyb20gJy4vZXhwb3J0LXNldHRpbmdzJztcbmltcG9ydCB7SW1wb3J0U2V0dGluZ3N9IGZyb20gJy4vaW1wb3J0LXNldHRpbmdzJztcbmltcG9ydCB7UmVzZXRTZXR0aW5nc30gZnJvbSAnLi9yZXNldC1zZXR0aW5ncyc7XG5pbXBvcnQge1N5bmNDb25maWd9IGZyb20gJy4vc3luYy1jb25maWcnO1xuaW1wb3J0IHtTeW5jU2V0dGluZ3N9IGZyb20gJy4vc3luYy1zZXR0aW5ncyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBBZHZhbmNlZFRhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPFN5bmNTZXR0aW5ncyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxTeW5jQ29uZmlnIHsuLi5wcm9wc30gLz5cbiAgICAgICAgPEVuYWJsZUZvclByb3RlY3RlZFBhZ2VzIHsuLi5wcm9wc30gLz5cbiAgICAgICAgPENvbnRleHRNZW51cyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxJbXBvcnRTZXR0aW5ncyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxFeHBvcnRTZXR0aW5ncyB7Li4ucHJvcHN9IC8+XG4gICAgICAgIDxSZXNldFNldHRpbmdzIHsuLi5wcm9wc30gLz5cbiAgICAgICAgPERldlRvb2xzIC8+XG4gICAgPC9kaXY+O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge0F1dG9tYXRpb24sIE1lc3NhZ2VVSXRvQkcsIFZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtBdXRvbWF0aW9uTW9kZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvYXV0b21hdGlvbic7XG5pbXBvcnQge2dldExvY2FsTWVzc2FnZX0gZnJvbSAnLi4vLi4vLi4vdXRpbHMvbG9jYWxlcyc7XG5pbXBvcnQge01lc3NhZ2VUeXBlVUl0b0JHfSBmcm9tICcuLi8uLi8uLi91dGlscy9tZXNzYWdlJztcbmltcG9ydCB7aXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lckJ1Z2d5fSBmcm9tICcuLi8uLi8uLi91dGlscy9wbGF0Zm9ybSc7XG5pbXBvcnQge0J1dHRvbiwgQ2hlY2tCb3gsIENvbnRyb2xHcm91cCwgRHJvcERvd24sIFRleHRCb3gsIFRpbWVSYW5nZVBpY2tlcn0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5kZWNsYXJlIGNvbnN0IF9fQ0hST01JVU1fTVYzX186IGJvb2xlYW47XG5cbmV4cG9ydCBmdW5jdGlvbiBBdXRvbWF0aW9uVGFiKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBpc1N5c3RlbUF1dG9tYXRpb24gPSBwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuU1lTVEVNICYmIHByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5lbmFibGVkO1xuICAgIGNvbnN0IGxvY2F0aW9uU2V0dGluZ3MgPSBwcm9wcy5kYXRhLnNldHRpbmdzLmxvY2F0aW9uO1xuICAgIGNvbnN0IHZhbHVlcyA9IHtcbiAgICAgICAgJ2xhdGl0dWRlJzoge1xuICAgICAgICAgICAgbWluOiAtOTAsXG4gICAgICAgICAgICBtYXg6IDkwLFxuICAgICAgICB9LFxuICAgICAgICAnbG9uZ2l0dWRlJzoge1xuICAgICAgICAgICAgbWluOiAtMTgwLFxuICAgICAgICAgICAgbWF4OiAxODAsXG4gICAgICAgIH0sXG4gICAgfTtcblxuICAgIGZ1bmN0aW9uIGdldExvY2F0aW9uU3RyaW5nKGxvY2F0aW9uOiBudW1iZXIpIHtcbiAgICAgICAgaWYgKGxvY2F0aW9uID09IG51bGwpIHtcbiAgICAgICAgICAgIHJldHVybiAnJztcbiAgICAgICAgfVxuXG4gICAgICAgIHJldHVybiBgJHtsb2NhdGlvbn3CsGA7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gbG9jYXRpb25DaGFuZ2VkKGlucHV0RWxlbWVudDogSFRNTElucHV0RWxlbWVudCwgbmV3VmFsdWU6IHN0cmluZywgdHlwZTogJ2xhdGl0dWRlJyB8ICdsb25naXR1ZGUnKSB7XG4gICAgICAgIGlmIChuZXdWYWx1ZS50cmltKCkgPT09ICcnKSB7XG4gICAgICAgICAgICBpbnB1dEVsZW1lbnQudmFsdWUgPSAnJztcblxuICAgICAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7XG4gICAgICAgICAgICAgICAgbG9jYXRpb246IHtcbiAgICAgICAgICAgICAgICAgICAgLi4ubG9jYXRpb25TZXR0aW5ncyxcbiAgICAgICAgICAgICAgICAgICAgW3R5cGVdOiBudWxsLFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9KTtcblxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgbWluOiBudW1iZXIgPSB2YWx1ZXNbdHlwZV0ubWluO1xuICAgICAgICBjb25zdCBtYXg6IG51bWJlciA9IHZhbHVlc1t0eXBlXS5tYXg7XG5cbiAgICAgICAgbmV3VmFsdWUgPSBuZXdWYWx1ZS5yZXBsYWNlKCcsJywgJy4nKS5yZXBsYWNlKCfCsCcsICcnKTtcblxuICAgICAgICBsZXQgbnVtID0gTnVtYmVyKG5ld1ZhbHVlKTtcbiAgICAgICAgaWYgKGlzTmFOKG51bSkpIHtcbiAgICAgICAgICAgIG51bSA9IDA7XG4gICAgICAgIH0gZWxzZSBpZiAobnVtID4gbWF4KSB7XG4gICAgICAgICAgICBudW0gPSBtYXg7XG4gICAgICAgIH0gZWxzZSBpZiAobnVtIDwgbWluKSB7XG4gICAgICAgICAgICBudW0gPSBtaW47XG4gICAgICAgIH1cblxuICAgICAgICBpbnB1dEVsZW1lbnQudmFsdWUgPSBnZXRMb2NhdGlvblN0cmluZyhudW0pO1xuXG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe1xuICAgICAgICAgICAgbG9jYXRpb246IHtcbiAgICAgICAgICAgICAgICAuLi5sb2NhdGlvblNldHRpbmdzLFxuICAgICAgICAgICAgICAgIFt0eXBlXTogbnVtLFxuICAgICAgICAgICAgfSxcbiAgICAgICAgfSk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gY2hhbmdlQXV0b21hdGlvbk1vZGUobW9kZTogQXV0b21hdGlvblsnbW9kZSddKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2F1dG9tYXRpb246IHsuLi5wcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24sIC4uLnttb2RlLCBlbmFibGVkOiBCb29sZWFuKG1vZGUpfX19KTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjaGFuZ2VBdXRvbWF0aW9uQmVoYXZpb3IoYmVoYXZpb3I6IEF1dG9tYXRpb25bJ2JlaGF2aW9yJ10pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7YXV0b21hdGlvbjogey4uLnByb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbiwgLi4ue2JlaGF2aW9yfX19KTtcbiAgICB9XG5cbiAgICByZXR1cm4gPGRpdiBjbGFzcz1cInNldHRpbmdzLXRhYlwiPlxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sIGNsYXNzPVwiYXV0b21hdGlvbl9fdGltZS1waWNrZXItY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuVElNRX1cbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiB7Y2hlY2tlZDogYm9vbGVhbn19KSA9PiBjaGFuZ2VBdXRvbWF0aW9uTW9kZShlLnRhcmdldC5jaGVja2VkID8gQXV0b21hdGlvbk1vZGUuVElNRSA6IEF1dG9tYXRpb25Nb2RlLk5PTkUpfVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAgPFRpbWVSYW5nZVBpY2tlclxuICAgICAgICAgICAgICAgICAgICBzdGFydFRpbWU9e3Byb3BzLmRhdGEuc2V0dGluZ3MudGltZS5hY3RpdmF0aW9ufVxuICAgICAgICAgICAgICAgICAgICBlbmRUaW1lPXtwcm9wcy5kYXRhLnNldHRpbmdzLnRpbWUuZGVhY3RpdmF0aW9ufVxuICAgICAgICAgICAgICAgICAgICBvbkNoYW5nZT17KFtzdGFydCwgZW5kXSkgPT4gcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7dGltZToge2FjdGl2YXRpb246IHN0YXJ0LCBkZWFjdGl2YXRpb246IGVuZH19KX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAge2dldExvY2FsTWVzc2FnZSgnc2V0X2FjdGl2ZV9ob3VycycpfVxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgIDwvQ29udHJvbEdyb3VwPlxuICAgICAgICA8Q29udHJvbEdyb3VwPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5Db250cm9sIGNsYXNzPVwiYXV0b21hdGlvbl9fbG9jYXRpb24tY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxDaGVja0JveFxuICAgICAgICAgICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmF1dG9tYXRpb24ubW9kZSA9PT0gQXV0b21hdGlvbk1vZGUuTE9DQVRJT059XG4gICAgICAgICAgICAgICAgICAgIG9uY2hhbmdlPXsoZToge3RhcmdldDoge2NoZWNrZWQ6IGJvb2xlYW59fSkgPT4gY2hhbmdlQXV0b21hdGlvbk1vZGUoZS50YXJnZXQuY2hlY2tlZCA/IEF1dG9tYXRpb25Nb2RlLkxPQ0FUSU9OIDogQXV0b21hdGlvbk1vZGUuTk9ORSl9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImF1dG9tYXRpb25fX2xvY2F0aW9uLWNvbnRyb2xfX2xhdGl0dWRlXCJcbiAgICAgICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9e2dldExvY2FsTWVzc2FnZSgnbGF0aXR1ZGUnKX1cbiAgICAgICAgICAgICAgICAgICAgb25jaGFuZ2U9eyhlOiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gbG9jYXRpb25DaGFuZ2VkKGUudGFyZ2V0LCBlLnRhcmdldC52YWx1ZSwgJ2xhdGl0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXsobm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4gbm9kZS52YWx1ZSA9IGdldExvY2F0aW9uU3RyaW5nKGxvY2F0aW9uU2V0dGluZ3MubGF0aXR1ZGUhKX1cbiAgICAgICAgICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS5ibHVyKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgICAgICA8VGV4dEJveFxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cImF1dG9tYXRpb25fX2xvY2F0aW9uLWNvbnRyb2xfX2xvbmdpdHVkZVwiXG4gICAgICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtnZXRMb2NhbE1lc3NhZ2UoJ2xvbmdpdHVkZScpfVxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IEhUTUxJbnB1dEVsZW1lbnR9KSA9PiBsb2NhdGlvbkNoYW5nZWQoZS50YXJnZXQsIGUudGFyZ2V0LnZhbHVlLCAnbG9uZ2l0dWRlJyl9XG4gICAgICAgICAgICAgICAgICAgIG9uY3JlYXRlPXsobm9kZTogSFRNTElucHV0RWxlbWVudCkgPT4gbm9kZS52YWx1ZSA9IGdldExvY2F0aW9uU3RyaW5nKGxvY2F0aW9uU2V0dGluZ3MubG9uZ2l0dWRlISl9XG4gICAgICAgICAgICAgICAgICAgIG9ua2V5cHJlc3M9eyhlKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkuYmx1cigpO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgICAgICAgICB7Z2V0TG9jYWxNZXNzYWdlKCdzZXRfbG9jYXRpb24nKX1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImF1dG9tYXRpb25fX3N5c3RlbS1jb250cm9sXCI+XG4gICAgICAgICAgICAgICAgPENoZWNrQm94XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwiYXV0b21hdGlvbl9fc3lzdGVtLWNvbnRyb2xfX2NoZWNrYm94XCJcbiAgICAgICAgICAgICAgICAgICAgY2hlY2tlZD17aXNTeXN0ZW1BdXRvbWF0aW9ufVxuICAgICAgICAgICAgICAgICAgICBvbmNoYW5nZT17KGU6IHt0YXJnZXQ6IHtjaGVja2VkOiBib29sZWFufX0pID0+IGNoYW5nZUF1dG9tYXRpb25Nb2RlKGUudGFyZ2V0LmNoZWNrZWQgPyBBdXRvbWF0aW9uTW9kZS5TWVNURU0gOiBBdXRvbWF0aW9uTW9kZS5OT05FKX0gLz5cbiAgICAgICAgICAgICAgICA8QnV0dG9uXG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgICAgICAgICAnYXV0b21hdGlvbl9fc3lzdGVtLWNvbnRyb2xfX2J1dHRvbic6IHRydWUsXG4gICAgICAgICAgICAgICAgICAgICAgICAnYXV0b21hdGlvbl9fc3lzdGVtLWNvbnRyb2xfX2J1dHRvbi0tYWN0aXZlJzogaXNTeXN0ZW1BdXRvbWF0aW9uLFxuICAgICAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgICAgICAgICBvbmNsaWNrPXsoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuQ09MT1JfU0NIRU1FX0NIQU5HRSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZGF0YToge2lzRGFyazogbWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpLm1hdGNoZXN9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgY2hhbmdlQXV0b21hdGlvbk1vZGUoaXNTeXN0ZW1BdXRvbWF0aW9uID8gQXV0b21hdGlvbk1vZGUuTk9ORSA6IEF1dG9tYXRpb25Nb2RlLlNZU1RFTSk7XG4gICAgICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICAgICAgPntnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGUnKX08L0J1dHRvbj5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIHtnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGVfZGVzY3JpcHRpb24nKX1cbiAgICAgICAgICAgICAgICB7IWlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJCdWdneSA/IG51bGwgOlxuICAgICAgICAgICAgICAgICAgICBbPGJyIC8+LCBnZXRMb2NhbE1lc3NhZ2UoJ3N5c3RlbV9kYXJrX21vZGVfY2hyb21pdW1fd2FybmluZycpXVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cImF1dG9tYXRpb25fX2JlaGF2aW9yXCI+XG4gICAgICAgICAgICAgICAgPERyb3BEb3duXG4gICAgICAgICAgICAgICAgICAgIG9uQ2hhbmdlPXsoc2VsZWN0ZWQ6IGFueSkgPT4gY2hhbmdlQXV0b21hdGlvbkJlaGF2aW9yKHNlbGVjdGVkKX1cbiAgICAgICAgICAgICAgICAgICAgc2VsZWN0ZWQ9e3Byb3BzLmRhdGEuc2V0dGluZ3MuYXV0b21hdGlvbi5iZWhhdmlvcn1cbiAgICAgICAgICAgICAgICAgICAgb3B0aW9ucz17W1xuICAgICAgICAgICAgICAgICAgICAgICAge2lkOiAnT25PZmYnLCBjb250ZW50OiAnVG9nZ2xlIG9uL29mZid9LFxuICAgICAgICAgICAgICAgICAgICAgICAge2lkOiAnU2NoZW1lJywgY29udGVudDogJ1RvZ2dsZSBkYXJrL2xpZ2h0J30sXG4gICAgICAgICAgICAgICAgICAgIF19XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIEF1dG9tYXRpb24gYmVoYXZpb3JcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICA8L2Rpdj47XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0NoZWNrQnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBDaGFuZ2VCcm93c2VyVGhlbWUocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uQnJvd3NlclRoZW1lQ2hhbmdlKGNoZWNrZWQ6IGJvb2xlYW4pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7Y2hhbmdlQnJvd3NlclRoZW1lOiBjaGVja2VkfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmNoYW5nZUJyb3dzZXJUaGVtZX1cbiAgICAgICAgICAgIGxhYmVsPVwiQ2hhbmdlIGJyb3dzZXIgdGhlbWVcIlxuICAgICAgICAgICAgZGVzY3JpcHRpb249e3Byb3BzLmRhdGEuc2V0dGluZ3MuY2hhbmdlQnJvd3NlclRoZW1lID9cbiAgICAgICAgICAgICAgICAnQ3VzdG9tIGJyb3dzZXIgdGhlbWUgaXMgYWN0aXZlJyA6XG4gICAgICAgICAgICAgICAgJ0RlZmF1bHQgYnJvd3NlciB0aGVtZSBpcyBhY3RpdmUnfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uQnJvd3NlclRoZW1lQ2hhbmdlfVxuICAgICAgICAvPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQgdHlwZSB7Vmlld1Byb3BzfSBmcm9tICcuLi8uLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge0NoZWNrQnV0dG9ufSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBEZXRlY3REYXJrVGhlbWUocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uRGV0ZWN0RGFya1RoZW1lQ2hhbmdlKGNoZWNrZWQ6IGJvb2xlYW4pIHtcbiAgICAgICAgcHJvcHMuYWN0aW9ucy5jaGFuZ2VTZXR0aW5ncyh7ZGV0ZWN0RGFya1RoZW1lOiBjaGVja2VkfSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENoZWNrQnV0dG9uXG4gICAgICAgICAgICBjaGVja2VkPXtwcm9wcy5kYXRhLnNldHRpbmdzLmRldGVjdERhcmtUaGVtZX1cbiAgICAgICAgICAgIGxhYmVsPVwiRGV0ZWN0IGRhcmsgdGhlbWVcIlxuICAgICAgICAgICAgZGVzY3JpcHRpb249e3Byb3BzLmRhdGEuc2V0dGluZ3MuZGV0ZWN0RGFya1RoZW1lID9cbiAgICAgICAgICAgICAgICBgV2lsbCBub3Qgb3ZlcnJpZGUgd2Vic2l0ZSdzIGRhcmsgdGhlbWVgIDpcbiAgICAgICAgICAgICAgICBgV2lsbCBvdmVycmlkZSB3ZWJzaXRlJ3MgZGFyayB0aGVtZWB9XG4gICAgICAgICAgICBvbkNoYW5nZT17b25EZXRlY3REYXJrVGhlbWVDaGFuZ2V9XG4gICAgICAgIC8+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Q2hlY2tCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGZ1bmN0aW9uIEVuYWJsZWRCeURlZmF1bHQocHJvcHM6IFZpZXdQcm9wcyk6IE1hbGV2aWMuQ2hpbGQge1xuICAgIGZ1bmN0aW9uIG9uRW5hYmxlZEJ5RGVmYXVsdENoYW5nZShjaGVja2VkOiBib29sZWFuKSB7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRCeURlZmF1bHQ6IGNoZWNrZWR9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8Q2hlY2tCdXR0b25cbiAgICAgICAgICAgIGNoZWNrZWQ9e3Byb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdH1cbiAgICAgICAgICAgIGxhYmVsPVwiRW5hYmxlIGJ5IGRlZmF1bHRcIlxuICAgICAgICAgICAgZGVzY3JpcHRpb249e3Byb3BzLmRhdGEuc2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCA/XG4gICAgICAgICAgICAgICAgJ0VuYWJsZWQgb24gYWxsIHdlYnNpdGVzIGJ5IGRlZmF1bHQnIDpcbiAgICAgICAgICAgICAgICAnRGlzYWJsZWQgb24gYWxsIHdlYnNpdGVzIGJ5IGRlZmF1bHQnfVxuICAgICAgICAgICAgb25DaGFuZ2U9e29uRW5hYmxlZEJ5RGVmYXVsdENoYW5nZX1cbiAgICAgICAgLz5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtpc0ZpcmVmb3h9IGZyb20gJy4uLy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcblxuaW1wb3J0IHtDaGFuZ2VCcm93c2VyVGhlbWV9IGZyb20gJy4vY2hhbmdlLWJyb3dzZXItdGhlbWUnO1xuaW1wb3J0IHtEZXRlY3REYXJrVGhlbWV9IGZyb20gJy4vZGV0ZWN0LWRhcmstdGhlbWUnO1xuaW1wb3J0IHtFbmFibGVkQnlEZWZhdWx0fSBmcm9tICcuL2VuYWJsZWQtYnktZGVmYXVsdCc7XG5pbXBvcnQge0VuYWJsZUZvclBERn0gZnJvbSAnLi9lbmFibGVkLWZvci1wZGYnO1xuXG5leHBvcnQgZnVuY3Rpb24gR2VuZXJhbFRhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPEVuYWJsZWRCeURlZmF1bHQgey4uLnByb3BzfSAvPlxuICAgICAgICA8RGV0ZWN0RGFya1RoZW1lIHsuLi5wcm9wc30gLz5cbiAgICAgICAge2lzRmlyZWZveCA/IG51bGwgOiA8RW5hYmxlRm9yUERGIHsuLi5wcm9wc30gLz59XG4gICAgICAgIHtpc0ZpcmVmb3ggPyA8Q2hhbmdlQnJvd3NlclRoZW1lIHsuLi5wcm9wc30gLz4gOiBudWxsfVxuICAgIDwvZGl2Pjtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0TG9jYWxNZXNzYWdlfSBmcm9tICcuLi8uLi8uLi91dGlscy9sb2NhbGVzJztcbmltcG9ydCB7Q29udHJvbEdyb3VwLCBTaG9ydGN1dH0gZnJvbSAnLi4vLi4vY29udHJvbHMnO1xuXG5leHBvcnQgZnVuY3Rpb24gSG90a2V5c1RhYihwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3Qge2RhdGEsIGFjdGlvbnN9ID0gcHJvcHM7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWJcIj5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJob3RrZXlzX19jb250cm9sXCJcbiAgICAgICAgICAgICAgICAgICAgY29tbWFuZE5hbWU9XCJ0b2dnbGVcIlxuICAgICAgICAgICAgICAgICAgICBzaG9ydGN1dHM9e2RhdGEuc2hvcnRjdXRzfVxuICAgICAgICAgICAgICAgICAgICB0ZXh0VGVtcGxhdGU9eyhob3RrZXkpID0+IChob3RrZXlcbiAgICAgICAgICAgICAgICAgICAgICAgID8gaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICA6IGdldExvY2FsTWVzc2FnZSgnY2xpY2tfdG9fc2V0X3Nob3J0Y3V0JylcbiAgICAgICAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgICAgICAgb25TZXRTaG9ydGN1dD17KHNob3J0Y3V0KSA9PiBhY3Rpb25zLnNldFNob3J0Y3V0KCd0b2dnbGUnLCBzaG9ydGN1dCl9XG4gICAgICAgICAgICAgICAgLz5cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkNvbnRyb2w+XG4gICAgICAgICAgICA8Q29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICAgICAgICAgIEVuYWJsZS9kaXNhYmxlIHRoZSBleHRlbnNpb25cbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8U2hvcnRjdXRcbiAgICAgICAgICAgICAgICAgICAgY2xhc3M9XCJob3RrZXlzX19jb250cm9sXCJcbiAgICAgICAgICAgICAgICAgICAgY29tbWFuZE5hbWU9XCJhZGRTaXRlXCJcbiAgICAgICAgICAgICAgICAgICAgc2hvcnRjdXRzPXtkYXRhLnNob3J0Y3V0c31cbiAgICAgICAgICAgICAgICAgICAgdGV4dFRlbXBsYXRlPXsoaG90a2V5KSA9PiAoaG90a2V5XG4gICAgICAgICAgICAgICAgICAgICAgICA/IGhvdGtleVxuICAgICAgICAgICAgICAgICAgICAgICAgOiBnZXRMb2NhbE1lc3NhZ2UoJ2NsaWNrX3RvX3NldF9zaG9ydGN1dCcpXG4gICAgICAgICAgICAgICAgICAgICl9XG4gICAgICAgICAgICAgICAgICAgIG9uU2V0U2hvcnRjdXQ9eyhzaG9ydGN1dCkgPT4gYWN0aW9ucy5zZXRTaG9ydGN1dCgnYWRkU2l0ZScsIHNob3J0Y3V0KX1cbiAgICAgICAgICAgICAgICAvPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgVG9nZ2xlIHRoZSBjdXJyZW50IHdlYnNpdGVcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICA8L2Rpdj47XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuaW1wb3J0IHtnZXRDb250ZXh0fSBmcm9tICdtYWxldmljL2RvbSc7XG5cbmltcG9ydCB0eXBlIHtWaWV3UHJvcHN9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7QnV0dG9uLCBDb250cm9sR3JvdXAsIE1lc3NhZ2VCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCB7RGVsZXRlSWNvbn0gZnJvbSAnLi4vLi4vaWNvbnMnO1xuXG5leHBvcnQgZnVuY3Rpb24gQ2xlYXJTaXRlTGlzdChwcm9wczogVmlld1Byb3BzKTogTWFsZXZpYy5DaGlsZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoe2lzRGlhbG9nVmlzaWJsZTogZmFsc2V9KTtcblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2coKSB7XG4gICAgICAgIHN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGhpZGVEaWFsb2coKSB7XG4gICAgICAgIHN0b3JlLmlzRGlhbG9nVmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZXNldCgpIHtcbiAgICAgICAgc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gZmFsc2U7XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3Moe2VuYWJsZWRGb3I6IFtdLCBkaXNhYmxlZEZvcjogW119KTtcbiAgICB9XG5cbiAgICBjb25zdCBkaWFsb2cgPSBzdG9yZS5pc0RpYWxvZ1Zpc2libGUgPyAoXG4gICAgICAgIDxNZXNzYWdlQm94XG4gICAgICAgICAgICBjYXB0aW9uPVwiQXJlIHlvdSBzdXJlIHlvdSB3YW50IHRvIHJlbW92ZSBhbGwgeW91ciBzaXRlcyBmcm9tIHRoZSBsaXN0PyBZb3UgY2Fubm90IHJlc3RvcmUgdGhlbSBsYXRlclwiXG4gICAgICAgICAgICBvbk9LPXtyZXNldH1cbiAgICAgICAgICAgIG9uQ2FuY2VsPXtoaWRlRGlhbG9nfVxuICAgICAgICAvPlxuICAgICkgOiBudWxsO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPENvbnRyb2xHcm91cD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIG9uY2xpY2s9e3Nob3dEaWFsb2d9IGNsYXNzPVwiY2xlYXItc2l0ZS1saXN0LWJ1dHRvblwiPlxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNsZWFyLXNpdGUtbGlzdC1idXR0b25fX2NvbnRlbnRcIj5cbiAgICAgICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2xlYXItc2l0ZS1saXN0LWJ1dHRvbl9faWNvblwiPlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDxEZWxldGVJY29uIC8+XG4gICAgICAgICAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgICAgICAgICAgICBDbGVhciBzaXRlIGxpc3RcbiAgICAgICAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICB7ZGlhbG9nfVxuICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgPC9Db250cm9sR3JvdXAuQ29udHJvbD5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuRGVzY3JpcHRpb24+XG4gICAgICAgICAgICAgICAgUmVtb3ZlIGFsbCBzaXRlcyBmcm9tIHRoZSBsaXN0XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5EZXNjcmlwdGlvbj5cbiAgICAgICAgPC9Db250cm9sR3JvdXA+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtDb250cm9sR3JvdXAsIFRleHRCb3h9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcbmltcG9ydCBWaXJ0dWFsU2Nyb2xsIGZyb20gJy4uLy4uL2NvbnRyb2xzL3ZpcnR1YWwtc2Nyb2xsJztcblxuaW50ZXJmYWNlIFNpdGVMaXN0UHJvcHMge1xuICAgIHNpdGVMaXN0OiBzdHJpbmdbXTtcbiAgICBvbkNoYW5nZTogKHNpdGVzOiBzdHJpbmdbXSkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFNpdGVMaXN0U3RvcmUge1xuICAgIGluZGljZXM6IFdlYWtNYXA8Tm9kZSwgbnVtYmVyPjtcbiAgICBzaG91bGRGb2N1c0F0SW5kZXg6IG51bWJlcjtcbiAgICB3YXNWaXNpYmxlOiBib29sZWFuO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gU2l0ZUxpc3QocHJvcHM6IFNpdGVMaXN0UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlOiBTaXRlTGlzdFN0b3JlID0gY29udGV4dC5zdG9yZTtcbiAgICBpZiAoIWNvbnRleHQucHJldikge1xuICAgICAgICBzdG9yZS5pbmRpY2VzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gLTE7XG4gICAgICAgIHN0b3JlLndhc1Zpc2libGUgPSBmYWxzZTtcbiAgICB9XG5cbiAgICBjb250ZXh0Lm9uUmVuZGVyKChub2RlOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICBjb25zdCBpc1Zpc2libGUgPSBub2RlLmNsaWVudFdpZHRoID4gMDtcbiAgICAgICAgY29uc3Qge3dhc1Zpc2libGV9ID0gc3RvcmU7XG4gICAgICAgIHN0b3JlLndhc1Zpc2libGUgPSBpc1Zpc2libGU7XG4gICAgICAgIGlmICghd2FzVmlzaWJsZSAmJiBpc1Zpc2libGUpIHtcbiAgICAgICAgICAgIHN0b3JlLnNob3VsZEZvY3VzQXRJbmRleCA9IHByb3BzLnNpdGVMaXN0Lmxlbmd0aDtcbiAgICAgICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB9XG4gICAgfSk7XG5cbiAgICBmdW5jdGlvbiBvblRleHRDaGFuZ2UoZTogRXZlbnQgJiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkge1xuICAgICAgICBjb25zdCBpbmRleCA9IHN0b3JlLmluZGljZXMuZ2V0KGUudGFyZ2V0KSE7XG4gICAgICAgIGNvbnN0IHZhbHVlcyA9IHByb3BzLnNpdGVMaXN0LnNsaWNlKCk7XG4gICAgICAgIGNvbnN0IHZhbHVlID0gZS50YXJnZXQudmFsdWUudHJpbSgpO1xuICAgICAgICBpZiAodmFsdWVzLmluY2x1ZGVzKHZhbHVlKSkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKCF2YWx1ZSkge1xuICAgICAgICAgICAgdmFsdWVzLnNwbGljZShpbmRleCwgMSk7XG4gICAgICAgICAgICBzdG9yZS5zaG91bGRGb2N1c0F0SW5kZXggPSBpbmRleDtcbiAgICAgICAgfSBlbHNlIGlmIChpbmRleCA9PT0gdmFsdWVzLmxlbmd0aCkge1xuICAgICAgICAgICAgdmFsdWVzLnB1c2godmFsdWUpO1xuICAgICAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXggKyAxO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdmFsdWVzLnNwbGljZShpbmRleCwgMSwgdmFsdWUpO1xuICAgICAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXggKyAxO1xuICAgICAgICB9XG5cbiAgICAgICAgcHJvcHMub25DaGFuZ2UodmFsdWVzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiByZW1vdmVWYWx1ZShldmVudDogTW91c2VFdmVudCkge1xuICAgICAgICBjb25zdCBwcmV2aW91c1NpYmxpbmcgPSAoKGV2ZW50LnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS5wcmV2aW91c1NpYmxpbmcgYXMgSFRNTElucHV0RWxlbWVudCk7XG4gICAgICAgIGNvbnN0IGluZGV4ID0gc3RvcmUuaW5kaWNlcy5nZXQocHJldmlvdXNTaWJsaW5nKSE7XG4gICAgICAgIGNvbnN0IGZpbHRlcmVkID0gcHJvcHMuc2l0ZUxpc3Quc2xpY2UoKTtcbiAgICAgICAgZmlsdGVyZWQuc3BsaWNlKGluZGV4LCAxKTtcbiAgICAgICAgc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID0gaW5kZXg7XG4gICAgICAgIHByb3BzLm9uQ2hhbmdlKGZpbHRlcmVkKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVUZXh0Qm94KHRleHQ6IHN0cmluZywgaW5kZXg6IG51bWJlcikge1xuICAgICAgICBjb25zdCBvblJlbmRlciA9IChub2RlOiBIVE1MSW5wdXRFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICBzdG9yZS5pbmRpY2VzLnNldChub2RlLCBpbmRleCk7XG4gICAgICAgICAgICBpZiAoc3RvcmUuc2hvdWxkRm9jdXNBdEluZGV4ID09PSBpbmRleCkge1xuICAgICAgICAgICAgICAgIHN0b3JlLnNob3VsZEZvY3VzQXRJbmRleCA9IC0xO1xuICAgICAgICAgICAgICAgIG5vZGUuZm9jdXMoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfTtcblxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInNpdGUtbGlzdF9faXRlbVwiPlxuICAgICAgICAgICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICAgICAgICAgIGNsYXNzPVwic2l0ZS1saXN0X190ZXh0Ym94XCJcbiAgICAgICAgICAgICAgICAgICAgdmFsdWU9e3RleHR9XG4gICAgICAgICAgICAgICAgICAgIG9ucmVuZGVyPXtvblJlbmRlcn1cbiAgICAgICAgICAgICAgICAgICAgcGxhY2Vob2xkZXI9XCJnb29nbGUuY29tL21hcHNcIlxuICAgICAgICAgICAgICAgIC8+XG4gICAgICAgICAgICAgICAge3RleHQgPyA8c3BhblxuICAgICAgICAgICAgICAgICAgICBjbGFzcz1cInNpdGUtbGlzdF9faXRlbV9fcmVtb3ZlXCJcbiAgICAgICAgICAgICAgICAgICAgcm9sZT1cImJ1dHRvblwiXG4gICAgICAgICAgICAgICAgICAgIG9uY2xpY2s9e3JlbW92ZVZhbHVlfVxuICAgICAgICAgICAgICAgIC8+IDogbnVsbH1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICApO1xuICAgIH1cblxuICAgIGNvbnN0IHZpcnR1YWxTY3JvbGwgPSA8VmlydHVhbFNjcm9sbFxuICAgICAgICByb290PXsoXG4gICAgICAgICAgICA8ZGl2XG4gICAgICAgICAgICAgICAgY2xhc3M9XCJzaXRlLWxpc3RfX3Ytc2Nyb2xsLXJvb3RcIlxuICAgICAgICAgICAgICAgIG9uY2hhbmdlPXtvblRleHRDaGFuZ2V9XG4gICAgICAgICAgICAvPlxuICAgICAgICApfVxuICAgICAgICBpdGVtcz17cHJvcHMuc2l0ZUxpc3RcbiAgICAgICAgICAgIC5tYXAoKHNpdGUsIGluZGV4KSA9PiBjcmVhdGVUZXh0Qm94KHNpdGUsIGluZGV4KSlcbiAgICAgICAgICAgIC5jb25jYXQoY3JlYXRlVGV4dEJveCgnJywgcHJvcHMuc2l0ZUxpc3QubGVuZ3RoKSl9XG4gICAgICAgIHNjcm9sbFRvSW5kZXg9e3N0b3JlLnNob3VsZEZvY3VzQXRJbmRleH1cbiAgICAvPjtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxDb250cm9sR3JvdXAgY2xhc3M9XCJzaXRlLWxpc3QtZ3JvdXBcIj5cbiAgICAgICAgICAgIDxDb250cm9sR3JvdXAuQ29udHJvbCBjbGFzcz1cInNpdGUtbGlzdC1ncm91cF9fY29udHJvbFwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzaXRlLWxpc3RcIj5cbiAgICAgICAgICAgICAgICAgICAge3ZpcnR1YWxTY3JvbGx9XG4gICAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L0NvbnRyb2xHcm91cC5Db250cm9sPlxuICAgICAgICAgICAgPENvbnRyb2xHcm91cC5EZXNjcmlwdGlvbiBjbGFzcz1cInNpdGUtbGlzdC1ncm91cF9fZGVzY3JpcHRpb25cIj5cbiAgICAgICAgICAgICAgICBUeXBlIGluIHRoZSBkb21haW4gbmFtZSBhbmQgcHJlc3MgRW50ZXJcbiAgICAgICAgICAgIDwvQ29udHJvbEdyb3VwLkRlc2NyaXB0aW9uPlxuICAgICAgICA8L0NvbnRyb2xHcm91cD5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuXG5pbXBvcnQge0NsZWFyU2l0ZUxpc3R9IGZyb20gJy4vY2xlYXItc2l0ZS1saXN0JztcbmltcG9ydCB7U2l0ZUxpc3R9IGZyb20gJy4vc2l0ZS1saXN0JztcblxuZXhwb3J0IGZ1bmN0aW9uIFNpdGVMaXN0VGFiKHByb3BzOiBWaWV3UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCB7c2V0dGluZ3N9ID0gcHJvcHMuZGF0YTtcbiAgICBjb25zdCB7ZW5hYmxlZEJ5RGVmYXVsdH0gPSBzZXR0aW5ncztcblxuICAgIGZ1bmN0aW9uIG9uU2l0ZUxpc3RDaGFuZ2Uoc2l0ZXM6IHN0cmluZ1tdKSB7XG4gICAgICAgIGNvbnN0IGNoYW5nZXMgPSBlbmFibGVkQnlEZWZhdWx0XG4gICAgICAgICAgICA/IHtkaXNhYmxlZEZvcjogc2l0ZXN9XG4gICAgICAgICAgICA6IHtlbmFibGVkRm9yOiBzaXRlc307XG4gICAgICAgIHByb3BzLmFjdGlvbnMuY2hhbmdlU2V0dGluZ3MoY2hhbmdlcyk7XG4gICAgfVxuXG4gICAgY29uc3QgbGFiZWwgPSBlbmFibGVkQnlEZWZhdWx0ID9cbiAgICAgICAgJ0Rpc2FibGUgb24gdGhlc2Ugd2Vic2l0ZXMnIDpcbiAgICAgICAgJ0VuYWJsZSBvbiB0aGVzZSB3ZWJzaXRlcyc7XG5cbiAgICBjb25zdCBzaXRlcyA9IGVuYWJsZWRCeURlZmF1bHRcbiAgICAgICAgPyBzZXR0aW5ncy5kaXNhYmxlZEZvclxuICAgICAgICA6IHNldHRpbmdzLmVuYWJsZWRGb3I7XG4gICAgcmV0dXJuIDxkaXYgY2xhc3M9XCJzZXR0aW5ncy10YWIgc2l0ZS1saXN0LXRhYlwiPlxuICAgICAgICA8bGFiZWwgY2xhc3M9XCJzaXRlLWxpc3QtdGFiX19sYWJlbFwiPntsYWJlbH08L2xhYmVsPlxuICAgICAgICA8U2l0ZUxpc3RcbiAgICAgICAgICAgIHNpdGVMaXN0PXtzaXRlc31cbiAgICAgICAgICAgIG9uQ2hhbmdlPXtvblNpdGVMaXN0Q2hhbmdlfVxuICAgICAgICAvPlxuICAgICAgICA8Q2xlYXJTaXRlTGlzdCB7Li4ucHJvcHN9IC8+XG4gICAgPC9kaXY+O1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcblxuaW1wb3J0IHtCdXR0b259IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuaW50ZXJmYWNlIFRhYlBhbmVsUHJvcHMge1xuICAgIGFjdGl2ZVRhYklkOiBzdHJpbmc7XG4gICAgaXNWZXJ0aWNhbD86IGJvb2xlYW47XG4gICAgb25UYWJDaGFuZ2U6ICh0YWJJZDogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgVGFiUHJvcHMge1xuICAgIGlkOiBzdHJpbmc7XG4gICAgbGFiZWw6IHN0cmluZztcbiAgICBpc0FjdGl2ZT86IGJvb2xlYW47XG4gICAgaWNvbj86IE1hbGV2aWMuQ2hpbGQ7XG4gICAgaWNvbkNsYXNzPzogc3RyaW5nO1xuICAgIG9uQ2xpY2s/OiAoKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiBUYWJQYW5lbChwcm9wczogVGFiUGFuZWxQcm9wcywgLi4uY2hpbGRyZW46IEFycmF5PE1hbGV2aWMuQ29tcG9uZW50U3BlYzxUYWJQcm9wcz4+KSB7XG4gICAgY29uc3Qge2FjdGl2ZVRhYklkfSA9IHByb3BzO1xuXG4gICAgZnVuY3Rpb24gY3JlYXRlVGFiQnV0dG9uKHRhYlNwZWM6IE1hbGV2aWMuQ29tcG9uZW50U3BlYzxUYWJQcm9wcz4pIHtcbiAgICAgICAgY29uc3Qge2lkLCBsYWJlbCwgaWNvbiwgaWNvbkNsYXNzID0gJyd9ID0gdGFiU3BlYy5wcm9wcztcblxuICAgICAgICBmdW5jdGlvbiBvbkNsaWNrKCkge1xuICAgICAgICAgICAgcHJvcHMub25UYWJDaGFuZ2UoaWQpO1xuICAgICAgICB9XG5cbiAgICAgICAgcmV0dXJuIDxCdXR0b25cbiAgICAgICAgICAgIGNsYXNzPXt7XG4gICAgICAgICAgICAgICAgJ3NldHRpbmdzLXRhYi1wYW5lbF9fYnV0dG9uJzogdHJ1ZSxcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b24tLWFjdGl2ZSc6IGFjdGl2ZVRhYklkID09PSBpZCxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmNsaWNrPXt0YWJTcGVjLnByb3BzLm9uQ2xpY2sgPz8gb25DbGlja31cbiAgICAgICAgPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b25fX2ljb24nOiB0cnVlLFxuICAgICAgICAgICAgICAgIFtpY29uQ2xhc3NdOiBCb29sZWFuKGljb25DbGFzcyksXG4gICAgICAgICAgICB9fT5cbiAgICAgICAgICAgICAgICB7aWNvbn1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIHtsYWJlbH1cbiAgICAgICAgPC9CdXR0b24+O1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxkaXYgY2xhc3M9e3snc2V0dGluZ3MtdGFiLXBhbmVsJzogdHJ1ZSwgJ3NldHRpbmdzLXRhYi1wYW5lbC0tdmVydGljYWwnOiBwcm9wcy5pc1ZlcnRpY2FsfX0+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiLXBhbmVsX19idXR0b25zXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVuLm1hcChjcmVhdGVUYWJCdXR0b24pfVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZ3MtdGFiLXBhbmVsX190YWJzXCI+XG4gICAgICAgICAgICAgICAgey4uLmNoaWxkcmVuLm1hcCgoY2hpbGQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3Qge2lkfSA9IGNoaWxkLnByb3BzO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzcGVjOiBNYWxldmljLkNvbXBvbmVudFNwZWM8VGFiUHJvcHM+ID0ge1xuICAgICAgICAgICAgICAgICAgICAgICAgLi4uY2hpbGQsXG4gICAgICAgICAgICAgICAgICAgICAgICBwcm9wczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC4uLmNoaWxkLnByb3BzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlzQWN0aXZlOiBpZCA9PT0gYWN0aXZlVGFiSWQsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gc3BlYztcbiAgICAgICAgICAgICAgICB9KX1cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBUYWIocHJvcHM6IFRhYlByb3BzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPGRpdlxuICAgICAgICAgICAgY2xhc3M9e3tcbiAgICAgICAgICAgICAgICAnc2V0dGluZ3MtdGFiLXBhbmVsX190YWInOiB0cnVlLFxuICAgICAgICAgICAgICAgICdzZXR0aW5ncy10YWItcGFuZWxfX3RhYi0tYWN0aXZlJzogcHJvcHMuaXNBY3RpdmUsXG4gICAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAgICB7cHJvcHMuaXNBY3RpdmUgPyBjaGlsZHJlbiA6IG51bGx9XG4gICAgICAgIDwvZGl2PlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oVGFiUGFuZWwsIHtUYWJ9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1ZpZXdQcm9wc30gZnJvbSAnLi4vLi4vLi4vZGVmaW5pdGlvbnMnO1xuaW1wb3J0IHtPdmVybGF5fSBmcm9tICcuLi8uLi9jb250cm9scyc7XG5pbXBvcnQge0FkdmFuY2VkSWNvbiwgSGVscEljb24sIEtleWJvYXJkSWNvbiwgS2V5SWNvbiwgTGlzdEljb24sIFNldHRpbmdzSWNvbiwgV2F0Y2hJY29ufSBmcm9tICcuLi8uLi9pY29ucyc7XG5pbXBvcnQge0Fib3V0VGFifSBmcm9tICcuLi9hYm91dC9hYm91dC10YWInO1xuaW1wb3J0IHtBY3RpdmF0aW9uVGFifSBmcm9tICcuLi9hY3RpdmF0aW9uL2FjdGl2YXRpb24tdGFiJztcbmltcG9ydCB7QWR2YW5jZWRUYWJ9IGZyb20gJy4uL2FkdmFuY2VkL2FkdmFuY2VkLXRhYic7XG5pbXBvcnQge0F1dG9tYXRpb25UYWJ9IGZyb20gJy4uL2F1dG9tYXRpb24vYXV0b21hdGlvbi10YWInO1xuaW1wb3J0IHtHZW5lcmFsVGFifSBmcm9tICcuLi9nZW5lcmFsL2dlbmVyYWwtdGFiJztcbmltcG9ydCB7SG90a2V5c1RhYn0gZnJvbSAnLi4vaG90a2V5cy9ob3RrZXlzLXRhYic7XG5pbXBvcnQge1NpdGVMaXN0VGFifSBmcm9tICcuLi9zaXRlLWxpc3Qvc2l0ZS1saXN0LXRhYic7XG5pbXBvcnQgVGFiUGFuZWwgZnJvbSAnLi4vdGFiLXBhbmVsL3RhYi1wYW5lbCc7XG5cbnR5cGUgQm9keVByb3BzID0gVmlld1Byb3BzO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCb2R5KHByb3BzOiBCb2R5UHJvcHMpOiBNYWxldmljLkNoaWxkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IHN0b3JlID0gY29udGV4dC5nZXRTdG9yZSh7YWN0aXZlVGFiSWQ6ICdnZW5lcmFsJ30pO1xuXG4gICAgZnVuY3Rpb24gb25TZXR0aW5nc1RhYkNoYW5nZSh0YWJJZDogc3RyaW5nKSB7XG4gICAgICAgIHN0b3JlLmFjdGl2ZVRhYklkID0gdGFiSWQ7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgIH1cblxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3QgYXV0b0ljb24gPSA8V2F0Y2hJY29uIGhvdXJzPXtub3cuZ2V0SG91cnMoKX0gbWludXRlcz17bm93LmdldE1pbnV0ZXMoKX0gY29sb3I9XCJjdXJyZW50Q29sb3JcIiAvPjtcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxib2R5PlxuICAgICAgICAgICAgPGhlYWRlcj5cbiAgICAgICAgICAgICAgICA8aW1nIGlkPVwibG9nb1wiIHNyYz1cIi4uL2Fzc2V0cy9pbWFnZXMvZGFya3JlYWRlci10eXBlLnN2Z1wiIGFsdD1cIkRhcmt5eVwiIC8+XG4gICAgICAgICAgICAgICAgPGgxIGlkPVwidGl0bGVcIj5TZXR0aW5nczwvaDE+XG4gICAgICAgICAgICA8L2hlYWRlcj5cbiAgICAgICAgICAgIDxUYWJQYW5lbCBhY3RpdmVUYWJJZD17c3RvcmUuYWN0aXZlVGFiSWR9IG9uVGFiQ2hhbmdlPXtvblNldHRpbmdzVGFiQ2hhbmdlfT5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiZ2VuZXJhbFwiIGxhYmVsPVwiR2VuZXJhbFwiIGljb249ezxTZXR0aW5nc0ljb24gLz59IGljb25DbGFzcz1cInNldHRpbmdzLWljb24tZ2VuZXJhbFwiPlxuICAgICAgICAgICAgICAgICAgICA8R2VuZXJhbFRhYiB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICAgICAgPC9UYWJQYW5lbC5UYWI+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cInNpdGUtbGlzdFwiIGxhYmVsPVwiU2l0ZSBMaXN0XCIgaWNvbj17PExpc3RJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWxpc3RcIj5cbiAgICAgICAgICAgICAgICAgICAgPFNpdGVMaXN0VGFiIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiYXV0b21hdGlvblwiIGxhYmVsPVwiQXV0b21hdGlvblwiIGljb249e2F1dG9JY29ufSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWF1dG9cIj5cbiAgICAgICAgICAgICAgICAgICAgPEF1dG9tYXRpb25UYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJob3RrZXlzXCIgbGFiZWw9XCJIb3RrZXlzXCIgaWNvbj17PEtleWJvYXJkSWNvbiAvPn0gaWNvbkNsYXNzPVwic2V0dGluZ3MtaWNvbi1ob3RrZXlzXCI+XG4gICAgICAgICAgICAgICAgICAgIDxIb3RrZXlzVGFiIHsuLi5wcm9wc30gLz5cbiAgICAgICAgICAgICAgICA8L1RhYlBhbmVsLlRhYj5cbiAgICAgICAgICAgICAgICA8VGFiUGFuZWwuVGFiIGlkPVwiYWN0aXZhdGlvblwiIGxhYmVsPVwiQWN0aXZhdGlvblwiIGljb249ezxLZXlJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWFjdGl2YXRpb25cIj5cbiAgICAgICAgICAgICAgICAgICAgPEFjdGl2YXRpb25UYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgICAgIDxUYWJQYW5lbC5UYWIgaWQ9XCJhZHZhbmNlZFwiIGxhYmVsPVwiQWR2YW5jZWRcIiBpY29uPXs8QWR2YW5jZWRJY29uIC8+fSBpY29uQ2xhc3M9XCJzZXR0aW5ncy1pY29uLWFkdmFuY2VkXCI+XG4gICAgICAgICAgICAgICAgICAgIDxBZHZhbmNlZFRhYiB7Li4ucHJvcHN9IC8+XG4gICAgICAgICAgICAgICAgPC9UYWJQYW5lbC5UYWI+XG4gICAgICAgICAgICAgICAgPFRhYlBhbmVsLlRhYiBpZD1cImFib3V0XCIgbGFiZWw9XCJBYm91dFwiIGljb249ezxIZWxwSWNvbiAvPn0gaWNvbkNsYXNzPVwic2V0dGluZ3MtaWNvbi1hYm91dFwiPlxuICAgICAgICAgICAgICAgICAgICA8QWJvdXRUYWIgey4uLnByb3BzfSAvPlxuICAgICAgICAgICAgICAgIDwvVGFiUGFuZWwuVGFiPlxuICAgICAgICAgICAgPC9UYWJQYW5lbD5cbiAgICAgICAgICAgIDxPdmVybGF5IC8+XG4gICAgICAgIDwvYm9keT5cbiAgICApO1xufVxuIiwiaW1wb3J0IHttfSBmcm9tICdtYWxldmljJztcbmltcG9ydCB7c3luY30gZnJvbSAnbWFsZXZpYy9kb20nO1xuXG5pbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRGVidWdNZXNzYWdlQkd0b0NTLCBEZWJ1Z01lc3NhZ2VCR3RvVUl9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7RGVidWdNZXNzYWdlVHlwZUJHdG9VSX0gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveCwgaXNNb2JpbGV9IGZyb20gJy4uLy4uL3V0aWxzL3BsYXRmb3JtJztcbmltcG9ydCBDb25uZWN0b3IgZnJvbSAnLi4vY29ubmVjdC9jb25uZWN0b3InO1xuXG5pbXBvcnQgQm9keSBmcm9tICcuL2JvZHkvYm9keSc7XG5cbmRlY2xhcmUgY29uc3QgX19DSFJPTUlVTV9NVjNfXzogYm9vbGVhbjtcblxuZnVuY3Rpb24gcmVuZGVyQm9keShkYXRhOiBFeHRlbnNpb25EYXRhLCBhY3Rpb25zOiBDb25uZWN0b3IpIHtcbiAgICBzeW5jKGRvY3VtZW50LmJvZHksIDxCb2R5IGRhdGE9e2RhdGF9IGFjdGlvbnM9e2FjdGlvbnN9IC8+KTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgY29ubmVjdG9yID0gbmV3IENvbm5lY3RvcigpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd1bmxvYWQnLCAoKSA9PiBjb25uZWN0b3IuZGlzY29ubmVjdCgpLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IGNvbm5lY3Rvci5nZXREYXRhKCk7XG4gICAgcmVuZGVyQm9keShkYXRhLCBjb25uZWN0b3IpO1xuICAgIGNvbm5lY3Rvci5zdWJzY3JpYmVUb0NoYW5nZXMoYXN5bmMgKG5ld0RhdGEpID0+IHtcbiAgICAgICAgcmVuZGVyQm9keShuZXdEYXRhLCBjb25uZWN0b3IpO1xuICAgIH0pO1xufVxuXG5kb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LnRvZ2dsZSgnbW9iaWxlJywgaXNNb2JpbGUpO1xuZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsYXNzTGlzdC50b2dnbGUoJ2ZpcmVmb3gnLCBpc0ZpcmVmb3gpO1xuXG5zdGFydCgpO1xuXG5kZWNsYXJlIGNvbnN0IF9fREVCVUdfXzogYm9vbGVhbjtcbmlmIChfX0RFQlVHX18pIHtcbiAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKHt0eXBlfTogRGVidWdNZXNzYWdlQkd0b0NTIHwgRGVidWdNZXNzYWdlQkd0b1VJKSA9PiB7XG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLkNTU19VUERBVEUpIHtcbiAgICAgICAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2xpbmtbcmVsPVwic3R5bGVzaGVldFwiXScpLmZvckVhY2goKGxpbms6IEhUTUxMaW5rRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IHVybCA9IGxpbmsuaHJlZjtcbiAgICAgICAgICAgICAgICBsaW5rLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICBjb25zdCBuZXdMaW5rID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGluaycpO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsucmVsID0gJ3N0eWxlc2hlZXQnO1xuICAgICAgICAgICAgICAgIG5ld0xpbmsuaHJlZiA9IHVybC5yZXBsYWNlKC9cXD8uKiQvLCBgP25vY2FjaGU9JHtEYXRlLm5vdygpfWApO1xuICAgICAgICAgICAgICAgIGxpbmsucGFyZW50RWxlbWVudCEuaW5zZXJ0QmVmb3JlKG5ld0xpbmssIGxpbmspO1xuICAgICAgICAgICAgICAgIGxpbmsucmVtb3ZlKCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmICh0eXBlID09PSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b1VJLlVQREFURSkge1xuICAgICAgICAgICAgbG9jYXRpb24ucmVsb2FkKCk7XG4gICAgICAgIH1cbiAgICB9KTtcbn1cblxuaWYgKF9fQ0hST01JVU1fTVYzX18pIHtcbiAgICAvLyBTZWUgZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpIGZvciBleHBsYW5hdGlvbiBvZiB3aGF0IGl0IGlzXG4gICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlLCBfLCBzZW5kUmVzcG9uc2UpID0+IHtcbiAgICAgICAgaWYgKG1lc3NhZ2UgPT09ICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BpbmcnKSB7XG4gICAgICAgICAgICBzZW5kUmVzcG9uc2UoJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcG9uZycpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG4iXSwibmFtZXMiOlsibSIsImNsYXNzZXMiLCJyZW5kZXIiLCJDb250cm9sR3JvdXAiLCJnZXRDb250ZXh0IiwiT3ZlcmxheSIsIlJlc2V0QnV0dG9uIiwiTmF2QnV0dG9uIiwiU2hvcnRjdXQiLCJUYWJQYW5lbCJdLCJtYXBwaW5ncyI6Ijs7O0lBQUE7SUFDQSxTQUFTQSxHQUFDLENBQUMsY0FBYyxFQUFFLEtBQUssRUFBRSxHQUFHLFFBQVEsRUFBRTtJQUMvQyxJQUFJLEtBQUssR0FBRyxLQUFLLElBQUksRUFBRTtJQUN2QixJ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QUFDLENBQUM7SUFDakM7SUFFQSxTQUFTLFFBQVEsQ0FBQyxJQUFZLEVBQUE7UUFDMUIsTUFBTSxDQUFDLEdBQUcsSUFBSSxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7SUFDM0IsSUFBQSxRQUFRLENBQUMsQ0FBQyxNQUFNO0lBQ1osUUFBQSxLQUFLLENBQUM7WUFDTixLQUFLLENBQUMsRUFBRTtJQUNKLFlBQUEsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsS0FBSyxRQUFRLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsRUFBRyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUEsQ0FBRSxFQUFFLEVBQUUsQ0FBQyxDQUFDO0lBQ3RFLFlBQUEsTUFBTSxDQUFDLEdBQUcsQ0FBQyxDQUFDLE1BQU0sS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLFFBQVEsQ0FBQyxDQUFBLEVBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFBLEVBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFBLENBQUUsRUFBRSxFQUFFLENBQUMsR0FBRyxHQUFHLENBQUM7Z0JBQ3JFLE9BQU8sRUFBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUM7WUFDdkI7SUFDQSxRQUFBLEtBQUssQ0FBQztZQUNOLEtBQUssQ0FBQyxFQUFFO0lBQ0osWUFBQSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLENBQUM7SUFDM0UsWUFBQSxNQUFNLENBQUMsR0FBRyxDQUFDLENBQUMsTUFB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RUFBRSxFQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUMsQ0FBQztJQUVoRixJQUFBLE1BQU0sSUFBSSxHQUFHLE1BQU0sU0FBUyxDQUFDLE9BQU8sRUFBRTtJQUN0QyxJQUFBLFVBQVUsQ0FBQyxJQUFJLEVBQUUsU0FBUyxDQUFDO0lBQzNCLElBQUEsU0FBUyxDQUFDLGtCQUFrQixDQUFDLE9BQU8sT0FBTyxLQUFJO0lBQzNDLFFBQUEsVUFBVSxDQUFDLE9BQU8sRUFBRSxTQUFTLENBQUM7SUFDbEMsSUFBQSxDQUFDLENBQUM7SUFDTjtJQUVBLFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxRQUFRLEVBQUUsUUFBUSxDQUFDO0lBQzdELFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLE1BQU0sQ0FBQyxTQUFTLEVBQUUsU0FBUyxDQUFDO0lBRS9ELEtBQUssRUFBRTtJQUdRO0lBQ1gsSUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFNBQVMsQ0FBQyxXQUFXLENBQUMsQ0FBQyxFQUFDLElBQUksRUFBMEMsS0FBSTtJQUNyRixRQUFBLElBQUksSUFBSSxLQUFLLHNCQUFzQixDQUFDLFVBQVUsRUFBRTtnQkFDNUMsUUFBUSxDQUFDLGdCQUFnQixDQUFDLHdCQUF3QixDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBcUIsS0FBSTtJQUNsRixnQkFBQSxNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsSUFBSTtJQUNyQixnQkFBQSxJQUFJLENBQUMsUUFBUSxHQUFHLElBQUk7b0JBQ3BCLE1BQU0sT0FBTyxHQUFHLFFBQVEsQ0FBQyxhQUFhLENBQUMsTUFBTSxDQUFDO0lBQzlDLGdCQUFBLE9BQU8sQ0FBQyxHQUFHLEdBQUcsWUFBWTtJQUMxQixnQkFBQSxPQUFPLENBQUMsSUFBSSxHQUFHLEdBQUcsQ0FBQyxPQUFPLENBQUMsT0FBTyxFQUFFLENBQUEsU0FBQSxFQUFZLElBQUksQ0FBQyxHQUFHLEVBQUUsQ0FBQSxDQUFFLENBQUM7b0JBQzdELElBQUksQ0FBQyxhQUFjLENBQUMsWUFBWSxDQUFDLE9BQU8sRUFBRSxJQUFJLENBQUM7b0JBQy9DLElBQUksQ0FBQyxNQUFNLEVBQUU7SUFDakIsWUFBQSxDQUFDLENBQUM7WUFDTjtJQUVBLFFBQUEsSUFBSSxJQUFJLEtBQUssc0JBQXNCLENBQUMsTUFBTSxFQUFFO2dCQUN4QyxRQUFRLENBQUMsTUFBTSxFQUFFO1lBQ3JCO0lBQ0osSUFBQSxDQUFDLENBQUM7SUFDTjs7Ozs7OyIsInhfZ29vZ2xlX2lnbm9yZUxpc3QiOlswLDFdfQ==
