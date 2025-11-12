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
    (isNavigatorDefined && navigator.userAgentData) ? navigator.userAgentData.mobile : (userAgent.includes('mobile') || (false));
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

    function Body({ data, actions }) {
        const context = getComponentContext();
        const host = getURLHostOrProtocol(data.activeTab.url);
        const custom = data.settings.customThemes.find(({ url }) => isURLInList(data.activeTab.url, url));
        let textNode;
        const placeholderText = [
            '* {',
            '    background-color: #234 !important;',
            '    color: #cba !important;',
            '}',
        ].join('\n');
        function onTextRender(node) {
            textNode = node;
            textNode.value = (custom ? custom.theme.stylesheet : data.settings.theme.stylesheet) || '';
            if (document.activeElement !== textNode) {
                textNode.focus();
            }
        }
        function applyStyleSheet(css) {
            if (custom) {
                custom.theme = { ...custom.theme, ...{ stylesheet: css } };
                actions.changeSettings({ customThemes: data.settings.customThemes });
            }
            else {
                actions.setTheme({ stylesheet: css });
            }
        }
        function showDialog() {
            context.store.isDialogVisible = true;
            context.refresh();
        }
        function hideDialog() {
            context.store.isDialogVisible = false;
            context.refresh();
        }
        const dialog = context && context.store.isDialogVisible ? (m$1(MessageBox, { caption: "Are you sure you want to remove current changes? You cannot restore them later.", onOK: reset, onCancel: hideDialog })) : null;
        function reset() {
            context.store.isDialogVisible = false;
            applyStyleSheet('');
        }
        function apply() {
            const css = textNode.value;
            applyStyleSheet(css);
        }
        return (m$1("body", null,
            m$1("header", null,
                m$1("img", { id: "logo", src: "../assets/images/darkreader-type.svg", alt: "Darkyy" }),
                m$1("h1", { id: "title" }, "CSS Editor")),
            m$1("h3", { class: "sub-title" }, custom ? host : 'All websites'),
            m$1("textarea", { class: "editor", native: true, placeholder: placeholderText, onrender: onTextRender, spellcheck: "false", autocorrect: "off", autocomplete: "off", autocapitalize: "off" }),
            m$1("div", { class: "buttons" },
                m$1(Button, { onclick: showDialog },
                    "Reset changes",
                    dialog),
                m$1(Button, { onclick: apply }, "Apply")),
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
        connector.subscribeToChanges((data) => renderBody(data, connector));
    }
    start();

})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2luZGV4Lm1qcyIsIi4uLy4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy9tYWxldmljL2RvbS5tanMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdXRpbHMvbWVzc2FnZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9wbGF0Zm9ybS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb25uZWN0L2Nvbm5lY3Rvci50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9jYWNoZS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy91cmwudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvdXRpbHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvdXRpbHMudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvYnV0dG9uL2luZGV4LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9jb250cm9sLWdyb3VwL2NvbnRyb2wtZ3JvdXAudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgtZXZhbC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy9tZWRpYS1xdWVyeS50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91dGlscy90ZXh0LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL2NvbG9yLnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL3RleHRib3gvaW5kZXgudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3V0aWxzL21hdGgudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvY29sb3ItcGlja2VyL2hzYi1waWNrZXIudHN4IiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vc3JjL3VpL2NvbnRyb2xzL2NvbG9yLXBpY2tlci9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvY29udHJvbHMvb3ZlcmxheS9pbmRleC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9jb250cm9scy9tZXNzYWdlLWJveC9pbmRleC50c3giLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9zcmMvdWkvc3R5bGVzaGVldC1lZGl0b3IvY29tcG9uZW50cy9ib2R5LnRzeCIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uLy4uL3NyYy91aS9zdHlsZXNoZWV0LWVkaXRvci9pbmRleC50c3giXSwic291cmNlc0NvbnRlbnQiOlsiLyogbWFsZXZpY0AwLjIwLjIgLSBBdWcgMTAsIDIwMjQgKi9cbmZ1bmN0aW9uIG0odGFnT3JDb21wb25lbnQsIHByb3BzLCAuLi5jaGlsZHJlbikge1xuICAgIHByb3BzID0gcHJvcHMgfHwge307XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgY29uc3QgdGFnID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IHRhZywgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIGlmICh0eXBlb2YgdGFnT3JDb21wb25lbnQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgY29uc3QgY29tcG9uZW50ID0gdGFnT3JDb21wb25lbnQ7XG4gICAgICAgIHJldHVybiB7IHR5cGU6IGNvbXBvbmVudCwgcHJvcHMsIGNoaWxkcmVuIH07XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5zdXBwb3J0ZWQgc3BlYyB0eXBlJyk7XG59XG5cbmV4cG9ydCB7IG0gfTtcbiIsIi8qIG1hbGV2aWNAMC4yMC4yIC0gQXVnIDEwLCAyMDI0ICovXG5mdW5jdGlvbiBjcmVhdGVQbHVnaW5zU3RvcmUoKSB7XG4gICAgY29uc3QgcGx1Z2lucyA9IFtdO1xuICAgIHJldHVybiB7XG4gICAgICAgIGFkZChwbHVnaW4pIHtcbiAgICAgICAgICAgIHBsdWdpbnMucHVzaChwbHVnaW4pO1xuICAgICAgICAgICAgcmV0dXJuIHRoaXM7XG4gICAgICAgIH0sXG4gICAgICAgIGFwcGx5KHByb3BzKSB7XG4gICAgICAgICAgICBsZXQgcmVzdWx0O1xuICAgICAgICAgICAgbGV0IHBsdWdpbjtcbiAgICAgICAgICAgIGNvbnN0IHVzZWRQbHVnaW5zID0gbmV3IFNldCgpO1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBwbHVnaW4gPSBwbHVnaW5zW2ldO1xuICAgICAgICAgICAgICAgIGlmICh1c2VkUGx1Z2lucy5oYXMocGx1Z2luKSkge1xuICAgICAgICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gcGx1Z2luKHByb3BzKTtcbiAgICAgICAgICAgICAgICBpZiAocmVzdWx0ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgdXNlZFBsdWdpbnMuYWRkKHBsdWdpbik7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgfSxcbiAgICAgICAgZGVsZXRlKHBsdWdpbikge1xuICAgICAgICAgICAgZm9yIChsZXQgaSA9IHBsdWdpbnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgICAgICAgICBpZiAocGx1Z2luc1tpXSA9PT0gcGx1Z2luKSB7XG4gICAgICAgICAgICAgICAgICAgIHBsdWdpbnMuc3BsaWNlKGksIDEpO1xuICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gdGhpcztcbiAgICAgICAgfSxcbiAgICAgICAgZW1wdHkoKSB7XG4gICAgICAgICAgICByZXR1cm4gcGx1Z2lucy5sZW5ndGggPT09IDA7XG4gICAgICAgIH0sXG4gICAgfTtcbn1cbmZ1bmN0aW9uIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCBpdGVyYXRvcikge1xuICAgIHBhaXJzXG4gICAgICAgIC5maWx0ZXIoKFtrZXldKSA9PiB0eXBlW2tleV0pXG4gICAgICAgIC5mb3JFYWNoKChba2V5LCBwbHVnaW5zXSkgPT4ge1xuICAgICAgICByZXR1cm4gdHlwZVtrZXldLmZvckVhY2goKHBsdWdpbikgPT4gaXRlcmF0b3IocGx1Z2lucywgcGx1Z2luKSk7XG4gICAgfSk7XG59XG5mdW5jdGlvbiBhZGRDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzKSB7XG4gICAgaXRlcmF0ZUNvbXBvbmVudFBsdWdpbnModHlwZSwgcGFpcnMsIChwbHVnaW5zLCBwbHVnaW4pID0+IHBsdWdpbnMuYWRkKHBsdWdpbikpO1xufVxuZnVuY3Rpb24gZGVsZXRlQ29tcG9uZW50UGx1Z2lucyh0eXBlLCBwYWlycykge1xuICAgIGl0ZXJhdGVDb21wb25lbnRQbHVnaW5zKHR5cGUsIHBhaXJzLCAocGx1Z2lucywgcGx1Z2luKSA9PiBwbHVnaW5zLmRlbGV0ZShwbHVnaW4pKTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVBsdWdpbnNBUEkoa2V5KSB7XG4gICAgY29uc3QgYXBpID0ge1xuICAgICAgICBhZGQodHlwZSwgcGx1Z2luKSB7XG4gICAgICAgICAgICBpZiAoIXR5cGVba2V5XSkge1xuICAgICAgICAgICAgICAgIHR5cGVba2V5XSA9IFtdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdHlwZVtrZXldLnB1c2gocGx1Z2luKTtcbiAgICAgICAgICAgIHJldHVybiBhcGk7XG4gICAgICAgIH0sXG4gICAgfTtcbiAgICByZXR1cm4gYXBpO1xufVxuXG5jb25zdCBYSFRNTF9OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sJztcbmNvbnN0IFNWR19OUyA9ICdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc7XG5cbmNvbnN0IFBMVUdJTlNfQ1JFQVRFX0VMRU1FTlQgPSBTeW1ib2woKTtcbmNvbnN0IHBsdWdpbnNDcmVhdGVFbGVtZW50ID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBjcmVhdGVFbGVtZW50KHNwZWMsIHBhcmVudCkge1xuICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNDcmVhdGVFbGVtZW50LmFwcGx5KHsgc3BlYywgcGFyZW50IH0pO1xuICAgIGlmIChyZXN1bHQpIHtcbiAgICAgICAgcmV0dXJuIHJlc3VsdDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gc3BlYy50eXBlO1xuICAgIGlmICh0YWcgPT09ICdzdmcnKSB7XG4gICAgICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHX05TLCAnc3ZnJyk7XG4gICAgfVxuICAgIGNvbnN0IG5hbWVzcGFjZSA9IHBhcmVudC5uYW1lc3BhY2VVUkk7XG4gICAgaWYgKG5hbWVzcGFjZSA9PT0gWEhUTUxfTlMgfHwgbmFtZXNwYWNlID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQodGFnKTtcbiAgICB9XG4gICAgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhuYW1lc3BhY2UsIHRhZyk7XG59XG5cbmZ1bmN0aW9uIGNsYXNzZXMoLi4uYXJncykge1xuICAgIGNvbnN0IGNsYXNzZXMgPSBbXTtcbiAgICBjb25zdCBwcm9jZXNzID0gKGMpID0+IHtcbiAgICAgICAgaWYgKCFjKVxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICBpZiAodHlwZW9mIGMgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICBjbGFzc2VzLnB1c2goYyk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoQXJyYXkuaXNBcnJheShjKSkge1xuICAgICAgICAgICAgYy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHR5cGVvZiBjID09PSAnb2JqZWN0Jykge1xuICAgICAgICAgICAgY2xhc3Nlcy5wdXNoKC4uLk9iamVjdC5rZXlzKGMpLmZpbHRlcigoa2V5KSA9PiBCb29sZWFuKGNba2V5XSkpKTtcbiAgICAgICAgfVxuICAgIH07XG4gICAgYXJncy5mb3JFYWNoKHByb2Nlc3MpO1xuICAgIHJldHVybiBjbGFzc2VzLmpvaW4oJyAnKTtcbn1cbmZ1bmN0aW9uIHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSB7XG4gICAgaWYgKCR2YWx1ZSAhPSBudWxsICYmICR2YWx1ZSAhPT0gJycpIHtcbiAgICAgICAgbGV0IHZhbHVlID0gU3RyaW5nKCR2YWx1ZSk7XG4gICAgICAgIGxldCBpbXBvcnRhbnQgPSAnJztcbiAgICAgICAgaWYgKHZhbHVlLmVuZHNXaXRoKCchaW1wb3J0YW50JykpIHtcbiAgICAgICAgICAgIHZhbHVlID0gdmFsdWUuc3Vic3RyaW5nKDAsIHZhbHVlLmxlbmd0aCAtIDEwKTtcbiAgICAgICAgICAgIGltcG9ydGFudCA9ICdpbXBvcnRhbnQnO1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQuc3R5bGUuc2V0UHJvcGVydHkocHJvcCwgdmFsdWUsIGltcG9ydGFudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBlbGVtZW50LnN0eWxlLnJlbW92ZVByb3BlcnR5KHByb3ApO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gaXNPYmplY3QodmFsdWUpIHtcbiAgICByZXR1cm4gdmFsdWUgIT0gbnVsbCAmJiB0eXBlb2YgdmFsdWUgPT09ICdvYmplY3QnO1xufVxuXG5jb25zdCBldmVudExpc3RlbmVycyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiBhZGRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGxldCBsaXN0ZW5lcnM7XG4gICAgaWYgKGV2ZW50TGlzdGVuZXJzLmhhcyhlbGVtZW50KSkge1xuICAgICAgICBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICBsaXN0ZW5lcnMgPSBuZXcgTWFwKCk7XG4gICAgICAgIGV2ZW50TGlzdGVuZXJzLnNldChlbGVtZW50LCBsaXN0ZW5lcnMpO1xuICAgIH1cbiAgICBpZiAobGlzdGVuZXJzLmdldChldmVudCkgIT09IGxpc3RlbmVyKSB7XG4gICAgICAgIGlmIChsaXN0ZW5lcnMuaGFzKGV2ZW50KSkge1xuICAgICAgICAgICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxlbWVudC5hZGRFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcik7XG4gICAgICAgIGxpc3RlbmVycy5zZXQoZXZlbnQsIGxpc3RlbmVyKTtcbiAgICB9XG59XG5mdW5jdGlvbiByZW1vdmVFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50KSB7XG4gICAgaWYgKCFldmVudExpc3RlbmVycy5oYXMoZWxlbWVudCkpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBsaXN0ZW5lcnMgPSBldmVudExpc3RlbmVycy5nZXQoZWxlbWVudCk7XG4gICAgZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZ2V0KGV2ZW50KSk7XG4gICAgbGlzdGVuZXJzLmRlbGV0ZShldmVudCk7XG59XG5cbmZ1bmN0aW9uIHNldENsYXNzT2JqZWN0KGVsZW1lbnQsIGNsYXNzT2JqKSB7XG4gICAgY29uc3QgY2xzID0gQXJyYXkuaXNBcnJheShjbGFzc09iailcbiAgICAgICAgPyBjbGFzc2VzKC4uLmNsYXNzT2JqKVxuICAgICAgICA6IGNsYXNzZXMoY2xhc3NPYmopO1xuICAgIGlmIChjbHMpIHtcbiAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgY2xzKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdjbGFzcycpO1xuICAgIH1cbn1cbmZ1bmN0aW9uIG1lcmdlVmFsdWVzKG9iaiwgb2xkKSB7XG4gICAgY29uc3QgdmFsdWVzID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG5ld1Byb3BzID0gbmV3IFNldChPYmplY3Qua2V5cyhvYmopKTtcbiAgICBjb25zdCBvbGRQcm9wcyA9IE9iamVjdC5rZXlzKG9sZCk7XG4gICAgb2xkUHJvcHNcbiAgICAgICAgLmZpbHRlcigocHJvcCkgPT4gIW5ld1Byb3BzLmhhcyhwcm9wKSlcbiAgICAgICAgLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgbnVsbCkpO1xuICAgIG5ld1Byb3BzLmZvckVhY2goKHByb3ApID0+IHZhbHVlcy5zZXQocHJvcCwgb2JqW3Byb3BdKSk7XG4gICAgcmV0dXJuIHZhbHVlcztcbn1cbmZ1bmN0aW9uIHNldFN0eWxlT2JqZWN0KGVsZW1lbnQsIHN0eWxlT2JqLCBwcmV2KSB7XG4gICAgbGV0IHByZXZPYmo7XG4gICAgaWYgKGlzT2JqZWN0KHByZXYpKSB7XG4gICAgICAgIHByZXZPYmogPSBwcmV2O1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcHJldk9iaiA9IHt9O1xuICAgICAgICBlbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgnc3R5bGUnKTtcbiAgICB9XG4gICAgY29uc3QgZGVjbGFyYXRpb25zID0gbWVyZ2VWYWx1ZXMoc3R5bGVPYmosIHByZXZPYmopO1xuICAgIGRlY2xhcmF0aW9ucy5mb3JFYWNoKCgkdmFsdWUsIHByb3ApID0+IHNldElubGluZUNTU1Byb3BlcnR5VmFsdWUoZWxlbWVudCwgcHJvcCwgJHZhbHVlKSk7XG59XG5mdW5jdGlvbiBzZXRFdmVudExpc3RlbmVyKGVsZW1lbnQsIGV2ZW50LCBsaXN0ZW5lcikge1xuICAgIGlmICh0eXBlb2YgbGlzdGVuZXIgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgYWRkRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgbGlzdGVuZXIpO1xuICAgIH1cbiAgICBlbHNlIHtcbiAgICAgICAgcmVtb3ZlRXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCk7XG4gICAgfVxufVxuY29uc3Qgc3BlY2lhbEF0dHJzID0gbmV3IFNldChbXG4gICAgJ2tleScsXG4gICAgJ29uY3JlYXRlJyxcbiAgICAnb251cGRhdGUnLFxuICAgICdvbnJlbmRlcicsXG4gICAgJ29ucmVtb3ZlJyxcbl0pO1xuY29uc3QgUExVR0lOU19TRVRfQVRUUklCVVRFID0gU3ltYm9sKCk7XG5jb25zdCBwbHVnaW5zU2V0QXR0cmlidXRlID0gY3JlYXRlUGx1Z2luc1N0b3JlKCk7XG5mdW5jdGlvbiBnZXRQcm9wZXJ0eVZhbHVlKG9iaiwgcHJvcCkge1xuICAgIHJldHVybiBvYmogJiYgb2JqLmhhc093blByb3BlcnR5KHByb3ApID8gb2JqW3Byb3BdIDogbnVsbDtcbn1cbmZ1bmN0aW9uIHN5bmNBdHRycyhlbGVtZW50LCBhdHRycywgcHJldikge1xuICAgIGNvbnN0IHZhbHVlcyA9IG1lcmdlVmFsdWVzKGF0dHJzLCBwcmV2IHx8IHt9KTtcbiAgICB2YWx1ZXMuZm9yRWFjaCgodmFsdWUsIGF0dHIpID0+IHtcbiAgICAgICAgaWYgKCFwbHVnaW5zU2V0QXR0cmlidXRlLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IHBsdWdpbnNTZXRBdHRyaWJ1dGUuYXBwbHkoe1xuICAgICAgICAgICAgICAgIGVsZW1lbnQsXG4gICAgICAgICAgICAgICAgYXR0cixcbiAgICAgICAgICAgICAgICB2YWx1ZSxcbiAgICAgICAgICAgICAgICBnZXQgcHJldigpIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGdldFByb3BlcnR5VmFsdWUocHJldiwgYXR0cik7XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgaWYgKHJlc3VsdCAhPSBudWxsKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChhdHRyID09PSAnY2xhc3MnICYmIGlzT2JqZWN0KHZhbHVlKSkge1xuICAgICAgICAgICAgc2V0Q2xhc3NPYmplY3QoZWxlbWVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKGF0dHIgPT09ICdzdHlsZScgJiYgaXNPYmplY3QodmFsdWUpKSB7XG4gICAgICAgICAgICBjb25zdCBwcmV2VmFsdWUgPSBnZXRQcm9wZXJ0eVZhbHVlKHByZXYsIGF0dHIpO1xuICAgICAgICAgICAgc2V0U3R5bGVPYmplY3QoZWxlbWVudCwgdmFsdWUsIHByZXZWYWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAoYXR0ci5zdGFydHNXaXRoKCdvbicpKSB7XG4gICAgICAgICAgICBjb25zdCBldmVudCA9IGF0dHIuc3Vic3RyaW5nKDIpO1xuICAgICAgICAgICAgc2V0RXZlbnRMaXN0ZW5lcihlbGVtZW50LCBldmVudCwgdmFsdWUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKHNwZWNpYWxBdHRycy5oYXMoYXR0cikpIDtcbiAgICAgICAgZWxzZSBpZiAodmFsdWUgPT0gbnVsbCB8fCB2YWx1ZSA9PT0gZmFsc2UpIHtcbiAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKGF0dHIpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgZWxlbWVudC5zZXRBdHRyaWJ1dGUoYXR0ciwgdmFsdWUgPT09IHRydWUgPyAnJyA6IFN0cmluZyh2YWx1ZSkpO1xuICAgICAgICB9XG4gICAgfSk7XG59XG5cbmNsYXNzIExpbmtlZExpc3Qge1xuICAgIGNvbnN0cnVjdG9yKC4uLml0ZW1zKSB7XG4gICAgICAgIHRoaXMubmV4dHMgPSBuZXcgV2Vha01hcCgpO1xuICAgICAgICB0aGlzLnByZXZzID0gbmV3IFdlYWtNYXAoKTtcbiAgICAgICAgdGhpcy5maXJzdCA9IG51bGw7XG4gICAgICAgIHRoaXMubGFzdCA9IG51bGw7XG4gICAgICAgIGl0ZW1zLmZvckVhY2goKGl0ZW0pID0+IHRoaXMucHVzaChpdGVtKSk7XG4gICAgfVxuICAgIGVtcHR5KCkge1xuICAgICAgICByZXR1cm4gdGhpcy5maXJzdCA9PSBudWxsO1xuICAgIH1cbiAgICBwdXNoKGl0ZW0pIHtcbiAgICAgICAgaWYgKHRoaXMuZW1wdHkoKSkge1xuICAgICAgICAgICAgdGhpcy5maXJzdCA9IGl0ZW07XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5uZXh0cy5zZXQodGhpcy5sYXN0LCBpdGVtKTtcbiAgICAgICAgICAgIHRoaXMucHJldnMuc2V0KGl0ZW0sIHRoaXMubGFzdCk7XG4gICAgICAgICAgICB0aGlzLmxhc3QgPSBpdGVtO1xuICAgICAgICB9XG4gICAgfVxuICAgIGluc2VydEJlZm9yZShuZXdJdGVtLCByZWZJdGVtKSB7XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLmJlZm9yZShyZWZJdGVtKTtcbiAgICAgICAgdGhpcy5wcmV2cy5zZXQobmV3SXRlbSwgcHJldik7XG4gICAgICAgIHRoaXMubmV4dHMuc2V0KG5ld0l0ZW0sIHJlZkl0ZW0pO1xuICAgICAgICB0aGlzLnByZXZzLnNldChyZWZJdGVtLCBuZXdJdGVtKTtcbiAgICAgICAgcHJldiAmJiB0aGlzLm5leHRzLnNldChwcmV2LCBuZXdJdGVtKTtcbiAgICAgICAgcmVmSXRlbSA9PT0gdGhpcy5maXJzdCAmJiAodGhpcy5maXJzdCA9IG5ld0l0ZW0pO1xuICAgIH1cbiAgICBkZWxldGUoaXRlbSkge1xuICAgICAgICBjb25zdCBwcmV2ID0gdGhpcy5iZWZvcmUoaXRlbSk7XG4gICAgICAgIGNvbnN0IG5leHQgPSB0aGlzLmFmdGVyKGl0ZW0pO1xuICAgICAgICBwcmV2ICYmIHRoaXMubmV4dHMuc2V0KHByZXYsIG5leHQpO1xuICAgICAgICBuZXh0ICYmIHRoaXMucHJldnMuc2V0KG5leHQsIHByZXYpO1xuICAgICAgICBpdGVtID09PSB0aGlzLmZpcnN0ICYmICh0aGlzLmZpcnN0ID0gbmV4dCk7XG4gICAgICAgIGl0ZW0gPT09IHRoaXMubGFzdCAmJiAodGhpcy5sYXN0ID0gcHJldik7XG4gICAgfVxuICAgIGJlZm9yZShpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZXZzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBhZnRlcihpdGVtKSB7XG4gICAgICAgIHJldHVybiB0aGlzLm5leHRzLmdldChpdGVtKSB8fCBudWxsO1xuICAgIH1cbiAgICBsb29wKGl0ZXJhdG9yKSB7XG4gICAgICAgIGlmICh0aGlzLmVtcHR5KCkpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBsZXQgY3VycmVudCA9IHRoaXMuZmlyc3Q7XG4gICAgICAgIGRvIHtcbiAgICAgICAgICAgIGlmIChpdGVyYXRvcihjdXJyZW50KSkge1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICB9IHdoaWxlICgoY3VycmVudCA9IHRoaXMuYWZ0ZXIoY3VycmVudCkpKTtcbiAgICB9XG4gICAgY29weSgpIHtcbiAgICAgICAgY29uc3QgbGlzdCA9IG5ldyBMaW5rZWRMaXN0KCk7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgbGlzdC5wdXNoKGl0ZW0pO1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgICAgcmV0dXJuIGxpc3Q7XG4gICAgfVxuICAgIGZvckVhY2goaXRlcmF0b3IpIHtcbiAgICAgICAgdGhpcy5sb29wKChpdGVtKSA9PiB7XG4gICAgICAgICAgICBpdGVyYXRvcihpdGVtKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgfVxuICAgIGZpbmQoaXRlcmF0b3IpIHtcbiAgICAgICAgbGV0IHJlc3VsdCA9IG51bGw7XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgaWYgKGl0ZXJhdG9yKGl0ZW0pKSB7XG4gICAgICAgICAgICAgICAgcmVzdWx0ID0gaXRlbTtcbiAgICAgICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgfVxuICAgIG1hcChpdGVyYXRvcikge1xuICAgICAgICBjb25zdCByZXN1bHRzID0gW107XG4gICAgICAgIHRoaXMubG9vcCgoaXRlbSkgPT4ge1xuICAgICAgICAgICAgcmVzdWx0cy5wdXNoKGl0ZXJhdG9yKGl0ZW0pKTtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiByZXN1bHRzO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gbWF0Y2hDaGlsZHJlbih2bm9kZSwgb2xkKSB7XG4gICAgY29uc3Qgb2xkQ2hpbGRyZW4gPSBvbGQuY2hpbGRyZW4oKTtcbiAgICBjb25zdCBvbGRDaGlsZHJlbkJ5S2V5ID0gbmV3IE1hcCgpO1xuICAgIGNvbnN0IG9sZENoaWxkcmVuV2l0aG91dEtleSA9IFtdO1xuICAgIG9sZENoaWxkcmVuLmZvckVhY2goKHYpID0+IHtcbiAgICAgICAgY29uc3Qga2V5ID0gdi5rZXkoKTtcbiAgICAgICAgaWYgKGtleSA9PSBudWxsKSB7XG4gICAgICAgICAgICBvbGRDaGlsZHJlbldpdGhvdXRLZXkucHVzaCh2KTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIG9sZENoaWxkcmVuQnlLZXkuc2V0KGtleSwgdik7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICBjb25zdCBjaGlsZHJlbiA9IHZub2RlLmNoaWxkcmVuKCk7XG4gICAgY29uc3QgbWF0Y2hlcyA9IFtdO1xuICAgIGNvbnN0IHVubWF0Y2hlZCA9IG5ldyBTZXQob2xkQ2hpbGRyZW4pO1xuICAgIGNvbnN0IGtleXMgPSBuZXcgU2V0KCk7XG4gICAgY2hpbGRyZW4uZm9yRWFjaCgodikgPT4ge1xuICAgICAgICBsZXQgbWF0Y2ggPSBudWxsO1xuICAgICAgICBsZXQgZ3Vlc3MgPSBudWxsO1xuICAgICAgICBjb25zdCBrZXkgPSB2LmtleSgpO1xuICAgICAgICBpZiAoa2V5ICE9IG51bGwpIHtcbiAgICAgICAgICAgIGlmIChrZXlzLmhhcyhrZXkpKSB7XG4gICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdEdXBsaWNhdGUga2V5Jyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBrZXlzLmFkZChrZXkpO1xuICAgICAgICAgICAgaWYgKG9sZENoaWxkcmVuQnlLZXkuaGFzKGtleSkpIHtcbiAgICAgICAgICAgICAgICBndWVzcyA9IG9sZENoaWxkcmVuQnlLZXkuZ2V0KGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSBpZiAob2xkQ2hpbGRyZW5XaXRob3V0S2V5Lmxlbmd0aCA+IDApIHtcbiAgICAgICAgICAgIGd1ZXNzID0gb2xkQ2hpbGRyZW5XaXRob3V0S2V5LnNoaWZ0KCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHYubWF0Y2hlcyhndWVzcykpIHtcbiAgICAgICAgICAgIG1hdGNoID0gZ3Vlc3M7XG4gICAgICAgIH1cbiAgICAgICAgbWF0Y2hlcy5wdXNoKFt2LCBtYXRjaF0pO1xuICAgICAgICBpZiAobWF0Y2gpIHtcbiAgICAgICAgICAgIHVubWF0Y2hlZC5kZWxldGUobWF0Y2gpO1xuICAgICAgICB9XG4gICAgfSk7XG4gICAgcmV0dXJuIHsgbWF0Y2hlcywgdW5tYXRjaGVkIH07XG59XG5cbmZ1bmN0aW9uIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSkge1xuICAgIGNvbnN0IGRpZE1hdGNoID0gdm5vZGUgJiYgb2xkICYmIHZub2RlLm1hdGNoZXMob2xkKTtcbiAgICBpZiAoZGlkTWF0Y2ggJiYgdm5vZGUucGFyZW50KCkgPT09IG9sZC5wYXJlbnQoKSkge1xuICAgICAgICB2ZG9tLnJlcGxhY2VWTm9kZShvbGQsIHZub2RlKTtcbiAgICB9XG4gICAgZWxzZSBpZiAodm5vZGUpIHtcbiAgICAgICAgdmRvbS5hZGRWTm9kZSh2bm9kZSk7XG4gICAgfVxuICAgIGNvbnN0IGNvbnRleHQgPSB2ZG9tLmdldFZOb2RlQ29udGV4dCh2bm9kZSk7XG4gICAgY29uc3Qgb2xkQ29udGV4dCA9IHZkb20uZ2V0Vk5vZGVDb250ZXh0KG9sZCk7XG4gICAgaWYgKG9sZCAmJiAhZGlkTWF0Y2gpIHtcbiAgICAgICAgb2xkLmRldGFjaChvbGRDb250ZXh0KTtcbiAgICAgICAgb2xkLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZShudWxsLCB2LCB2ZG9tKSk7XG4gICAgICAgIG9sZC5kZXRhY2hlZChvbGRDb250ZXh0KTtcbiAgICB9XG4gICAgaWYgKHZub2RlICYmICFkaWRNYXRjaCkge1xuICAgICAgICB2bm9kZS5hdHRhY2goY29udGV4dCk7XG4gICAgICAgIHZub2RlLmNoaWxkcmVuKCkuZm9yRWFjaCgodikgPT4gZXhlY3V0ZSh2LCBudWxsLCB2ZG9tKSk7XG4gICAgICAgIHZub2RlLmF0dGFjaGVkKGNvbnRleHQpO1xuICAgIH1cbiAgICBpZiAoZGlkTWF0Y2gpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gdm5vZGUudXBkYXRlKG9sZCwgY29udGV4dCk7XG4gICAgICAgIGlmIChyZXN1bHQgIT09IHZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIGNvbnN0IHsgbWF0Y2hlcywgdW5tYXRjaGVkIH0gPSBtYXRjaENoaWxkcmVuKHZub2RlLCBvbGQpO1xuICAgICAgICAgICAgdW5tYXRjaGVkLmZvckVhY2goKHYpID0+IGV4ZWN1dGUobnVsbCwgdiwgdmRvbSkpO1xuICAgICAgICAgICAgbWF0Y2hlcy5mb3JFYWNoKChbdiwgb10pID0+IGV4ZWN1dGUodiwgbywgdmRvbSkpO1xuICAgICAgICAgICAgdm5vZGUudXBkYXRlZChjb250ZXh0KTtcbiAgICAgICAgfVxuICAgIH1cbn1cblxuZnVuY3Rpb24gbSh0YWdPckNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKSB7XG4gICAgcHJvcHMgPSBwcm9wcyB8fCB7fTtcbiAgICBpZiAodHlwZW9mIHRhZ09yQ29tcG9uZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgICBjb25zdCB0YWcgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogdGFnLCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiB0YWdPckNvbXBvbmVudCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBjb25zdCBjb21wb25lbnQgPSB0YWdPckNvbXBvbmVudDtcbiAgICAgICAgcmV0dXJuIHsgdHlwZTogY29tcG9uZW50LCBwcm9wcywgY2hpbGRyZW4gfTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdVbnN1cHBvcnRlZCBzcGVjIHR5cGUnKTtcbn1cbmZ1bmN0aW9uIGlzU3BlYyh4KSB7XG4gICAgcmV0dXJuIGlzT2JqZWN0KHgpICYmIHgudHlwZSAhPSBudWxsICYmIHgubm9kZVR5cGUgPT0gbnVsbDtcbn1cbmZ1bmN0aW9uIGlzTm9kZVNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ3N0cmluZyc7XG59XG5mdW5jdGlvbiBpc0NvbXBvbmVudFNwZWMoeCkge1xuICAgIHJldHVybiBpc1NwZWMoeCkgJiYgdHlwZW9mIHgudHlwZSA9PT0gJ2Z1bmN0aW9uJztcbn1cblxuY2xhc3MgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihwYXJlbnQpIHtcbiAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHBhcmVudDtcbiAgICB9XG4gICAga2V5KCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcGFyZW50KHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZSkge1xuICAgICAgICAgICAgdGhpcy5wYXJlbnRWTm9kZSA9IHZub2RlO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0aGlzLnBhcmVudFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkgeyB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZShvbGQsIGNvbnRleHQpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGF0dGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIGRldGFjaGVkKGNvbnRleHQpIHsgfVxuICAgIHVwZGF0ZWQoY29udGV4dCkgeyB9XG59XG5mdW5jdGlvbiBub2RlTWF0Y2hlc1NwZWMobm9kZSwgc3BlYykge1xuICAgIHJldHVybiAobm9kZSBpbnN0YW5jZW9mIEVsZW1lbnQgJiZcbiAgICAgICAgKChub2RlLm5hbWVzcGFjZVVSSSA9PT0gWEhUTUxfTlMgJiZcbiAgICAgICAgICAgIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKCkpIHx8XG4gICAgICAgICAgICAobm9kZS5uYW1lc3BhY2VVUkkgIT09IFhIVE1MX05TICYmIHNwZWMudHlwZSA9PT0gbm9kZS50YWdOYW1lKSkpO1xufVxuY29uc3QgcmVmaW5lZEVsZW1lbnRzID0gbmV3IFdlYWtNYXAoKTtcbmZ1bmN0aW9uIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIHZkb20pIHtcbiAgICBsZXQgcmVmaW5lZDtcbiAgICBpZiAocmVmaW5lZEVsZW1lbnRzLmhhcyh2ZG9tKSkge1xuICAgICAgICByZWZpbmVkID0gcmVmaW5lZEVsZW1lbnRzLmdldCh2ZG9tKTtcbiAgICB9XG4gICAgZWxzZSB7XG4gICAgICAgIHJlZmluZWQgPSBuZXcgV2Vha1NldCgpO1xuICAgICAgICByZWZpbmVkRWxlbWVudHMuc2V0KHZkb20sIHJlZmluZWQpO1xuICAgIH1cbiAgICByZWZpbmVkLmFkZChlbGVtZW50KTtcbn1cbmZ1bmN0aW9uIGlzRWxlbWVudFJlZmluZWQoZWxlbWVudCwgdmRvbSkge1xuICAgIHJldHVybiByZWZpbmVkRWxlbWVudHMuaGFzKHZkb20pICYmIHJlZmluZWRFbGVtZW50cy5nZXQodmRvbSkuaGFzKGVsZW1lbnQpO1xufVxuY2xhc3MgRWxlbWVudFZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihzcGVjLCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5zcGVjID0gc3BlYztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgRWxlbWVudFZOb2RlICYmIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdFbGVtZW50KGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gY29udGV4dC5wYXJlbnQ7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gY29udGV4dC5ub2RlO1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgaWYgKG5vZGVNYXRjaGVzU3BlYyhleGlzdGluZywgdGhpcy5zcGVjKSkge1xuICAgICAgICAgICAgZWxlbWVudCA9IGV4aXN0aW5nO1xuICAgICAgICB9XG4gICAgICAgIGVsc2UgaWYgKCFpc0VsZW1lbnRSZWZpbmVkKHBhcmVudCwgY29udGV4dC52ZG9tKSAmJlxuICAgICAgICAgICAgY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKHBhcmVudCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHNpYmxpbmcgPSBjb250ZXh0LnNpYmxpbmc7XG4gICAgICAgICAgICBjb25zdCBndWVzcyA9IHNpYmxpbmdcbiAgICAgICAgICAgICAgICA/IHNpYmxpbmcubmV4dEVsZW1lbnRTaWJsaW5nXG4gICAgICAgICAgICAgICAgOiBwYXJlbnQuZmlyc3RFbGVtZW50Q2hpbGQ7XG4gICAgICAgICAgICBpZiAoZ3Vlc3MgJiYgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykpIHtcbiAgICAgICAgICAgICAgICBpZiAobm9kZU1hdGNoZXNTcGVjKGd1ZXNzLCB0aGlzLnNwZWMpKSB7XG4gICAgICAgICAgICAgICAgICAgIGVsZW1lbnQgPSBndWVzcztcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudC5yZW1vdmVDaGlsZChndWVzcyk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiBlbGVtZW50O1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICBsZXQgZWxlbWVudDtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmdldEV4aXN0aW5nRWxlbWVudChjb250ZXh0KTtcbiAgICAgICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gZXhpc3Rpbmc7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBlbGVtZW50ID0gY3JlYXRlRWxlbWVudCh0aGlzLnNwZWMsIGNvbnRleHQucGFyZW50KTtcbiAgICAgICAgICAgIG1hcmtFbGVtZW50QXNSZWZpbmVkKGVsZW1lbnQsIGNvbnRleHQudmRvbSk7XG4gICAgICAgIH1cbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgbnVsbCk7XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCB0aGlzLnNwZWMuY2hpbGRyZW4sIHRoaXMsIGZhbHNlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICBjb25zdCBlbGVtZW50ID0gcHJldkNvbnRleHQubm9kZTtcbiAgICAgICAgc3luY0F0dHJzKGVsZW1lbnQsIHRoaXMuc3BlYy5wcm9wcywgcHJldi5zcGVjLnByb3BzKTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZURPTVZOb2RlKGVsZW1lbnQsIHRoaXMuc3BlYy5jaGlsZHJlbiwgdGhpcywgZmFsc2UpO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgb25jcmVhdGUsIG9ucmVuZGVyIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbmNyZWF0ZSkge1xuICAgICAgICAgICAgb25jcmVhdGUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAob25yZW5kZXIpIHtcbiAgICAgICAgICAgIG9ucmVuZGVyKGNvbnRleHQubm9kZSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICBjb25zdCB7IG9ucmVtb3ZlIH0gPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGlmIChvbnJlbW92ZSkge1xuICAgICAgICAgICAgb25yZW1vdmUoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBvbnVwZGF0ZSwgb25yZW5kZXIgfSA9IHRoaXMuc3BlYy5wcm9wcztcbiAgICAgICAgaWYgKG9udXBkYXRlKSB7XG4gICAgICAgICAgICBvbnVwZGF0ZShjb250ZXh0Lm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvbnJlbmRlcikge1xuICAgICAgICAgICAgb25yZW5kZXIoY29udGV4dC5ub2RlKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbmNvbnN0IHN5bWJvbHMgPSB7XG4gICAgQ1JFQVRFRDogU3ltYm9sKCksXG4gICAgUkVNT1ZFRDogU3ltYm9sKCksXG4gICAgVVBEQVRFRDogU3ltYm9sKCksXG4gICAgUkVOREVSRUQ6IFN5bWJvbCgpLFxuICAgIEFDVElWRTogU3ltYm9sKCksXG4gICAgREVGQVVMVFNfQVNTSUdORUQ6IFN5bWJvbCgpLFxufTtcbmNvbnN0IGRvbVBsdWdpbnMgPSBbXG4gICAgW1BMVUdJTlNfQ1JFQVRFX0VMRU1FTlQsIHBsdWdpbnNDcmVhdGVFbGVtZW50XSxcbiAgICBbUExVR0lOU19TRVRfQVRUUklCVVRFLCBwbHVnaW5zU2V0QXR0cmlidXRlXSxcbl07XG5jbGFzcyBDb21wb25lbnRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3Ioc3BlYywgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgICAgICB0aGlzLnByZXYgPSBudWxsO1xuICAgICAgICB0aGlzLnN0b3JlID0ge307XG4gICAgICAgIHRoaXMuc3RvcmVbc3ltYm9scy5BQ1RJVkVdID0gdGhpcztcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gKG90aGVyIGluc3RhbmNlb2YgQ29tcG9uZW50Vk5vZGUgJiZcbiAgICAgICAgICAgIHRoaXMuc3BlYy50eXBlID09PSBvdGhlci5zcGVjLnR5cGUpO1xuICAgIH1cbiAgICBrZXkoKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnNwZWMucHJvcHMua2V5O1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY3JlYXRlQ29udGV4dChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50IH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCB7IHNwZWMsIHByZXYsIHN0b3JlIH0gPSB0aGlzO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgc3BlYyxcbiAgICAgICAgICAgIHByZXYsXG4gICAgICAgICAgICBzdG9yZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHBhcmVudCxcbiAgICAgICAgICAgIG9uQ3JlYXRlOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLkNSRUFURURdID0gZm4pLFxuICAgICAgICAgICAgb25VcGRhdGU6IChmbikgPT4gKHN0b3JlW3N5bWJvbHMuVVBEQVRFRF0gPSBmbiksXG4gICAgICAgICAgICBvblJlbW92ZTogKGZuKSA9PiAoc3RvcmVbc3ltYm9scy5SRU1PVkVEXSA9IGZuKSxcbiAgICAgICAgICAgIG9uUmVuZGVyOiAoZm4pID0+IChzdG9yZVtzeW1ib2xzLlJFTkRFUkVEXSA9IGZuKSxcbiAgICAgICAgICAgIHJlZnJlc2g6ICgpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBhY3RpdmVWTm9kZSA9IHN0b3JlW3N5bWJvbHMuQUNUSVZFXTtcbiAgICAgICAgICAgICAgICBhY3RpdmVWTm9kZS5yZWZyZXNoKGNvbnRleHQpO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGxlYXZlOiAoKSA9PiBjb250ZXh0LnZkb20uTEVBVkUsXG4gICAgICAgICAgICBnZXRTdG9yZTogKGRlZmF1bHRzKSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGRlZmF1bHRzICYmICFzdG9yZVtzeW1ib2xzLkRFRkFVTFRTX0FTU0lHTkVEXSkge1xuICAgICAgICAgICAgICAgICAgICBPYmplY3QuZW50cmllcyhkZWZhdWx0cykuZm9yRWFjaCgoW3Byb3AsIHZhbHVlXSkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RvcmVbcHJvcF0gPSB2YWx1ZTtcbiAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlW3N5bWJvbHMuREVGQVVMVFNfQVNTSUdORURdID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgcmV0dXJuIHN0b3JlO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICB9XG4gICAgdW5ib3goY29udGV4dCkge1xuICAgICAgICBjb25zdCBDb21wb25lbnQgPSB0aGlzLnNwZWMudHlwZTtcbiAgICAgICAgY29uc3QgcHJvcHMgPSB0aGlzLnNwZWMucHJvcHM7XG4gICAgICAgIGNvbnN0IGNoaWxkcmVuID0gdGhpcy5zcGVjLmNoaWxkcmVuO1xuICAgICAgICB0aGlzLmxvY2sgPSB0cnVlO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IENvbXBvbmVudFZOb2RlLmNvbnRleHQ7XG4gICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSB0aGlzLmNyZWF0ZUNvbnRleHQoY29udGV4dCk7XG4gICAgICAgIGxldCB1bmJveGVkID0gbnVsbDtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIHVuYm94ZWQgPSBDb21wb25lbnQocHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICAgICAgfVxuICAgICAgICBmaW5hbGx5IHtcbiAgICAgICAgICAgIENvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBwcmV2Q29udGV4dDtcbiAgICAgICAgICAgIHRoaXMubG9jayA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB1bmJveGVkO1xuICAgIH1cbiAgICByZWZyZXNoKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKHRoaXMubG9jaykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdDYWxsaW5nIHJlZnJlc2ggZHVyaW5nIHVuYm94aW5nIGNhdXNlcyBpbmZpbml0ZSBsb29wJyk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5wcmV2ID0gdGhpcy5zcGVjO1xuICAgICAgICBjb25zdCBsYXRlc3RDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dCh0aGlzKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3gobGF0ZXN0Q29udGV4dCk7XG4gICAgICAgIGlmICh1bmJveGVkID09PSBjb250ZXh0LnZkb20uTEVBVkUpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBwcmV2Q2hpbGQgPSB0aGlzLmNoaWxkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUodW5ib3hlZCwgdGhpcyk7XG4gICAgICAgIGNvbnRleHQudmRvbS5leGVjdXRlKHRoaXMuY2hpbGQsIHByZXZDaGlsZCk7XG4gICAgICAgIHRoaXMudXBkYXRlZChjb250ZXh0KTtcbiAgICB9XG4gICAgYWRkUGx1Z2lucygpIHtcbiAgICAgICAgYWRkQ29tcG9uZW50UGx1Z2lucyh0aGlzLnNwZWMudHlwZSwgZG9tUGx1Z2lucyk7XG4gICAgfVxuICAgIGRlbGV0ZVBsdWdpbnMoKSB7XG4gICAgICAgIGRlbGV0ZUNvbXBvbmVudFBsdWdpbnModGhpcy5zcGVjLnR5cGUsIGRvbVBsdWdpbnMpO1xuICAgIH1cbiAgICBhdHRhY2goY29udGV4dCkge1xuICAgICAgICB0aGlzLmFkZFBsdWdpbnMoKTtcbiAgICAgICAgY29uc3QgdW5ib3hlZCA9IHRoaXMudW5ib3goY29udGV4dCk7XG4gICAgICAgIGNvbnN0IGNoaWxkU3BlYyA9IHVuYm94ZWQgPT09IGNvbnRleHQudmRvbS5MRUFWRSA/IG51bGwgOiB1bmJveGVkO1xuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUoY2hpbGRTcGVjLCB0aGlzKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5zdG9yZSA9IHByZXYuc3RvcmU7XG4gICAgICAgIHRoaXMucHJldiA9IHByZXYuc3BlYztcbiAgICAgICAgdGhpcy5zdG9yZVtzeW1ib2xzLkFDVElWRV0gPSB0aGlzO1xuICAgICAgICBjb25zdCBwcmV2Q29udGV4dCA9IGNvbnRleHQudmRvbS5nZXRWTm9kZUNvbnRleHQocHJldik7XG4gICAgICAgIHRoaXMuYWRkUGx1Z2lucygpO1xuICAgICAgICBjb25zdCB1bmJveGVkID0gdGhpcy51bmJveChwcmV2Q29udGV4dCk7XG4gICAgICAgIGxldCByZXN1bHQgPSBudWxsO1xuICAgICAgICBpZiAodW5ib3hlZCA9PT0gY29udGV4dC52ZG9tLkxFQVZFKSB7XG4gICAgICAgICAgICByZXN1bHQgPSB1bmJveGVkO1xuICAgICAgICAgICAgdGhpcy5jaGlsZCA9IHByZXYuY2hpbGQ7XG4gICAgICAgICAgICBjb250ZXh0LnZkb20uYWRvcHRWTm9kZSh0aGlzLmNoaWxkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZSh1bmJveGVkLCB0aGlzKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cbiAgICBoYW5kbGUoZXZlbnQsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZm4gPSB0aGlzLnN0b3JlW2V2ZW50XTtcbiAgICAgICAgaWYgKGZuKSB7XG4gICAgICAgICAgICBjb25zdCBub2RlcyA9IGNvbnRleHQubm9kZXMubGVuZ3RoID09PSAwID8gW251bGxdIDogY29udGV4dC5ub2RlcztcbiAgICAgICAgICAgIGZuKC4uLm5vZGVzKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuZGVsZXRlUGx1Z2lucygpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLkNSRUFURUQsIGNvbnRleHQpO1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTkRFUkVELCBjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoZWQoY29udGV4dCkge1xuICAgICAgICB0aGlzLmhhbmRsZShzeW1ib2xzLlJFTU9WRUQsIGNvbnRleHQpO1xuICAgIH1cbiAgICB1cGRhdGVkKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy5kZWxldGVQbHVnaW5zKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuVVBEQVRFRCwgY29udGV4dCk7XG4gICAgICAgIHRoaXMuaGFuZGxlKHN5bWJvbHMuUkVOREVSRUQsIGNvbnRleHQpO1xuICAgIH1cbn1cbkNvbXBvbmVudFZOb2RlLmNvbnRleHQgPSBudWxsO1xuZnVuY3Rpb24gZ2V0Q29tcG9uZW50Q29udGV4dCgpIHtcbiAgICByZXR1cm4gQ29tcG9uZW50Vk5vZGUuY29udGV4dDtcbn1cbmNsYXNzIFRleHRWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgY29uc3RydWN0b3IodGV4dCwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMudGV4dCA9IHRleHQ7XG4gICAgfVxuICAgIG1hdGNoZXMob3RoZXIpIHtcbiAgICAgICAgcmV0dXJuIG90aGVyIGluc3RhbmNlb2YgVGV4dFZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgZ2V0RXhpc3RpbmdOb2RlKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgeyBwYXJlbnQgfSA9IGNvbnRleHQ7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoY29udGV4dC5ub2RlIGluc3RhbmNlb2YgVGV4dCkge1xuICAgICAgICAgICAgbm9kZSA9IGNvbnRleHQubm9kZTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIGlmICghaXNFbGVtZW50UmVmaW5lZChwYXJlbnQsIGNvbnRleHQudmRvbSkgJiZcbiAgICAgICAgICAgIGNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChwYXJlbnQpKSB7XG4gICAgICAgICAgICBjb25zdCBzaWJsaW5nID0gY29udGV4dC5zaWJsaW5nO1xuICAgICAgICAgICAgY29uc3QgZ3Vlc3MgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgaWYgKGd1ZXNzICYmXG4gICAgICAgICAgICAgICAgIWNvbnRleHQudmRvbS5pc0RPTU5vZGVDYXB0dXJlZChndWVzcykgJiZcbiAgICAgICAgICAgICAgICBndWVzcyBpbnN0YW5jZW9mIFRleHQpIHtcbiAgICAgICAgICAgICAgICBub2RlID0gZ3Vlc3M7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG5vZGU7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZXRFeGlzdGluZ05vZGUoY29udGV4dCk7XG4gICAgICAgIGxldCBub2RlO1xuICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgIG5vZGUgPSBleGlzdGluZztcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQgPSB0aGlzLnRleHQ7XG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICBub2RlID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUodGhpcy50ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNoaWxkID0gY3JlYXRlVk5vZGUobm9kZSwgdGhpcyk7XG4gICAgfVxuICAgIHVwZGF0ZShwcmV2LCBjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHByZXZDb250ZXh0ID0gY29udGV4dC52ZG9tLmdldFZOb2RlQ29udGV4dChwcmV2KTtcbiAgICAgICAgY29uc3QgeyBub2RlIH0gPSBwcmV2Q29udGV4dDtcbiAgICAgICAgaWYgKHRoaXMudGV4dCAhPT0gcHJldi50ZXh0KSB7XG4gICAgICAgICAgICBub2RlLnRleHRDb250ZW50ID0gdGhpcy50ZXh0O1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuY2hpbGQgPSBjcmVhdGVWTm9kZShub2RlLCB0aGlzKTtcbiAgICB9XG59XG5jbGFzcyBJbmxpbmVGdW5jdGlvblZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihmbiwgcGFyZW50KSB7XG4gICAgICAgIHN1cGVyKHBhcmVudCk7XG4gICAgICAgIHRoaXMuZm4gPSBmbjtcbiAgICB9XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBJbmxpbmVGdW5jdGlvblZOb2RlO1xuICAgIH1cbiAgICBjaGlsZHJlbigpIHtcbiAgICAgICAgcmV0dXJuIFt0aGlzLmNoaWxkXTtcbiAgICB9XG4gICAgY2FsbChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IGZuID0gdGhpcy5mbjtcbiAgICAgICAgY29uc3QgaW5saW5lRm5Db250ZXh0ID0ge1xuICAgICAgICAgICAgcGFyZW50OiBjb250ZXh0LnBhcmVudCxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGU7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBjb250ZXh0Lm5vZGVzO1xuICAgICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gZm4oaW5saW5lRm5Db250ZXh0KTtcbiAgICAgICAgdGhpcy5jaGlsZCA9IGNyZWF0ZVZOb2RlKHJlc3VsdCwgdGhpcyk7XG4gICAgfVxuICAgIGF0dGFjaChjb250ZXh0KSB7XG4gICAgICAgIHRoaXMuY2FsbChjb250ZXh0KTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgcHJldkNvbnRleHQgPSBjb250ZXh0LnZkb20uZ2V0Vk5vZGVDb250ZXh0KHByZXYpO1xuICAgICAgICB0aGlzLmNhbGwocHJldkNvbnRleHQpO1xuICAgIH1cbn1cbmNsYXNzIE51bGxWTm9kZSBleHRlbmRzIFZOb2RlQmFzZSB7XG4gICAgbWF0Y2hlcyhvdGhlcikge1xuICAgICAgICByZXR1cm4gb3RoZXIgaW5zdGFuY2VvZiBOdWxsVk5vZGU7XG4gICAgfVxufVxuY2xhc3MgRE9NVk5vZGUgZXh0ZW5kcyBWTm9kZUJhc2Uge1xuICAgIGNvbnN0cnVjdG9yKG5vZGUsIGNoaWxkU3BlY3MsIHBhcmVudCwgaXNOYXRpdmUpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5ub2RlID0gbm9kZTtcbiAgICAgICAgdGhpcy5jaGlsZFNwZWNzID0gY2hpbGRTcGVjcztcbiAgICAgICAgdGhpcy5pc05hdGl2ZSA9IGlzTmF0aXZlO1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIERPTVZOb2RlICYmIHRoaXMubm9kZSA9PT0gb3RoZXIubm9kZTtcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuY2hpbGRTcGVjcy5tYXAoKHNwZWMpID0+IGNyZWF0ZVZOb2RlKHNwZWMsIHRoaXMpKTtcbiAgICB9XG4gICAgaW5zZXJ0Tm9kZShjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgcGFyZW50LCBzaWJsaW5nIH0gPSBjb250ZXh0O1xuICAgICAgICBjb25zdCBzaG91bGRJbnNlcnQgPSAhKHBhcmVudCA9PT0gdGhpcy5ub2RlLnBhcmVudEVsZW1lbnQgJiZcbiAgICAgICAgICAgIHNpYmxpbmcgPT09IHRoaXMubm9kZS5wcmV2aW91c1NpYmxpbmcpO1xuICAgICAgICBpZiAoc2hvdWxkSW5zZXJ0KSB7XG4gICAgICAgICAgICBjb25zdCB0YXJnZXQgPSBzaWJsaW5nID8gc2libGluZy5uZXh0U2libGluZyA6IHBhcmVudC5maXJzdENoaWxkO1xuICAgICAgICAgICAgcGFyZW50Lmluc2VydEJlZm9yZSh0aGlzLm5vZGUsIHRhcmdldCk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgYXR0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgZGV0YWNoKGNvbnRleHQpIHtcbiAgICAgICAgY29udGV4dC5wYXJlbnQucmVtb3ZlQ2hpbGQodGhpcy5ub2RlKTtcbiAgICB9XG4gICAgdXBkYXRlKHByZXYsIGNvbnRleHQpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgICAgIHRoaXMuaW5zZXJ0Tm9kZShjb250ZXh0KTtcbiAgICB9XG4gICAgY2xlYW51cERPTUNoaWxkcmVuKGNvbnRleHQpIHtcbiAgICAgICAgY29uc3QgZWxlbWVudCA9IHRoaXMubm9kZTtcbiAgICAgICAgZm9yIChsZXQgY3VycmVudCA9IGVsZW1lbnQubGFzdENoaWxkOyBjdXJyZW50ICE9IG51bGw7KSB7XG4gICAgICAgICAgICBpZiAoY29udGV4dC52ZG9tLmlzRE9NTm9kZUNhcHR1cmVkKGN1cnJlbnQpKSB7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZWxzZSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcHJldiA9IGN1cnJlbnQucHJldmlvdXNTaWJsaW5nO1xuICAgICAgICAgICAgICAgIGVsZW1lbnQucmVtb3ZlQ2hpbGQoY3VycmVudCk7XG4gICAgICAgICAgICAgICAgY3VycmVudCA9IHByZXY7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmVmaW5lKGNvbnRleHQpIHtcbiAgICAgICAgaWYgKCF0aGlzLmlzTmF0aXZlKSB7XG4gICAgICAgICAgICB0aGlzLmNsZWFudXBET01DaGlsZHJlbihjb250ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbGVtZW50ID0gdGhpcy5ub2RlO1xuICAgICAgICBtYXJrRWxlbWVudEFzUmVmaW5lZChlbGVtZW50LCBjb250ZXh0LnZkb20pO1xuICAgIH1cbiAgICBhdHRhY2hlZChjb250ZXh0KSB7XG4gICAgICAgIGNvbnN0IHsgbm9kZSB9ID0gdGhpcztcbiAgICAgICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50ICYmXG4gICAgICAgICAgICAhaXNFbGVtZW50UmVmaW5lZChub2RlLCBjb250ZXh0LnZkb20pICYmXG4gICAgICAgICAgICBjb250ZXh0LnZkb20uaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkpIHtcbiAgICAgICAgICAgIHRoaXMucmVmaW5lKGNvbnRleHQpO1xuICAgICAgICB9XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG59XG5mdW5jdGlvbiBpc0RPTVZOb2RlKHYpIHtcbiAgICByZXR1cm4gdiBpbnN0YW5jZW9mIERPTVZOb2RlO1xufVxuZnVuY3Rpb24gY3JlYXRlRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSkge1xuICAgIHJldHVybiBuZXcgRE9NVk5vZGUobm9kZSwgY2hpbGRTcGVjcywgcGFyZW50LCBpc05hdGl2ZSk7XG59XG5jbGFzcyBBcnJheVZOb2RlIGV4dGVuZHMgVk5vZGVCYXNlIHtcbiAgICBjb25zdHJ1Y3RvcihpdGVtcywga2V5LCBwYXJlbnQpIHtcbiAgICAgICAgc3VwZXIocGFyZW50KTtcbiAgICAgICAgdGhpcy5pdGVtcyA9IGl0ZW1zO1xuICAgICAgICB0aGlzLmlkID0ga2V5O1xuICAgIH1cbiAgICBtYXRjaGVzKG90aGVyKSB7XG4gICAgICAgIHJldHVybiBvdGhlciBpbnN0YW5jZW9mIEFycmF5Vk5vZGU7XG4gICAgfVxuICAgIGtleSgpIHtcbiAgICAgICAgcmV0dXJuIHRoaXMuaWQ7XG4gICAgfVxuICAgIGNoaWxkcmVuKCkge1xuICAgICAgICByZXR1cm4gdGhpcy5jaGlsZFZOb2RlcztcbiAgICB9XG4gICAgd3JhcCgpIHtcbiAgICAgICAgdGhpcy5jaGlsZFZOb2RlcyA9IHRoaXMuaXRlbXMubWFwKChzcGVjKSA9PiBjcmVhdGVWTm9kZShzcGVjLCB0aGlzKSk7XG4gICAgfVxuICAgIGF0dGFjaCgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxuICAgIHVwZGF0ZSgpIHtcbiAgICAgICAgdGhpcy53cmFwKCk7XG4gICAgfVxufVxuZnVuY3Rpb24gY3JlYXRlVk5vZGUoc3BlYywgcGFyZW50KSB7XG4gICAgaWYgKGlzTm9kZVNwZWMoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBFbGVtZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKGlzQ29tcG9uZW50U3BlYyhzcGVjKSkge1xuICAgICAgICBpZiAoc3BlYy50eXBlID09PSBBcnJheSkge1xuICAgICAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMuY2hpbGRyZW4sIHNwZWMucHJvcHMua2V5LCBwYXJlbnQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuZXcgQ29tcG9uZW50Vk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcGVjID09PSAnc3RyaW5nJykge1xuICAgICAgICByZXR1cm4gbmV3IFRleHRWTm9kZShzcGVjLCBwYXJlbnQpO1xuICAgIH1cbiAgICBpZiAoc3BlYyA9PSBudWxsKSB7XG4gICAgICAgIHJldHVybiBuZXcgTnVsbFZOb2RlKHBhcmVudCk7XG4gICAgfVxuICAgIGlmICh0eXBlb2Ygc3BlYyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICByZXR1cm4gbmV3IElubGluZUZ1bmN0aW9uVk5vZGUoc3BlYywgcGFyZW50KTtcbiAgICB9XG4gICAgaWYgKHNwZWMgaW5zdGFuY2VvZiBOb2RlKSB7XG4gICAgICAgIHJldHVybiBjcmVhdGVET01WTm9kZShzcGVjLCBbXSwgcGFyZW50LCB0cnVlKTtcbiAgICB9XG4gICAgaWYgKEFycmF5LmlzQXJyYXkoc3BlYykpIHtcbiAgICAgICAgcmV0dXJuIG5ldyBBcnJheVZOb2RlKHNwZWMsIG51bGwsIHBhcmVudCk7XG4gICAgfVxuICAgIHRocm93IG5ldyBFcnJvcignVW5hYmxlIHRvIGNyZWF0ZSB2aXJ0dWFsIG5vZGUgZm9yIHNwZWMnKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVkRPTShyb290Tm9kZSkge1xuICAgIGNvbnN0IGNvbnRleHRzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBodWJzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBwYXJlbnROb2RlcyA9IG5ldyBXZWFrTWFwKCk7XG4gICAgY29uc3QgcGFzc2luZ0xpbmtzID0gbmV3IFdlYWtNYXAoKTtcbiAgICBjb25zdCBsaW5rZWRQYXJlbnRzID0gbmV3IFdlYWtTZXQoKTtcbiAgICBjb25zdCBMRUFWRSA9IFN5bWJvbCgpO1xuICAgIGZ1bmN0aW9uIGV4ZWN1dGUkMSh2bm9kZSwgb2xkKSB7XG4gICAgICAgIGV4ZWN1dGUodm5vZGUsIG9sZCwgdmRvbSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGNyZWF0Vk5vZGVDb250ZXh0KHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb250ZXh0cy5zZXQodm5vZGUsIHtcbiAgICAgICAgICAgIHBhcmVudDogcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIGdldCBub2RlKCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxpbmtlZCA9IHBhc3NpbmdMaW5rc1xuICAgICAgICAgICAgICAgICAgICAuZ2V0KHZub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmluZCgobGluaykgPT4gbGluay5ub2RlICE9IG51bGwpO1xuICAgICAgICAgICAgICAgIHJldHVybiBsaW5rZWQgPyBsaW5rZWQubm9kZSA6IG51bGw7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgZ2V0IG5vZGVzKCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBwYXNzaW5nTGlua3NcbiAgICAgICAgICAgICAgICAgICAgLmdldCh2bm9kZSlcbiAgICAgICAgICAgICAgICAgICAgLm1hcCgobGluaykgPT4gbGluay5ub2RlKVxuICAgICAgICAgICAgICAgICAgICAuZmlsdGVyKChub2RlKSA9PiBub2RlKTtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBnZXQgc2libGluZygpIHtcbiAgICAgICAgICAgICAgICBpZiAocGFyZW50Tm9kZSA9PT0gcm9vdE5vZGUucGFyZW50RWxlbWVudCkge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Qubm9kZS5wcmV2aW91c1NpYmxpbmc7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IGh1YiA9IGh1YnMuZ2V0KHBhcmVudE5vZGUpO1xuICAgICAgICAgICAgICAgIGxldCBjdXJyZW50ID0gcGFzc2luZ0xpbmtzLmdldCh2bm9kZSkuZmlyc3Q7XG4gICAgICAgICAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gaHViLmxpbmtzLmJlZm9yZShjdXJyZW50KSkpIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGN1cnJlbnQubm9kZSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGN1cnJlbnQubm9kZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB2ZG9tLFxuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50Tm9kZSA9IHJvb3ROb2RlLnBhcmVudEVsZW1lbnQgfHwgZG9jdW1lbnQuY3JlYXRlRG9jdW1lbnRGcmFnbWVudCgpO1xuICAgICAgICBjb25zdCBub2RlID0gcm9vdE5vZGU7XG4gICAgICAgIGNvbnN0IGxpbmtzID0gbmV3IExpbmtlZExpc3Qoe1xuICAgICAgICAgICAgcGFyZW50Tm9kZSxcbiAgICAgICAgICAgIG5vZGUsXG4gICAgICAgIH0pO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCBsaW5rcy5jb3B5KCkpO1xuICAgICAgICBwYXJlbnROb2Rlcy5zZXQodm5vZGUsIHBhcmVudE5vZGUpO1xuICAgICAgICBodWJzLnNldChwYXJlbnROb2RlLCB7XG4gICAgICAgICAgICBub2RlOiBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbGlua3MsXG4gICAgICAgIH0pO1xuICAgIH1cbiAgICBmdW5jdGlvbiBjcmVhdGVWTm9kZUxpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudCA9IHZub2RlLnBhcmVudCgpO1xuICAgICAgICBjb25zdCBpc0JyYW5jaCA9IGxpbmtlZFBhcmVudHMuaGFzKHBhcmVudCk7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBpc0RPTVZOb2RlKHBhcmVudClcbiAgICAgICAgICAgID8gcGFyZW50Lm5vZGVcbiAgICAgICAgICAgIDogcGFyZW50Tm9kZXMuZ2V0KHBhcmVudCk7XG4gICAgICAgIHBhcmVudE5vZGVzLnNldCh2bm9kZSwgcGFyZW50Tm9kZSk7XG4gICAgICAgIGNvbnN0IHZub2RlTGlua3MgPSBuZXcgTGlua2VkTGlzdCgpO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgaWYgKGlzQnJhbmNoKSB7XG4gICAgICAgICAgICBjb25zdCBuZXdMaW5rID0ge1xuICAgICAgICAgICAgICAgIHBhcmVudE5vZGUsXG4gICAgICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgICBsZXQgY3VycmVudCA9IHZub2RlO1xuICAgICAgICAgICAgZG8ge1xuICAgICAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQoY3VycmVudCkucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICAgICAgICBjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKTtcbiAgICAgICAgICAgIH0gd2hpbGUgKGN1cnJlbnQgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpO1xuICAgICAgICAgICAgaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgIGxpbmtlZFBhcmVudHMuYWRkKHBhcmVudCk7XG4gICAgICAgICAgICBjb25zdCBsaW5rcyA9IGlzRE9NVk5vZGUocGFyZW50KVxuICAgICAgICAgICAgICAgID8gaHVicy5nZXQocGFyZW50Tm9kZSkubGlua3NcbiAgICAgICAgICAgICAgICA6IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KTtcbiAgICAgICAgICAgIGxpbmtzLmZvckVhY2goKGxpbmspID0+IHZub2RlTGlua3MucHVzaChsaW5rKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gY29ubmVjdERPTVZOb2RlKHZub2RlKSB7XG4gICAgICAgIGlmIChpc0RPTVZOb2RlKHZub2RlKSkge1xuICAgICAgICAgICAgY29uc3QgeyBub2RlIH0gPSB2bm9kZTtcbiAgICAgICAgICAgIGh1YnMuc2V0KG5vZGUsIHtcbiAgICAgICAgICAgICAgICBub2RlLFxuICAgICAgICAgICAgICAgIGxpbmtzOiBuZXcgTGlua2VkTGlzdCh7XG4gICAgICAgICAgICAgICAgICAgIHBhcmVudE5vZGU6IG5vZGUsXG4gICAgICAgICAgICAgICAgICAgIG5vZGU6IG51bGwsXG4gICAgICAgICAgICAgICAgfSksXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpLmZvckVhY2goKGxpbmspID0+IChsaW5rLm5vZGUgPSBub2RlKSk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgZnVuY3Rpb24gYWRkVk5vZGUodm5vZGUpIHtcbiAgICAgICAgY29uc3QgcGFyZW50ID0gdm5vZGUucGFyZW50KCk7XG4gICAgICAgIGlmIChwYXJlbnQgPT0gbnVsbCkge1xuICAgICAgICAgICAgY3JlYXRlUm9vdFZOb2RlTGlua3Modm5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgY3JlYXRlVk5vZGVMaW5rcyh2bm9kZSk7XG4gICAgICAgIH1cbiAgICAgICAgY29ubmVjdERPTVZOb2RlKHZub2RlKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBnZXRWTm9kZUNvbnRleHQodm5vZGUpIHtcbiAgICAgICAgcmV0dXJuIGNvbnRleHRzLmdldCh2bm9kZSk7XG4gICAgfVxuICAgIGZ1bmN0aW9uIGdldEFuY2VzdG9yc0xpbmtzKHZub2RlKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBwYXJlbnROb2Rlcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBodWIgPSBodWJzLmdldChwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3QgYWxsTGlua3MgPSBbXTtcbiAgICAgICAgbGV0IGN1cnJlbnQgPSB2bm9kZTtcbiAgICAgICAgd2hpbGUgKChjdXJyZW50ID0gY3VycmVudC5wYXJlbnQoKSkgJiYgIWlzRE9NVk5vZGUoY3VycmVudCkpIHtcbiAgICAgICAgICAgIGFsbExpbmtzLnB1c2gocGFzc2luZ0xpbmtzLmdldChjdXJyZW50KSk7XG4gICAgICAgIH1cbiAgICAgICAgYWxsTGlua3MucHVzaChodWIubGlua3MpO1xuICAgICAgICByZXR1cm4gYWxsTGlua3M7XG4gICAgfVxuICAgIGZ1bmN0aW9uIHJlcGxhY2VWTm9kZShvbGQsIHZub2RlKSB7XG4gICAgICAgIGlmICh2bm9kZS5wYXJlbnQoKSA9PSBudWxsKSB7XG4gICAgICAgICAgICBhZGRWTm9kZSh2bm9kZSk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qgb2xkQ29udGV4dCA9IGNvbnRleHRzLmdldChvbGQpO1xuICAgICAgICBjb25zdCB7IHBhcmVudDogcGFyZW50Tm9kZSB9ID0gb2xkQ29udGV4dDtcbiAgICAgICAgcGFyZW50Tm9kZXMuc2V0KHZub2RlLCBwYXJlbnROb2RlKTtcbiAgICAgICAgY29uc3Qgb2xkTGlua3MgPSBwYXNzaW5nTGlua3MuZ2V0KG9sZCk7XG4gICAgICAgIGNvbnN0IG5ld0xpbmsgPSB7XG4gICAgICAgICAgICBwYXJlbnROb2RlLFxuICAgICAgICAgICAgbm9kZTogbnVsbCxcbiAgICAgICAgfTtcbiAgICAgICAgZ2V0QW5jZXN0b3JzTGlua3Modm5vZGUpLmZvckVhY2goKGxpbmtzKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBuZXh0TGluayA9IGxpbmtzLmFmdGVyKG9sZExpbmtzLmxhc3QpO1xuICAgICAgICAgICAgb2xkTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuZGVsZXRlKGxpbmspKTtcbiAgICAgICAgICAgIGlmIChuZXh0TGluaykge1xuICAgICAgICAgICAgICAgIGxpbmtzLmluc2VydEJlZm9yZShuZXdMaW5rLCBuZXh0TGluayk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlbHNlIHtcbiAgICAgICAgICAgICAgICBsaW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IG5ldyBMaW5rZWRMaXN0KG5ld0xpbmspO1xuICAgICAgICBwYXNzaW5nTGlua3Muc2V0KHZub2RlLCB2bm9kZUxpbmtzKTtcbiAgICAgICAgY3JlYXRWTm9kZUNvbnRleHQodm5vZGUpO1xuICAgIH1cbiAgICBmdW5jdGlvbiBhZG9wdFZOb2RlKHZub2RlLCBwYXJlbnQpIHtcbiAgICAgICAgY29uc3Qgdm5vZGVMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQodm5vZGUpO1xuICAgICAgICBjb25zdCBwYXJlbnRMaW5rcyA9IHBhc3NpbmdMaW5rcy5nZXQocGFyZW50KS5jb3B5KCk7XG4gICAgICAgIHZub2RlLnBhcmVudChwYXJlbnQpO1xuICAgICAgICBnZXRBbmNlc3RvcnNMaW5rcyh2bm9kZSkuZm9yRWFjaCgobGlua3MpID0+IHtcbiAgICAgICAgICAgIHZub2RlTGlua3MuZm9yRWFjaCgobGluaykgPT4gbGlua3MuaW5zZXJ0QmVmb3JlKGxpbmssIHBhcmVudExpbmtzLmZpcnN0KSk7XG4gICAgICAgICAgICBwYXJlbnRMaW5rcy5mb3JFYWNoKChsaW5rKSA9PiBsaW5rcy5kZWxldGUobGluaykpO1xuICAgICAgICB9KTtcbiAgICB9XG4gICAgZnVuY3Rpb24gaXNET01Ob2RlQ2FwdHVyZWQobm9kZSkge1xuICAgICAgICByZXR1cm4gaHVicy5oYXMobm9kZSkgJiYgbm9kZSAhPT0gcm9vdE5vZGUucGFyZW50RWxlbWVudDtcbiAgICB9XG4gICAgY29uc3QgdmRvbSA9IHtcbiAgICAgICAgZXhlY3V0ZTogZXhlY3V0ZSQxLFxuICAgICAgICBhZGRWTm9kZSxcbiAgICAgICAgZ2V0Vk5vZGVDb250ZXh0LFxuICAgICAgICByZXBsYWNlVk5vZGUsXG4gICAgICAgIGFkb3B0Vk5vZGUsXG4gICAgICAgIGlzRE9NTm9kZUNhcHR1cmVkLFxuICAgICAgICBMRUFWRSxcbiAgICB9O1xuICAgIHJldHVybiB2ZG9tO1xufVxuXG5jb25zdCByb290cyA9IG5ldyBXZWFrTWFwKCk7XG5jb25zdCB2ZG9tcyA9IG5ldyBXZWFrTWFwKCk7XG5mdW5jdGlvbiByZWFsaXplKG5vZGUsIHZub2RlKSB7XG4gICAgY29uc3Qgb2xkID0gcm9vdHMuZ2V0KG5vZGUpIHx8IG51bGw7XG4gICAgcm9vdHMuc2V0KG5vZGUsIHZub2RlKTtcbiAgICBsZXQgdmRvbTtcbiAgICBpZiAodmRvbXMuaGFzKG5vZGUpKSB7XG4gICAgICAgIHZkb20gPSB2ZG9tcy5nZXQobm9kZSk7XG4gICAgfVxuICAgIGVsc2Uge1xuICAgICAgICB2ZG9tID0gY3JlYXRlVkRPTShub2RlKTtcbiAgICAgICAgdmRvbXMuc2V0KG5vZGUsIHZkb20pO1xuICAgIH1cbiAgICB2ZG9tLmV4ZWN1dGUodm5vZGUsIG9sZCk7XG4gICAgcmV0dXJuIHZkb20uZ2V0Vk5vZGVDb250ZXh0KHZub2RlKTtcbn1cbmZ1bmN0aW9uIHJlbmRlcihlbGVtZW50LCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVET01WTm9kZShlbGVtZW50LCBBcnJheS5pc0FycmF5KHNwZWMpID8gc3BlYyA6IFtzcGVjXSwgbnVsbCwgZmFsc2UpO1xuICAgIHJlYWxpemUoZWxlbWVudCwgdm5vZGUpO1xuICAgIHJldHVybiBlbGVtZW50O1xufVxuZnVuY3Rpb24gc3luYyhub2RlLCBzcGVjKSB7XG4gICAgY29uc3Qgdm5vZGUgPSBjcmVhdGVWTm9kZShzcGVjLCBudWxsKTtcbiAgICBjb25zdCBjb250ZXh0ID0gcmVhbGl6ZShub2RlLCB2bm9kZSk7XG4gICAgY29uc3QgeyBub2RlcyB9ID0gY29udGV4dDtcbiAgICBpZiAobm9kZXMubGVuZ3RoICE9PSAxIHx8IG5vZGVzWzBdICE9PSBub2RlKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcignU3BlYyBkb2VzIG5vdCBtYXRjaCB0aGUgbm9kZScpO1xuICAgIH1cbiAgICByZXR1cm4gbm9kZXNbMF07XG59XG5mdW5jdGlvbiB0ZWFyZG93bihub2RlKSB7XG4gICAgcm9vdHMuZGVsZXRlKG5vZGUpO1xuICAgIHZkb21zLmRlbGV0ZShub2RlKTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlQ29tcG9uZW50KGZuKSB7XG4gICAgY29uc3QgY29tcG9uZW50ID0gKHByb3BzLCAuLi5jaGlsZHJlbikgPT4ge1xuICAgICAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29tcG9uZW50Q29udGV4dCgpO1xuICAgICAgICByZXR1cm4gZm4oY29udGV4dCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xuICAgIHJldHVybiAocHJvcHMsIC4uLmNoaWxkcmVuKSA9PiB7XG4gICAgICAgIHJldHVybiBtKGNvbXBvbmVudCwgcHJvcHMsIC4uLmNoaWxkcmVuKTtcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemUoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSB7XG4gICAgY29uc3QgYXR0cnMgPSBpc09iamVjdChhdHRyc09yQ2hpbGQpICYmICFpc1NwZWMoYXR0cnNPckNoaWxkKSA/IGF0dHJzT3JDaGlsZCA6IG51bGw7XG4gICAgY29uc3QgY2hpbGRyZW4gPSBhdHRycyA9PSBudWxsXG4gICAgICAgID8gW2F0dHJzT3JDaGlsZF0uY29uY2F0KG90aGVyQ2hpbGRyZW4pXG4gICAgICAgIDogb3RoZXJDaGlsZHJlbjtcbiAgICByZXR1cm4geyBhdHRycywgY2hpbGRyZW4gfTtcbn1cbmZ1bmN0aW9uIGNyZWF0ZVRhZ0Z1bmN0aW9uKHRhZykge1xuICAgIHJldHVybiAoYXR0cnNPckNoaWxkLCAuLi5vdGhlckNoaWxkcmVuKSA9PiB7XG4gICAgICAgIGNvbnN0IHsgYXR0cnMsIGNoaWxkcmVuIH0gPSBub3JtYWxpemUoYXR0cnNPckNoaWxkLCBvdGhlckNoaWxkcmVuKTtcbiAgICAgICAgcmV0dXJuIG0odGFnLCBhdHRycywgY2hpbGRyZW4pO1xuICAgIH07XG59XG5jb25zdCB0YWdzID0gbmV3IFByb3h5KHt9LCB7XG4gICAgZ2V0OiAoXywgdGFnKSA9PiB7XG4gICAgICAgIHJldHVybiBjcmVhdGVUYWdGdW5jdGlvbih0YWcpO1xuICAgIH0sXG59KTtcblxuZnVuY3Rpb24gc3BlY0Zyb21Ob2RlKG5vZGUpIHtcbiAgICByZXR1cm4gd2Fsa05vZGUobm9kZSk7XG59XG5mdW5jdGlvbiB3YWxrTm9kZShub2RlKSB7XG4gICAgaWYgKG5vZGUgaW5zdGFuY2VvZiBUZXh0KSB7XG4gICAgICAgIHJldHVybiBub2RlLnRleHRDb250ZW50XG4gICAgICAgICAgICAudHJpbSgpXG4gICAgICAgICAgICAucmVwbGFjZUFsbCgvXFxyL2csICcnKVxuICAgICAgICAgICAgLnJlcGxhY2VBbGwoL1xccyo/XFxuXFxzKi9nLCAnXFxuJyk7XG4gICAgfVxuICAgIGlmICghKG5vZGUgaW5zdGFuY2VvZiBFbGVtZW50KSkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgdGFnID0gbm9kZS5uYW1lc3BhY2VVUkkgPT09IFhIVE1MX05TXG4gICAgICAgID8gbm9kZS50YWdOYW1lLnRvTG9jYWxlTG93ZXJDYXNlKClcbiAgICAgICAgOiBub2RlLnRhZ05hbWU7XG4gICAgY29uc3QgYXR0cnMgPSB7fTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG5vZGUuYXR0cmlidXRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBhdHRyID0gbm9kZS5hdHRyaWJ1dGVzW2ldO1xuICAgICAgICBhdHRyc1thdHRyLm5hbWVdID0gU3RyaW5nKGF0dHIudmFsdWUpO1xuICAgIH1cbiAgICBjb25zdCBjaGlsZHJlbiA9IEFycmF5LmZyb20obm9kZS5jaGlsZE5vZGVzKVxuICAgICAgICAubWFwKHdhbGtOb2RlKVxuICAgICAgICAuZmlsdGVyKChjKSA9PiBjID09PSBudWxsIHx8XG4gICAgICAgICh0eXBlb2YgYyA9PT0gJ3N0cmluZycgJiYgYyAhPT0gJycpIHx8XG4gICAgICAgIHR5cGVvZiBjID09PSAnb2JqZWN0Jyk7XG4gICAgcmV0dXJuIG0odGFnLCBhdHRycywgLi4uY2hpbGRyZW4pO1xufVxuXG5jb25zdCBwbHVnaW5zID0ge1xuICAgIGNyZWF0ZUVsZW1lbnQ6IGNyZWF0ZVBsdWdpbnNBUEkoUExVR0lOU19DUkVBVEVfRUxFTUVOVCksXG4gICAgc2V0QXR0cmlidXRlOiBjcmVhdGVQbHVnaW5zQVBJKFBMVUdJTlNfU0VUX0FUVFJJQlVURSksXG59O1xuXG5leHBvcnQgeyBjcmVhdGVDb21wb25lbnQgYXMgY29tcG9uZW50LCBnZXRDb21wb25lbnRDb250ZXh0IGFzIGdldENvbnRleHQsIHBsdWdpbnMsIHJlbmRlciwgc3BlY0Zyb21Ob2RlLCBzeW5jLCBjcmVhdGVUYWdGdW5jdGlvbiBhcyB0YWcsIHRhZ3MsIHRlYXJkb3duIH07XG4iLCJleHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9CRyB7XG4gICAgR0VUX0RBVEEgPSAndWktYmctZ2V0LWRhdGEnLFxuICAgIEdFVF9ERVZUT09MU19EQVRBID0gJ3VpLWJnLWdldC1kZXZ0b29scy1kYXRhJyxcbiAgICBTVUJTQ1JJQkVfVE9fQ0hBTkdFUyA9ICd1aS1iZy1zdWJzY3JpYmUtdG8tY2hhbmdlcycsXG4gICAgVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTID0gJ3VpLWJnLXVuc3Vic2NyaWJlLWZyb20tY2hhbmdlcycsXG4gICAgQ0hBTkdFX1NFVFRJTkdTID0gJ3VpLWJnLWNoYW5nZS1zZXR0aW5ncycsXG4gICAgU0VUX1RIRU1FID0gJ3VpLWJnLXNldC10aGVtZScsXG4gICAgVE9HR0xFX0FDVElWRV9UQUIgPSAndWktYmctdG9nZ2xlLWFjdGl2ZS10YWInLFxuICAgIE1BUktfTkVXU19BU19SRUFEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1yZWFkJyxcbiAgICBNQVJLX05FV1NfQVNfRElTUExBWUVEID0gJ3VpLWJnLW1hcmstbmV3cy1hcy1kaXNwbGF5ZWQnLFxuICAgIExPQURfQ09ORklHID0gJ3VpLWJnLWxvYWQtY29uZmlnJyxcbiAgICBBUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUyA9ICd1aS1iZy1hcHBseS1kZXYtZHluYW1pYy10aGVtZS1maXhlcycsXG4gICAgUkVTRVRfREVWX0RZTkFNSUNfVEhFTUVfRklYRVMgPSAndWktYmctcmVzZXQtZGV2LWR5bmFtaWMtdGhlbWUtZml4ZXMnLFxuICAgIEFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMgPSAndWktYmctYXBwbHktZGV2LWludmVyc2lvbi1maXhlcycsXG4gICAgUkVTRVRfREVWX0lOVkVSU0lPTl9GSVhFUyA9ICd1aS1iZy1yZXNldC1kZXYtaW52ZXJzaW9uLWZpeGVzJyxcbiAgICBBUFBMWV9ERVZfU1RBVElDX1RIRU1FUyA9ICd1aS1iZy1hcHBseS1kZXYtc3RhdGljLXRoZW1lcycsXG4gICAgUkVTRVRfREVWX1NUQVRJQ19USEVNRVMgPSAndWktYmctcmVzZXQtZGV2LXN0YXRpYy10aGVtZXMnLFxuICAgIFNUQVJUX0FDVElWQVRJT04gPSAndWktYmctc3RhcnQtYWN0aXZhdGlvbicsXG4gICAgUkVTRVRfQUNUSVZBVElPTiA9ICd1aS1iZy1yZXNldC1hY3RpdmF0aW9uJyxcbiAgICBDT0xPUl9TQ0hFTUVfQ0hBTkdFID0gJ3VpLWJnLWNvbG9yLXNjaGVtZS1jaGFuZ2UnLFxuICAgIEhJREVfSElHSExJR0hUUyA9ICd1aS1iZy1oaWRlLWhpZ2hsaWdodHMnXG59XG5cbmV4cG9ydCBlbnVtIE1lc3NhZ2VUeXBlQkd0b1VJIHtcbiAgICBDSEFOR0VTID0gJ2JnLXVpLWNoYW5nZXMnXG59XG5cbmV4cG9ydCBlbnVtIERlYnVnTWVzc2FnZVR5cGVCR3RvVUkge1xuICAgIENTU19VUERBVEUgPSAnZGVidWctYmctdWktY3NzLXVwZGF0ZScsXG4gICAgVVBEQVRFID0gJ2RlYnVnLWJnLXVpLXVwZGF0ZSdcbn1cblxuZXhwb3J0IGVudW0gTWVzc2FnZVR5cGVCR3RvQ1Mge1xuICAgIEFERF9DU1NfRklMVEVSID0gJ2JnLWNzLWFkZC1jc3MtZmlsdGVyJyxcbiAgICBBRERfRFlOQU1JQ19USEVNRSA9ICdiZy1jcy1hZGQtZHluYW1pYy10aGVtZScsXG4gICAgQUREX1NUQVRJQ19USEVNRSA9ICdiZy1jcy1hZGQtc3RhdGljLXRoZW1lJyxcbiAgICBBRERfU1ZHX0ZJTFRFUiA9ICdiZy1jcy1hZGQtc3ZnLWZpbHRlcicsXG4gICAgQ0xFQU5fVVAgPSAnYmctY3MtY2xlYW4tdXAnLFxuICAgIEZFVENIX1JFU1BPTlNFID0gJ2JnLWNzLWZldGNoLXJlc3BvbnNlJyxcbiAgICBVTlNVUFBPUlRFRF9TRU5ERVIgPSAnYmctY3MtdW5zdXBwb3J0ZWQtc2VuZGVyJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQkd0b0NTIHtcbiAgICBSRUxPQUQgPSAnZGVidWctYmctY3MtcmVsb2FkJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9CRyB7XG4gICAgQ09MT1JfU0NIRU1FX0NIQU5HRSA9ICdjcy1iZy1jb2xvci1zY2hlbWUtY2hhbmdlJyxcbiAgICBEQVJLX1RIRU1FX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtZGV0ZWN0ZWQnLFxuICAgIERBUktfVEhFTUVfTk9UX0RFVEVDVEVEID0gJ2NzLWJnLWRhcmstdGhlbWUtbm90LWRldGVjdGVkJyxcbiAgICBGRVRDSCA9ICdjcy1iZy1mZXRjaCcsXG4gICAgRE9DVU1FTlRfQ09OTkVDVCA9ICdjcy1iZy1kb2N1bWVudC1jb25uZWN0JyxcbiAgICBET0NVTUVOVF9GT1JHRVQgPSAnY3MtYmctZG9jdW1lbnQtZm9yZ2V0JyxcbiAgICBET0NVTUVOVF9GUkVFWkUgPSAnY3MtYmctZG9jdW1lbnQtZnJlZXplJyxcbiAgICBET0NVTUVOVF9SRVNVTUUgPSAnY3MtYmctZG9jdW1lbnQtcmVzdW1lJ1xufVxuXG5leHBvcnQgZW51bSBEZWJ1Z01lc3NhZ2VUeXBlQ1N0b0JHIHtcbiAgICBMT0cgPSAnZGVidWctY3MtYmctbG9nJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZUNTdG9VSSB7XG4gICAgRVhQT1JUX0NTU19SRVNQT05TRSA9ICdjcy11aS1leHBvcnQtY3NzLXJlc3BvbnNlJ1xufVxuXG5leHBvcnQgZW51bSBNZXNzYWdlVHlwZVVJdG9DUyB7XG4gICAgRVhQT1JUX0NTUyA9ICd1aS1jcy1leHBvcnQtY3NzJ1xufVxuIiwiZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WMl9fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuZGVjbGFyZSBjb25zdCBfX0ZJUkVGT1hfTVYyX186IGJvb2xlYW47XG5kZWNsYXJlIGNvbnN0IF9fVEhVTkRFUkJJUkRfXzogYm9vbGVhbjtcbmRlY2xhcmUgY29uc3QgX19URVNUX186IGJvb2xlYW47XG5cbmludGVyZmFjZSBVc2VyQWdlbnREYXRhIHtcbiAgICBicmFuZHM6IEFycmF5PHtcbiAgICAgICAgYnJhbmQ6IHN0cmluZztcbiAgICAgICAgdmVyc2lvbjogc3RyaW5nO1xuICAgIH0+O1xuICAgIG1vYmlsZTogYm9vbGVhbjtcbiAgICBwbGF0Zm9ybTogc3RyaW5nO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gICAgaW50ZXJmYWNlIE5hdmlnYXRvcklEIHtcbiAgICAgICAgdXNlckFnZW50RGF0YTogVXNlckFnZW50RGF0YTtcbiAgICB9XG59XG5cbmRlY2xhcmUgY29uc3QgX19QTFVTX186IGJvb2xlYW47XG5cbmNvbnN0IGlzTmF2aWdhdG9yRGVmaW5lZCA9IHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnO1xuY29uc3QgdXNlckFnZW50ID0gaXNOYXZpZ2F0b3JEZWZpbmVkID8gKG5hdmlnYXRvci51c2VyQWdlbnREYXRhICYmIEFycmF5LmlzQXJyYXkobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEuYnJhbmRzKSkgP1xuICAgIG5hdmlnYXRvci51c2VyQWdlbnREYXRhLmJyYW5kcy5tYXAoKGJyYW5kKSA9PiBgJHticmFuZC5icmFuZC50b0xvd2VyQ2FzZSgpfSAke2JyYW5kLnZlcnNpb259YCkuam9pbignICcpIDogbmF2aWdhdG9yLnVzZXJBZ2VudC50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSB1c2VyYWdlbnQnO1xuXG5jb25zdCBwbGF0Zm9ybSA9IGlzTmF2aWdhdG9yRGVmaW5lZCA/IChuYXZpZ2F0b3IudXNlckFnZW50RGF0YSAmJiB0eXBlb2YgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0gPT09ICdzdHJpbmcnKSA/XG4gICAgbmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0udG9Mb3dlckNhc2UoKSA6IG5hdmlnYXRvci5wbGF0Zm9ybS50b0xvd2VyQ2FzZSgpXG4gICAgOiAnc29tZSBwbGF0Zm9ybSc7XG5cbi8vIE5vdGU6IGlmIHlvdSBhcmUgdXNpbmcgdGhlc2UgY29uc3RhbnRzIGluIHRlc3RzLCBtYWtlIHN1cmUgdGhleSBhcmUgbm90IGNvbXBpbGVkIG91dCBieSBhZGRpbmcgX19URVNUX18gdG8gdGhlbVxuZXhwb3J0IGNvbnN0IGlzQ2hyb21pdW0gPSBfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18gfHwgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAodXNlckFnZW50LmluY2x1ZGVzKCdjaHJvbWUnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2Nocm9taXVtJykpKTtcbmV4cG9ydCBjb25zdCBpc0ZpcmVmb3ggPSBfX0ZJUkVGT1hfTVYyX18gfHwgX19USFVOREVSQklSRF9fIHx8ICgoX19URVNUX18gfHwgKCFfX0NIUk9NSVVNX01WMl9fICYmICFfX0NIUk9NSVVNX01WM19fKSkgJiYgKHVzZXJBZ2VudC5pbmNsdWRlcygnZmlyZWZveCcpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygndGh1bmRlcmJpcmQnKSB8fCB1c2VyQWdlbnQuaW5jbHVkZXMoJ2xpYnJld29sZicpKSk7XG5leHBvcnQgY29uc3QgaXNWaXZhbGRpID0gKF9fQ0hST01JVU1fTVYyX18gfHwgX19DSFJPTUlVTV9NVjNfXykgJiYgKCFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ3ZpdmFsZGknKSk7XG5leHBvcnQgY29uc3QgaXNZYUJyb3dzZXIgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIHVzZXJBZ2VudC5pbmNsdWRlcygneWFicm93c2VyJykpO1xuZXhwb3J0IGNvbnN0IGlzT3BlcmEgPSAoX19DSFJPTUlVTV9NVjJfXyB8fCBfX0NIUk9NSVVNX01WM19fKSAmJiAoIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmICh1c2VyQWdlbnQuaW5jbHVkZXMoJ29wcicpIHx8IHVzZXJBZ2VudC5pbmNsdWRlcygnb3BlcmEnKSkpO1xuZXhwb3J0IGNvbnN0IGlzRWRnZSA9IChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmICghX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdlZGcnKSk7XG5leHBvcnQgY29uc3QgaXNTYWZhcmkgPSAhX19DSFJPTUlVTV9NVjJfXyAmJiAhX19DSFJPTUlVTV9NVjNfXyAmJiAhX19GSVJFRk9YX01WMl9fICYmICFfX1RIVU5ERVJCSVJEX18gJiYgdXNlckFnZW50LmluY2x1ZGVzKCdzYWZhcmknKSAmJiAhaXNDaHJvbWl1bTtcbmV4cG9ydCBjb25zdCBpc1dpbmRvd3MgPSBwbGF0Zm9ybS5zdGFydHNXaXRoKCd3aW4nKTtcbmV4cG9ydCBjb25zdCBpc01hY09TID0gcGxhdGZvcm0uc3RhcnRzV2l0aCgnbWFjJyk7XG5leHBvcnQgY29uc3QgaXNNb2JpbGUgPSAoaXNOYXZpZ2F0b3JEZWZpbmVkICYmIG5hdmlnYXRvci51c2VyQWdlbnREYXRhKSA/IG5hdmlnYXRvci51c2VyQWdlbnREYXRhLm1vYmlsZSA6ICh1c2VyQWdlbnQuaW5jbHVkZXMoJ21vYmlsZScpIHx8IChfX1BMVVNfXyAmJiB1c2VyQWdlbnQuaW5jbHVkZXMoJ2VkZ2lvcycpKSk7XG5leHBvcnQgY29uc3QgaXNTaGFkb3dEb21TdXBwb3J0ZWQgPSB0eXBlb2YgU2hhZG93Um9vdCA9PT0gJ2Z1bmN0aW9uJztcbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkID0gX19DSFJPTUlVTV9NVjNfXyB8fCAoXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0ID09PSAnZnVuY3Rpb24nICYmXG4gICAgdHlwZW9mIE1lZGlhUXVlcnlMaXN0LnByb3RvdHlwZS5hZGRFdmVudExpc3RlbmVyID09PSAnZnVuY3Rpb24nXG4pO1xuZXhwb3J0IGNvbnN0IGlzTGF5ZXJSdWxlU3VwcG9ydGVkID0gdHlwZW9mIENTU0xheWVyQmxvY2tSdWxlID09PSAnZnVuY3Rpb24nO1xuLy8gUmV0dXJuIHRydWUgaWYgYnJvd3NlciBpcyBrbm93biB0byBoYXZlIGEgYnVnIHdpdGggTWVkaWEgUXVlcmllcywgc3BlY2lmaWNhbGx5IENocm9taXVtIG9uIExpbnV4IGFuZCBLaXdpIG9uIEFuZHJvaWRcbi8vIFdlIGFzc3VtZSB0aGF0IGlmIHdlIGFyZSBvbiBBbmRyb2lkLCB0aGVuIHdlIGFyZSBydW5uaW5nIGluIEtpd2kgc2luY2UgaXQgaXMgdGhlIG9ubHkgbW9iaWxlIGJyb3dzZXIgd2UgY2FuIGluc3RhbGwgRGFyayBSZWFkZXIgaW5cbmV4cG9ydCBjb25zdCBpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyQnVnZ3kgPSAhX19URVNUX18gJiYgIV9fRklSRUZPWF9NVjJfXyAmJiAhX19USFVOREVSQklSRF9fICYmIChfX0NIUk9NSVVNX01WMl9fIHx8IF9fQ0hST01JVU1fTVYzX18pICYmIChcbiAgICAoKGlzTmF2aWdhdG9yRGVmaW5lZCAmJiBuYXZpZ2F0b3IudXNlckFnZW50RGF0YSkgJiYgWydMaW51eCcsICdBbmRyb2lkJ10uaW5jbHVkZXMobmF2aWdhdG9yLnVzZXJBZ2VudERhdGEucGxhdGZvcm0pKVxuICAgIHx8IHBsYXRmb3JtLnN0YXJ0c1dpdGgoJ2xpbnV4JykpO1xuLy8gTm90ZTogbWFrZSBzdXJlIHRoYXQgdGhpcyB2YWx1ZSBtYXRjaGVzIG1hbmlmZXN0Lmpzb24ga2V5c1xuZXhwb3J0IGNvbnN0IGlzTm9uUGVyc2lzdGVudCA9ICFfX0ZJUkVGT1hfTVYyX18gJiYgIV9fVEhVTkRFUkJJUkRfXyAmJiAoX19DSFJPTUlVTV9NVjNfXyB8fCBpc1NhZmFyaSk7XG5cbmV4cG9ydCBjb25zdCBjaHJvbWl1bVZlcnNpb24gPSAoKCkgPT4ge1xuICAgIGNvbnN0IG0gPSB1c2VyQWdlbnQubWF0Y2goL2Nocm9tKD86ZXxpdW0pKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBmaXJlZm94VmVyc2lvbiA9ICgoKSA9PiB7XG4gICAgY29uc3QgbSA9IHVzZXJBZ2VudC5tYXRjaCgvKD86ZmlyZWZveHxsaWJyZXdvbGYpKD86XFwvfCApKFteIF0rKS8pO1xuICAgIGlmIChtICYmIG1bMV0pIHtcbiAgICAgICAgcmV0dXJuIG1bMV07XG4gICAgfVxuICAgIHJldHVybiAnJztcbn0pKCk7XG5cbmV4cG9ydCBjb25zdCBpc0RlZmluZWRTZWxlY3RvclN1cHBvcnRlZCA9ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignOmRlZmluZWQnKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG59KSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFyZUNocm9tZVZlcnNpb25zKCRhOiBzdHJpbmcsICRiOiBzdHJpbmcpOiAtMSB8IDAgfCAxIHtcbiAgICBjb25zdCBhID0gJGEuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBjb25zdCBiID0gJGIuc3BsaXQoJy4nKS5tYXAoKHgpID0+IHBhcnNlSW50KHgpKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHtcbiAgICAgICAgICAgIHJldHVybiBhW2ldIDwgYltpXSA/IC0xIDogMTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gMDtcbn1cblxuZXhwb3J0IGNvbnN0IGlzWE1MSHR0cFJlcXVlc3RTdXBwb3J0ZWQgPSB0eXBlb2YgWE1MSHR0cFJlcXVlc3QgPT09ICdmdW5jdGlvbic7XG5cbmV4cG9ydCBjb25zdCBpc0ZldGNoU3VwcG9ydGVkID0gdHlwZW9mIGZldGNoID09PSAnZnVuY3Rpb24nO1xuXG5leHBvcnQgY29uc3QgaXNDU1NDb2xvclNjaGVtZVByb3BTdXBwb3J0ZWQgPSBfX0NIUk9NSVVNX01WM19fIHx8ICgoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5zdHlsZSAhPT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodHlwZW9mIGVsLnN0eWxlLmNvbG9yU2NoZW1lID09PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBUT0RPOiByZW1vdmUgdGhlIGZvbGxvd2luZyBjb2RlIGFmdGVyIGVuZm9yY2luZyBzdHJvbmcgQ1NQIGluIGFsbCBidWlsZHNcbiAgICAgICAgLy8gVGhpcyBmZWF0dXJlIGRldGVjdGlvbiBtZXRob2QgcmVxdWlyZXMgd2VhayBvciBtaXNzaW5nIENTUCBpbiBtYW5pZmVzdC5qc29uXG4gICAgICAgIGVsLnNldEF0dHJpYnV0ZSgnc3R5bGUnLCAnY29sb3Itc2NoZW1lOiBkYXJrJyk7XG4gICAgICAgIHJldHVybiBlbC5zdHlsZS5jb2xvclNjaGVtZSA9PT0gJ2RhcmsnO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbn0pKCk7XG4iLCJpbXBvcnQgdHlwZSB7RXh0ZW5zaW9uRGF0YSwgRXh0ZW5zaW9uQWN0aW9ucywgVGhlbWUsIFVzZXJTZXR0aW5ncywgRGV2VG9vbHNEYXRhLCBNZXNzYWdlVUl0b0JHLCBNZXNzYWdlQkd0b1VJfSBmcm9tICcuLi8uLi9kZWZpbml0aW9ucyc7XG5pbXBvcnQge01lc3NhZ2VUeXBlQkd0b1VJLCBNZXNzYWdlVHlwZVVJdG9CR30gZnJvbSAnLi4vLi4vdXRpbHMvbWVzc2FnZSc7XG5pbXBvcnQge2lzRmlyZWZveH0gZnJvbSAnLi4vLi4vdXRpbHMvcGxhdGZvcm0nO1xuXG5kZWNsYXJlIGNvbnN0IGJyb3dzZXI6IHtcbiAgICBjb21tYW5kczoge1xuICAgICAgICB1cGRhdGUoe25hbWUsIHNob3J0Y3V0fTogY2hyb21lLmNvbW1hbmRzLkNvbW1hbmQpOiBQcm9taXNlPHZvaWQ+O1xuICAgICAgICBnZXRBbGwoKTogUHJvbWlzZTxjaHJvbWUuY29tbWFuZHMuQ29tbWFuZFtdPjtcbiAgICB9O1xufTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ29ubmVjdG9yIGltcGxlbWVudHMgRXh0ZW5zaW9uQWN0aW9ucyB7XG4gICAgcHJpdmF0ZSBjaGFuZ2VTdWJzY3JpYmVyczogU2V0PChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkPjtcblxuICAgIGNvbnN0cnVjdG9yKCkge1xuICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzID0gbmV3IFNldCgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgc2VuZFJlcXVlc3Q8VD4odHlwZTogTWVzc2FnZVR5cGVVSXRvQkcsIGRhdGE/OiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgICAgICAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlLCBkYXRhfSwgKHtkYXRhLCBlcnJvcn06IE1lc3NhZ2VVSXRvQkcpID0+IHtcbiAgICAgICAgICAgICAgICBpZiAoZXJyb3IpIHtcbiAgICAgICAgICAgICAgICAgICAgcmVqZWN0KGVycm9yKTtcbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICByZXNvbHZlKGRhdGEpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9KTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxUPih0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRywgZGF0YT86IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICAgICAgICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgZGF0YVBvcnQgPSBjaHJvbWUucnVudGltZS5jb25uZWN0KHtuYW1lOiB0eXBlfSk7XG4gICAgICAgICAgICBkYXRhUG9ydC5vbkRpc2Nvbm5lY3QuYWRkTGlzdGVuZXIoKCkgPT4gcmVqZWN0KCkpO1xuICAgICAgICAgICAgZGF0YVBvcnQub25NZXNzYWdlLmFkZExpc3RlbmVyKCh7ZGF0YSwgZXJyb3J9KSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKGVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIHJlamVjdChlcnJvcik7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZShkYXRhKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGF0YVBvcnQuZGlzY29ubmVjdCgpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBkYXRhICYmIGRhdGFQb3J0LnBvc3RNZXNzYWdlKHtkYXRhfSk7XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERhdGEoKTogUHJvbWlzZTxFeHRlbnNpb25EYXRhPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTxFeHRlbnNpb25EYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RXh0ZW5zaW9uRGF0YT4oTWVzc2FnZVR5cGVVSXRvQkcuR0VUX0RBVEEpO1xuICAgIH1cblxuICAgIGFzeW5jIGdldERldlRvb2xzRGF0YSgpOiBQcm9taXNlPERldlRvb2xzRGF0YT4ge1xuICAgICAgICBpZiAoaXNGaXJlZm94KSB7XG4gICAgICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5maXJlZm94U2VuZFJlcXVlc3RXaXRoUmVzcG9uc2U8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8RGV2VG9vbHNEYXRhPihNZXNzYWdlVHlwZVVJdG9CRy5HRVRfREVWVE9PTFNfREFUQSk7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBvbkNoYW5nZXNSZWNlaXZlZCA9ICh7dHlwZSwgZGF0YX06IE1lc3NhZ2VCR3RvVUkpID0+IHtcbiAgICAgICAgaWYgKHR5cGUgPT09IE1lc3NhZ2VUeXBlQkd0b1VJLkNIQU5HRVMpIHtcbiAgICAgICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuZm9yRWFjaCgoY2FsbGJhY2spID0+IGNhbGxiYWNrKGRhdGEpKTtcbiAgICAgICAgfVxuICAgIH07XG5cbiAgICBzdWJzY3JpYmVUb0NoYW5nZXMoY2FsbGJhY2s6IChkYXRhOiBFeHRlbnNpb25EYXRhKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgICAgIHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuYWRkKGNhbGxiYWNrKTtcbiAgICAgICAgaWYgKHRoaXMuY2hhbmdlU3Vic2NyaWJlcnMuc2l6ZSA9PT0gMSkge1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKHRoaXMub25DaGFuZ2VzUmVjZWl2ZWQpO1xuICAgICAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNVQlNDUklCRV9UT19DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICAvKipcbiAgICAgKlxuICAgICAqIEBwYXJhbSBjb21tYW5kIFRoZSBjb21tYW5kIHRvIGJlIHVwZGF0ZWRcbiAgICAgKiBAcGFyYW0gc2hvcnRjdXQgVGhlIG5ldyBzaG9ydGN1dCBwYXR0ZXJuIGFmdGVyIHRoZSBvcGVyYXRpb24gY29tcGxldGVzXG4gICAgICovXG4gICAgYXN5bmMgc2V0U2hvcnRjdXQoY29tbWFuZDogc3RyaW5nLCBzaG9ydGN1dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3ggJiYgdHlwZW9mIGJyb3dzZXIgIT09ICd1bmRlZmluZWQnICYmIGJyb3dzZXIuY29tbWFuZHMgJiYgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUgJiYgYnJvd3Nlci5jb21tYW5kcy5nZXRBbGwpIHtcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgYXdhaXQgYnJvd3Nlci5jb21tYW5kcy51cGRhdGUoe25hbWU6IGNvbW1hbmQsIHNob3J0Y3V0fSk7XG4gICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICAvLyBJZ25vcmUgdGhpcyBlcnJvclxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gUXVlcnkgdGhlIHJlYWwgc2hvcnRjdXQgdG8gZ2V0IHRoZSBleGFjdCB2YWx1ZSBkaXNwbGF5ZWQgYnkgRmlyZWZveCBvbiBhYm91dDphZGRvbnNcbiAgICAgICAgICAgIC8vIG9yIGluIGNhc2UgdXNlciBoYXMgbm9uLXN0YW5kYXJkIGtleWJvYXJkIGxheW91dFxuICAgICAgICAgICAgY29uc3QgY29tbWFuZHMgPSBhd2FpdCBicm93c2VyLmNvbW1hbmRzLmdldEFsbCgpO1xuICAgICAgICAgICAgY29uc3QgY21kID0gY29tbWFuZHMuZmluZCgoY21kKSA9PiBjbWQubmFtZSA9PT0gY29tbWFuZCk7XG4gICAgICAgICAgICByZXR1cm4gY21kICYmIGNtZC5zaG9ydGN1dCB8fCBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNoYW5nZVNldHRpbmdzKHNldHRpbmdzOiBQYXJ0aWFsPFVzZXJTZXR0aW5ncz4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkNIQU5HRV9TRVRUSU5HUywgZGF0YTogc2V0dGluZ3N9KTtcbiAgICB9XG5cbiAgICBzZXRUaGVtZSh0aGVtZTogUGFydGlhbDxUaGVtZT4pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNFVF9USEVNRSwgZGF0YTogdGhlbWV9KTtcbiAgICB9XG5cbiAgICB0b2dnbGVBY3RpdmVUYWIoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5UT0dHTEVfQUNUSVZFX1RBQiwgZGF0YToge319KTtcbiAgICB9XG5cbiAgICBtYXJrTmV3c0FzUmVhZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfUkVBRCwgZGF0YTogaWRzfSk7XG4gICAgfVxuXG4gICAgbWFya05ld3NBc0Rpc3BsYXllZChpZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5NQVJLX05FV1NfQVNfRElTUExBWUVELCBkYXRhOiBpZHN9KTtcbiAgICB9XG5cbiAgICBsb2FkQ29uZmlnKG9wdGlvbnM6IHtsb2NhbDogYm9vbGVhbn0pOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLkxPQURfQ09ORklHLCBkYXRhOiBvcHRpb25zfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZEeW5hbWljVGhlbWVGaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTLCB0ZXh0KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gYXdhaXQgdGhpcy5zZW5kUmVxdWVzdDx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfRFlOQU1JQ19USEVNRV9GSVhFUywgdGV4dCk7XG4gICAgfVxuXG4gICAgcmVzZXREZXZEeW5hbWljVGhlbWVGaXhlcygpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0RFVl9EWU5BTUlDX1RIRU1FX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZJbnZlcnNpb25GaXhlcyh0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAgICAgaWYgKGlzRmlyZWZveCkge1xuICAgICAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuZmlyZWZveFNlbmRSZXF1ZXN0V2l0aFJlc3BvbnNlPHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBhd2FpdCB0aGlzLnNlbmRSZXF1ZXN0PHZvaWQ+KE1lc3NhZ2VUeXBlVUl0b0JHLkFQUExZX0RFVl9JTlZFUlNJT05fRklYRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2SW52ZXJzaW9uRml4ZXMoKTogdm9pZCB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5SRVNFVF9ERVZfSU5WRVJTSU9OX0ZJWEVTfSk7XG4gICAgfVxuXG4gICAgYXN5bmMgYXBwbHlEZXZTdGF0aWNUaGVtZXModGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmIChpc0ZpcmVmb3gpIHtcbiAgICAgICAgICAgIHJldHVybiBhd2FpdCB0aGlzLmZpcmVmb3hTZW5kUmVxdWVzdFdpdGhSZXNwb25zZTx2b2lkPihNZXNzYWdlVHlwZVVJdG9CRy5BUFBMWV9ERVZfU1RBVElDX1RIRU1FUywgdGV4dCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGF3YWl0IHRoaXMuc2VuZFJlcXVlc3Q8dm9pZD4oTWVzc2FnZVR5cGVVSXRvQkcuQVBQTFlfREVWX1NUQVRJQ19USEVNRVMsIHRleHQpO1xuICAgIH1cblxuICAgIHJlc2V0RGV2U3RhdGljVGhlbWVzKCk6IHZvaWQge1xuICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuUkVTRVRfREVWX1NUQVRJQ19USEVNRVN9KTtcbiAgICB9XG5cbiAgICBzdGFydEFjdGl2YXRpb24oZW1haWw6IHN0cmluZywga2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlNUQVJUX0FDVElWQVRJT04sIGRhdGE6IHtlbWFpbCwga2V5fX0pO1xuICAgIH1cblxuICAgIHJlc2V0QWN0aXZhdGlvbigpOiB2b2lkIHtcbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2U8TWVzc2FnZVVJdG9CRz4oe3R5cGU6IE1lc3NhZ2VUeXBlVUl0b0JHLlJFU0VUX0FDVElWQVRJT059KTtcbiAgICB9XG5cbiAgICBhc3luYyBoaWRlSGlnaGxpZ2h0cyhpZHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGNocm9tZS5ydW50aW1lLnNlbmRNZXNzYWdlPE1lc3NhZ2VVSXRvQkc+KHt0eXBlOiBNZXNzYWdlVHlwZVVJdG9CRy5ISURFX0hJR0hMSUdIVFMsIGRhdGE6IGlkc30pO1xuICAgIH1cblxuICAgIGRpc2Nvbm5lY3QoKTogdm9pZCB7XG4gICAgICAgIGlmICh0aGlzLmNoYW5nZVN1YnNjcmliZXJzLnNpemUgPiAwKSB7XG4gICAgICAgICAgICB0aGlzLmNoYW5nZVN1YnNjcmliZXJzLmNsZWFyKCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5vbk1lc3NhZ2UucmVtb3ZlTGlzdGVuZXIodGhpcy5vbkNoYW5nZXNSZWNlaXZlZCk7XG4gICAgICAgICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZTxNZXNzYWdlVUl0b0JHPih7dHlwZTogTWVzc2FnZVR5cGVVSXRvQkcuVU5TVUJTQ1JJQkVfRlJPTV9DSEFOR0VTfSk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJleHBvcnQgZnVuY3Rpb24gY2FjaGVkRmFjdG9yeTxLLCBWPihmYWN0b3J5OiAoa2V5OiBLKSA9PiBWLCBzaXplOiBudW1iZXIpOiAoa2V5OiBLKSA9PiBWIHtcbiAgICBjb25zdCBjYWNoZSA9IG5ldyBNYXA8SywgVj4oKTtcblxuICAgIHJldHVybiAoa2V5OiBLKSA9PiB7XG4gICAgICAgIGlmIChjYWNoZS5oYXMoa2V5KSkge1xuICAgICAgICAgICAgcmV0dXJuIGNhY2hlLmdldChrZXkpITtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCB2YWx1ZSA9IGZhY3Rvcnkoa2V5KTtcbiAgICAgICAgY2FjaGUuc2V0KGtleSwgdmFsdWUpO1xuICAgICAgICBpZiAoY2FjaGUuc2l6ZSA+IHNpemUpIHtcbiAgICAgICAgICAgIGNvbnN0IGZpcnN0ID0gY2FjaGUua2V5cygpLm5leHQoKS52YWx1ZTtcbiAgICAgICAgICAgIGNhY2hlLmRlbGV0ZShmaXJzdCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHZhbHVlO1xuICAgIH07XG59XG4iLCJpbXBvcnQgdHlwZSB7VXNlclNldHRpbmdzLCBUYWJJbmZvfSBmcm9tICcuLi9kZWZpbml0aW9ucyc7XG5cbmltcG9ydCB7Y2FjaGVkRmFjdG9yeX0gZnJvbSAnLi9jYWNoZSc7XG5cbmRlY2xhcmUgY29uc3QgX19USFVOREVSQklSRF9fOiBib29sZWFuO1xuXG5sZXQgYW5jaG9yOiBIVE1MQW5jaG9yRWxlbWVudDtcblxuZXhwb3J0IGNvbnN0IHBhcnNlZFVSTENhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFVSTD4oKTtcblxuZnVuY3Rpb24gZml4QmFzZVVSTCgkdXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGlmICghYW5jaG9yKSB7XG4gICAgICAgIGFuY2hvciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcbiAgICB9XG4gICAgYW5jaG9yLmhyZWYgPSAkdXJsO1xuICAgIHJldHVybiBhbmNob3IuaHJlZjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlVVJMKCR1cmw6IHN0cmluZywgJGJhc2U6IHN0cmluZyB8IG51bGwgPSBudWxsKTogVVJMIHtcbiAgICBjb25zdCBrZXkgPSBgJHskdXJsfSR7JGJhc2UgPyBgOyR7JGJhc2V9YCA6ICcnfWA7XG4gICAgaWYgKHBhcnNlZFVSTENhY2hlLmhhcyhrZXkpKSB7XG4gICAgICAgIHJldHVybiBwYXJzZWRVUkxDYWNoZS5nZXQoa2V5KSE7XG4gICAgfVxuICAgIGlmICgkYmFzZSkge1xuICAgICAgICBjb25zdCBwYXJzZWRVUkwgPSBuZXcgVVJMKCR1cmwsIGZpeEJhc2VVUkwoJGJhc2UpKTtcbiAgICAgICAgcGFyc2VkVVJMQ2FjaGUuc2V0KGtleSwgcGFyc2VkVVJMKTtcbiAgICAgICAgcmV0dXJuIHBhcnNlZFVSTDtcbiAgICB9XG4gICAgY29uc3QgcGFyc2VkVVJMID0gbmV3IFVSTChmaXhCYXNlVVJMKCR1cmwpKTtcbiAgICBwYXJzZWRVUkxDYWNoZS5zZXQoJHVybCwgcGFyc2VkVVJMKTtcbiAgICByZXR1cm4gcGFyc2VkVVJMO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QWJzb2x1dGVVUkwoJGJhc2U6IHN0cmluZywgJHJlbGF0aXZlOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGlmICgkcmVsYXRpdmUubWF0Y2goL15kYXRhXFxcXD9cXDovKSkge1xuICAgICAgICByZXR1cm4gJHJlbGF0aXZlO1xuICAgIH1cbiAgICAvLyBDaGVjayBpZiByZWxhdGl2ZSBzdGFydHMgd2l0aCBgLy9ob3N0bmFtZS4uLmAuXG4gICAgLy8gV2UgaGF2ZSB0byBhZGQgYSBwcm90b2NvbCB0byBtYWtlIGl0IGFic29sdXRlLlxuICAgIGlmICgvXlxcL1xcLy8udGVzdCgkcmVsYXRpdmUpKSB7XG4gICAgICAgIHJldHVybiBgJHtsb2NhdGlvbi5wcm90b2NvbH0keyRyZWxhdGl2ZX1gO1xuICAgIH1cbiAgICBjb25zdCBiID0gcGFyc2VVUkwoJGJhc2UpO1xuICAgIGNvbnN0IGEgPSBwYXJzZVVSTCgkcmVsYXRpdmUsIGIuaHJlZik7XG4gICAgcmV0dXJuIGEuaHJlZjtcbn1cblxuLy8gQ2hlY2sgaWYgYW55IHJlbGF0aXZlIFVSTCBpcyBvbiB0aGUgd2luZG93LmxvY2F0aW9uO1xuLy8gU28gdGhhdCBodHRwczovL2R1Y2suY29tL2V4dC5jc3Mgd291bGQgcmV0dXJuIHRydWUgb24gaHR0cHM6Ly9kdWNrLmNvbS9cbi8vIEJ1dCBodHRwczovL2R1Y2suY29tL3N0eWxlcy9leHQuY3NzIHdvdWxkIHJldHVybiBmYWxzZSBvbiBodHRwczovL2R1Y2suY29tL1xuLy8gVmlzYSB2ZXJzYSBodHRwczovL2R1Y2suY29tL2V4dC5jc3Mgc2hvdWxkIHJldHVybiBmYXNsZSBvbiBodHRwczovL2R1Y2suY29tL3NlYXJjaC9cbi8vIFdlJ3JlIGNoZWNraW5nIGlmIGFueSByZWxhdGl2ZSB2YWx1ZSB3aXRoaW4gZXh0LmNzcyBjb3VsZCBwb3RlbnRpYWxseSBub3QgYmUgb24gdGhlIHNhbWUgcGF0aC5cbmV4cG9ydCBmdW5jdGlvbiBpc1JlbGF0aXZlSHJlZk9uQWJzb2x1dGVQYXRoKGhyZWY6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmIChocmVmLnN0YXJ0c1dpdGgoJ2RhdGE6JykpIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIGNvbnN0IHVybCA9IHBhcnNlVVJMKGhyZWYpO1xuXG4gICAgaWYgKHVybC5wcm90b2NvbCAhPT0gbG9jYXRpb24ucHJvdG9jb2wpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAodXJsLmhvc3RuYW1lICE9PSBsb2NhdGlvbi5ob3N0bmFtZSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmICh1cmwucG9ydCAhPT0gbG9jYXRpb24ucG9ydCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIC8vIE5vdyBjaGVjayBpZiB0aGUgcGF0aCBpcyBvbiB0aGUgc2FtZSBwYXRoIGFzIHRoZSBiYXNlXG4gICAgLy8gV2UgZG8gdGhpcyBieSBnZXR0aW5nIHRoZSBwYXRobmFtZSB1cCB1bnRpbCB0aGUgbGFzdCBzbGFzaC5cbiAgICByZXR1cm4gdXJsLnBhdGhuYW1lID09PSBsb2NhdGlvbi5wYXRobmFtZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFVSTEhvc3RPclByb3RvY29sKCR1cmw6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgY29uc3QgdXJsID0gbmV3IFVSTCgkdXJsKTtcbiAgICBpZiAodXJsLmhvc3QpIHtcbiAgICAgICAgcmV0dXJuIHVybC5ob3N0O1xuICAgIH0gZWxzZSBpZiAodXJsLnByb3RvY29sID09PSAnZmlsZTonKSB7XG4gICAgICAgIHJldHVybiB1cmwucGF0aG5hbWU7XG4gICAgfVxuICAgIHJldHVybiB1cmwucHJvdG9jb2w7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYXJlVVJMUGF0dGVybnMoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICAgIHJldHVybiBhLmxvY2FsZUNvbXBhcmUoYik7XG59XG5cbi8qKlxuICogRGV0ZXJtaW5lcyB3aGV0aGVyIFVSTCBoYXMgYSBtYXRjaCBpbiBVUkwgdGVtcGxhdGUgbGlzdC5cbiAqIEBwYXJhbSB1cmwgU2l0ZSBVUkwuXG4gKiBAcGFyYW1saXN0IExpc3QgdG8gc2VhcmNoIGludG8uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1VSTEluTGlzdCh1cmw6IHN0cmluZywgbGlzdDogc3RyaW5nW10pOiBib29sZWFuIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxpc3QubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgaWYgKGlzVVJMTWF0Y2hlZCh1cmwsIGxpc3RbaV0pKSB7XG4gICAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKlxuICogRGV0ZXJtaW5lcyB3aGV0aGVyIFVSTCBtYXRjaGVzIHRoZSB0ZW1wbGF0ZS5cbiAqIEBwYXJhbSB1cmwgVVJMLlxuICogQHBhcmFtIHVybFRlbXBsYXRlIFVSTCB0ZW1wbGF0ZSAoXCJnb29nbGUuKlwiLCBcInlvdXR1YmUuY29tXCIgZXRjKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzVVJMTWF0Y2hlZCh1cmw6IHN0cmluZywgdXJsVGVtcGxhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmIChpc1JlZ0V4cCh1cmxUZW1wbGF0ZSkpIHtcbiAgICAgICAgY29uc3QgcmVnZXhwID0gY3JlYXRlUmVnRXhwKHVybFRlbXBsYXRlKTtcbiAgICAgICAgcmV0dXJuIHJlZ2V4cCA/IHJlZ2V4cC50ZXN0KHVybCkgOiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoVVJMUGF0dGVybih1cmwsIHVybFRlbXBsYXRlKTtcbn1cblxuY29uc3QgVVJMX0NBQ0hFX1NJWkUgPSAzMjtcbmNvbnN0IHByZXBhcmVVUkwgPSBjYWNoZWRGYWN0b3J5KCh1cmw6IHN0cmluZykgPT4ge1xuICAgIGxldCBwYXJzZWQ6IFVSTDtcbiAgICB0cnkge1xuICAgICAgICBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBjb25zdCB7aG9zdG5hbWUsIHBhdGhuYW1lLCBwcm90b2NvbCwgcG9ydH0gPSBwYXJzZWQ7XG4gICAgY29uc3QgaG9zdFBhcnRzID0gaG9zdG5hbWUuc3BsaXQoJy4nKS5yZXZlcnNlKCk7XG4gICAgY29uc3QgcGF0aFBhcnRzID0gcGF0aG5hbWUuc3BsaXQoJy8nKS5zbGljZSgxKTtcbiAgICBpZiAoIXBhdGhQYXJ0c1twYXRoUGFydHMubGVuZ3RoIC0gMV0pIHtcbiAgICAgICAgcGF0aFBhcnRzLnNwbGljZShwYXRoUGFydHMubGVuZ3RoIC0gMSwgMSk7XG4gICAgfVxuICAgIHJldHVybiB7XG4gICAgICAgIGhvc3RQYXJ0cyxcbiAgICAgICAgcGF0aFBhcnRzLFxuICAgICAgICBwb3J0LFxuICAgICAgICBwcm90b2NvbCxcbiAgICB9O1xufSwgVVJMX0NBQ0hFX1NJWkUpO1xuXG5jb25zdCBVUkxfTUFUQ0hfQ0FDSEVfU0laRSA9IDMyICogMTAyNDtcbmNvbnN0IHByZXBhcmVQYXR0ZXJuID0gY2FjaGVkRmFjdG9yeSgocGF0dGVybjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKCFwYXR0ZXJuKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IGV4YWN0U3RhcnQgPSBwYXR0ZXJuLnN0YXJ0c1dpdGgoJ14nKTtcbiAgICBjb25zdCBleGFjdEVuZCA9IHBhdHRlcm4uZW5kc1dpdGgoJyQnKTtcbiAgICBpZiAoZXhhY3RTdGFydCkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMSk7XG4gICAgfVxuICAgIGlmIChleGFjdEVuZCkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMCwgcGF0dGVybi5sZW5ndGggLSAxKTtcbiAgICB9XG5cbiAgICBsZXQgcHJvdG9jb2wgPSAnJztcbiAgICBjb25zdCBwcm90b2NvbEluZGV4ID0gcGF0dGVybi5pbmRleE9mKCc6Ly8nKTtcbiAgICBpZiAocHJvdG9jb2xJbmRleCA+IDApIHtcbiAgICAgICAgcHJvdG9jb2wgPSBwYXR0ZXJuLnN1YnN0cmluZygwLCBwcm90b2NvbEluZGV4ICsgMSk7XG4gICAgICAgIHBhdHRlcm4gPSBwYXR0ZXJuLnN1YnN0cmluZyhwcm90b2NvbEluZGV4ICsgMyk7XG4gICAgfVxuXG4gICAgY29uc3Qgc2xhc2hJbmRleCA9IHBhdHRlcm4uaW5kZXhPZignLycpO1xuICAgIGNvbnN0IGhvc3QgPSBzbGFzaEluZGV4IDwgMCA/IHBhdHRlcm4gOiBwYXR0ZXJuLnN1YnN0cmluZygwLCBzbGFzaEluZGV4KTtcblxuICAgIGxldCBob3N0TmFtZSA9IGhvc3Q7XG5cbiAgICBsZXQgaXNJUHY2ID0gZmFsc2U7XG4gICAgbGV0IGlwVjZFbmQgPSAtMTtcbiAgICBpZiAoaG9zdC5zdGFydHNXaXRoKCdbJykpIHtcbiAgICAgICAgaXBWNkVuZCA9IGhvc3QuaW5kZXhPZignXScpO1xuICAgICAgICBpZiAoaXBWNkVuZCA+IDApIHtcbiAgICAgICAgICAgIGlzSVB2NiA9IHRydWU7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBsZXQgcG9ydCA9ICcqJztcbiAgICBjb25zdCBwb3J0SW5kZXggPSBob3N0Lmxhc3RJbmRleE9mKCc6Jyk7XG4gICAgaWYgKHBvcnRJbmRleCA+PSAwICYmICghaXNJUHY2IHx8IGlwVjZFbmQgPCBwb3J0SW5kZXgpKSB7XG4gICAgICAgIGhvc3ROYW1lID0gaG9zdC5zdWJzdHJpbmcoMCwgcG9ydEluZGV4KTtcbiAgICAgICAgcG9ydCA9IGhvc3Quc3Vic3RyaW5nKHBvcnRJbmRleCArIDEpO1xuICAgIH1cblxuICAgIGlmIChpc0lQdjYpIHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IGlwVjZVUkwgPSBuZXcgVVJMKGBodHRwOi8vJHtob3N0TmFtZX1gKTtcbiAgICAgICAgICAgIGhvc3ROYW1lID0gaXBWNlVSTC5ob3N0bmFtZTtcbiAgICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBob3N0UGFydHMgPSBob3N0TmFtZS5zcGxpdCgnLicpLnJldmVyc2UoKTtcblxuICAgIGNvbnN0IHBhdGggPSBzbGFzaEluZGV4IDwgMCA/ICcnIDogcGF0dGVybi5zdWJzdHJpbmcoc2xhc2hJbmRleCArIDEpO1xuICAgIGNvbnN0IHBhdGhQYXJ0cyA9IHBhdGguc3BsaXQoJy8nKTtcbiAgICBpZiAoIXBhdGhQYXJ0c1twYXRoUGFydHMubGVuZ3RoIC0gMV0pIHtcbiAgICAgICAgcGF0aFBhcnRzLnNwbGljZShwYXRoUGFydHMubGVuZ3RoIC0gMSwgMSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgICAgaG9zdFBhcnRzLFxuICAgICAgICBwYXRoUGFydHMsXG4gICAgICAgIHBvcnQsXG4gICAgICAgIGV4YWN0U3RhcnQsXG4gICAgICAgIGV4YWN0RW5kLFxuICAgICAgICBwcm90b2NvbCxcbiAgICB9O1xufSwgVVJMX01BVENIX0NBQ0hFX1NJWkUpO1xuXG5mdW5jdGlvbiBtYXRjaFVSTFBhdHRlcm4odXJsOiBzdHJpbmcsIHBhdHRlcm46IHN0cmluZykge1xuICAgIGNvbnN0IHUgPSBwcmVwYXJlVVJMKHVybCk7XG4gICAgY29uc3QgcCA9IHByZXBhcmVQYXR0ZXJuKHBhdHRlcm4pO1xuXG4gICAgaWYgKFxuICAgICAgICAhKHUgJiYgcClcbiAgICAgICAgfHwgKHAuaG9zdFBhcnRzLmxlbmd0aCA+IHUuaG9zdFBhcnRzLmxlbmd0aClcbiAgICAgICAgfHwgKHAuZXhhY3RTdGFydCAmJiBwLmhvc3RQYXJ0cy5sZW5ndGggIT09IHUuaG9zdFBhcnRzLmxlbmd0aClcbiAgICAgICAgfHwgKHAuZXhhY3RFbmQgJiYgcC5wYXRoUGFydHMubGVuZ3RoICE9PSB1LnBhdGhQYXJ0cy5sZW5ndGgpXG4gICAgICAgIHx8IChwLnBvcnQgIT09ICcqJyAmJiBwLnBvcnQgIT09IHUucG9ydClcbiAgICAgICAgfHwgKHAucHJvdG9jb2wgJiYgcC5wcm90b2NvbCAhPT0gdS5wcm90b2NvbClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcC5ob3N0UGFydHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgcEhvc3RQYXJ0ID0gcC5ob3N0UGFydHNbaV07XG4gICAgICAgIGNvbnN0IHVIb3N0UGFydCA9IHUuaG9zdFBhcnRzW2ldO1xuICAgICAgICBpZiAocEhvc3RQYXJ0ICE9PSAnKicgJiYgcEhvc3RQYXJ0ICE9PSB1SG9zdFBhcnQpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGlmIChcbiAgICAgICAgcC5ob3N0UGFydHMubGVuZ3RoID49IDJcbiAgICAgICAgJiYgcC5ob3N0UGFydHMuYXQoLTEpICE9PSAnKidcbiAgICAgICAgJiYgKFxuICAgICAgICAgICAgcC5ob3N0UGFydHMubGVuZ3RoIDwgdS5ob3N0UGFydHMubGVuZ3RoIC0gMVxuICAgICAgICAgICAgfHwgKFxuICAgICAgICAgICAgICAgIHAuaG9zdFBhcnRzLmxlbmd0aCA9PT0gdS5ob3N0UGFydHMubGVuZ3RoIC0gMVxuICAgICAgICAgICAgICAgICYmIHUuaG9zdFBhcnRzLmF0KC0xKSAhPT0gJ3d3dydcbiAgICAgICAgICAgIClcbiAgICAgICAgKVxuICAgICkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgaWYgKHAucGF0aFBhcnRzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAocC5wYXRoUGFydHMubGVuZ3RoID4gdS5wYXRoUGFydHMubGVuZ3RoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAucGF0aFBhcnRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHBQYXRoUGFydCA9IHAucGF0aFBhcnRzW2ldO1xuICAgICAgICBjb25zdCB1UGF0aFBhcnQgPSB1LnBhdGhQYXJ0c1tpXTtcbiAgICAgICAgaWYgKHBQYXRoUGFydCAhPT0gJyonICYmIHBQYXRoUGFydCAhPT0gdVBhdGhQYXJ0KSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gdHJ1ZTtcbn1cblxuZnVuY3Rpb24gaXNSZWdFeHAocGF0dGVybjogc3RyaW5nKSB7XG4gICAgcmV0dXJuIHBhdHRlcm4uc3RhcnRzV2l0aCgnLycpICYmIHBhdHRlcm4uZW5kc1dpdGgoJy8nKSAmJiBwYXR0ZXJuLmxlbmd0aCA+IDI7XG59XG5cbmNvbnN0IFJFR0VYUF9DQUNIRV9TSVpFID0gMTAyNDtcbmNvbnN0IGNyZWF0ZVJlZ0V4cCA9IGNhY2hlZEZhY3RvcnkoKHBhdHRlcm46IHN0cmluZykgPT4ge1xuICAgIGlmIChwYXR0ZXJuLnN0YXJ0c1dpdGgoJy8nKSkge1xuICAgICAgICBwYXR0ZXJuID0gcGF0dGVybi5zdWJzdHJpbmcoMSk7XG4gICAgfVxuICAgIGlmIChwYXR0ZXJuLmVuZHNXaXRoKCcvJykpIHtcbiAgICAgICAgcGF0dGVybiA9IHBhdHRlcm4uc3Vic3RyaW5nKDAsIHBhdHRlcm4ubGVuZ3RoIC0gMSk7XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICAgIHJldHVybiBuZXcgUmVnRXhwKHBhdHRlcm4pO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG59LCBSRUdFWFBfQ0FDSEVfU0laRSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpc1BERih1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHtob3N0bmFtZSwgcGF0aG5hbWV9ID0gbmV3IFVSTCh1cmwpO1xuICAgICAgICBpZiAocGF0aG5hbWUuaW5jbHVkZXMoJy5wZGYnKSkge1xuICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgIChob3N0bmFtZS5tYXRjaCgvKHdpa2lwZWRpYXx3aWtpbWVkaWEpXFwub3JnJC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXlxcLy4qXFwvW2Etel0rXFw6W15cXDpcXC9dK1xcLnBkZi9pKSkgfHxcbiAgICAgICAgICAgICAgICAoaG9zdG5hbWUubWF0Y2goL3RpbWV0cmF2ZWxcXC5tZW1lbnRvd2ViXFwub3JnJC9pKSAmJiBwYXRobmFtZS5tYXRjaCgvXlxcL3JlY29uc3RydWN0L2kpICYmIHBhdGhuYW1lLm1hdGNoKC9cXC5wZGYkL2kpKSB8fFxuICAgICAgICAgICAgICAgIChob3N0bmFtZS5tYXRjaCgvZHJvcGJveFxcLmNvbSQvaSkgJiYgcGF0aG5hbWUubWF0Y2goL15cXC9zXFwvL2kpICYmIHBhdGhuYW1lLm1hdGNoKC9cXC5wZGYkL2kpKVxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKHBhdGhuYW1lLmVuZHNXaXRoKCcucGRmJykpIHtcbiAgICAgICAgICAgICAgICBmb3IgKGxldCBpID0gcGF0aG5hbWUubGVuZ3RoOyBpID49IDA7IGktLSkge1xuICAgICAgICAgICAgICAgICAgICBpZiAocGF0aG5hbWVbaV0gPT09ICc9Jykge1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICB9IGVsc2UgaWYgKHBhdGhuYW1lW2ldID09PSAnLycpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIC8vIERvIG5vdGhpbmdcbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNVUkxFbmFibGVkKHVybDogc3RyaW5nLCB1c2VyU2V0dGluZ3M6IFVzZXJTZXR0aW5ncywge2lzUHJvdGVjdGVkLCBpc0luRGFya0xpc3QsIGlzRGFya1RoZW1lRGV0ZWN0ZWR9OiBQYXJ0aWFsPFRhYkluZm8+LCBpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzID0gdHJ1ZSk6IGJvb2xlYW4ge1xuICAgIGlmIChpc0xvY2FsRmlsZSh1cmwpICYmICFpc0FsbG93ZWRGaWxlU2NoZW1lQWNjZXNzKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKGlzUHJvdGVjdGVkICYmICF1c2VyU2V0dGluZ3MuZW5hYmxlRm9yUHJvdGVjdGVkUGFnZXMpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvLyBPbmx5IFVSTCdzIHdpdGggZW1haWxzIGFyZSBnZXR0aW5nIGhlcmUgb24gdGh1bmRlcmJpcmRcbiAgICAvLyBTbyB3ZSBjYW4gc2tpcCB0aGUgY2hlY2tzIGFuZCBqdXN0IHJldHVybiB0cnVlLlxuICAgIGlmIChfX1RIVU5ERVJCSVJEX18pIHtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIGlmIChpc1BERih1cmwpKSB7XG4gICAgICAgIHJldHVybiB1c2VyU2V0dGluZ3MuZW5hYmxlRm9yUERGO1xuICAgIH1cbiAgICBjb25zdCBpc1VSTEluRGlzYWJsZWRMaXN0ID0gaXNVUkxJbkxpc3QodXJsLCB1c2VyU2V0dGluZ3MuZGlzYWJsZWRGb3IpO1xuICAgIGNvbnN0IGlzVVJMSW5FbmFibGVkTGlzdCA9IGlzVVJMSW5MaXN0KHVybCwgdXNlclNldHRpbmdzLmVuYWJsZWRGb3IpO1xuXG4gICAgaWYgKCF1c2VyU2V0dGluZ3MuZW5hYmxlZEJ5RGVmYXVsdCkge1xuICAgICAgICByZXR1cm4gaXNVUkxJbkVuYWJsZWRMaXN0O1xuICAgIH1cbiAgICBpZiAoaXNVUkxJbkVuYWJsZWRMaXN0KSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICBpZiAoaXNJbkRhcmtMaXN0IHx8ICh1c2VyU2V0dGluZ3MuZGV0ZWN0RGFya1RoZW1lICYmIGlzRGFya1RoZW1lRGV0ZWN0ZWQpKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuICFpc1VSTEluRGlzYWJsZWRMaXN0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNGdWxseVF1YWxpZmllZERvbWFpbihjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAvXlthLXowLTlcXC5cXC1dKyQvaS50ZXN0KGNhbmRpZGF0ZSkgJiYgY2FuZGlkYXRlLmluZGV4T2YoJy4uJykgPT09IC0xO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXNGdWxseVF1YWxpZmllZERvbWFpbldpbGRjYXJkKGNhbmRpZGF0ZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKCFjYW5kaWRhdGUuaW5jbHVkZXMoJyonKSB8fCAhL15bYS16MC05XFwuXFwtXFwqXSskL2kudGVzdChjYW5kaWRhdGUpKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgbGFiZWxzID0gY2FuZGlkYXRlLnNwbGl0KCcuJyk7XG4gICAgZm9yIChjb25zdCBsYWJlbCBvZiBsYWJlbHMpIHtcbiAgICAgICAgaWYgKGxhYmVsICE9PSAnKicgJiYgIS9eW2EtejAtOVxcLV0rJC9pLnRlc3QobGFiZWwpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmdWxseVF1YWxpZmllZERvbWFpbk1hdGNoZXNXaWxkY2FyZCh3aWxkY2FyZDogc3RyaW5nLCBjYW5kaWRhdGU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHdpbGRjYXJkTGFiZWxzID0gd2lsZGNhcmQudG9Mb3dlckNhc2UoKS5zcGxpdCgnLicpO1xuICAgIGNvbnN0IGNhbmRpZGF0ZUxhYmVscyA9IGNhbmRpZGF0ZS50b0xvd2VyQ2FzZSgpLnNwbGl0KCcuJyk7XG4gICAgaWYgKGNhbmRpZGF0ZUxhYmVscy5sZW5ndGggPCB3aWxkY2FyZExhYmVscy5sZW5ndGgpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICB3aGlsZSAod2lsZGNhcmRMYWJlbHMubGVuZ3RoKSB7XG4gICAgICAgIGNvbnN0IHdpbGRjYXJkTGFiZWwgPSB3aWxkY2FyZExhYmVscy5wb3AoKTtcbiAgICAgICAgY29uc3QgY2FuZGlkYXRlTGFiZWwgPSBjYW5kaWRhdGVMYWJlbHMucG9wKCk7XG4gICAgICAgIGlmICh3aWxkY2FyZExhYmVsICE9PSAnKicgJiYgd2lsZGNhcmRMYWJlbCAhPT0gY2FuZGlkYXRlTGFiZWwpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTG9jYWxGaWxlKHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIEJvb2xlYW4odXJsKSAmJiB1cmwuc3RhcnRzV2l0aCgnZmlsZTovLy8nKTtcbn1cbiIsImltcG9ydCB7aXNNb2JpbGV9IGZyb20gJy4uL3V0aWxzL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX0NIUk9NSVVNX01WM19fOiBib29sZWFuO1xuXG5leHBvcnQgZnVuY3Rpb24gY2xhc3NlcyguLi5hcmdzOiBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYm9vbGVhbn0+KTogc3RyaW5nIHtcbiAgICBjb25zdCBjbGFzc2VzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGFyZ3MuZmlsdGVyKChjKSA9PiBCb29sZWFuKGMpKS5mb3JFYWNoKChjKSA9PiB7XG4gICAgICAgIGlmICh0eXBlb2YgYyA9PT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaChjKTtcbiAgICAgICAgfSBlbHNlIGlmICh0eXBlb2YgYyA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgICAgIGNsYXNzZXMucHVzaCguLi5PYmplY3Qua2V5cyhjKS5maWx0ZXIoKGtleSkgPT4gQm9vbGVhbihjW2tleV0pKSk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gY2xhc3Nlcy5qb2luKCcgJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wb3NlPFQgZXh0ZW5kcyBNYWxldmljLkNvbXBvbmVudD4odHlwZTogVCwgLi4ud3JhcHBlcnM6IEFycmF5PCh0OiBUKSA9PiBUPik6IFQge1xuICAgIHJldHVybiB3cmFwcGVycy5yZWR1Y2UoKHQsIHcpID0+IHcodCksIHR5cGUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb3BlbkZpbGUob3B0aW9uczoge2V4dGVuc2lvbnM6IHN0cmluZ1tdfSwgY2FsbGJhY2s6IChjb250ZW50OiBzdHJpbmcpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2lucHV0Jyk7XG4gICAgaW5wdXQudHlwZSA9ICdmaWxlJztcbiAgICBpbnB1dC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIGlmIChvcHRpb25zLmV4dGVuc2lvbnMgJiYgb3B0aW9ucy5leHRlbnNpb25zLmxlbmd0aCA+IDApIHtcbiAgICAgICAgaW5wdXQuYWNjZXB0ID0gb3B0aW9ucy5leHRlbnNpb25zLm1hcCgoZXh0KSA9PiBgLiR7ZXh0fWApLmpvaW4oJywnKTtcbiAgICB9XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IEZpbGVSZWFkZXIoKTtcbiAgICByZWFkZXIub25sb2FkZW5kID0gKCkgPT4gY2FsbGJhY2socmVhZGVyLnJlc3VsdCBhcyBzdHJpbmcpO1xuICAgIGlucHV0Lm9uY2hhbmdlID0gKCkgPT4ge1xuICAgICAgICBpZiAoaW5wdXQuZmlsZXMhWzBdKSB7XG4gICAgICAgICAgICByZWFkZXIucmVhZEFzVGV4dChpbnB1dC5maWxlcyFbMF0pO1xuICAgICAgICAgICAgZG9jdW1lbnQuYm9keS5yZW1vdmVDaGlsZChpbnB1dCk7XG4gICAgICAgIH1cbiAgICB9O1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaW5wdXQpO1xuICAgIGlucHV0LmNsaWNrKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzYXZlRmlsZShuYW1lOiBzdHJpbmcsIGNvbnRlbnQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgYS5ocmVmID0gVVJMLmNyZWF0ZU9iamVjdFVSTChuZXcgQmxvYihbY29udGVudF0pKTtcbiAgICBhLmRvd25sb2FkID0gbmFtZTtcbiAgICBhLmNsaWNrKCk7XG59XG5cbnR5cGUgQW55Vm9pZEZ1bmN0aW9uID0gKC4uLmFyZ3M6IGFueVtdKSA9PiB2b2lkO1xuXG5leHBvcnQgZnVuY3Rpb24gdGhyb3R0bGU8RiBleHRlbmRzIEFueVZvaWRGdW5jdGlvbj4oY2FsbGJhY2s6IEYpOiBGIHtcbiAgICBsZXQgZnJhbWVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gICAgcmV0dXJuICgoLi4uYXJnczogYW55W10pID0+IHtcbiAgICAgICAgaWYgKCFmcmFtZUlkKSB7XG4gICAgICAgICAgICBjYWxsYmFjayguLi5hcmdzKTtcbiAgICAgICAgICAgIGZyYW1lSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gKGZyYW1lSWQgPSBudWxsKSk7XG4gICAgICAgIH1cbiAgICB9KSBhcyBGO1xufVxuXG5pbnRlcmZhY2UgU3dpcGVFdmVudE9iamVjdCB7XG4gICAgY2xpZW50WDogbnVtYmVyO1xuICAgIGNsaWVudFk6IG51bWJlcjtcbn1cblxudHlwZSBTd2lwZUV2ZW50SGFuZGxlcjxUID0gdm9pZD4gPSAoZTogU3dpcGVFdmVudE9iamVjdCwgbmF0aXZlRXZlbnQ6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBUO1xudHlwZSBTdGFydFN3aXBlSGFuZGxlciA9IFN3aXBlRXZlbnRIYW5kbGVyPHttb3ZlOiBTd2lwZUV2ZW50SGFuZGxlcjsgdXA6IFN3aXBlRXZlbnRIYW5kbGVyfT47XG5cbmZ1bmN0aW9uIG9uU3dpcGVTdGFydChcbiAgICBzdGFydEV2ZW50T2JqOiBNb3VzZUV2ZW50IHwgVG91Y2hFdmVudCxcbiAgICBzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyLFxuKTogdm9pZCB7XG4gICAgY29uc3QgaXNUb3VjaEV2ZW50ID1cbiAgICAgICAgdHlwZW9mIFRvdWNoRXZlbnQgIT09ICd1bmRlZmluZWQnICYmXG4gICAgICAgIHN0YXJ0RXZlbnRPYmogaW5zdGFuY2VvZiBUb3VjaEV2ZW50O1xuICAgIGNvbnN0IHRvdWNoSWQgPSBpc1RvdWNoRXZlbnRcbiAgICAgICAgPyAoc3RhcnRFdmVudE9iaikuY2hhbmdlZFRvdWNoZXNbMF0uaWRlbnRpZmllclxuICAgICAgICA6IG51bGw7XG4gICAgY29uc3QgcG9pbnRlck1vdmVFdmVudCA9IGlzVG91Y2hFdmVudCA/ICd0b3VjaG1vdmUnIDogJ21vdXNlbW92ZSc7XG4gICAgY29uc3QgcG9pbnRlclVwRXZlbnQgPSBpc1RvdWNoRXZlbnQgPyAndG91Y2hlbmQnIDogJ21vdXNldXAnO1xuXG4gICAgaWYgKCFpc1RvdWNoRXZlbnQpIHtcbiAgICAgICAgc3RhcnRFdmVudE9iai5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGdldFN3aXBlRXZlbnRPYmplY3QoZTogTW91c2VFdmVudCB8IFRvdWNoRXZlbnQpIHtcbiAgICAgICAgY29uc3Qge2NsaWVudFgsIGNsaWVudFl9ID0gaXNUb3VjaEV2ZW50XG4gICAgICAgICAgICA/IGdldFRvdWNoKGUgYXMgVG91Y2hFdmVudClcbiAgICAgICAgICAgIDogZSBhcyBNb3VzZUV2ZW50O1xuICAgICAgICByZXR1cm4ge2NsaWVudFgsIGNsaWVudFl9O1xuICAgIH1cblxuICAgIGNvbnN0IHN0YXJ0U0UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KHN0YXJ0RXZlbnRPYmopO1xuICAgIGNvbnN0IHttb3ZlOiBtb3ZlSGFuZGxlciwgdXA6IHVwSGFuZGxlcn0gPSBzdGFydEhhbmRsZXIoc3RhcnRTRSwgc3RhcnRFdmVudE9iaik7XG5cbiAgICBmdW5jdGlvbiBnZXRUb3VjaChlOiBUb3VjaEV2ZW50KSB7XG4gICAgICAgIHJldHVybiBBcnJheS5mcm9tKGUuY2hhbmdlZFRvdWNoZXMpLmZpbmQoXG4gICAgICAgICAgICAoe2lkZW50aWZpZXI6IGlkfSkgPT4gaWQgPT09IHRvdWNoSWQsXG4gICAgICAgICkhO1xuICAgIH1cblxuICAgIGNvbnN0IG9uUG9pbnRlck1vdmUgPSB0aHJvdHRsZSgoZSkgPT4ge1xuICAgICAgICBjb25zdCBzZSA9IGdldFN3aXBlRXZlbnRPYmplY3QoZSk7XG4gICAgICAgIG1vdmVIYW5kbGVyKHNlLCBlKTtcbiAgICB9KTtcblxuICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IE1vdXNlRXZlbnQpIHtcbiAgICAgICAgdW5zdWJzY3JpYmUoKTtcbiAgICAgICAgY29uc3Qgc2UgPSBnZXRTd2lwZUV2ZW50T2JqZWN0KGUpO1xuICAgICAgICB1cEhhbmRsZXIoc2UsIGUpO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIHVuc3Vic2NyaWJlKCkge1xuICAgICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlKTtcbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIocG9pbnRlclVwRXZlbnQsIG9uUG9pbnRlclVwKTtcbiAgICB9XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcihwb2ludGVyTW92ZUV2ZW50LCBvblBvaW50ZXJNb3ZlLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKHBvaW50ZXJVcEV2ZW50LCBvblBvaW50ZXJVcCwge3Bhc3NpdmU6IHRydWV9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVN3aXBlSGFuZGxlcihzdGFydEhhbmRsZXI6IFN0YXJ0U3dpcGVIYW5kbGVyKTogKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiB2b2lkIHtcbiAgICByZXR1cm4gKGU6IE1vdXNlRXZlbnQgfCBUb3VjaEV2ZW50KSA9PiBvblN3aXBlU3RhcnQoZSwgc3RhcnRIYW5kbGVyKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEZvbnRMaXN0KCk6IFByb21pc2U8c3RyaW5nW10+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2U8c3RyaW5nW10+KChyZXNvbHZlKSA9PiB7XG4gICAgICAgIGlmICghY2hyb21lLmZvbnRTZXR0aW5ncykge1xuICAgICAgICAgICAgLy8gVG9kbzogUmVtb3ZlIGl0IGFzIHNvb24gYXMgRmlyZWZveCBhbmQgRWRnZSBnZXQgc3VwcG9ydC5cbiAgICAgICAgICAgIHJlc29sdmUoW1xuICAgICAgICAgICAgICAgICdzZXJpZicsXG4gICAgICAgICAgICAgICAgJ3NhbnMtc2VyaWYnLFxuICAgICAgICAgICAgICAgICdtb25vc3BhY2UnLFxuICAgICAgICAgICAgICAgICdjdXJzaXZlJyxcbiAgICAgICAgICAgICAgICAnZmFudGFzeScsXG4gICAgICAgICAgICAgICAgJ3N5c3RlbS11aScsXG4gICAgICAgICAgICBdKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjaHJvbWUuZm9udFNldHRpbmdzLmdldEZvbnRMaXN0KChsaXN0KSA9PiB7XG4gICAgICAgICAgICBjb25zdCBmb250cyA9IGxpc3QubWFwKChmKSA9PiBmLmZvbnRJZCk7XG4gICAgICAgICAgICByZXNvbHZlKGZvbnRzKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbnR5cGUgRXh0ZW5zaW9uUGFnZSA9ICdkZXZ0b29scycgfCAnb3B0aW9ucycgfCAnc3R5bGVzaGVldC1lZGl0b3InO1xuXG4vLyBUT0RPKEFudG9uKTogVGhlcmUgbXVzdCBiZSBhIGJldHRlciB3YXkgdG8gZG8gdGhpc1xuLy8gVGhpcyBmdW5jdGlvbiBwaW5nLXBvbmdzIGEgbWVzc2FnZSB0byBwb3NzaWJsZSBEZXZUb29scyBwb3B1cHMuXG4vLyBUaGlzIGZ1bmN0aW9uIHNob3VsZCBoYXZlIHJlYXNvbmFibGUgcGVyZm9ybWFuY2Ugc2luY2UgaXQgc2VuZHNcbi8vIG1lc3NhZ2VzIG9ubHkgdG8gcG9wdXBzIGFuZCBub3QgcmVndWxhciB3aW5kb3dzLlxuYXN5bmMgZnVuY3Rpb24gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICAgICAgY2hyb21lLndpbmRvd3MuZ2V0QWxsKHtcbiAgICAgICAgICAgIHBvcHVsYXRlOiB0cnVlLFxuICAgICAgICAgICAgd2luZG93VHlwZXM6IFsncG9wdXAnXSxcbiAgICAgICAgfSwgKHcpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3BvbnNlczogQXJyYXk8UHJvbWlzZTxzdHJpbmc+PiA9IFtdO1xuICAgICAgICAgICAgbGV0IGZvdW5kID0gZmFsc2U7XG4gICAgICAgICAgICBmb3IgKGNvbnN0IHdpbmRvdyBvZiB3KSB7XG4gICAgICAgICAgICAgICAgY29uc3QgcmVzcG9uc2UgPSBjaHJvbWUudGFicy5zZW5kTWVzc2FnZTxzdHJpbmcsICdnZXRFeHRlbnNpb25QYWdlVGFiTVYzX3BvbmcnPih3aW5kb3cudGFicyFbMF0hLmlkISwgJ2dldEV4dGVuc2lvblBhZ2VUYWJNVjNfcGluZycsIHtmcmFtZUlkOiAwfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2UudGhlbigocmVzcG9uc2UpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHJlc3BvbnNlID09PSAnZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WM19wb25nJykge1xuICAgICAgICAgICAgICAgICAgICAgICAgZm91bmQgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgcmVzb2x2ZSh3aW5kb3cudGFicyFbMF0pO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgcmVzcG9uc2VzLnB1c2gocmVzcG9uc2UpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgUHJvbWlzZS5hbGwocmVzcG9uc2VzKS50aGVuKCgpID0+ICFmb3VuZCAmJiByZXNvbHZlKG51bGwpKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGdldEV4dGVuc2lvblBhZ2VUYWIodXJsOiBzdHJpbmcpOiBQcm9taXNlPGNocm9tZS50YWJzLlRhYiB8IG51bGw+IHtcbiAgICBpZiAoX19DSFJPTUlVTV9NVjNfXykge1xuICAgICAgICByZXR1cm4gZ2V0RXh0ZW5zaW9uUGFnZVRhYk1WMygpO1xuICAgIH1cbiAgICByZXR1cm4gbmV3IFByb21pc2U8Y2hyb21lLnRhYnMuVGFiPigocmVzb2x2ZSkgPT4ge1xuICAgICAgICBjaHJvbWUudGFicy5xdWVyeSh7XG4gICAgICAgICAgICB1cmwsXG4gICAgICAgIH0sIChbdGFiXSkgPT4gcmVzb2x2ZSh0YWIgfHwgbnVsbCkpO1xuICAgIH0pO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkV4dGVuc2lvblBhZ2UocGFnZTogRXh0ZW5zaW9uUGFnZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHVybCA9IGNocm9tZS5ydW50aW1lLmdldFVSTChgL3VpLyR7cGFnZX0vaW5kZXguaHRtbGApO1xuICAgIGlmIChpc01vYmlsZSB8fCBwYWdlID09PSAnb3B0aW9ucycpIHtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uUGFnZVRhYiA9IGF3YWl0IGdldEV4dGVuc2lvblBhZ2VUYWIodXJsKTtcbiAgICAgICAgaWYgKGV4dGVuc2lvblBhZ2VUYWIgIT09IG51bGwpIHtcbiAgICAgICAgICAgIGNocm9tZS50YWJzLnVwZGF0ZShleHRlbnNpb25QYWdlVGFiLmlkISwge2FjdGl2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjaHJvbWUudGFicy5jcmVhdGUoe3VybH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBleHRlbnNpb25QYWdlVGFiID0gYXdhaXQgZ2V0RXh0ZW5zaW9uUGFnZVRhYih1cmwpO1xuICAgICAgICBpZiAoZXh0ZW5zaW9uUGFnZVRhYiAhPT0gbnVsbCkge1xuICAgICAgICAgICAgY2hyb21lLndpbmRvd3MudXBkYXRlKGV4dGVuc2lvblBhZ2VUYWIud2luZG93SWQsIHtmb2N1c2VkOiB0cnVlfSk7XG4gICAgICAgICAgICB3aW5kb3cuY2xvc2UoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNocm9tZS53aW5kb3dzLmNyZWF0ZSh7XG4gICAgICAgICAgICAgICAgdHlwZTogJ3BvcHVwJyxcbiAgICAgICAgICAgICAgICB1cmwsXG4gICAgICAgICAgICAgICAgd2lkdGg6IDgwMCxcbiAgICAgICAgICAgICAgICBoZWlnaHQ6IDYwMCxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgd2luZG93LmNsb3NlKCk7XG4gICAgICAgIH1cbiAgICB9XG59XG4iLCJpbXBvcnQge2NsYXNzZXN9IGZyb20gJy4uL3V0aWxzJztcblxuZnVuY3Rpb24gdG9BcnJheTxUPih4OiBUIHwgVFtdKTogVFtdIHtcbiAgICByZXR1cm4gQXJyYXkuaXNBcnJheSh4KSA/IHggOiBbeF07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUNsYXNzKFxuICAgIGNsczogc3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0gfCBBcnJheTxzdHJpbmcgfCB7W2Nsczogc3RyaW5nXTogYW55fT4sXG4gICAgcHJvcHNDbHM6IHN0cmluZyB8IHtbY2xzOiBzdHJpbmddOiBhbnl9IHwgQXJyYXk8c3RyaW5nIHwge1tjbHM6IHN0cmluZ106IGFueX0+IHwgdW5kZWZpbmVkXG4pOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vcm1hbGl6ZWQgPSB0b0FycmF5KGNscykuY29uY2F0KHRvQXJyYXkocHJvcHNDbHMpKTtcbiAgICByZXR1cm4gY2xhc3NlcyguLi5ub3JtYWxpemVkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG9taXRBdHRycyhvbWl0OiBzdHJpbmdbXSwgYXR0cnM6IE1hbGV2aWMuTm9kZUF0dHJzKTogTWFsZXZpYy5Ob2RlQXR0cnM8RWxlbWVudCwgRWxlbWVudD4ge1xuICAgIGNvbnN0IHJlc3VsdDogTWFsZXZpYy5Ob2RlQXR0cnMgPSB7fTtcbiAgICBPYmplY3Qua2V5cyhhdHRycykuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICAgIGlmIChvbWl0LmluZGV4T2Yoa2V5KSA8IDApIHtcbiAgICAgICAgICAgIHJlc3VsdFtrZXldID0gYXR0cnNba2V5XTtcbiAgICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiByZXN1bHQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0VsZW1lbnRIaWRkZW4oZWxlbWVudDogSFRNTEVsZW1lbnQpOiBib29sZWFuIHtcbiAgICByZXR1cm4gZWxlbWVudC5vZmZzZXRQYXJlbnQgPT09IG51bGw7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5pbXBvcnQge21lcmdlQ2xhc3MsIG9taXRBdHRyc30gZnJvbSAnLi4vdXRpbHMnO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBCdXR0b24ocHJvcHM6IE1hbGV2aWMuTm9kZUF0dHJzLCAuLi5jaGlsZHJlbjogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygnYnV0dG9uJywgcHJvcHMuY2xhc3MpO1xuICAgIGNvbnN0IGF0dHJzID0gb21pdEF0dHJzKFsnY2xhc3MnXSwgcHJvcHMpO1xuXG4gICAgcmV0dXJuIChcbiAgICAgICAgPGJ1dHRvbiBjbGFzcz17Y2xzfSB7Li4uYXR0cnN9PlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJidXR0b25fX3dyYXBwZXJcIj5cbiAgICAgICAgICAgICAgICB7Li4uY2hpbGRyZW59XG4gICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvYnV0dG9uPlxuICAgICk7XG59XG4iLCJpbXBvcnQge219IGZyb20gJ21hbGV2aWMnO1xuXG5mdW5jdGlvbiBDb250cm9sR3JvdXAoXG4gICAgcHJvcHM6IHtjbGFzcz86IHN0cmluZ30sXG4gICAgY29udHJvbDogTWFsZXZpYy5TcGVjLFxuICAgIGRlc2NyaXB0aW9uOiBNYWxldmljLlNwZWMsXG4pIHtcbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb250cm9sLWdyb3VwJywgcHJvcHMuY2xhc3NdfT5cbiAgICAgICAgICAgIHtjb250cm9sfVxuICAgICAgICAgICAge2Rlc2NyaXB0aW9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cblxuZnVuY3Rpb24gQ29udHJvbChwcm9wczoge2NsYXNzPzogc3RyaW5nfSwgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cF9fY29udHJvbCcsIHByb3BzLmNsYXNzXX0gPlxuICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5mdW5jdGlvbiBEZXNjcmlwdGlvbihwcm9wczoge2NsYXNzPzogc3RyaW5nfSwgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPHNwYW4gY2xhc3M9e1snY29udHJvbC1ncm91cF9fZGVzY3JpcHRpb24nLCBwcm9wcy5jbGFzc119PlxuICAgICAgICAgICAgey4uLmNvbnRlbnR9XG4gICAgICAgIDwvc3Bhbj5cbiAgICApO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKENvbnRyb2xHcm91cCwge0NvbnRyb2wsIERlc2NyaXB0aW9ufSk7XG4iLCIvLyBldmFsTWF0aCBpcyBhIGZ1bmN0aW9uIHRoYXQncyBhYmxlIHRvIGV2YWx1YXRlcyBhIG1hdGhlbWF0aWNhbCBleHByZXNzaW9uIGFuZCByZXR1cm4gaXQncyBvdXRwdXQuXG4vL1xuLy8gSW50ZXJuYWxseSBpdCB1c2VzIHRoZSBTaHVudGluZyBZYXJkIGFsZ29yaXRobS4gRmlyc3QgaXQgcHJvZHVjZXMgYSByZXZlcnNlIHBvbGlzaCBub3RhdGlvbihSUE4pIHN0YWNrLlxuLy8gRXhhbXBsZTogMSArIDIgKiAzIC0+IFsxLCAyLCAzLCAqLCArXSB3aGljaCB3aXRoIHBhcmVudGhlc2VzIG1lYW5zIDEgKDIgMyAqKSArXG4vL1xuLy8gVGhlbiBpdCBldmFsdWF0ZXMgdGhlIFJQTiBzdGFjayBhbmQgcmV0dXJucyB0aGUgb3V0cHV0LlxuZXhwb3J0IGZ1bmN0aW9uIGV2YWxNYXRoKGV4cHJlc3Npb246IHN0cmluZyk6IG51bWJlciB7XG4gICAgLy8gU3RhY2sgd2hlcmUgb3BlcmF0b3JzICYgbnVtYmVycyBhcmUgc3RvcmVkIGluIFJQTi5cbiAgICBjb25zdCBycG5TdGFjazogc3RyaW5nW10gPSBbXTtcbiAgICAvLyBUaGUgd29ya2luZyBzdGFjayB3aGVyZSBuZXcgdG9rZW5zIGFyZSBwdXNoZWQuXG4gICAgY29uc3Qgd29ya2luZ1N0YWNrOiBzdHJpbmdbXSA9IFtdO1xuXG4gICAgbGV0IGxhc3RUb2tlbjogc3RyaW5nIHwgdW5kZWZpbmVkO1xuICAgIC8vIEl0ZXJhdGUgb3ZlciB0aGUgZXhwcmVzc2lvbi5cbiAgICBmb3IgKGxldCBpID0gMCwgbGVuID0gZXhwcmVzc2lvbi5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCB0b2tlbiA9IGV4cHJlc3Npb25baV07XG5cbiAgICAgICAgLy8gU2tpcCBpZiB0aGUgdG9rZW4gaXMgZW1wdHkgb3IgYSB3aGl0ZXNwYWNlLlxuICAgICAgICBpZiAoIXRva2VuIHx8IHRva2VuID09PSAnICcpIHtcbiAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSXMgdGhlIHRva2VuIGEgb3BlcmF0b3I/XG4gICAgICAgIGlmIChvcGVyYXRvcnMuaGFzKHRva2VuKSkge1xuICAgICAgICAgICAgY29uc3Qgb3AgPSBvcGVyYXRvcnMuZ2V0KHRva2VuKTtcblxuICAgICAgICAgICAgLy8gR28gdHJvdWdoIHRoZSB3b3JraW5nc3RhY2sgYW5kIGRldGVybWluZSBpdCdzIHBsYWNlIGluIHRoZSB3b3JraW5nU3RhY2tcbiAgICAgICAgICAgIHdoaWxlICh3b3JraW5nU3RhY2subGVuZ3RoKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgY3VycmVudE9wID0gb3BlcmF0b3JzLmdldCh3b3JraW5nU3RhY2tbMF0pO1xuICAgICAgICAgICAgICAgIGlmICghY3VycmVudE9wKSB7XG4gICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAgIC8vIElzIHRoZSBjdXJyZW50IG9wZXJhdGlvbiBlcXVhbCBvciBsZXNzIHRoYW4gdGhlIGN1cnJlbnQgb3BlcmF0aW9uP1xuICAgICAgICAgICAgICAgIC8vIFRoZW4gbW92ZSB0aGF0IG9wZXJhdGlvbiB0byB0aGUgcnBuU3RhY2suXG4gICAgICAgICAgICAgICAgaWYgKG9wIS5sZXNzT3JFcXVhbFRoYW4oY3VycmVudE9wKSkge1xuICAgICAgICAgICAgICAgICAgICBycG5TdGFjay5wdXNoKHdvcmtpbmdTdGFjay5zaGlmdCgpISk7XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gQWRkIHRoZSBvcGVyYXRpb24gdG8gdGhlIHdvcmtpbmdTdGFjay5cbiAgICAgICAgICAgIHdvcmtpbmdTdGFjay51bnNoaWZ0KHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIHdhcyB0aGUgbGFzdCB0b2tlbiBhIG9wZXJhdG9yP1xuICAgICAgICB9IGVsc2UgaWYgKCFsYXN0VG9rZW4gfHwgb3BlcmF0b3JzLmhhcyhsYXN0VG9rZW4pKSB7XG4gICAgICAgICAgICBycG5TdGFjay5wdXNoKHRva2VuKTtcbiAgICAgICAgLy8gT3RoZXJ3aXNlIGp1c3QgYXBwZW5kIHRoZSByZXN1bHQgdG8gdGhlIGxhc3QgdG9rZW4oZS5nLiBtdWx0aXBsZSBkaWdpdHMgbnVtYmVycykuXG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBycG5TdGFja1tycG5TdGFjay5sZW5ndGggLSAxXSArPSB0b2tlbjtcbiAgICAgICAgfVxuICAgICAgICAvLyBTZXQgdGhlIGxhc3QgdG9rZW4uXG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2VuO1xuICAgIH1cblxuICAgIC8vIFB1c2ggdGhlIHdvcmtpbmcgc3RhY2sgb24gdG9wIG9mIHRoZSBycG5TdGFjay5cbiAgICBycG5TdGFjay5wdXNoKC4uLndvcmtpbmdTdGFjayk7XG5cbiAgICAvLyBOb3cgZXZhbHVhdGUgdGhlIHJwblN0YWNrLlxuICAgIGNvbnN0IHN0YWNrOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwLCBsZW4gPSBycG5TdGFjay5sZW5ndGg7IGkgPCBsZW47IGkrKykge1xuICAgICAgICBjb25zdCBvcCA9IG9wZXJhdG9ycy5nZXQocnBuU3RhY2tbaV0pO1xuICAgICAgICBpZiAob3ApIHtcbiAgICAgICAgICAgIC8vIEdldCB0aGUgYXJndW1lbnRzIG9mIGZvciB0aGUgb3BlcmF0aW9uKGZpcnN0IHR3byBpbiB0aGUgc3RhY2spLlxuICAgICAgICAgICAgY29uc3QgYXJncyA9IHN0YWNrLnNwbGljZSgwLCAyKTtcbiAgICAgICAgICAgIC8vIEV4Y3V0ZSBpdCwgYmVjYXVzZSBvZiByZXZlcnNlIG5vdGF0aW9uIHdlIGZpcnN0IHBhc3Mgc2Vjb25kIGl0ZW0gdGhlbiB0aGUgZmlyc3QgaXRlbS5cbiAgICAgICAgICAgIHN0YWNrLnB1c2gob3AuZXhlYyhhcmdzWzFdLCBhcmdzWzBdKSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBBZGQgdGhlIG51bWJlciB0byB0aGUgc3RhY2suXG4gICAgICAgICAgICBzdGFjay51bnNoaWZ0KHBhcnNlRmxvYXQocnBuU3RhY2tbaV0pKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBzdGFja1swXTtcbn1cblxuLy8gT3BlcmF0b3IgY2xhc3MgIGRlZmluZXMgYSBvcGVyYXRvciB0aGF0IGNhbiBiZSBwYXJzZWQgJiBldmFsdWF0ZWQgYnkgZXZhbE1hdGguXG5jbGFzcyBPcGVyYXRvciB7XG4gICAgcHJpdmF0ZSBwcmVjZW5kY2U6IG51bWJlcjtcbiAgICBwcml2YXRlIGV4ZWNNZXRob2Q6IChsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpID0+IG51bWJlcjtcblxuICAgIGNvbnN0cnVjdG9yKHByZWNlZGVuY2U6IG51bWJlciwgbWV0aG9kOiAobGVmdDogbnVtYmVyLCByaWdodDogbnVtYmVyKSA9PiBudW1iZXIpIHtcbiAgICAgICAgdGhpcy5wcmVjZW5kY2UgPSBwcmVjZWRlbmNlO1xuICAgICAgICB0aGlzLmV4ZWNNZXRob2QgPSBtZXRob2Q7XG4gICAgfVxuXG4gICAgZXhlYyhsZWZ0OiBudW1iZXIsIHJpZ2h0OiBudW1iZXIpOiBudW1iZXIge1xuICAgICAgICByZXR1cm4gdGhpcy5leGVjTWV0aG9kKGxlZnQsIHJpZ2h0KTtcbiAgICB9XG5cbiAgICBsZXNzT3JFcXVhbFRoYW4ob3A6IE9wZXJhdG9yKSB7XG4gICAgICAgIHJldHVybiB0aGlzLnByZWNlbmRjZSA8PSBvcC5wcmVjZW5kY2U7XG4gICAgfVxufVxuXG5jb25zdCBvcGVyYXRvcnM6IFJlYWRvbmx5PE1hcDxzdHJpbmcsIE9wZXJhdG9yPj4gPSBuZXcgTWFwKFtcbiAgICBbJysnLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICsgcmlnaHQpXSxcbiAgICBbJy0nLCBuZXcgT3BlcmF0b3IoMSwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC0gcmlnaHQpXSxcbiAgICBbJyonLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0ICogcmlnaHQpXSxcbiAgICBbJy8nLCBuZXcgT3BlcmF0b3IoMiwgKGxlZnQ6IG51bWJlciwgcmlnaHQ6IG51bWJlcik6IG51bWJlciA9PiBsZWZ0IC8gcmlnaHQpXSxcbl0pO1xuIiwiaW1wb3J0IHtpc01hdGNoTWVkaWFDaGFuZ2VFdmVudExpc3RlbmVyU3VwcG9ydGVkfSBmcm9tICcuL3BsYXRmb3JtJztcblxuZGVjbGFyZSBjb25zdCBfX1RFU1RfXzogYm9vbGVhbjtcbmxldCBvdmVycmlkZTogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuXG5sZXQgcXVlcnk6IE1lZGlhUXVlcnlMaXN0IHwgbnVsbCA9IG51bGw7XG5jb25zdCBvbkNoYW5nZTogKHttYXRjaGVzfToge21hdGNoZXM6IGJvb2xlYW59KSA9PiB2b2lkID0gKHttYXRjaGVzfSkgPT4gbGlzdGVuZXJzLmZvckVhY2goKGxpc3RlbmVyKSA9PiBsaXN0ZW5lcihtYXRjaGVzKSk7XG5jb25zdCBsaXN0ZW5lcnMgPSBuZXcgU2V0PChpc0Rhcms6IGJvb2xlYW4pID0+IHZvaWQ+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBydW5Db2xvclNjaGVtZUNoYW5nZURldGVjdG9yKGNhbGxiYWNrOiAoaXNEYXJrOiBib29sZWFuKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgbGlzdGVuZXJzLmFkZChjYWxsYmFjayk7XG4gICAgaWYgKHF1ZXJ5KSB7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG4gICAgcXVlcnkgPSBtYXRjaE1lZGlhKCcocHJlZmVycy1jb2xvci1zY2hlbWU6IGRhcmspJyk7XG4gICAgaWYgKGlzTWF0Y2hNZWRpYUNoYW5nZUV2ZW50TGlzdGVuZXJTdXBwb3J0ZWQpIHtcbiAgICAgICAgLy8gTWVkaWFRdWVyeUxpc3QgY2hhbmdlIGV2ZW50IGlzIG5vdCBjYW5jZWxsYWJsZSBhbmQgZG9lcyBub3QgYnViYmxlXG4gICAgICAgIHF1ZXJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIG9uQ2hhbmdlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBxdWVyeS5hZGRMaXN0ZW5lcihvbkNoYW5nZSk7XG4gICAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RvcENvbG9yU2NoZW1lQ2hhbmdlRGV0ZWN0b3IoKTogdm9pZCB7XG4gICAgaWYgKCFxdWVyeSB8fCAhb25DaGFuZ2UpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoaXNNYXRjaE1lZGlhQ2hhbmdlRXZlbnRMaXN0ZW5lclN1cHBvcnRlZCkge1xuICAgICAgICBxdWVyeS5yZW1vdmVFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCBvbkNoYW5nZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgcXVlcnkucmVtb3ZlTGlzdGVuZXIob25DaGFuZ2UpO1xuICAgIH1cbiAgICBsaXN0ZW5lcnMuY2xlYXIoKTtcbiAgICBxdWVyeSA9IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBlbXVsYXRlQ29sb3JTY2hlbWUoY29sb3JTY2hlbWU6ICdsaWdodCcgfCAnZGFyaycpOiB2b2lkIHtcbiAgICBpZiAoX19URVNUX18pIHtcbiAgICAgICAgY29uc3QgaXNEYXJrID0gY29sb3JTY2hlbWUgPT09ICdkYXJrJztcbiAgICAgICAgb3ZlcnJpZGUgPSBpc0Rhcms7XG4gICAgICAgIGxpc3RlbmVycy5mb3JFYWNoKChsKSA9PiBsKGlzRGFyaykpO1xuICAgIH1cbn1cblxuZXhwb3J0IGNvbnN0IGlzU3lzdGVtRGFya01vZGVFbmFibGVkID0gKCk6IGJvb2xlYW4gPT4gKF9fVEVTVF9fICYmIHR5cGVvZiBvdmVycmlkZSA9PT0gJ2Jvb2xlYW4nKSA/IG92ZXJyaWRlIDogKHF1ZXJ5IHx8IG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKSkubWF0Y2hlcztcbiIsImV4cG9ydCBpbnRlcmZhY2UgVGV4dFJhbmdlIHtcbiAgICBzdGFydDogbnVtYmVyO1xuICAgIGVuZDogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dFBvc2l0aW9uTWVzc2FnZSh0ZXh0OiBzdHJpbmcsIGluZGV4OiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGlmICghaXNGaW5pdGUoaW5kZXgpKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgV3JvbmcgY2hhciBpbmRleCAke2luZGV4fWApO1xuICAgIH1cbiAgICBsZXQgbWVzc2FnZSA9ICcnO1xuICAgIGxldCBsaW5lID0gMDtcbiAgICBsZXQgcHJldkxuOiBudW1iZXI7XG4gICAgbGV0IG5leHRMbiA9IDA7XG4gICAgZG8ge1xuICAgICAgICBsaW5lKys7XG4gICAgICAgIHByZXZMbiA9IG5leHRMbjtcbiAgICAgICAgbmV4dExuID0gdGV4dC5pbmRleE9mKCdcXG4nLCBwcmV2TG4gKyAxKTtcbiAgICB9IHdoaWxlIChuZXh0TG4gPj0gMCAmJiBuZXh0TG4gPD0gaW5kZXgpO1xuICAgIGNvbnN0IGNvbHVtbiA9IGluZGV4IC0gcHJldkxuO1xuICAgIG1lc3NhZ2UgKz0gYGxpbmUgJHtsaW5lfSwgY29sdW1uICR7Y29sdW1ufWA7XG4gICAgbWVzc2FnZSArPSAnXFxuJztcbiAgICBpZiAoaW5kZXggPCB0ZXh0Lmxlbmd0aCkge1xuICAgICAgICBtZXNzYWdlICs9IHRleHQuc3Vic3RyaW5nKHByZXZMbiArIDEsIG5leHRMbik7XG4gICAgfSBlbHNlIHtcbiAgICAgICAgbWVzc2FnZSArPSB0ZXh0LnN1YnN0cmluZyh0ZXh0Lmxhc3RJbmRleE9mKCdcXG4nKSArIDEpO1xuICAgIH1cbiAgICBtZXNzYWdlICs9ICdcXG4nO1xuICAgIG1lc3NhZ2UgKz0gYCR7bmV3IEFycmF5KGNvbHVtbikuam9pbignLScpfV5gO1xuICAgIHJldHVybiBtZXNzYWdlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VGV4dERpZmZJbmRleChhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gICAgY29uc3Qgc2hvcnQgPSBNYXRoLm1pbihhLmxlbmd0aCwgYi5sZW5ndGgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2hvcnQ7IGkrKykge1xuICAgICAgICBpZiAoYVtpXSAhPT0gYltpXSkge1xuICAgICAgICAgICAgcmV0dXJuIGk7XG4gICAgICAgIH1cbiAgICB9XG4gICAgaWYgKGEubGVuZ3RoICE9PSBiLmxlbmd0aCkge1xuICAgICAgICByZXR1cm4gc2hvcnQ7XG4gICAgfVxuICAgIHJldHVybiAtMTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQXJyYXkodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICAgIHJldHVybiB0ZXh0LnJlcGxhY2UoL1xcci9nLCAnJylcbiAgICAgICAgLnNwbGl0KCdcXG4nKVxuICAgICAgICAubWFwKChzKSA9PiBzLnRyaW0oKSlcbiAgICAgICAgLmZpbHRlcigocykgPT4gcyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRBcnJheShhcnI6IHJlYWRvbmx5IHN0cmluZ1tdKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYXJyLmNvbmNhdCgnJykuam9pbignXFxuJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzKHJlZ2V4OiBSZWdFeHAsIGlucHV0OiBzdHJpbmcsIGdyb3VwID0gMCk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBtYXRjaGVzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKG1bZ3JvdXBdKTtcbiAgICB9XG4gICAgcmV0dXJuIG1hdGNoZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYXRjaGVzV2l0aE9mZnNldHMocmVnZXg6IFJlZ0V4cCwgaW5wdXQ6IHN0cmluZywgZ3JvdXAgPSAwKTogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiB7XG4gICAgY29uc3QgbWF0Y2hlczogQXJyYXk8e3RleHQ6IHN0cmluZzsgb2Zmc2V0OiBudW1iZXJ9PiA9IFtdO1xuICAgIGxldCBtOiBSZWdFeHBNYXRjaEFycmF5IHwgbnVsbDtcbiAgICB3aGlsZSAoKG0gPSByZWdleC5leGVjKGlucHV0KSkpIHtcbiAgICAgICAgbWF0Y2hlcy5wdXNoKHt0ZXh0OiBtW2dyb3VwXSwgb2Zmc2V0OiBtLmluZGV4IX0pO1xuICAgIH1cbiAgICByZXR1cm4gbWF0Y2hlcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFN0cmluZ1NpemUodmFsdWU6IHN0cmluZyk6IG51bWJlciB7XG4gICAgcmV0dXJuIHZhbHVlLmxlbmd0aCAqIDI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRIYXNoQ29kZSh0ZXh0OiBzdHJpbmcpOiBudW1iZXIge1xuICAgIGNvbnN0IGxlbiA9IHRleHQubGVuZ3RoO1xuICAgIGxldCBoYXNoID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgICAgIGhhc2ggPSAoKGhhc2ggPDwgNSkgLSBoYXNoICsgYykgJiA0Mjk0OTY3Mjk1O1xuICAgIH1cbiAgICByZXR1cm4gaGFzaDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVzY2FwZVJlZ0V4cFNwZWNpYWxDaGFycyhpbnB1dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gaW5wdXQucmVwbGFjZUFsbCgvW1xcXiQuKis/XFwoXFwpXFxbXFxde318XFwtXFxcXF0vZywgJ1xcXFwkJicpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0UGFyZW50aGVzZXNSYW5nZShpbnB1dDogc3RyaW5nLCBzZWFyY2hTdGFydEluZGV4ID0gMCk6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIHJldHVybiBnZXRPcGVuQ2xvc2VSYW5nZShpbnB1dCwgc2VhcmNoU3RhcnRJbmRleCwgJygnLCAnKScsIFtdKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldE9wZW5DbG9zZVJhbmdlKFxuICAgIGlucHV0OiBzdHJpbmcsXG4gICAgc2VhcmNoU3RhcnRJbmRleDogbnVtYmVyLFxuICAgIG9wZW5Ub2tlbjogc3RyaW5nLFxuICAgIGNsb3NlVG9rZW46IHN0cmluZyxcbiAgICBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSxcbik6IFRleHRSYW5nZSB8IG51bGwge1xuICAgIGxldCBpbmRleE9mOiAodG9rZW46IHN0cmluZywgcG9zOiBudW1iZXIpID0+IG51bWJlcjtcbiAgICBpZiAoZXhjbHVkZVJhbmdlcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgaW5kZXhPZiA9ICh0b2tlbjogc3RyaW5nLCBwb3M6IG51bWJlcikgPT4gaW5wdXQuaW5kZXhPZih0b2tlbiwgcG9zKTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBpbmRleE9mID0gKHRva2VuOiBzdHJpbmcsIHBvczogbnVtYmVyKSA9PiBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCB0b2tlbiwgcG9zLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG5cbiAgICBjb25zdCB7bGVuZ3RofSA9IGlucHV0O1xuICAgIGxldCBkZXB0aCA9IDA7XG4gICAgbGV0IGZpcnN0T3BlbkluZGV4ID0gLTE7XG4gICAgZm9yIChsZXQgaSA9IHNlYXJjaFN0YXJ0SW5kZXg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBmaXJzdE9wZW5JbmRleCA9IG9wZW5JbmRleDtcbiAgICAgICAgICAgIGRlcHRoKys7XG4gICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc3QgY2xvc2VJbmRleCA9IGluZGV4T2YoY2xvc2VUb2tlbiwgaSk7XG4gICAgICAgICAgICBpZiAoY2xvc2VJbmRleCA8IDApIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IG9wZW5JbmRleCA9IGluZGV4T2Yob3BlblRva2VuLCBpKTtcbiAgICAgICAgICAgIGlmIChvcGVuSW5kZXggPCAwIHx8IGNsb3NlSW5kZXggPD0gb3BlbkluZGV4KSB7XG4gICAgICAgICAgICAgICAgZGVwdGgtLTtcbiAgICAgICAgICAgICAgICBpZiAoZGVwdGggPT09IDApIHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIHtzdGFydDogZmlyc3RPcGVuSW5kZXgsIGVuZDogY2xvc2VJbmRleCArIDF9O1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBpID0gY2xvc2VJbmRleDtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgZGVwdGgrKztcbiAgICAgICAgICAgICAgICBpID0gb3BlbkluZGV4O1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBpbmRleE9mRXhjbHVkaW5nKGlucHV0OiBzdHJpbmcsIHNlYXJjaDogc3RyaW5nLCBwb3NpdGlvbjogbnVtYmVyLCBleGNsdWRlUmFuZ2VzOiBUZXh0UmFuZ2VbXSkge1xuICAgIGNvbnN0IGkgPSBpbnB1dC5pbmRleE9mKHNlYXJjaCwgcG9zaXRpb24pO1xuICAgIGNvbnN0IGV4Y2x1c2lvbiA9IGV4Y2x1ZGVSYW5nZXMuZmluZCgocikgPT4gaSA+PSByLnN0YXJ0ICYmIGkgPCByLmVuZCk7XG4gICAgaWYgKGV4Y2x1c2lvbikge1xuICAgICAgICByZXR1cm4gaW5kZXhPZkV4Y2x1ZGluZyhpbnB1dCwgc2VhcmNoLCBleGNsdXNpb24uZW5kLCBleGNsdWRlUmFuZ2VzKTtcbiAgICB9XG4gICAgcmV0dXJuIGk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdEV4Y2x1ZGluZyhpbnB1dDogc3RyaW5nLCBzZXBhcmF0b3I6IHN0cmluZywgZXhjbHVkZVJhbmdlczogVGV4dFJhbmdlW10pOiBzdHJpbmdbXSB7XG4gICAgY29uc3QgcGFydHM6IHN0cmluZ1tdID0gW107XG4gICAgbGV0IGNvbW1hSW5kZXggPSAtMTtcbiAgICBsZXQgY3VyckluZGV4ID0gMDtcbiAgICB3aGlsZSAoKGNvbW1hSW5kZXggPSBpbmRleE9mRXhjbHVkaW5nKGlucHV0LCBzZXBhcmF0b3IsIGN1cnJJbmRleCwgZXhjbHVkZVJhbmdlcykpID49IDApIHtcbiAgICAgICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4LCBjb21tYUluZGV4KS50cmltKCkpO1xuICAgICAgICBjdXJySW5kZXggPSBjb21tYUluZGV4ICsgMTtcbiAgICB9XG4gICAgcGFydHMucHVzaChpbnB1dC5zdWJzdHJpbmcoY3VyckluZGV4KS50cmltKCkpO1xuICAgIHJldHVybiBwYXJ0cztcbn1cbiIsImltcG9ydCB7ZXZhbE1hdGh9IGZyb20gJy4vbWF0aC1ldmFsJztcbmltcG9ydCB7aXNTeXN0ZW1EYXJrTW9kZUVuYWJsZWR9IGZyb20gJy4vbWVkaWEtcXVlcnknO1xuaW1wb3J0IHtnZXRQYXJlbnRoZXNlc1JhbmdlfSBmcm9tICcuL3RleHQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJHQkEge1xuICAgIHI6IG51bWJlcjtcbiAgICBnOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xuICAgIGE/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSFNMQSB7XG4gICAgaDogbnVtYmVyO1xuICAgIHM6IG51bWJlcjtcbiAgICBsOiBudW1iZXI7XG4gICAgYT86IG51bWJlcjtcbn1cblxuY29uc3QgaHNsYVBhcnNlQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgSFNMQT4oKTtcbmNvbnN0IHJnYmFQYXJzZUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFJHQkE+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbG9yV2l0aENhY2hlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgICRjb2xvciA9ICRjb2xvci50cmltKCk7XG4gICAgaWYgKHJnYmFQYXJzZUNhY2hlLmhhcygkY29sb3IpKSB7XG4gICAgICAgIHJldHVybiByZ2JhUGFyc2VDYWNoZS5nZXQoJGNvbG9yKSE7XG4gICAgfVxuICAgIC8vIFdlIGNhbm5vdCBfcmVhbGx5XyBwYXJzZSBhbnkgY29sb3Igd2hpY2ggaGFzIHRoZSBjYWxjKCkgZXhwcmVzc2lvbixcbiAgICAvLyBzbyB3ZSB0cnkgb3VyIGJlc3QgdG8gcmVtb3ZlIHRob3NlIGFuZCB0aGVuIHBhcnNlIHRoZSB2YWx1ZS5cbiAgICBpZiAoJGNvbG9yLmluY2x1ZGVzKCdjYWxjKCcpKSB7XG4gICAgICAgICRjb2xvciA9IGxvd2VyQ2FsY0V4cHJlc3Npb24oJGNvbG9yKTtcbiAgICB9XG4gICAgY29uc3QgY29sb3IgPSBwYXJzZSgkY29sb3IpO1xuICAgIGlmIChjb2xvcikge1xuICAgICAgICByZ2JhUGFyc2VDYWNoZS5zZXQoJGNvbG9yLCBjb2xvcik7XG4gICAgICAgIHJldHVybiBjb2xvcjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVRvSFNMV2l0aENhY2hlKGNvbG9yOiBzdHJpbmcpOiBIU0xBIHwgbnVsbCB7XG4gICAgaWYgKGhzbGFQYXJzZUNhY2hlLmhhcyhjb2xvcikpIHtcbiAgICAgICAgcmV0dXJuIGhzbGFQYXJzZUNhY2hlLmdldChjb2xvcikhO1xuICAgIH1cbiAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKGNvbG9yKTtcbiAgICBpZiAoIXJnYikge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgaHNsID0gcmdiVG9IU0wocmdiKTtcbiAgICBoc2xhUGFyc2VDYWNoZS5zZXQoY29sb3IsIGhzbCk7XG4gICAgcmV0dXJuIGhzbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsZWFyQ29sb3JDYWNoZSgpOiB2b2lkIHtcbiAgICBoc2xhUGFyc2VDYWNoZS5jbGVhcigpO1xuICAgIHJnYmFQYXJzZUNhY2hlLmNsZWFyKCk7XG59XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL0hTTF9hbmRfSFNWXG5leHBvcnQgZnVuY3Rpb24gaHNsVG9SR0Ioe2gsIHMsIGwsIGEgPSAxfTogSFNMQSk6IFJHQkEge1xuICAgIGlmIChzID09PSAwKSB7XG4gICAgICAgIGNvbnN0IFtyLCBiLCBnXSA9IFtsLCBsLCBsXS5tYXAoKHgpID0+IE1hdGgucm91bmQoeCAqIDI1NSkpO1xuICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgIH1cblxuICAgIGNvbnN0IGMgPSAoMSAtIE1hdGguYWJzKDIgKiBsIC0gMSkpICogcztcbiAgICBjb25zdCB4ID0gYyAqICgxIC0gTWF0aC5hYnMoKGggLyA2MCkgJSAyIC0gMSkpO1xuICAgIGNvbnN0IG0gPSBsIC0gYyAvIDI7XG4gICAgY29uc3QgW3IsIGcsIGJdID0gKFxuICAgICAgICBoIDwgNjAgPyBbYywgeCwgMF0gOlxuICAgICAgICAgICAgaCA8IDEyMCA/IFt4LCBjLCAwXSA6XG4gICAgICAgICAgICAgICAgaCA8IDE4MCA/IFswLCBjLCB4XSA6XG4gICAgICAgICAgICAgICAgICAgIGggPCAyNDAgPyBbMCwgeCwgY10gOlxuICAgICAgICAgICAgICAgICAgICAgICAgaCA8IDMwMCA/IFt4LCAwLCBjXSA6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgW2MsIDAsIHhdXG4gICAgKS5tYXAoKG4pID0+IE1hdGgucm91bmQoKG4gKyBtKSAqIDI1NSkpO1xuXG4gICAgcmV0dXJuIHtyLCBnLCBiLCBhfTtcbn1cblxuLy8gaHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvSFNMX2FuZF9IU1ZcbmV4cG9ydCBmdW5jdGlvbiByZ2JUb0hTTCh7cjogcjI1NSwgZzogZzI1NSwgYjogYjI1NSwgYSA9IDF9OiBSR0JBKTogSFNMQSB7XG4gICAgY29uc3QgciA9IHIyNTUgLyAyNTU7XG4gICAgY29uc3QgZyA9IGcyNTUgLyAyNTU7XG4gICAgY29uc3QgYiA9IGIyNTUgLyAyNTU7XG5cbiAgICBjb25zdCBtYXggPSBNYXRoLm1heChyLCBnLCBiKTtcbiAgICBjb25zdCBtaW4gPSBNYXRoLm1pbihyLCBnLCBiKTtcbiAgICBjb25zdCBjID0gbWF4IC0gbWluO1xuXG4gICAgY29uc3QgbCA9IChtYXggKyBtaW4pIC8gMjtcblxuICAgIGlmIChjID09PSAwKSB7XG4gICAgICAgIHJldHVybiB7aDogMCwgczogMCwgbCwgYX07XG4gICAgfVxuXG4gICAgbGV0IGggPSAoXG4gICAgICAgIG1heCA9PT0gciA/ICgoKGcgLSBiKSAvIGMpICUgNikgOlxuICAgICAgICAgICAgbWF4ID09PSBnID8gKChiIC0gcikgLyBjICsgMikgOlxuICAgICAgICAgICAgICAgICgociAtIGcpIC8gYyArIDQpXG4gICAgKSAqIDYwO1xuICAgIGlmIChoIDwgMCkge1xuICAgICAgICBoICs9IDM2MDtcbiAgICB9XG5cbiAgICBjb25zdCBzID0gYyAvICgxIC0gTWF0aC5hYnMoMiAqIGwgLSAxKSk7XG5cbiAgICByZXR1cm4ge2gsIHMsIGwsIGF9O1xufVxuXG5mdW5jdGlvbiB0b0ZpeGVkKG46IG51bWJlciwgZGlnaXRzID0gMCk6IHN0cmluZyB7XG4gICAgY29uc3QgZml4ZWQgPSBuLnRvRml4ZWQoZGlnaXRzKTtcbiAgICBpZiAoZGlnaXRzID09PSAwKSB7XG4gICAgICAgIHJldHVybiBmaXhlZDtcbiAgICB9XG4gICAgY29uc3QgZG90ID0gZml4ZWQuaW5kZXhPZignLicpO1xuICAgIGlmIChkb3QgPj0gMCkge1xuICAgICAgICBjb25zdCB6ZXJvc01hdGNoID0gZml4ZWQubWF0Y2goLzArJC8pO1xuICAgICAgICBpZiAoemVyb3NNYXRjaCkge1xuICAgICAgICAgICAgaWYgKHplcm9zTWF0Y2guaW5kZXggPT09IGRvdCArIDEpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIGRvdCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gZml4ZWQuc3Vic3RyaW5nKDAsIHplcm9zTWF0Y2guaW5kZXgpO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBmaXhlZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJnYlRvU3RyaW5nKHJnYjogUkdCQSk6IHN0cmluZyB7XG4gICAgY29uc3Qge3IsIGcsIGIsIGF9ID0gcmdiO1xuICAgIGlmIChhICE9IG51bGwgJiYgYSA8IDEpIHtcbiAgICAgICAgcmV0dXJuIGByZ2JhKCR7dG9GaXhlZChyKX0sICR7dG9GaXhlZChnKX0sICR7dG9GaXhlZChiKX0sICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGByZ2IoJHt0b0ZpeGVkKHIpfSwgJHt0b0ZpeGVkKGcpfSwgJHt0b0ZpeGVkKGIpfSlgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmdiVG9IZXhTdHJpbmcoe3IsIGcsIGIsIGF9OiBSR0JBKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCMkeyhhICE9IG51bGwgJiYgYSA8IDEgPyBbciwgZywgYiwgTWF0aC5yb3VuZChhICogMjU1KV0gOiBbciwgZywgYl0pLm1hcCgoeCkgPT4ge1xuICAgICAgICByZXR1cm4gYCR7eCA8IDE2ID8gJzAnIDogJyd9JHt4LnRvU3RyaW5nKDE2KX1gO1xuICAgIH0pLmpvaW4oJycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBoc2xUb1N0cmluZyhoc2w6IEhTTEEpOiBzdHJpbmcge1xuICAgIGNvbnN0IHtoLCBzLCBsLCBhfSA9IGhzbDtcbiAgICBpZiAoYSAhPSBudWxsICYmIGEgPCAxKSB7XG4gICAgICAgIHJldHVybiBgaHNsYSgke3RvRml4ZWQoaCl9LCAke3RvRml4ZWQocyAqIDEwMCl9JSwgJHt0b0ZpeGVkKGwgKiAxMDApfSUsICR7dG9GaXhlZChhLCAyKX0pYDtcbiAgICB9XG4gICAgcmV0dXJuIGBoc2woJHt0b0ZpeGVkKGgpfSwgJHt0b0ZpeGVkKHMgKiAxMDApfSUsICR7dG9GaXhlZChsICogMTAwKX0lKWA7XG59XG5cbmNvbnN0IHJnYk1hdGNoID0gL15yZ2JhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhzbE1hdGNoID0gL15oc2xhP1xcKFteXFwoXFwpXStcXCkkLztcbmNvbnN0IGhleE1hdGNoID0gL14jWzAtOWEtZl0rJC9pO1xuXG5jb25zdCBzdXBwb3J0ZWRDb2xvckZ1bmNzID0gW1xuICAgICdjb2xvcicsXG4gICAgJ2NvbG9yLW1peCcsXG4gICAgJ2h3YicsXG4gICAgJ2xhYicsXG4gICAgJ2xjaCcsXG4gICAgJ29rbGFiJyxcbiAgICAnb2tsY2gnLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlKCRjb2xvcjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IGMgPSAkY29sb3IudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgaWYgKGMuaW5jbHVkZXMoJyhmcm9tICcpKSB7XG4gICAgICAgIGlmIChjLmluZGV4T2YoJyhmcm9tJykgIT09IGMubGFzdEluZGV4T2YoJyhmcm9tJykpIHtcbiAgICAgICAgICAgIHJldHVybiBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKHJnYk1hdGNoKSkge1xuICAgICAgICBpZiAoYy5zdGFydHNXaXRoKCdyZ2IoIycpIHx8IGMuc3RhcnRzV2l0aCgncmdiYSgjJykpIHtcbiAgICAgICAgICAgIGlmIChjLmxhc3RJbmRleE9mKCdyZ2InKSA+IDApIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJldHVybiBkb21QYXJzZUNvbG9yKGMpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBwYXJzZVJHQihjKTtcbiAgICB9XG5cbiAgICBpZiAoYy5tYXRjaChoc2xNYXRjaCkpIHtcbiAgICAgICAgcmV0dXJuIHBhcnNlSFNMKGMpO1xuICAgIH1cblxuICAgIGlmIChjLm1hdGNoKGhleE1hdGNoKSkge1xuICAgICAgICByZXR1cm4gcGFyc2VIZXgoYyk7XG4gICAgfVxuXG4gICAgaWYgKGtub3duQ29sb3JzLmhhcyhjKSkge1xuICAgICAgICByZXR1cm4gZ2V0Q29sb3JCeU5hbWUoYyk7XG4gICAgfVxuXG4gICAgaWYgKHN5c3RlbUNvbG9ycy5oYXMoYykpIHtcbiAgICAgICAgcmV0dXJuIGdldFN5c3RlbUNvbG9yKGMpO1xuICAgIH1cblxuICAgIGlmIChjID09PSAndHJhbnNwYXJlbnQnKSB7XG4gICAgICAgIHJldHVybiB7cjogMCwgZzogMCwgYjogMCwgYTogMH07XG4gICAgfVxuXG4gICAgaWYgKFxuICAgICAgICBjLmVuZHNXaXRoKCcpJykgJiZcbiAgICAgICAgc3VwcG9ydGVkQ29sb3JGdW5jcy5zb21lKFxuICAgICAgICAgICAgKGZuKSA9PiBjLnN0YXJ0c1dpdGgoZm4pICYmIGNbZm4ubGVuZ3RoXSA9PT0gJygnICYmIGMubGFzdEluZGV4T2YoZm4pID09PSAwXG4gICAgICAgIClcbiAgICApIHtcbiAgICAgICAgcmV0dXJuIGRvbVBhcnNlQ29sb3IoYyk7XG4gICAgfVxuXG4gICAgaWYgKGMuc3RhcnRzV2l0aCgnbGlnaHQtZGFyaygnKSAmJiBjLmVuZHNXaXRoKCcpJykpIHtcbiAgICAgICAgLy8gbGlnaHQtZGFyayhbY29sb3IoKV0sIFtjb2xvcigpXSlcbiAgICAgICAgY29uc3QgbWF0Y2ggPSBjLm1hdGNoKC9ebGlnaHQtZGFya1xcKFxccyooW2Etel0rKFxcKC4qXFwpKT8pLFxccyooW2Etel0rKFxcKC4qXFwpKT8pXFxzKlxcKSQvKTtcbiAgICAgICAgaWYgKG1hdGNoKSB7XG4gICAgICAgICAgICBjb25zdCBzY2hlbWVDb2xvciA9IGlzU3lzdGVtRGFya01vZGVFbmFibGVkKCkgPyBtYXRjaFszXSA6IG1hdGNoWzFdO1xuICAgICAgICAgICAgcmV0dXJuIHBhcnNlKHNjaGVtZUNvbG9yKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXROdW1iZXJzKCRjb2xvcjogc3RyaW5nKSB7XG4gICAgY29uc3QgbnVtYmVyczogc3RyaW5nW10gPSBbXTtcbiAgICBsZXQgcHJldlBvcyA9IDA7XG4gICAgbGV0IGlzTWluaW5nID0gZmFsc2U7XG4gICAgLy8gR2V0IHRoZSBmaXJzdCBgKGAuXG4gICAgY29uc3Qgc3RhcnRJbmRleCA9ICRjb2xvci5pbmRleE9mKCcoJyk7XG4gICAgJGNvbG9yID0gJGNvbG9yLnN1YnN0cmluZyhzdGFydEluZGV4ICsgMSwgJGNvbG9yLmxlbmd0aCAtIDEpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgJGNvbG9yLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGMgPSAkY29sb3JbaV07XG4gICAgICAgIC8vIENoZWNrIGlmIGBjYCBpcyBhIGRpZ2l0LlxuICAgICAgICBpZiAoYyA+PSAnMCcgJiYgYyA8PSAnOScgfHwgYyA9PT0gJy4nIHx8IGMgPT09ICcrJyB8fCBjID09PSAnLScpIHtcbiAgICAgICAgICAgIC8vIEVuYWJsZSB0aGUgbWluaW5nIGZsYWcuXG4gICAgICAgICAgICBpc01pbmluZyA9IHRydWU7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNNaW5pbmcgJiYgKGMgPT09ICcgJyB8fCBjID09PSAnLCcgfHwgYyA9PT0gJy8nKSkge1xuICAgICAgICAgICAgLy8gaXNNaW5pbmcgaXMgdHJ1ZSBhbmQgd2UgZ290IGEgdGVybWluYXRpbmdcbiAgICAgICAgICAgIC8vIGNoYXJhY3Rlci4gU28gd2UgY2FuIHB1c2ggdGhlIGN1cnJlbnQgbnVtYmVyXG4gICAgICAgICAgICAvLyBpbnRvIHRoZSBhcnJheS5cbiAgICAgICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsIGkpKTtcbiAgICAgICAgICAgIC8vIERpc2FibGUgdGhlIG1pbmluZyBmbGFnLlxuICAgICAgICAgICAgaXNNaW5pbmcgPSBmYWxzZTtcbiAgICAgICAgICAgIC8vIEVuc3VyZSB0aGUgcHJldlBvcyBpcyBjb3JyZWN0LlxuICAgICAgICAgICAgcHJldlBvcyA9IGkgKyAxO1xuICAgICAgICB9IGVsc2UgaWYgKCFpc01pbmluZykge1xuICAgICAgICAgICAgLy8gRW5zdXJlIHRoZSBwcmV2UG9zIGlzIGNvcnJlY3QuXG4gICAgICAgICAgICBwcmV2UG9zID0gaSArIDE7XG4gICAgICAgIH1cbiAgICB9XG4gICAgLy8gUHVzaCB0aGUgbGFzdCBudW1iZXIuXG4gICAgaWYgKGlzTWluaW5nKSB7XG4gICAgICAgIG51bWJlcnMucHVzaCgkY29sb3Iuc3Vic3RyaW5nKHByZXZQb3MsICRjb2xvci5sZW5ndGgpKTtcbiAgICB9XG4gICAgcmV0dXJuIG51bWJlcnM7XG59XG5cbmZ1bmN0aW9uIGdldE51bWJlcnNGcm9tU3RyaW5nKHN0cjogc3RyaW5nLCByYW5nZTogbnVtYmVyW10sIHVuaXRzOiB7W3VuaXQ6IHN0cmluZ106IG51bWJlcn0pIHtcbiAgICBjb25zdCByYXcgPSBnZXROdW1iZXJzKHN0cik7XG4gICAgY29uc3QgdW5pdHNMaXN0ID0gT2JqZWN0LmVudHJpZXModW5pdHMpO1xuICAgIGNvbnN0IG51bWJlcnMgPSByYXcubWFwKChyKSA9PiByLnRyaW0oKSkubWFwKChyLCBpKSA9PiB7XG4gICAgICAgIGxldCBuOiBudW1iZXI7XG4gICAgICAgIGNvbnN0IHVuaXQgPSB1bml0c0xpc3QuZmluZCgoW3VdKSA9PiByLmVuZHNXaXRoKHUpKTtcbiAgICAgICAgaWYgKHVuaXQpIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIuc3Vic3RyaW5nKDAsIHIubGVuZ3RoIC0gdW5pdFswXS5sZW5ndGgpKSAvIHVuaXRbMV0gKiByYW5nZVtpXTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIG4gPSBwYXJzZUZsb2F0KHIpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyYW5nZVtpXSA+IDEpIHtcbiAgICAgICAgICAgIHJldHVybiBNYXRoLnJvdW5kKG4pO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBuO1xuICAgIH0pO1xuICAgIHJldHVybiBudW1iZXJzO1xufVxuXG5jb25zdCByZ2JSYW5nZSA9IFsyNTUsIDI1NSwgMjU1LCAxXTtcbmNvbnN0IHJnYlVuaXRzID0geyclJzogMTAwfTtcblxuZnVuY3Rpb24gcGFyc2VSR0IoJHJnYjogc3RyaW5nKTogUkdCQSB8IG51bGwge1xuICAgIGNvbnN0IFtyLCBnLCBiLCBhID0gMV0gPSBnZXROdW1iZXJzRnJvbVN0cmluZygkcmdiLCByZ2JSYW5nZSwgcmdiVW5pdHMpO1xuICAgIGlmIChyID09IG51bGwgfHwgZyA9PSBudWxsIHx8IGIgPT0gbnVsbCB8fCBhID09IG51bGwpIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiB7ciwgZywgYiwgYX07XG59XG5cbmNvbnN0IGhzbFJhbmdlID0gWzM2MCwgMSwgMSwgMV07XG5jb25zdCBoc2xVbml0cyA9IHsnJSc6IDEwMCwgJ2RlZyc6IDM2MCwgJ3JhZCc6IDIgKiBNYXRoLlBJLCAndHVybic6IDF9O1xuXG5mdW5jdGlvbiBwYXJzZUhTTCgkaHNsOiBzdHJpbmcpOiBSR0JBIHwgbnVsbCB7XG4gICAgY29uc3QgW2gsIHMsIGwsIGEgPSAxXSA9IGdldE51bWJlcnNGcm9tU3RyaW5nKCRoc2wsIGhzbFJhbmdlLCBoc2xVbml0cyk7XG4gICAgaWYgKGggPT0gbnVsbCB8fCBzID09IG51bGwgfHwgbCA9PSBudWxsIHx8IGEgPT0gbnVsbCkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcmV0dXJuIGhzbFRvUkdCKHtoLCBzLCBsLCBhfSk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlSGV4KCRoZXg6IHN0cmluZyk6IFJHQkEgfCBudWxsIHtcbiAgICBjb25zdCBoID0gJGhleC5zdWJzdHJpbmcoMSk7XG4gICAgc3dpdGNoIChoLmxlbmd0aCkge1xuICAgICAgICBjYXNlIDM6XG4gICAgICAgIGNhc2UgNDoge1xuICAgICAgICAgICAgY29uc3QgW3IsIGcsIGJdID0gWzAsIDEsIDJdLm1hcCgoaSkgPT4gcGFyc2VJbnQoYCR7aFtpXX0ke2hbaV19YCwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gMyA/IDEgOiAocGFyc2VJbnQoYCR7aFszXX0ke2hbM119YCwgMTYpIC8gMjU1KTtcbiAgICAgICAgICAgIHJldHVybiB7ciwgZywgYiwgYX07XG4gICAgICAgIH1cbiAgICAgICAgY2FzZSA2OlxuICAgICAgICBjYXNlIDg6IHtcbiAgICAgICAgICAgIGNvbnN0IFtyLCBnLCBiXSA9IFswLCAyLCA0XS5tYXAoKGkpID0+IHBhcnNlSW50KGguc3Vic3RyaW5nKGksIGkgKyAyKSwgMTYpKTtcbiAgICAgICAgICAgIGNvbnN0IGEgPSBoLmxlbmd0aCA9PT0gNiA/IDEgOiAocGFyc2VJbnQoaC5zdWJzdHJpbmcoNiwgOCksIDE2KSAvIDI1NSk7XG4gICAgICAgICAgICByZXR1cm4ge3IsIGcsIGIsIGF9O1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiBnZXRDb2xvckJ5TmFtZSgkY29sb3I6IHN0cmluZyk6IFJHQkEge1xuICAgIGNvbnN0IG4gPSBrbm93bkNvbG9ycy5nZXQoJGNvbG9yKSE7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgcjogKG4gPj4gMTYpICYgMjU1LFxuICAgICAgICBnOiAobiA+PiA4KSAmIDI1NSxcbiAgICAgICAgYjogKG4gPj4gMCkgJiAyNTUsXG4gICAgICAgIGE6IDEsXG4gICAgfTtcbn1cblxuZnVuY3Rpb24gZ2V0U3lzdGVtQ29sb3IoJGNvbG9yOiBzdHJpbmcpOiBSR0JBIHtcbiAgICBjb25zdCBuID0gc3lzdGVtQ29sb3JzLmdldCgkY29sb3IpITtcbiAgICByZXR1cm4ge1xuICAgICAgICByOiAobiA+PiAxNikgJiAyNTUsXG4gICAgICAgIGc6IChuID4+IDgpICYgMjU1LFxuICAgICAgICBiOiAobiA+PiAwKSAmIDI1NSxcbiAgICAgICAgYTogMSxcbiAgICB9O1xufVxuXG4vLyBsb3dlckNhbGNFeHByZXNzaW9uIGlzIGEgaGVscGVyIGZ1bmN0aW9uIHRoYXQgdHJpZXMgdG8gcmVtb3ZlIGBjYWxjKC4uLilgXG4vLyBleHByZXNzaW9ucyBmcm9tIHRoZSBnaXZlbiBzdHJpbmcuIEl0IGNhbiBvbmx5IGxvd2VyIGV4cHJlc3Npb25zIHRvIGEgY2VydGFpblxuLy8gZGVncmVlIHNvIHdlIGNhbiBrZWVwIHRoaXMgZnVuY3Rpb24gZWFzeSBhbmQgc2ltcGxlIHRvIHVuZGVyc3RhbmQuXG5leHBvcnQgZnVuY3Rpb24gbG93ZXJDYWxjRXhwcmVzc2lvbihjb2xvcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICAvLyBzZWFyY2hJbmRleCB3aWxsIGJlIHVzZWQgYXMgc2VhcmNoSW5kZXggYW5kIGFzIGEgXCJjdXJzb3JcIiB3aXRoaW5cbiAgICAvLyB0aGUgY2FsYyguLi4pIGV4cHJlc3Npb24uXG4gICAgbGV0IHNlYXJjaEluZGV4ID0gMDtcblxuICAgIC8vIFJlcGxhY2UgdGhlIGNvbnRlbnQgYmV0d2VlbiB0d28gaW5kaWNlcy5cbiAgICBjb25zdCByZXBsYWNlQmV0d2VlbkluZGljZXMgPSAoc3RhcnQ6IG51bWJlciwgZW5kOiBudW1iZXIsIHJlcGxhY2VtZW50OiBzdHJpbmcpID0+IHtcbiAgICAgICAgY29sb3IgPSBjb2xvci5zdWJzdHJpbmcoMCwgc3RhcnQpICsgcmVwbGFjZW1lbnQgKyBjb2xvci5zdWJzdHJpbmcoZW5kKTtcbiAgICB9O1xuXG4gICAgLy8gUnVuIHRoaXMgY29kZSB1bnRpbCBpdCBkb2Vzbid0IGZpbmQgYW55IGBjYWxjKC4uLilgLlxuICAgIHdoaWxlICgoc2VhcmNoSW5kZXggPSBjb2xvci5pbmRleE9mKCdjYWxjKCcpKSAhPT0gLTEpIHtcbiAgICAgICAgLy8gR2V0IHRoZSBwYXJlbnRoZXNlcyByYW5nZXMgb2YgYGNhbGMoLi4uKWAuXG4gICAgICAgIGNvbnN0IHJhbmdlID0gZ2V0UGFyZW50aGVzZXNSYW5nZShjb2xvciwgc2VhcmNoSW5kZXgpO1xuICAgICAgICBpZiAoIXJhbmdlKSB7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEdldCB0aGUgY29udGVudCBiZXR3ZWVuIHRoZSBwYXJlbnRoZXNlcy5cbiAgICAgICAgbGV0IHNsaWNlID0gY29sb3Iuc2xpY2UocmFuZ2Uuc3RhcnQgKyAxLCByYW5nZS5lbmQgLSAxKTtcbiAgICAgICAgLy8gRG9lcyB0aGUgY29udGVudCBpbmNsdWRlIGEgcGVyY2VudGFnZT9cbiAgICAgICAgY29uc3QgaW5jbHVkZXNQZXJjZW50YWdlID0gc2xpY2UuaW5jbHVkZXMoJyUnKTtcbiAgICAgICAgLy8gUmVtb3ZlIGFsbCBwZXJjZW50YWdlcy5cbiAgICAgICAgc2xpY2UgPSBzbGljZS5zcGxpdCgnJScpLmpvaW4oJycpO1xuXG4gICAgICAgIC8vIFBhc3MgdGhlIGNvbnRlbnQgdG8gdGhlIGV2YWxNYXRoIGxpYnJhcnkgYW5kIHJvdW5kIGl0cyBvdXRwdXQuXG4gICAgICAgIGNvbnN0IG91dHB1dCA9IE1hdGgucm91bmQoZXZhbE1hdGgoc2xpY2UpKTtcblxuICAgICAgICAvLyBSZXBsYWNlIGBjYWxjKC4uLilgIHdpdGggdGhlIHJlc3VsdC5cbiAgICAgICAgcmVwbGFjZUJldHdlZW5JbmRpY2VzKHJhbmdlLnN0YXJ0IC0gNCwgcmFuZ2UuZW5kLCBvdXRwdXQgKyAoaW5jbHVkZXNQZXJjZW50YWdlID8gJyUnIDogJycpKTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbG9yO1xufVxuXG5jb25zdCBrbm93bkNvbG9yczogTWFwPHN0cmluZywgbnVtYmVyPiA9IG5ldyBNYXAoT2JqZWN0LmVudHJpZXMoe1xuICAgIGFsaWNlYmx1ZTogMHhmMGY4ZmYsXG4gICAgYW50aXF1ZXdoaXRlOiAweGZhZWJkNyxcbiAgICBhcXVhOiAweDAwZmZmZixcbiAgICBhcXVhbWFyaW5lOiAweDdmZmZkNCxcbiAgICBhenVyZTogMHhmMGZmZmYsXG4gICAgYmVpZ2U6IDB4ZjVmNWRjLFxuICAgIGJpc3F1ZTogMHhmZmU0YzQsXG4gICAgYmxhY2s6IDB4MDAwMDAwLFxuICAgIGJsYW5jaGVkYWxtb25kOiAweGZmZWJjZCxcbiAgICBibHVlOiAweDAwMDBmZixcbiAgICBibHVldmlvbGV0OiAweDhhMmJlMixcbiAgICBicm93bjogMHhhNTJhMmEsXG4gICAgYnVybHl3b29kOiAweGRlYjg4NyxcbiAgICBjYWRldGJsdWU6IDB4NWY5ZWEwLFxuICAgIGNoYXJ0cmV1c2U6IDB4N2ZmZjAwLFxuICAgIGNob2NvbGF0ZTogMHhkMjY5MWUsXG4gICAgY29yYWw6IDB4ZmY3ZjUwLFxuICAgIGNvcm5mbG93ZXJibHVlOiAweDY0OTVlZCxcbiAgICBjb3Juc2lsazogMHhmZmY4ZGMsXG4gICAgY3JpbXNvbjogMHhkYzE0M2MsXG4gICAgY3lhbjogMHgwMGZmZmYsXG4gICAgZGFya2JsdWU6IDB4MDAwMDhiLFxuICAgIGRhcmtjeWFuOiAweDAwOGI4YixcbiAgICBkYXJrZ29sZGVucm9kOiAweGI4ODYwYixcbiAgICBkYXJrZ3JheTogMHhhOWE5YTksXG4gICAgZGFya2dyZXk6IDB4YTlhOWE5LFxuICAgIGRhcmtncmVlbjogMHgwMDY0MDAsXG4gICAgZGFya2toYWtpOiAweGJkYjc2YixcbiAgICBkYXJrbWFnZW50YTogMHg4YjAwOGIsXG4gICAgZGFya29saXZlZ3JlZW46IDB4NTU2YjJmLFxuICAgIGRhcmtvcmFuZ2U6IDB4ZmY4YzAwLFxuICAgIGRhcmtvcmNoaWQ6IDB4OTkzMmNjLFxuICAgIGRhcmtyZWQ6IDB4OGIwMDAwLFxuICAgIGRhcmtzYWxtb246IDB4ZTk5NjdhLFxuICAgIGRhcmtzZWFncmVlbjogMHg4ZmJjOGYsXG4gICAgZGFya3NsYXRlYmx1ZTogMHg0ODNkOGIsXG4gICAgZGFya3NsYXRlZ3JheTogMHgyZjRmNGYsXG4gICAgZGFya3NsYXRlZ3JleTogMHgyZjRmNGYsXG4gICAgZGFya3R1cnF1b2lzZTogMHgwMGNlZDEsXG4gICAgZGFya3Zpb2xldDogMHg5NDAwZDMsXG4gICAgZGVlcHBpbms6IDB4ZmYxNDkzLFxuICAgIGRlZXBza3libHVlOiAweDAwYmZmZixcbiAgICBkaW1ncmF5OiAweDY5Njk2OSxcbiAgICBkaW1ncmV5OiAweDY5Njk2OSxcbiAgICBkb2RnZXJibHVlOiAweDFlOTBmZixcbiAgICBmaXJlYnJpY2s6IDB4YjIyMjIyLFxuICAgIGZsb3JhbHdoaXRlOiAweGZmZmFmMCxcbiAgICBmb3Jlc3RncmVlbjogMHgyMjhiMjIsXG4gICAgZnVjaHNpYTogMHhmZjAwZmYsXG4gICAgZ2FpbnNib3JvOiAweGRjZGNkYyxcbiAgICBnaG9zdHdoaXRlOiAweGY4ZjhmZixcbiAgICBnb2xkOiAweGZmZDcwMCxcbiAgICBnb2xkZW5yb2Q6IDB4ZGFhNTIwLFxuICAgIGdyYXk6IDB4ODA4MDgwLFxuICAgIGdyZXk6IDB4ODA4MDgwLFxuICAgIGdyZWVuOiAweDAwODAwMCxcbiAgICBncmVlbnllbGxvdzogMHhhZGZmMmYsXG4gICAgaG9uZXlkZXc6IDB4ZjBmZmYwLFxuICAgIGhvdHBpbms6IDB4ZmY2OWI0LFxuICAgIGluZGlhbnJlZDogMHhjZDVjNWMsXG4gICAgaW5kaWdvOiAweDRiMDA4MixcbiAgICBpdm9yeTogMHhmZmZmZjAsXG4gICAga2hha2k6IDB4ZjBlNjhjLFxuICAgIGxhdmVuZGVyOiAweGU2ZTZmYSxcbiAgICBsYXZlbmRlcmJsdXNoOiAweGZmZjBmNSxcbiAgICBsYXduZ3JlZW46IDB4N2NmYzAwLFxuICAgIGxlbW9uY2hpZmZvbjogMHhmZmZhY2QsXG4gICAgbGlnaHRibHVlOiAweGFkZDhlNixcbiAgICBsaWdodGNvcmFsOiAweGYwODA4MCxcbiAgICBsaWdodGN5YW46IDB4ZTBmZmZmLFxuICAgIGxpZ2h0Z29sZGVucm9keWVsbG93OiAweGZhZmFkMixcbiAgICBsaWdodGdyYXk6IDB4ZDNkM2QzLFxuICAgIGxpZ2h0Z3JleTogMHhkM2QzZDMsXG4gICAgbGlnaHRncmVlbjogMHg5MGVlOTAsXG4gICAgbGlnaHRwaW5rOiAweGZmYjZjMSxcbiAgICBsaWdodHNhbG1vbjogMHhmZmEwN2EsXG4gICAgbGlnaHRzZWFncmVlbjogMHgyMGIyYWEsXG4gICAgbGlnaHRza3libHVlOiAweDg3Y2VmYSxcbiAgICBsaWdodHNsYXRlZ3JheTogMHg3Nzg4OTksXG4gICAgbGlnaHRzbGF0ZWdyZXk6IDB4Nzc4ODk5LFxuICAgIGxpZ2h0c3RlZWxibHVlOiAweGIwYzRkZSxcbiAgICBsaWdodHllbGxvdzogMHhmZmZmZTAsXG4gICAgbGltZTogMHgwMGZmMDAsXG4gICAgbGltZWdyZWVuOiAweDMyY2QzMixcbiAgICBsaW5lbjogMHhmYWYwZTYsXG4gICAgbWFnZW50YTogMHhmZjAwZmYsXG4gICAgbWFyb29uOiAweDgwMDAwMCxcbiAgICBtZWRpdW1hcXVhbWFyaW5lOiAweDY2Y2RhYSxcbiAgICBtZWRpdW1ibHVlOiAweDAwMDBjZCxcbiAgICBtZWRpdW1vcmNoaWQ6IDB4YmE1NWQzLFxuICAgIG1lZGl1bXB1cnBsZTogMHg5MzcwZGIsXG4gICAgbWVkaXVtc2VhZ3JlZW46IDB4M2NiMzcxLFxuICAgIG1lZGl1bXNsYXRlYmx1ZTogMHg3YjY4ZWUsXG4gICAgbWVkaXVtc3ByaW5nZ3JlZW46IDB4MDBmYTlhLFxuICAgIG1lZGl1bXR1cnF1b2lzZTogMHg0OGQxY2MsXG4gICAgbWVkaXVtdmlvbGV0cmVkOiAweGM3MTU4NSxcbiAgICBtaWRuaWdodGJsdWU6IDB4MTkxOTcwLFxuICAgIG1pbnRjcmVhbTogMHhmNWZmZmEsXG4gICAgbWlzdHlyb3NlOiAweGZmZTRlMSxcbiAgICBtb2NjYXNpbjogMHhmZmU0YjUsXG4gICAgbmF2YWpvd2hpdGU6IDB4ZmZkZWFkLFxuICAgIG5hdnk6IDB4MDAwMDgwLFxuICAgIG9sZGxhY2U6IDB4ZmRmNWU2LFxuICAgIG9saXZlOiAweDgwODAwMCxcbiAgICBvbGl2ZWRyYWI6IDB4NmI4ZTIzLFxuICAgIG9yYW5nZTogMHhmZmE1MDAsXG4gICAgb3JhbmdlcmVkOiAweGZmNDUwMCxcbiAgICBvcmNoaWQ6IDB4ZGE3MGQ2LFxuICAgIHBhbGVnb2xkZW5yb2Q6IDB4ZWVlOGFhLFxuICAgIHBhbGVncmVlbjogMHg5OGZiOTgsXG4gICAgcGFsZXR1cnF1b2lzZTogMHhhZmVlZWUsXG4gICAgcGFsZXZpb2xldHJlZDogMHhkYjcwOTMsXG4gICAgcGFwYXlhd2hpcDogMHhmZmVmZDUsXG4gICAgcGVhY2hwdWZmOiAweGZmZGFiOSxcbiAgICBwZXJ1OiAweGNkODUzZixcbiAgICBwaW5rOiAweGZmYzBjYixcbiAgICBwbHVtOiAweGRkYTBkZCxcbiAgICBwb3dkZXJibHVlOiAweGIwZTBlNixcbiAgICBwdXJwbGU6IDB4ODAwMDgwLFxuICAgIHJlYmVjY2FwdXJwbGU6IDB4NjYzMzk5LFxuICAgIHJlZDogMHhmZjAwMDAsXG4gICAgcm9zeWJyb3duOiAweGJjOGY4ZixcbiAgICByb3lhbGJsdWU6IDB4NDE2OWUxLFxuICAgIHNhZGRsZWJyb3duOiAweDhiNDUxMyxcbiAgICBzYWxtb246IDB4ZmE4MDcyLFxuICAgIHNhbmR5YnJvd246IDB4ZjRhNDYwLFxuICAgIHNlYWdyZWVuOiAweDJlOGI1NyxcbiAgICBzZWFzaGVsbDogMHhmZmY1ZWUsXG4gICAgc2llbm5hOiAweGEwNTIyZCxcbiAgICBzaWx2ZXI6IDB4YzBjMGMwLFxuICAgIHNreWJsdWU6IDB4ODdjZWViLFxuICAgIHNsYXRlYmx1ZTogMHg2YTVhY2QsXG4gICAgc2xhdGVncmF5OiAweDcwODA5MCxcbiAgICBzbGF0ZWdyZXk6IDB4NzA4MDkwLFxuICAgIHNub3c6IDB4ZmZmYWZhLFxuICAgIHNwcmluZ2dyZWVuOiAweDAwZmY3ZixcbiAgICBzdGVlbGJsdWU6IDB4NDY4MmI0LFxuICAgIHRhbjogMHhkMmI0OGMsXG4gICAgdGVhbDogMHgwMDgwODAsXG4gICAgdGhpc3RsZTogMHhkOGJmZDgsXG4gICAgdG9tYXRvOiAweGZmNjM0NyxcbiAgICB0dXJxdW9pc2U6IDB4NDBlMGQwLFxuICAgIHZpb2xldDogMHhlZTgyZWUsXG4gICAgd2hlYXQ6IDB4ZjVkZWIzLFxuICAgIHdoaXRlOiAweGZmZmZmZixcbiAgICB3aGl0ZXNtb2tlOiAweGY1ZjVmNSxcbiAgICB5ZWxsb3c6IDB4ZmZmZjAwLFxuICAgIHllbGxvd2dyZWVuOiAweDlhY2QzMixcbn0pKTtcblxuY29uc3Qgc3lzdGVtQ29sb3JzOiBNYXA8c3RyaW5nLCBudW1iZXI+ID0gbmV3IE1hcChPYmplY3QuZW50cmllcyh7XG4gICAgQWN0aXZlQm9yZGVyOiAweDNiOTlmYyxcbiAgICBBY3RpdmVDYXB0aW9uOiAweDAwMDAwMCxcbiAgICBBcHBXb3Jrc3BhY2U6IDB4YWFhYWFhLFxuICAgIEJhY2tncm91bmQ6IDB4NjM2M2NlLFxuICAgIEJ1dHRvbkZhY2U6IDB4ZmZmZmZmLFxuICAgIEJ1dHRvbkhpZ2hsaWdodDogMHhlOWU5ZTksXG4gICAgQnV0dG9uU2hhZG93OiAweDlmYTA5ZixcbiAgICBCdXR0b25UZXh0OiAweDAwMDAwMCxcbiAgICBDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgR3JheVRleHQ6IDB4N2Y3ZjdmLFxuICAgIEhpZ2hsaWdodDogMHhiMmQ3ZmYsXG4gICAgSGlnaGxpZ2h0VGV4dDogMHgwMDAwMDAsXG4gICAgSW5hY3RpdmVCb3JkZXI6IDB4ZmZmZmZmLFxuICAgIEluYWN0aXZlQ2FwdGlvbjogMHhmZmZmZmYsXG4gICAgSW5hY3RpdmVDYXB0aW9uVGV4dDogMHgwMDAwMDAsXG4gICAgSW5mb0JhY2tncm91bmQ6IDB4ZmJmY2M1LFxuICAgIEluZm9UZXh0OiAweDAwMDAwMCxcbiAgICBNZW51OiAweGY2ZjZmNixcbiAgICBNZW51VGV4dDogMHhmZmZmZmYsXG4gICAgU2Nyb2xsYmFyOiAweGFhYWFhYSxcbiAgICBUaHJlZUREYXJrU2hhZG93OiAweDAwMDAwMCxcbiAgICBUaHJlZURGYWNlOiAweGMwYzBjMCxcbiAgICBUaHJlZURIaWdobGlnaHQ6IDB4ZmZmZmZmLFxuICAgIFRocmVlRExpZ2h0U2hhZG93OiAweGZmZmZmZixcbiAgICBUaHJlZURTaGFkb3c6IDB4MDAwMDAwLFxuICAgIFdpbmRvdzogMHhlY2VjZWMsXG4gICAgV2luZG93RnJhbWU6IDB4YWFhYWFhLFxuICAgIFdpbmRvd1RleHQ6IDB4MDAwMDAwLFxuICAgICctd2Via2l0LWZvY3VzLXJpbmctY29sb3InOiAweGU1OTcwMCxcbn0pLm1hcCgoW2tleSwgdmFsdWVdKSA9PiBba2V5LnRvTG93ZXJDYXNlKCksIHZhbHVlXSBhcyBbc3RyaW5nLCBudW1iZXJdKSk7XG5cbi8vIGh0dHBzOi8vZW4ud2lraXBlZGlhLm9yZy93aWtpL1JlbGF0aXZlX2x1bWluYW5jZVxuZXhwb3J0IGZ1bmN0aW9uIGdldFNSR0JMaWdodG5lc3MocjogbnVtYmVyLCBnOiBudW1iZXIsIGI6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICgwLjIxMjYgKiByICsgMC43MTUyICogZyArIDAuMDcyMiAqIGIpIC8gMjU1O1xufVxuXG5sZXQgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbmxldCBjb250ZXh0OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG5cbmZ1bmN0aW9uIGRvbVBhcnNlQ29sb3IoJGNvbG9yOiBzdHJpbmcpIHtcbiAgICBpZiAoIWNvbnRleHQpIHtcbiAgICAgICAgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgICAgIGNhbnZhcy53aWR0aCA9IDE7XG4gICAgICAgIGNhbnZhcy5oZWlnaHQgPSAxO1xuICAgICAgICBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJywge3dpbGxSZWFkRnJlcXVlbnRseTogdHJ1ZX0pITtcbiAgICB9XG4gICAgY29udGV4dC5maWxsU3R5bGUgPSAkY29sb3I7XG4gICAgY29udGV4dC5maWxsUmVjdCgwLCAwLCAxLCAxKTtcbiAgICBjb25zdCBkID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgMSwgMSkuZGF0YTtcbiAgICBjb25zdCBjb2xvciA9IGByZ2JhKCR7ZFswXX0sICR7ZFsxXX0sICR7ZFsyXX0sICR7KGRbM10gLyAyNTUpLnRvRml4ZWQoMil9KWA7XG4gICAgcmV0dXJuIHBhcnNlUkdCKGNvbG9yKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCB7bWVyZ2VDbGFzcywgb21pdEF0dHJzfSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBUZXh0Qm94UHJvcHMgZXh0ZW5kcyBNYWxldmljLk5vZGVBdHRycyB7XG4gICAgdHlwZT86ICd0ZXh0JyB8ICd0aW1lJztcbiAgICBvbmlucHV0PzogKGU6IEV2ZW50ICYge3RhcmdldDogSFRNTElucHV0RWxlbWVudH0pID0+IHZvaWQ7XG4gICAgb25jaGFuZ2U/OiAoZTogRXZlbnQgJiB7dGFyZ2V0OiBIVE1MSW5wdXRFbGVtZW50fSkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gVGV4dEJveChwcm9wczogVGV4dEJveFByb3BzKSB7XG4gICAgY29uc3QgY2xzID0gbWVyZ2VDbGFzcygndGV4dGJveCcsIHByb3BzLmNsYXNzKTtcbiAgICBjb25zdCBhdHRycyA9IG9taXRBdHRycyhbJ2NsYXNzJywgJ3R5cGUnXSwgcHJvcHMpO1xuICAgIGNvbnN0IHR5cGUgPSBwcm9wcy50eXBlIHx8ICd0ZXh0JztcblxuICAgIHJldHVybiAoXG4gICAgICAgIDxpbnB1dCBjbGFzcz17Y2xzfSB0eXBlPXt0eXBlfSBzcGVsbGNoZWNrPVwiZmFsc2VcIiB7Li4uYXR0cnN9IC8+XG4gICAgKTtcbn1cbiIsImV4cG9ydCB0eXBlIE1hdHJpeDV4NSA9IFtcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgICBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdLFxuICAgIFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl1cbl07XG5cbmV4cG9ydCB0eXBlIE1hdHJpeDV4MSA9IFtcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXSxcbiAgICBbbnVtYmVyXVxuXTtcblxuZXhwb3J0IHR5cGUgTWF0cml4ID0gTWF0cml4NXg1IHwgTWF0cml4NXgxO1xuXG5leHBvcnQgZnVuY3Rpb24gc2NhbGUoeDogbnVtYmVyLCBpbkxvdzogbnVtYmVyLCBpbkhpZ2g6IG51bWJlciwgb3V0TG93OiBudW1iZXIsIG91dEhpZ2g6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuICh4IC0gaW5Mb3cpICogKG91dEhpZ2ggLSBvdXRMb3cpIC8gKGluSGlnaCAtIGluTG93KSArIG91dExvdztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsYW1wKHg6IG51bWJlciwgbWluOiBudW1iZXIsIG1heDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5taW4obWF4LCBNYXRoLm1heChtaW4sIHgpKTtcbn1cblxuLy8gTm90ZTogdGhlIGNhbGxlciBpcyByZXNwb25zaWJsZSBmb3IgZW5zdXJpbmcgdGhhdCBtYXRyaXggZGltZW5zaW9ucyBtYWtlIHNlbnNlXG5leHBvcnQgZnVuY3Rpb24gbXVsdGlwbHlNYXRyaWNlczxNIGV4dGVuZHMgTWF0cml4PihtMTogTWF0cml4NXg1LCBtMjogTWF0cml4NXg1IHwgTWF0cml4NXgxKTogTSB7XG4gICAgY29uc3QgcmVzdWx0OiBudW1iZXJbXVtdID0gW107XG4gICAgZm9yIChsZXQgaSA9IDAsIGxlbiA9IG0xLmxlbmd0aDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICAgIHJlc3VsdFtpXSA9IFtdO1xuICAgICAgICBmb3IgKGxldCBqID0gMCwgbGVuMiA9IG0yWzBdLmxlbmd0aDsgaiA8IGxlbjI7IGorKykge1xuICAgICAgICAgICAgbGV0IHN1bSA9IDA7XG4gICAgICAgICAgICBmb3IgKGxldCBrID0gMCwgbGVuMyA9IG0xWzBdLmxlbmd0aDsgayA8IGxlbjM7IGsrKykge1xuICAgICAgICAgICAgICAgIHN1bSArPSBtMVtpXVtrXSAqIG0yW2tdW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmVzdWx0W2ldW2pdID0gc3VtO1xuICAgICAgICB9XG4gICAgfVxuICAgIHJldHVybiByZXN1bHQgYXMgTTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge1JHQkF9IGZyb20gJy4uLy4uLy4uL3V0aWxzL2NvbG9yJztcbmltcG9ydCB7cGFyc2VDb2xvcldpdGhDYWNoZSwgcmdiVG9IU0wsIGhzbFRvU3RyaW5nLCByZ2JUb0hleFN0cmluZ30gZnJvbSAnLi4vLi4vLi4vdXRpbHMvY29sb3InO1xuaW1wb3J0IHtjbGFtcCwgc2NhbGV9IGZyb20gJy4uLy4uLy4uL3V0aWxzL21hdGgnO1xuaW1wb3J0IHtjcmVhdGVTd2lwZUhhbmRsZXJ9IGZyb20gJy4uLy4uL3V0aWxzJztcbmltcG9ydCB7aXNFbGVtZW50SGlkZGVufSBmcm9tICcuLi91dGlscyc7XG5cbmludGVyZmFjZSBIU0Ige1xuICAgIGg6IG51bWJlcjtcbiAgICBzOiBudW1iZXI7XG4gICAgYjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgSFNCUGlja2VyUHJvcHMge1xuICAgIGNvbG9yOiBzdHJpbmc7XG4gICAgb25DaGFuZ2U6IChjb2xvcjogc3RyaW5nKSA9PiB2b2lkO1xuICAgIG9uQ29sb3JQcmV2aWV3OiAoY29sb3I6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIEhTQlBpY2tlclN0YXRlIHtcbiAgICB3YXNQcmV2SGlkZGVuOiBib29sZWFuO1xuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBib29sZWFuO1xuICAgIGFjdGl2ZUhTQjogSFNCIHwgbnVsbDtcbiAgICBhY3RpdmVDaGFuZ2VIYW5kbGVyOiAoKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQpIHwgbnVsbDtcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG4gICAgc2JUb3VjaFN0YXJ0SGFuZGxlcjogKChlOiBUb3VjaEV2ZW50KSA9PiB2b2lkKSB8IG51bGw7XG59XG5cbmNvbnN0IGhzYlBpY2tlckRlZmF1bHRzOiBIU0JQaWNrZXJTdGF0ZSA9IHtcbiAgICB3YXNQcmV2SGlkZGVuOiB0cnVlLFxuICAgIGh1ZUNhbnZhc1JlbmRlcmVkOiBmYWxzZSxcbiAgICBhY3RpdmVIU0I6IG51bGwsXG4gICAgYWN0aXZlQ2hhbmdlSGFuZGxlcjogbnVsbCxcbiAgICBodWVUb3VjaFN0YXJ0SGFuZGxlcjogbnVsbCxcbiAgICBzYlRvdWNoU3RhcnRIYW5kbGVyOiBudWxsLFxufTtcblxuZnVuY3Rpb24gcmdiVG9IU0Ioe3IsIGcsIGJ9OiBSR0JBKSB7XG4gICAgY29uc3QgbWluID0gTWF0aC5taW4ociwgZywgYik7XG4gICAgY29uc3QgbWF4ID0gTWF0aC5tYXgociwgZywgYik7XG4gICAgcmV0dXJuIHtcbiAgICAgICAgaDogcmdiVG9IU0woe3IsIGcsIGJ9KS5oLFxuICAgICAgICBzOiBtYXggPT09IDAgPyAwIDogKDEgLSAobWluIC8gbWF4KSksXG4gICAgICAgIGI6IG1heCAvIDI1NSxcbiAgICB9O1xufVxuXG5mdW5jdGlvbiBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfTogSFNCKTogUkdCQSB7XG4gICAgbGV0IGM6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXTtcbiAgICBpZiAoaHVlIDwgNjApIHtcbiAgICAgICAgYyA9IFsxLCBodWUgLyA2MCwgMF07XG4gICAgfSBlbHNlIGlmIChodWUgPCAxMjApIHtcbiAgICAgICAgYyA9IFsoMTIwIC0gaHVlKSAvIDYwLCAxLCAwXTtcbiAgICB9IGVsc2UgaWYgKGh1ZSA8IDE4MCkge1xuICAgICAgICBjID0gWzAsIDEsIChodWUgLSAxMjApIC8gNjBdO1xuICAgIH0gZWxzZSBpZiAoaHVlIDwgMjQwKSB7XG4gICAgICAgIGMgPSBbMCwgKDI0MCAtIGh1ZSkgLyA2MCwgMV07XG4gICAgfSBlbHNlIGlmIChodWUgPCAzMDApIHtcbiAgICAgICAgYyA9IFsoaHVlIC0gMjQwKSAvIDYwLCAwLCAxXTtcbiAgICB9IGVsc2Uge1xuICAgICAgICBjID0gWzEsIDAsICgzNjAgLSBodWUpIC8gNjBdO1xuICAgIH1cblxuICAgIGNvbnN0IG1heCA9IE1hdGgubWF4KC4uLmMpO1xuICAgIGNvbnN0IFtyLCBnLCBiXSA9IGNcbiAgICAgICAgLm1hcCgodikgPT4gdiArIChtYXggLSB2KSAqICgxIC0gc2F0KSlcbiAgICAgICAgLm1hcCgodikgPT4gdiAqIGJyKVxuICAgICAgICAubWFwKCh2KSA9PiBNYXRoLnJvdW5kKHYgKiAyNTUpKTtcblxuICAgIHJldHVybiB7ciwgZywgYiwgYTogMX07XG59XG5cbmZ1bmN0aW9uIGhzYlRvU3RyaW5nKGhzYjogSFNCKSB7XG4gICAgY29uc3QgcmdiID0gaHNiVG9SR0IoaHNiKTtcbiAgICByZXR1cm4gcmdiVG9IZXhTdHJpbmcocmdiKTtcbn1cblxuZnVuY3Rpb24gcmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIGdldFBpeGVsOiAoeDogbnVtYmVyLCB5OiBudW1iZXIpID0+IFVpbnQ4Q2xhbXBlZEFycmF5KSB7XG4gICAgY29uc3Qge3dpZHRoLCBoZWlnaHR9ID0gY2FudmFzO1xuICAgIGNvbnN0IGNvbnRleHQgPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY29uc3QgaW1hZ2VEYXRhID0gY29udGV4dC5nZXRJbWFnZURhdGEoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG4gICAgY29uc3QgZCA9IGltYWdlRGF0YS5kYXRhO1xuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgaGVpZ2h0OyB5KyspIHtcbiAgICAgICAgZm9yIChsZXQgeCA9IDA7IHggPCB3aWR0aDsgeCsrKSB7XG4gICAgICAgICAgICBjb25zdCBpID0gNCAqICh5ICogd2lkdGggKyB4KTtcbiAgICAgICAgICAgIGNvbnN0IGMgPSBnZXRQaXhlbCh4LCB5KTtcbiAgICAgICAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgNDsgaisrKSB7XG4gICAgICAgICAgICAgICAgZFtpICsgal0gPSBjW2pdO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuICAgIGNvbnRleHQucHV0SW1hZ2VEYXRhKGltYWdlRGF0YSwgMCwgMCk7XG59XG5cbmZ1bmN0aW9uIHJlbmRlckh1ZShjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgY29uc3Qge2hlaWdodH0gPSBjYW52YXM7XG4gICAgcmVuZGVyKGNhbnZhcywgKF8sIHkpID0+IHtcbiAgICAgICAgY29uc3QgaHVlID0gc2NhbGUoeSwgMCwgaGVpZ2h0LCAwLCAzNjApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiAxLCBiOiAxfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5mdW5jdGlvbiByZW5kZXJTQihodWU6IG51bWJlciwgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIGNvbnN0IHt3aWR0aCwgaGVpZ2h0fSA9IGNhbnZhcztcbiAgICByZW5kZXIoY2FudmFzLCAoeCwgeSkgPT4ge1xuICAgICAgICBjb25zdCBzYXQgPSBzY2FsZSh4LCAwLCB3aWR0aCAtIDEsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IHNjYWxlKHksIDAsIGhlaWdodCAtIDEsIDEsIDApO1xuICAgICAgICBjb25zdCB7ciwgZywgYn0gPSBoc2JUb1JHQih7aDogaHVlLCBzOiBzYXQsIGI6IGJyfSk7XG4gICAgICAgIHJldHVybiBuZXcgVWludDhDbGFtcGVkQXJyYXkoW3IsIGcsIGIsIDI1NV0pO1xuICAgIH0pO1xufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBIU0JQaWNrZXIocHJvcHM6IEhTQlBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb25zdCBzdG9yZSA9IGNvbnRleHQuZ2V0U3RvcmUoaHNiUGlja2VyRGVmYXVsdHMpO1xuICAgIHN0b3JlLmFjdGl2ZUNoYW5nZUhhbmRsZXIgPSBwcm9wcy5vbkNoYW5nZTtcblxuICAgIGNvbnN0IHByZXZDb2xvciA9IGNvbnRleHQucHJldiAmJiBjb250ZXh0LnByZXYucHJvcHMuY29sb3I7XG4gICAgY29uc3QgcHJldkFjdGl2ZUNvbG9yID0gc3RvcmUuYWN0aXZlSFNCID8gaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSA6IG51bGw7XG4gICAgY29uc3QgZGlkQ29sb3JDaGFuZ2UgPSBwcm9wcy5jb2xvciAhPT0gcHJldkNvbG9yICYmIHByb3BzLmNvbG9yICE9PSBwcmV2QWN0aXZlQ29sb3I7XG4gICAgbGV0IGFjdGl2ZUhTQjogSFNCO1xuICAgIGlmIChkaWRDb2xvckNoYW5nZSkge1xuICAgICAgICBjb25zdCByZ2IgPSBwYXJzZUNvbG9yV2l0aENhY2hlKHByb3BzLmNvbG9yKSE7XG4gICAgICAgIGFjdGl2ZUhTQiA9IHJnYlRvSFNCKHJnYik7XG4gICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGFjdGl2ZUhTQjtcbiAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmVIU0IgPSBzdG9yZS5hY3RpdmVIU0IhO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uU0JDYW52YXNSZW5kZXIoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgICAgICBpZiAoaXNFbGVtZW50SGlkZGVuKGNhbnZhcykpIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBodWUgPSBhY3RpdmVIU0IhLmg7XG4gICAgICAgIGNvbnN0IHByZXZIdWUgPSBwcmV2Q29sb3IgJiYgcmdiVG9IU0IocGFyc2VDb2xvcldpdGhDYWNoZShwcmV2Q29sb3IpISkuaDtcbiAgICAgICAgaWYgKHN0b3JlLndhc1ByZXZIaWRkZW4gfHwgaHVlICE9PSBwcmV2SHVlKSB7XG4gICAgICAgICAgICByZW5kZXJTQihodWUsIGNhbnZhcyk7XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUud2FzUHJldkhpZGRlbiA9IGZhbHNlO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uSHVlQ2FudmFzUmVuZGVyKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICAgICAgaWYgKHN0b3JlLmh1ZUNhbnZhc1JlbmRlcmVkIHx8IGlzRWxlbWVudEhpZGRlbihjYW52YXMpKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgc3RvcmUuaHVlQ2FudmFzUmVuZGVyZWQgPSB0cnVlO1xuICAgICAgICByZW5kZXJIdWUoY2FudmFzKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVIU0JTd2lwZUhhbmRsZXIoZ2V0RXZlbnRIU0I6IChlOiB7Y2xpZW50WDogbnVtYmVyOyBjbGllbnRZOiBudW1iZXI7IHJlY3Q6IENsaWVudFJlY3R9KSA9PiBIU0IpIHtcbiAgICAgICAgcmV0dXJuIGNyZWF0ZVN3aXBlSGFuZGxlcigoc3RhcnRFdnQsIHN0YXJ0TmF0aXZlRXZ0KSA9PiB7XG4gICAgICAgICAgICB0eXBlIFN3aXBlRXZlbnQgPSB0eXBlb2Ygc3RhcnRFdnQ7XG5cbiAgICAgICAgICAgIGNvbnN0IHJlY3QgPSAoc3RhcnROYXRpdmVFdnQuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlck1vdmUoZTogU3dpcGVFdmVudCkge1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGdldEV2ZW50SFNCKHsuLi5lLCByZWN0fSk7XG4gICAgICAgICAgICAgICAgcHJvcHMub25Db2xvclByZXZpZXcoaHNiVG9TdHJpbmcoc3RvcmUuYWN0aXZlSFNCKSk7XG4gICAgICAgICAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGZ1bmN0aW9uIG9uUG9pbnRlclVwKGU6IFN3aXBlRXZlbnQpIHtcbiAgICAgICAgICAgICAgICBjb25zdCBoc2IgPSBnZXRFdmVudEhTQih7Li4uZSwgcmVjdH0pO1xuICAgICAgICAgICAgICAgIHN0b3JlLmFjdGl2ZUhTQiA9IGhzYjtcbiAgICAgICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShoc2JUb1N0cmluZyhoc2IpKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgc3RvcmUuYWN0aXZlSFNCID0gZ2V0RXZlbnRIU0Ioey4uLnN0YXJ0RXZ0LCByZWN0fSk7XG4gICAgICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcblxuICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICBtb3ZlOiBvblBvaW50ZXJNb3ZlLFxuICAgICAgICAgICAgICAgIHVwOiBvblBvaW50ZXJVcCxcbiAgICAgICAgICAgIH07XG4gICAgICAgIH0pO1xuICAgIH1cblxuICAgIGNvbnN0IG9uU0JQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFgsIGNsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IHNhdCA9IGNsYW1wKChjbGllbnRYIC0gcmVjdC5sZWZ0KSAvIHJlY3Qud2lkdGgsIDAsIDEpO1xuICAgICAgICBjb25zdCBiciA9IGNsYW1wKDEgLSAoY2xpZW50WSAtIHJlY3QudG9wKSAvIHJlY3QuaGVpZ2h0LCAwLCAxKTtcbiAgICAgICAgcmV0dXJuIHsuLi5hY3RpdmVIU0IsIHM6IHNhdCwgYjogYnJ9O1xuICAgIH0pO1xuXG4gICAgY29uc3Qgb25IdWVQb2ludGVyRG93biA9IGNyZWF0ZUhTQlN3aXBlSGFuZGxlcigoe2NsaWVudFksIHJlY3R9KSA9PiB7XG4gICAgICAgIGNvbnN0IGh1ZSA9IGNsYW1wKChjbGllbnRZIC0gcmVjdC50b3ApIC8gcmVjdC5oZWlnaHQsIDAsIDEpICogMzYwO1xuICAgICAgICByZXR1cm4gey4uLmFjdGl2ZUhTQiwgaDogaHVlfTtcbiAgICB9KTtcblxuICAgIGNvbnN0IGh1ZUN1cnNvclN0eWxlID0ge1xuICAgICAgICAnYmFja2dyb3VuZC1jb2xvcic6IGhzbFRvU3RyaW5nKHtoOiBhY3RpdmVIU0IuaCwgczogMSwgbDogMC41LCBhOiAxfSksXG4gICAgICAgICdsZWZ0JzogJzAlJyxcbiAgICAgICAgJ3RvcCc6IGAke2FjdGl2ZUhTQi5oIC8gMzYwICogMTAwfSVgLFxuICAgIH07XG4gICAgY29uc3Qgc2JDdXJzb3JTdHlsZSA9IHtcbiAgICAgICAgJ2JhY2tncm91bmQtY29sb3InOiByZ2JUb0hleFN0cmluZyhoc2JUb1JHQihhY3RpdmVIU0IpKSxcbiAgICAgICAgJ2xlZnQnOiBgJHthY3RpdmVIU0IucyAqIDEwMH0lYCxcbiAgICAgICAgJ3RvcCc6IGAkeygxIC0gYWN0aXZlSFNCLmIpICogMTAwfSVgLFxuICAgIH07XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz1cImhzYi1waWNrZXJcIj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19zYi1jb250YWluZXJcIlxuICAgICAgICAgICAgICAgIG9ubW91c2Vkb3duPXtvblNCUG9pbnRlckRvd259XG4gICAgICAgICAgICAgICAgb251cGRhdGU9eyhlbDogSFRNTEVsZW1lbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN0b3JlLnNiVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgb25TQlBvaW50ZXJEb3duLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgICAgICAgICAgICAgICAgICBzdG9yZS5zYlRvdWNoU3RhcnRIYW5kbGVyID0gb25TQlBvaW50ZXJEb3duO1xuICAgICAgICAgICAgICAgIH19XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgICAgPGNhbnZhcyBjbGFzcz1cImhzYi1waWNrZXJfX3NiLWNhbnZhc1wiIG9ucmVuZGVyPXtvblNCQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9fc2ItY3Vyc29yXCIgc3R5bGU9e3NiQ3Vyc29yU3R5bGV9Pjwvc3Bhbj5cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY29udGFpbmVyXCJcbiAgICAgICAgICAgICAgICBvbm1vdXNlZG93bj17b25IdWVQb2ludGVyRG93bn1cbiAgICAgICAgICAgICAgICBvbnVwZGF0ZT17KGVsOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICBpZiAoc3RvcmUuaHVlVG91Y2hTdGFydEhhbmRsZXIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3RvdWNoc3RhcnQnLCBzdG9yZS5odWVUb3VjaFN0YXJ0SGFuZGxlcik7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigndG91Y2hzdGFydCcsIG9uSHVlUG9pbnRlckRvd24sIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgICAgICAgICAgICAgIHN0b3JlLmh1ZVRvdWNoU3RhcnRIYW5kbGVyID0gb25IdWVQb2ludGVyRG93bjtcbiAgICAgICAgICAgICAgICB9fVxuICAgICAgICAgICAgPlxuICAgICAgICAgICAgICAgIDxjYW52YXMgY2xhc3M9XCJoc2ItcGlja2VyX19odWUtY2FudmFzXCIgb25yZW5kZXI9e29uSHVlQ2FudmFzUmVuZGVyfSAvPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHNiLXBpY2tlcl9faHVlLWN1cnNvclwiIHN0eWxlPXtodWVDdXJzb3JTdHlsZX0+PC9zcGFuPlxuICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHtwYXJzZUNvbG9yV2l0aENhY2hlfSBmcm9tICcuLi8uLi8uLi91dGlscy9jb2xvcic7XG5pbXBvcnQgVGV4dEJveCBmcm9tICcuLi90ZXh0Ym94JztcblxuaW1wb3J0IEhTQlBpY2tlciBmcm9tICcuL2hzYi1waWNrZXInO1xuXG5pbnRlcmZhY2UgQ29sb3JQaWNrZXJQcm9wcyB7XG4gICAgY2xhc3M/OiBhbnk7XG4gICAgY29sb3I6IHN0cmluZztcbiAgICBvbkNoYW5nZTogKGNvbG9yOiBzdHJpbmcpID0+IHZvaWQ7XG4gICAgY2FuUmVzZXQ6IGJvb2xlYW47XG4gICAgb25SZXNldDogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIENvbG9yUGlja2VyU3RvcmUge1xuICAgIGlzRm9jdXNlZDogYm9vbGVhbjtcbiAgICB0ZXh0Qm94Tm9kZTogSFRNTElucHV0RWxlbWVudDtcbiAgICBwcmV2aWV3Tm9kZTogSFRNTEVsZW1lbnQ7XG59XG5cbmZ1bmN0aW9uIGlzVmFsaWRDb2xvcihjb2xvcjogc3RyaW5nKSB7XG4gICAgcmV0dXJuIEJvb2xlYW4ocGFyc2VDb2xvcldpdGhDYWNoZShjb2xvcikpO1xufVxuXG5jb25zdCBjb2xvclBpY2tlckZvY3VzZXMgPSBuZXcgV2Vha01hcDxOb2RlLCAoKSA9PiB2b2lkPigpO1xuXG5mdW5jdGlvbiBmb2N1c0NvbG9yUGlja2VyKG5vZGU6IE5vZGUpIHtcbiAgICBjb25zdCBmb2N1cyA9IGNvbG9yUGlja2VyRm9jdXNlcy5nZXQobm9kZSkhO1xuICAgIGZvY3VzKCk7XG59XG5cbmZ1bmN0aW9uIENvbG9yUGlja2VyKHByb3BzOiBDb2xvclBpY2tlclByb3BzKSB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcbiAgICBjb250ZXh0Lm9uUmVuZGVyKChub2RlKSA9PiBjb2xvclBpY2tlckZvY3VzZXMuc2V0KG5vZGUsIGZvY3VzKSk7XG4gICAgY29uc3Qgc3RvcmU6IENvbG9yUGlja2VyU3RvcmUgPSBjb250ZXh0LnN0b3JlO1xuXG4gICAgY29uc3QgaXNDb2xvclZhbGlkID0gaXNWYWxpZENvbG9yKHByb3BzLmNvbG9yKTtcblxuICAgIGZ1bmN0aW9uIG9uQ29sb3JQcmV2aWV3KHByZXZpZXdDb2xvcjogc3RyaW5nKSB7XG4gICAgICAgIHN0b3JlLnByZXZpZXdOb2RlLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IHByZXZpZXdDb2xvcjtcbiAgICAgICAgc3RvcmUudGV4dEJveE5vZGUudmFsdWUgPSBwcmV2aWV3Q29sb3I7XG4gICAgICAgIHN0b3JlLnRleHRCb3hOb2RlLmJsdXIoKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBvbkNvbG9yQ2hhbmdlKHJhd1ZhbHVlOiBzdHJpbmcpIHtcbiAgICAgICAgY29uc3QgdmFsdWUgPSByYXdWYWx1ZS50cmltKCk7XG4gICAgICAgIGlmIChpc1ZhbGlkQ29sb3IodmFsdWUpKSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZSh2YWx1ZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBwcm9wcy5vbkNoYW5nZShwcm9wcy5jb2xvcik7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBmdW5jdGlvbiBmb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IHRydWU7XG4gICAgICAgIGNvbnRleHQucmVmcmVzaCgpO1xuICAgICAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgb25PdXRlckNsaWNrLCB7cGFzc2l2ZTogdHJ1ZX0pO1xuICAgIH1cblxuICAgIGZ1bmN0aW9uIGJsdXIoKSB7XG4gICAgICAgIGlmICghc3RvcmUuaXNGb2N1c2VkKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG9uT3V0ZXJDbGljayk7XG4gICAgICAgIHN0b3JlLmlzRm9jdXNlZCA9IGZhbHNlO1xuICAgICAgICBjb250ZXh0LnJlZnJlc2goKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiB0b2dnbGVGb2N1cygpIHtcbiAgICAgICAgaWYgKHN0b3JlLmlzRm9jdXNlZCkge1xuICAgICAgICAgICAgYmx1cigpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZm9jdXMoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIG9uT3V0ZXJDbGljayhlOiBNb3VzZUV2ZW50KSB7XG4gICAgICAgIGlmICghZS5jb21wb3NlZFBhdGgoKS5zb21lKChlbCkgPT4gZWwgPT09IGNvbnRleHQubm9kZSkpIHtcbiAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHRleHRCb3ggPSAoXG4gICAgICAgIDxUZXh0Qm94XG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9faW5wdXRcIlxuICAgICAgICAgICAgb25yZW5kZXI9eyhlbCkgPT4ge1xuICAgICAgICAgICAgICAgIHN0b3JlLnRleHRCb3hOb2RlID0gZWwgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgICAgICAgICBzdG9yZS50ZXh0Qm94Tm9kZS52YWx1ZSA9IGlzQ29sb3JWYWxpZCA/IHByb3BzLmNvbG9yIDogJyc7XG4gICAgICAgICAgICB9fVxuICAgICAgICAgICAgb25rZXlwcmVzcz17KGUpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgICAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHt2YWx1ZX0gPSBpbnB1dDtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvckNoYW5nZSh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgICAgIGJsdXIoKTtcbiAgICAgICAgICAgICAgICAgICAgb25Db2xvclByZXZpZXcodmFsdWUpO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH19XG4gICAgICAgICAgICBvbmZvY3VzPXtmb2N1c31cbiAgICAgICAgLz5cbiAgICApO1xuXG4gICAgY29uc3QgcHJldmlld0VsZW1lbnQgPSAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcHJldmlld1wiXG4gICAgICAgICAgICBvbmNsaWNrPXt0b2dnbGVGb2N1c31cbiAgICAgICAgICAgIG9ucmVuZGVyPXsoZWw6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgc3RvcmUucHJldmlld05vZGUgPSBlbDtcbiAgICAgICAgICAgICAgICBlbC5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBpc0NvbG9yVmFsaWQgPyBwcm9wcy5jb2xvciA6ICd0cmFuc3BhcmVudCc7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICk7XG5cbiAgICBjb25zdCByZXNldEJ1dHRvbiA9IHByb3BzLmNhblJlc2V0ID8gKFxuICAgICAgICA8c3BhblxuICAgICAgICAgICAgcm9sZT1cImJ1dHRvblwiXG4gICAgICAgICAgICBjbGFzcz1cImNvbG9yLXBpY2tlcl9fcmVzZXRcIlxuICAgICAgICAgICAgb25jbGljaz17KCkgPT4ge1xuICAgICAgICAgICAgICAgIHByb3BzLm9uUmVzZXQoKTtcbiAgICAgICAgICAgICAgICBibHVyKCk7XG4gICAgICAgICAgICB9fVxuICAgICAgICA+PC9zcGFuPlxuICAgICkgOiBudWxsO1xuXG4gICAgY29uc3QgdGV4dEJveExpbmUgPSAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX190ZXh0Ym94LWxpbmVcIj5cbiAgICAgICAgICAgIHt0ZXh0Qm94fVxuICAgICAgICAgICAge3ByZXZpZXdFbGVtZW50fVxuICAgICAgICAgICAge3Jlc2V0QnV0dG9ufVxuICAgICAgICA8L3NwYW4+XG4gICAgKTtcblxuICAgIGNvbnN0IGhzYkxpbmUgPSBpc0NvbG9yVmFsaWQgPyAoXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItcGlja2VyX19oc2ItbGluZVwiPlxuICAgICAgICAgICAgPEhTQlBpY2tlclxuICAgICAgICAgICAgICAgIGNvbG9yPXtwcm9wcy5jb2xvcn1cbiAgICAgICAgICAgICAgICBvbkNoYW5nZT17b25Db2xvckNoYW5nZX1cbiAgICAgICAgICAgICAgICBvbkNvbG9yUHJldmlldz17b25Db2xvclByZXZpZXd9XG4gICAgICAgICAgICAvPlxuICAgICAgICA8L3NwYW4+XG4gICAgKSA6IG51bGw7XG5cbiAgICByZXR1cm4gKFxuICAgICAgICA8c3BhbiBjbGFzcz17Wydjb2xvci1waWNrZXInLCBzdG9yZS5pc0ZvY3VzZWQgJiYgJ2NvbG9yLXBpY2tlci0tZm9jdXNlZCcsIHByb3BzLmNsYXNzXX0+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNvbG9yLXBpY2tlcl9fd3JhcHBlclwiPlxuICAgICAgICAgICAgICAgIHt0ZXh0Qm94TGluZX1cbiAgICAgICAgICAgICAgICB7aHNiTGluZX1cbiAgICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9zcGFuPlxuICAgICk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IE9iamVjdC5hc3NpZ24oQ29sb3JQaWNrZXIsIHtmb2N1czogZm9jdXNDb2xvclBpY2tlcn0pO1xuIiwiaW1wb3J0IHtnZXRDb250ZXh0LCByZW5kZXJ9IGZyb20gJ21hbGV2aWMvZG9tJztcbmltcG9ydCB7aXNTdHJpbmdpZnlpbmd9IGZyb20gJ21hbGV2aWMvc3RyaW5nJztcblxuY29uc3QgREVGQVVMVF9PVkVSTEFZX0tFWSA9IFN5bWJvbCgpO1xuY29uc3Qgb3ZlcmxheU5vZGVzID0gbmV3IE1hcDxhbnksIEhUTUxFbGVtZW50PigpO1xuY29uc3QgY2xpY2tMaXN0ZW5lcnMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgKCkgPT4gdm9pZD4oKTtcblxuZnVuY3Rpb24gZ2V0T3ZlcmxheURPTU5vZGUoa2V5OiBhbnkpIHtcbiAgICBpZiAoa2V5ID09IG51bGwpIHtcbiAgICAgICAga2V5ID0gREVGQVVMVF9PVkVSTEFZX0tFWTtcbiAgICB9XG5cbiAgICBpZiAoIW92ZXJsYXlOb2Rlcy5oYXMoa2V5KSkge1xuICAgICAgICBjb25zdCBub2RlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIG5vZGUuY2xhc3NMaXN0LmFkZCgnb3ZlcmxheScpO1xuICAgICAgICBub2RlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgICAgICAgIGlmIChjbGlja0xpc3RlbmVycy5oYXMobm9kZSkgJiYgZS5jdXJyZW50VGFyZ2V0ID09PSBub2RlKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgbGlzdGVuZXIgPSBjbGlja0xpc3RlbmVycy5nZXQobm9kZSkhO1xuICAgICAgICAgICAgICAgIGxpc3RlbmVyKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0sIHtwYXNzaXZlOiB0cnVlfSk7XG4gICAgICAgIG92ZXJsYXlOb2Rlcy5zZXQoa2V5LCBub2RlKTtcbiAgICB9XG4gICAgcmV0dXJuIG92ZXJsYXlOb2Rlcy5nZXQoa2V5KTtcbn1cblxuaW50ZXJmYWNlIE92ZXJsYXlQcm9wcyB7XG4gICAga2V5PzogYW55O1xufVxuXG5mdW5jdGlvbiBPdmVybGF5KHByb3BzOiBPdmVybGF5UHJvcHMpIHtcbiAgICBpZiAoaXNTdHJpbmdpZnlpbmcoKSkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgcmV0dXJuIGdldE92ZXJsYXlET01Ob2RlKHByb3BzLmtleSk7XG59XG5cbmludGVyZmFjZSBPdmVybGF5UG9ydGFsUHJvcHMge1xuICAgIGtleT86IGFueTtcbiAgICBvbk91dGVyQ2xpY2s/OiAoKSA9PiB2b2lkO1xufVxuXG5mdW5jdGlvbiBQb3J0YWwocHJvcHM6IE92ZXJsYXlQb3J0YWxQcm9wcywgLi4uY29udGVudDogTWFsZXZpYy5DaGlsZFtdKTogdm9pZCB7XG4gICAgY29uc3QgY29udGV4dCA9IGdldENvbnRleHQoKTtcblxuICAgIGNvbnRleHQub25SZW5kZXIoKCkgPT4ge1xuICAgICAgICBjb25zdCBub2RlID0gZ2V0T3ZlcmxheURPTU5vZGUocHJvcHMua2V5KSE7XG4gICAgICAgIGlmIChwcm9wcy5vbk91dGVyQ2xpY2spIHtcbiAgICAgICAgICAgIGNsaWNrTGlzdGVuZXJzLnNldChub2RlLCBwcm9wcy5vbk91dGVyQ2xpY2spO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY2xpY2tMaXN0ZW5lcnMuZGVsZXRlKG5vZGUpO1xuICAgICAgICB9XG4gICAgICAgIHJlbmRlcihub2RlLCBjb250ZW50KTtcbiAgICB9KTtcblxuICAgIGNvbnRleHQub25SZW1vdmUoKCkgPT4ge1xuICAgICAgICBjb25zdCBjb250YWluZXIgPSBnZXRPdmVybGF5RE9NTm9kZShwcm9wcy5rZXkpITtcbiAgICAgICAgcmVuZGVyKGNvbnRhaW5lciwgbnVsbCk7XG4gICAgfSk7XG5cbiAgICByZXR1cm4gY29udGV4dC5sZWF2ZSgpO1xufVxuXG5leHBvcnQgZGVmYXVsdCBPYmplY3QuYXNzaWduKE92ZXJsYXksIHtQb3J0YWx9KTtcbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5cbmltcG9ydCBCdXR0b24gZnJvbSAnLi4vYnV0dG9uJztcbmltcG9ydCBPdmVybGF5IGZyb20gJy4uL292ZXJsYXknO1xuXG5pbnRlcmZhY2UgTWVzc2FnZUJveFByb3BzIHtcbiAgICBjYXB0aW9uOiBzdHJpbmc7XG4gICAgb25PSz86ICgpID0+IHZvaWQ7XG4gICAgb25DYW5jZWw/OiAoKSA9PiB2b2lkO1xuICAgIGhpZGVDYW5jZWw/OiBib29sZWFuO1xuICAgIHBvcnRhbEtleT86IGFueTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gTWVzc2FnZUJveChwcm9wczogTWVzc2FnZUJveFByb3BzKSB7XG4gICAgcmV0dXJuIChcbiAgICAgICAgPE92ZXJsYXkuUG9ydGFsIGtleT17cHJvcHMucG9ydGFsS2V5fSBvbk91dGVyQ2xpY2s9e3Byb3BzLm9uQ2FuY2VsfT5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtZXNzYWdlLWJveFwiPlxuICAgICAgICAgICAgICAgIDxsYWJlbCBjbGFzcz1cIm1lc3NhZ2UtYm94X19jYXB0aW9uXCI+XG4gICAgICAgICAgICAgICAgICAgIHtwcm9wcy5jYXB0aW9ufVxuICAgICAgICAgICAgICAgIDwvbGFiZWw+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1lc3NhZ2UtYm94X19idXR0b25zXCI+XG4gICAgICAgICAgICAgICAgICAgIDxCdXR0b24gY2xhc3M9XCJtZXNzYWdlLWJveF9fYnV0dG9uIG1lc3NhZ2UtYm94X19idXR0b24tb2tcIiBvbmNsaWNrPXtwcm9wcy5vbk9LfT5cbiAgICAgICAgICAgICAgICAgICAgICAgIE9LXG4gICAgICAgICAgICAgICAgICAgIDwvQnV0dG9uPlxuICAgICAgICAgICAgICAgICAgICB7cHJvcHMuaGlkZUNhbmNlbCA/IG51bGwgOlxuICAgICAgICAgICAgICAgICAgICAgICAgPEJ1dHRvbiBjbGFzcz1cIm1lc3NhZ2UtYm94X19idXR0b24gbWVzc2FnZS1ib3hfX2J1dHRvbi1jYW5jZWxcIiBvbmNsaWNrPXtwcm9wcy5vbkNhbmNlbH0+XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgQ2FuY2VsXG4gICAgICAgICAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvT3ZlcmxheS5Qb3J0YWw+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge2dldENvbnRleHR9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge0V4dFdyYXBwZXJ9IGZyb20gJy4uLy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCB7Z2V0VVJMSG9zdE9yUHJvdG9jb2wsIGlzVVJMSW5MaXN0fSBmcm9tICcuLi8uLi8uLi91dGlscy91cmwnO1xuaW1wb3J0IHtCdXR0b24sIE1lc3NhZ2VCb3gsIE92ZXJsYXl9IGZyb20gJy4uLy4uL2NvbnRyb2xzJztcblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gQm9keSh7ZGF0YSwgYWN0aW9uc306IEV4dFdyYXBwZXIpIHtcbiAgICBjb25zdCBjb250ZXh0ID0gZ2V0Q29udGV4dCgpO1xuICAgIGNvbnN0IGhvc3QgPSBnZXRVUkxIb3N0T3JQcm90b2NvbChkYXRhLmFjdGl2ZVRhYi51cmwpO1xuICAgIGNvbnN0IGN1c3RvbSA9IGRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzLmZpbmQoKHt1cmx9KSA9PiBpc1VSTEluTGlzdChkYXRhLmFjdGl2ZVRhYi51cmwsIHVybCkpO1xuXG4gICAgbGV0IHRleHROb2RlOiBIVE1MVGV4dEFyZWFFbGVtZW50O1xuXG4gICAgY29uc3QgcGxhY2Vob2xkZXJUZXh0ID0gW1xuICAgICAgICAnKiB7JyxcbiAgICAgICAgJyAgICBiYWNrZ3JvdW5kLWNvbG9yOiAjMjM0ICFpbXBvcnRhbnQ7JyxcbiAgICAgICAgJyAgICBjb2xvcjogI2NiYSAhaW1wb3J0YW50OycsXG4gICAgICAgICd9JyxcbiAgICBdLmpvaW4oJ1xcbicpO1xuXG4gICAgZnVuY3Rpb24gb25UZXh0UmVuZGVyKG5vZGU6IEhUTUxUZXh0QXJlYUVsZW1lbnQpIHtcbiAgICAgICAgdGV4dE5vZGUgPSBub2RlO1xuICAgICAgICB0ZXh0Tm9kZS52YWx1ZSA9IChjdXN0b20gPyBjdXN0b20udGhlbWUuc3R5bGVzaGVldCA6IGRhdGEuc2V0dGluZ3MudGhlbWUuc3R5bGVzaGVldCkgfHwgJyc7XG4gICAgICAgIGlmIChkb2N1bWVudC5hY3RpdmVFbGVtZW50ICE9PSB0ZXh0Tm9kZSkge1xuICAgICAgICAgICAgdGV4dE5vZGUuZm9jdXMoKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGFwcGx5U3R5bGVTaGVldChjc3M6IHN0cmluZykge1xuICAgICAgICBpZiAoY3VzdG9tKSB7XG4gICAgICAgICAgICBjdXN0b20udGhlbWUgPSB7Li4uY3VzdG9tLnRoZW1lLCAuLi57c3R5bGVzaGVldDogY3NzfX07XG4gICAgICAgICAgICBhY3Rpb25zLmNoYW5nZVNldHRpbmdzKHtjdXN0b21UaGVtZXM6IGRhdGEuc2V0dGluZ3MuY3VzdG9tVGhlbWVzfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBhY3Rpb25zLnNldFRoZW1lKHtzdHlsZXNoZWV0OiBjc3N9KTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIHNob3dEaWFsb2coKSB7XG4gICAgICAgIGNvbnRleHQuc3RvcmUuaXNEaWFsb2dWaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgZnVuY3Rpb24gaGlkZURpYWxvZygpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGV4dC5yZWZyZXNoKCk7XG4gICAgfVxuXG4gICAgY29uc3QgZGlhbG9nID0gY29udGV4dCAmJiBjb250ZXh0LnN0b3JlLmlzRGlhbG9nVmlzaWJsZSA/IChcbiAgICAgICAgPE1lc3NhZ2VCb3hcbiAgICAgICAgICAgIGNhcHRpb249XCJBcmUgeW91IHN1cmUgeW91IHdhbnQgdG8gcmVtb3ZlIGN1cnJlbnQgY2hhbmdlcz8gWW91IGNhbm5vdCByZXN0b3JlIHRoZW0gbGF0ZXIuXCJcbiAgICAgICAgICAgIG9uT0s9e3Jlc2V0fVxuICAgICAgICAgICAgb25DYW5jZWw9e2hpZGVEaWFsb2d9XG4gICAgICAgIC8+XG4gICAgKSA6IG51bGw7XG5cbiAgICBmdW5jdGlvbiByZXNldCgpIHtcbiAgICAgICAgY29udGV4dC5zdG9yZS5pc0RpYWxvZ1Zpc2libGUgPSBmYWxzZTtcbiAgICAgICAgYXBwbHlTdHlsZVNoZWV0KCcnKTtcbiAgICB9XG5cbiAgICBmdW5jdGlvbiBhcHBseSgpIHtcbiAgICAgICAgY29uc3QgY3NzID0gdGV4dE5vZGUudmFsdWU7XG4gICAgICAgIGFwcGx5U3R5bGVTaGVldChjc3MpO1xuICAgIH1cblxuICAgIHJldHVybiAoXG4gICAgICAgIDxib2R5PlxuICAgICAgICAgICAgPGhlYWRlcj5cbiAgICAgICAgICAgICAgICA8aW1nIGlkPVwibG9nb1wiIHNyYz1cIi4uL2Fzc2V0cy9pbWFnZXMvZGFya3JlYWRlci10eXBlLnN2Z1wiIGFsdD1cIkRhcmt5eVwiIC8+XG4gICAgICAgICAgICAgICAgPGgxIGlkPVwidGl0bGVcIj5DU1MgRWRpdG9yPC9oMT5cbiAgICAgICAgICAgIDwvaGVhZGVyPlxuICAgICAgICAgICAgPGgzIGNsYXNzPVwic3ViLXRpdGxlXCI+e2N1c3RvbSA/IGhvc3QgOiAnQWxsIHdlYnNpdGVzJ308L2gzPlxuICAgICAgICAgICAgPHRleHRhcmVhXG4gICAgICAgICAgICAgICAgY2xhc3M9XCJlZGl0b3JcIlxuICAgICAgICAgICAgICAgIG5hdGl2ZVxuICAgICAgICAgICAgICAgIHBsYWNlaG9sZGVyPXtwbGFjZWhvbGRlclRleHR9XG4gICAgICAgICAgICAgICAgb25yZW5kZXI9e29uVGV4dFJlbmRlcn1cbiAgICAgICAgICAgICAgICBzcGVsbGNoZWNrPVwiZmFsc2VcIlxuICAgICAgICAgICAgICAgIGF1dG9jb3JyZWN0PVwib2ZmXCJcbiAgICAgICAgICAgICAgICBhdXRvY29tcGxldGU9XCJvZmZcIlxuICAgICAgICAgICAgICAgIGF1dG9jYXBpdGFsaXplPVwib2ZmXCJcbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnV0dG9uc1wiPlxuICAgICAgICAgICAgICAgIDxCdXR0b24gb25jbGljaz17c2hvd0RpYWxvZ30+XG4gICAgICAgICAgICAgICAgICAgIFJlc2V0IGNoYW5nZXNcbiAgICAgICAgICAgICAgICAgICAge2RpYWxvZ31cbiAgICAgICAgICAgICAgICA8L0J1dHRvbj5cbiAgICAgICAgICAgICAgICA8QnV0dG9uIG9uY2xpY2s9e2FwcGx5fT5BcHBseTwvQnV0dG9uPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8T3ZlcmxheSAvPlxuICAgICAgICA8L2JvZHk+XG4gICAgKTtcbn1cbiIsImltcG9ydCB7bX0gZnJvbSAnbWFsZXZpYyc7XG5pbXBvcnQge3N5bmN9IGZyb20gJ21hbGV2aWMvZG9tJztcblxuaW1wb3J0IHR5cGUge0V4dGVuc2lvbkFjdGlvbnMsIEV4dGVuc2lvbkRhdGF9IGZyb20gJy4uLy4uL2RlZmluaXRpb25zJztcbmltcG9ydCBDb25uZWN0b3IgZnJvbSAnLi4vY29ubmVjdC9jb25uZWN0b3InO1xuXG5pbXBvcnQgQm9keSBmcm9tICcuL2NvbXBvbmVudHMvYm9keSc7XG5cbmZ1bmN0aW9uIHJlbmRlckJvZHkoZGF0YTogRXh0ZW5zaW9uRGF0YSwgYWN0aW9uczogRXh0ZW5zaW9uQWN0aW9ucykge1xuICAgIHN5bmMoZG9jdW1lbnQuYm9keSwgPEJvZHkgZGF0YT17ZGF0YX0gYWN0aW9ucz17YWN0aW9uc30gLz4pO1xufVxuXG5hc3luYyBmdW5jdGlvbiBzdGFydCgpIHtcbiAgICBjb25zdCBjb25uZWN0b3IgPSBuZXcgQ29ubmVjdG9yKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3VubG9hZCcsICgpID0+IGNvbm5lY3Rvci5kaXNjb25uZWN0KCksIHtwYXNzaXZlOiB0cnVlfSk7XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgY29ubmVjdG9yLmdldERhdGEoKTtcbiAgICByZW5kZXJCb2R5KGRhdGEsIGNvbm5lY3Rvcik7XG4gICAgY29ubmVjdG9yLnN1YnNjcmliZVRvQ2hhbmdlcygoZGF0YSkgPT4gcmVuZGVyQm9keShkYXRhLCBjb25uZWN0b3IpKTtcbn1cblxuc3RhcnQoKTtcbiJdLCJuYW1lcyI6WyJtIiwiY2xhc3NlcyIsInJlbmRlciIsImdldENvbnRleHQiLCJPdmVybGF5Il0sIm1hcHBpbmdzIjoiOzs7SUFBQTtJQUNBLFNBQVNBLEdBQUMsQ0FBQyxjQUFjLEVBQUUsS0FBSyxFQUFFLEdBQUcsUUFBUSxFQUFFO0lBQy9DLElBQUksS0FBSyxHQUFHLEtBQUssSUFBSSxFQUFFO0lBQ3ZCLElBQUksSUFBSSxPQUFPLGNBQWMsS0FBSyxRQUFRLEVBQUU7SUFDNUMsUUFBUSxNQUFNLEdBQUcsR0FBRyxjQUFjO0lBQ2xDLFFBQVEsT0FBTyxFQUFFLElBQUksRUFBRSxHQUFHLEVBQUUsS0FBSyxFQUFFLFFBQVEsRUFBRTtJQUM3QyxJQUFJO0lBQ0osSUFBSSxJQUFJLE9BQU8sY0FBYyxLQUFLLFVBQVUsRUFBRTtJQUM5QyxRQUFRLE1BQU0sU0FBUyxHQUFHLGNBQWM7SUFDeEMsUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLFNBQVMsRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQ25ELElBQUk7SUFDSixJQUFJLE1BQU0sSUFBSSxLQUFLLENBQUMsdUJBQXVCLENBQUM7SUFDNUM7O0lDWkE7SUFDQSxTQUFTLGtCQUFrQixHQUFHO0lBQzlCLElBQUksTUFBTSxPQUFPLEdBQUcsRUFBRTtJQUN0QixJQUFJLE9BQU87SUFDWCxRQUFRLEdBQUcsQ0FBQyxNQUFNLEVBQUU7SUFDcEIsWUFBWSxPQUFPLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQztJQUNoQyxZQUFZLE9BQU8sSUFBSTtJQUN2QixRQUFRLENBQUM7SUFDVCxRQUFRLEtBQUssQ0FBQyxLQUFLLEVBQUU7SUFDckIsWUFBWSxJQUFJLE1BQU07SUFDdEIsWUFBWSxJQUFJLE1BQU07SUFDdEIsWUFBWSxNQUFNLFdBQVcsR0FBRyxJQUFJLEdBQUcsRUFBRTtJQUN6QyxZQUFZLEtBQUssSUFBSSxDQUFDLEdBQUcsT0FBTyxDQUFDLE1BQU0sR0FBRyxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLEVBQUUsRUFBRTtJQUMxRCxnQkFBZ0IsTUFBTSxHQUFHLE9BQU8sQ0FBQyxDQUFDLENBQUM7SUFDbkMsZ0JBQWdCLElBQUksV0FBVyxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUMsRUFBRTtJQUM3QyxvQkFBb0I7SUFDcEIsZ0JBQWdCO0lBQ2hCLGdCQUFnQixNQUFNLEdBQUcsTUFBTSxDQUFDLEtBQUssQ0FBQztJQUN0QyxnQkFBZ0IsSUFBSSxNQUFNLElBQUksSUFBSSxFQUFFO0lBQ3BDLG9CQUFvQixPQUFPLE1BQU07SUFDakMsZ0JBQWdCO0lBQ2hCLGdCQUFnQixXQUFXLENBQUMsR0FBRyxDQUFDLE1BQU0sQ0FBQztJQUN2QyxZQUFZO0lBQ1osWUFBWSxPQUFPLElBQUk7SUFDdkIsUUFBUSxDQUFDO0lBQ1QsUUFBUSxNQUFNLENBQUMsTUFBTSxFQUFFO0lBQ3ZCLFlBQVksS0FBSyxJQUFJLENBQUMsR0FBRyxPQUFPLENBQUMsTUFBTSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsRUFBRSxFQUFFO0lBQzFELGdCQUFnQixJQUFJLE9BQU8sQ0FBQyxDQUFDLENBQUMsS0FBSyxNQUFNLEVBQUU7SUFDM0Msb0JBQW9CLE9BQU8sQ0FBQyxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUN4QyxvQkFBb0I7SUFDcEIsZ0JBQWdCO0lBQ2hCLFlBQVk7SUFDWixZQUFZLE9BQU8sSUFBSTtJQUN2QixRQUFRLENBQUM7SUFDVCxRQUFRLEtBQUssR0FBRztJQUNoQixZQUFZLE9BQU8sT0FBTyxDQUFDLE1BQU0sS0FBSyxDQUFDO0lBQ3ZDLFFBQVEsQ0FBQztJQUNULEtBQUs7SUFDTDtJQUNBLFNBQVMsdUJBQXVCLENBQUMsSUFBSSxFQUFFLEtBQUssRUFBRSxRQUFRLEVBQUU7SUFDeEQsSUFBSTtJQUNKLFNBQVMsTUFBTSxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsS0FBSyxJQUFJLENBQUMsR0FBRyxDQUFDO0lBQ3BDLFNBQVMsT0FBTyxDQUFDLENBQUMsQ0FBQyxHQUFHLEVBQUUsT0FBTyxDQUFDLEtBQUs7SUFDckMsUUFBUSxPQUFPLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxPQUFPLENBQUMsQ0FBQyxNQUFNLEtBQUssUUFBUSxDQUFDLE9BQU8sRUFBRSxNQUFNLENBQUMsQ0FBQztJQUN2RSxJQUFJLENBQUMsQ0FBQztJQUNOO0lBQ0EsU0FBUyxtQkFBbUIsQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFO0lBQzFDLElBQUksdUJBQXVCLENBQUMsSUFBSSxFQUFFLEtBQUssRUFBRSxDQUFDLE9BQU8sRUFBRSxNQUFNLEtBQUssT0FBTyxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUMsQ0FBQztJQUNsRjtJQUNBLFNBQVMsc0JBQXNCLENBQUMsSUFBSSxFQUFFLEtBQUssRUFBRTtJQUM3QyxJQUFJLHVCQUF1QixDQUFDLElBQUksRUFBRSxLQUFLLEVBQUUsQ0FBQyxPQUFPLEVBQUUsTUFBTSxLQUFLLE9BQU8sQ0FBQyxNQUFNLENBQUMsTUFBTSxDQUFDLENBQUM7SUFDckY7O0lBY0EsTUFBTSxRQUFRLEdBQUcsOEJBQThCO0lBQy9DLE1BQU0sTUFBTSxHQUFHLDRCQUE0Qjs7SUFFM0MsTUFBTSxzQkFBc0IsR0FBRyxNQUFNLEVBQUU7SUFDdkMsTUFBTSxvQkFBb0IsR0FBRyxrQkFBa0IsRUFBRTtJQUNqRCxTQUFTLGFBQWEsQ0FBQyxJQUFJLEVBQUUsTUFBTSxFQUFFO0lBQ3JDLElBQUksTUFBTSxNQUFNLEdBQUcsb0JBQW9CLENBQUMsS0FBSyxDQUFDLEVBQUUsSUFBSSxFQUFFLE1BQU0sRUFBRSxDQUFDO0lBQy9ELElBQUksSUFBSSxNQUFNLEVBQUU7SUFDaEIsUUFBUSxPQUFPLE1BQU07SUFDckIsSUFBSTtJQUNKLElBQUksTUFBTSxHQUFHLEdBQUcsSUFBSSxDQUFDLElBQUk7SUFDekIsSUFBSSxJQUFJLEdBQUcsS0FBSyxLQUFLLEVBQUU7SUFDdkIsUUFBUSxPQUFPLFFBQVEsQ0FBQyxlQUFlLENBQUMsTUFBTSxFQUFFLEtBQUssQ0FBQztJQUN0RCxJQUFJO0lBQ0osSUFBSSxNQUFNLFNBQVMsR0FBRyxNQUFNLENBQUMsWUFBWTtJQUN6QyxJQUFJLElBQUksU0FBUyxLQUFLLFFBQVEsSUFBSSxTQUFTLElBQUksSUFBSSxFQUFFO0lBQ3JELFFBQVEsT0FBTyxRQUFRLENBQUMsYUFBYSxDQUFDLEdBQUcsQ0FBQztJQUMxQyxJQUFJO0lBQ0osSUFBSSxPQUFPLFFBQVEsQ0FBQyxlQUFlLENBQUMsU0FBUyxFQUFFLEdBQUcsQ0FBQztJQUNuRDs7SUFFQSxTQUFTQyxTQUFPLENBQUMsR0FBRyxJQUFJLEVBQUU7SUFDMUIsSUFBSSxNQUFNLE9BQU8sR0FBRyxFQUFFO0lBQ3RCLElBQUksTUFBTSxPQUFPLEdBQUcsQ0FBQyxDQUFDLEtBQUs7SUFDM0IsUUFBUSxJQUFJLENBQUMsQ0FBQztJQUNkLFlBQVk7SUFDWixRQUFRLElBQUksT0FBTyxDQUFDLEtBQUssUUFBUSxFQUFFO0lBQ25DLFlBQVksT0FBTyxDQUFDLElBQUksQ0FBQyxDQUFDLENBQUM7SUFDM0IsUUFBUTtJQUNSLGFBQWEsSUFBSSxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxFQUFFO0lBQ25DLFlBQVksQ0FBQyxDQUFDLE9BQU8sQ0FBQyxPQUFPLENBQUM7SUFDOUIsUUFBUTtJQUNSLGFBQWEsSUFBSSxPQUFPLENBQUMsS0FBSyxRQUFRLEVBQUU7SUFDeEMsWUFBWSxPQUFPLENBQUMsSUFBSSxDQUFDLEdBQUcsTUFBTSxDQUFDLElBQUksQ0FBQyxDQUFDLENBQUMsQ0FBQyxNQUFNLENBQUMsQ0FBQyxHQUFHLEtBQUssT0FBTyxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDLENBQUM7SUFDNUUsUUFBUTtJQUNSLElBQUksQ0FBQztJQUNMLElBQUksSUFBSSxDQUFDLE9BQU8sQ0FBQyxPQUFPLENBQUM7SUFDekIsSUFBSSxPQUFPLE9BQU8sQ0FBQyxJQUFJLENBQUMsR0FBRyxDQUFDO0lBQzVCO0lBQ0EsU0FBUyx5QkFBeUIsQ0FBQyxPQUFPLEVBQUUsSUFBSSxFQUFFLE1BQU0sRUFBRTtJQUMxRCxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksSUFBSSxNQUFNLEtBQUssRUFBRSxFQUFFO0lBQ3pDLFFBQVEsSUFBSSxLQUFLLEdBQUcsTUFBTSxDQUFDLE1BQU0sQ0FBQztJQUNsQyxRQUFRLElBQUksU0FBUyxHQUFHLEVBQUU7SUFDMUIsUUFBUSxJQUFJLEtBQUssQ0FBQyxRQUFRLENBQUMsWUFBWSxDQUFDLEVBQUU7SUFDMUMsWUFBWSxLQUFLLEdBQUcsS0FBSyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsS0FBSyxDQUFDLE1BQU0sR0FBRyxFQUFFLENBQUM7SUFDekQsWUFBWSxTQUFTLEdBQUcsV0FBVztJQUNuQyxRQUFRO0lBQ1IsUUFBUSxPQUFPLENBQUMsS0FBSyxDQUFDLFdBQVcsQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFLFNBQVMsQ0FBQztJQUN6RCxJQUFJO0lBQ0osU0FBUztJQUNULFFBQVEsT0FBTyxDQUFDLEtBQUssQ0FBQyxjQUFjLENBQUMsSUFBSSxDQUFDO0lBQzFDLElBQUk7SUFDSjs7SUFFQSxTQUFTLFFBQVEsQ0FBQyxLQUFLLEVBQUU7SUFDekIsSUFBSSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksT0FBTyxLQUFLLEtBQUssUUFBUTtJQUNyRDs7SUFFQSxNQUFNLGNBQWMsR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUNwQyxTQUFTLGdCQUFnQixDQUFDLE9BQU8sRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQ3BELElBQUksSUFBSSxTQUFTO0lBQ2pCLElBQUksSUFBSSxjQUFjLENBQUMsR0FBRyxDQUFDLE9BQU8sQ0FBQyxFQUFFO0lBQ3JDLFFBQVEsU0FBUyxHQUFHLGNBQWMsQ0FBQyxHQUFHLENBQUMsT0FBTyxDQUFDO0lBQy9DLElBQUk7SUFDSixTQUFTO0lBQ1QsUUFBUSxTQUFTLEdBQUcsSUFBSSxHQUFHLEVBQUU7SUFDN0IsUUFBUSxjQUFjLENBQUMsR0FBRyxDQUFDLE9BQU8sRUFBRSxTQUFTLENBQUM7SUFDOUMsSUFBSTtJQUNKLElBQUksSUFBSSxTQUFTLENBQUMsR0FBRyxDQUFDLEtBQUssQ0FBQyxLQUFLLFFBQVEsRUFBRTtJQUMzQyxRQUFRLElBQUksU0FBUyxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsRUFBRTtJQUNsQyxZQUFZLE9BQU8sQ0FBQyxtQkFBbUIsQ0FBQyxLQUFLLEVBQUUsU0FBUyxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsQ0FBQztJQUNwRSxRQUFRO0lBQ1IsUUFBUSxPQUFPLENBQUMsZ0JBQWdCLENBQUMsS0FBSyxFQUFFLFFBQVEsQ0FBQztJQUNqRCxRQUFRLFNBQVMsQ0FBQyxHQUFHLENBQUMsS0FBSyxFQUFFLFFBQVEsQ0FBQztJQUN0QyxJQUFJO0lBQ0o7SUFDQSxTQUFTLG1CQUFtQixDQUFDLE9BQU8sRUFBRSxLQUFLLEVBQUU7SUFDN0MsSUFBSSxJQUFJLENBQUMsY0FBYyxDQUFDLEdBQUcsQ0FBQyxPQUFPLENBQUMsRUFBRTtJQUN0QyxRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksTUFBTSxTQUFTLEdBQUcsY0FBYyxDQUFDLEdBQUcsQ0FBQyxPQUFPLENBQUM7SUFDakQsSUFBSSxPQUFPLENBQUMsbUJBQW1CLENBQUMsS0FBSyxFQUFFLFNBQVMsQ0FBQyxHQUFHLENBQUMsS0FBSyxDQUFDLENBQUM7SUFDNUQsSUFBSSxTQUFTLENBQUMsTUFBTSxDQUFDLEtBQUssQ0FBQztJQUMzQjs7SUFFQSxTQUFTLGNBQWMsQ0FBQyxPQUFPLEVBQUUsUUFBUSxFQUFFO0lBQzNDLElBQUksTUFBTSxHQUFHLEdBQUcsS0FBSyxDQUFDLE9BQU8sQ0FBQyxRQUFRO0lBQ3RDLFVBQVVBLFNBQU8sQ0FBQyxHQUFHLFFBQVE7SUFDN0IsVUFBVUEsU0FBTyxDQUFDLFFBQVEsQ0FBQztJQUMzQixJQUFJLElBQUksR0FBRyxFQUFFO0lBQ2IsUUFBUSxPQUFPLENBQUMsWUFBWSxDQUFDLE9BQU8sRUFBRSxHQUFHLENBQUM7SUFDMUMsSUFBSTtJQUNKLFNBQVM7SUFDVCxRQUFRLE9BQU8sQ0FBQyxlQUFlLENBQUMsT0FBTyxDQUFDO0lBQ3hDLElBQUk7SUFDSjtJQUNBLFNBQVMsV0FBVyxDQUFDLEdBQUcsRUFBRSxHQUFHLEVBQUU7SUFDL0IsSUFBSSxNQUFNLE1BQU0sR0FBRyxJQUFJLEdBQUcsRUFBRTtJQUM1QixJQUFJLE1BQU0sUUFBUSxHQUFHLElBQUksR0FBRyxDQUFDLE1BQU0sQ0FBQyxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUM7SUFDOUMsSUFBSSxNQUFNLFFBQVEsR0FBRyxNQUFNLENBQUMsSUFBSSxDQUFDLEdBQUcsQ0FBQztJQUNyQyxJQUFJO0lBQ0osU0FBUyxNQUFNLENBQUMsQ0FBQyxJQUFJLEtBQUssQ0FBQyxRQUFRLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQztJQUM3QyxTQUFTLE9BQU8sQ0FBQyxDQUFDLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxDQUFDLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQztJQUNsRCxJQUFJLFFBQVEsQ0FBQyxPQUFPLENBQUMsQ0FBQyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsR0FBRyxDQUFDLElBQUksQ0FBQyxDQUFDLENBQUM7SUFDM0QsSUFBSSxPQUFPLE1BQU07SUFDakI7SUFDQSxTQUFTLGNBQWMsQ0FBQyxPQUFPLEVBQUUsUUFBUSxFQUFFLElBQUksRUFBRTtJQUNqRCxJQUFJLElBQUksT0FBTztJQUNmLElBQUksSUFBSSxRQUFRLENBQUMsSUFBSSxDQUFDLEVBQUU7SUFDeEIsUUFBUSxPQUFPLEdBQUcsSUFBSTtJQUN0QixJQUFJO0lBQ0osU0FBUztJQUNULFFBQVEsT0FBTyxHQUFHLEVBQUU7SUFDcEIsUUFBUSxPQUFPLENBQUMsZUFBZSxDQUFDLE9BQU8sQ0FBQztJQUN4QyxJQUFJO0lBQ0osSUFBSSxNQUFNLFlBQVksR0FBRyxXQUFXLENBQUMsUUFBUSxFQUFFLE9BQU8sQ0FBQztJQUN2RCxJQUFJLFlBQVksQ0FBQyxPQUFPLENBQUMsQ0FBQyxNQUFNLEVBQUUsSUFBSSxLQUFLLHlCQUF5QixDQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUUsTUFBTSxDQUFDLENBQUM7SUFDNUY7SUFDQSxTQUFTLGdCQUFnQixDQUFDLE9BQU8sRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQ3BELElBQUksSUFBSSxPQUFPLFFBQVEsS0FBSyxVQUFVLEVBQUU7SUFDeEMsUUFBUSxnQkFBZ0IsQ0FBQyxPQUFPLEVBQUUsS0FBSyxFQUFFLFFBQVEsQ0FBQztJQUNsRCxJQUFJO0lBQ0osU0FBUztJQUNULFFBQVEsbUJBQW1CLENBQUMsT0FBTyxFQUFFLEtBQUssQ0FBQztJQUMzQyxJQUFJO0lBQ0o7SUFDQSxNQUFNLFlBQVksR0FBRyxJQUFJLEdBQUcsQ0FBQztJQUM3QixJQUFJLEtBQUs7SUFDVCxJQUFJLFVBQVU7SUFDZCxJQUFJLFVBQVU7SUFDZCxJQUFJLFVBQVU7SUFDZCxJQUFJLFVBQVU7SUFDZCxDQUFDLENBQUM7SUFDRixNQUFNLHFCQUFxQixHQUFHLE1BQU0sRUFBRTtJQUN0QyxNQUFNLG1CQUFtQixHQUFHLGtCQUFrQixFQUFFO0lBQ2hELFNBQVMsZ0JBQWdCLENBQUMsR0FBRyxFQUFFLElBQUksRUFBRTtJQUNyQyxJQUFJLE9BQU8sR0FBRyxJQUFJLEdBQUcsQ0FBQyxjQUFjLENBQUMsSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksQ0FBQyxHQUFHLElBQUk7SUFDN0Q7SUFDQSxTQUFTLFNBQVMsQ0FBQyxPQUFPLEVBQUUsS0FBSyxFQUFFLElBQUksRUFBRTtJQUN6QyxJQUFJLE1BQU0sTUFBTSxHQUFHLFdBQVcsQ0FBQyxLQUFLLEVBQUUsSUFBSSxJQUFJLEVBQUUsQ0FBQztJQUNqRCxJQUFJLE1BQU0sQ0FBQyxPQUFPLENBQUMsQ0FBQyxLQUFLLEVBQUUsSUFBSSxLQUFLO0lBQ3BDLFFBQVEsSUFBSSxDQUFDLG1CQUFtQixDQUFDLEtBQUssRUFBRSxFQUFFO0lBQzFDLFlBQVksTUFBTSxNQUFNLEdBQUcsbUJBQW1CLENBQUMsS0FBSyxDQUFDO0lBQ3JELGdCQUFnQixPQUFPO0lBQ3ZCLGdCQUFnQixJQUFJO0lBQ3BCLGdCQUFnQixLQUFLO0lBQ3JCLGdCQUFnQixJQUFJLElBQUksR0FBRztJQUMzQixvQkFBb0IsT0FBTyxnQkFBZ0IsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDO0lBQ3ZELGdCQUFnQixDQUFDO0lBQ2pCLGFBQWEsQ0FBQztJQUNkLFlBQVksSUFBSSxNQUFNLElBQUksSUFBSSxFQUFFO0lBQ2hDLGdCQUFnQjtJQUNoQixZQUFZO0lBQ1osUUFBUTtJQUNSLFFBQVEsSUFBSSxJQUFJLEtBQUssT0FBTyxJQUFJLFFBQVEsQ0FBQyxLQUFLLENBQUMsRUFBRTtJQUNqRCxZQUFZLGNBQWMsQ0FBQyxPQUFPLEVBQUUsS0FBSyxDQUFDO0lBQzFDLFFBQVE7SUFDUixhQUFhLElBQUksSUFBSSxLQUFLLE9BQU8sSUFBSSxRQUFRLENBQUMsS0FBSyxDQUFDLEVBQUU7SUFDdEQsWUFBWSxNQUFNLFNBQVMsR0FBRyxnQkFBZ0IsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDO0lBQzFELFlBQVksY0FBYyxDQUFDLE9BQU8sRUFBRSxLQUFLLEVBQUUsU0FBUyxDQUFDO0lBQ3JELFFBQVE7SUFDUixhQUFhLElBQUksSUFBSSxDQUFDLFVBQVUsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUN4QyxZQUFZLE1BQU0sS0FBSyxHQUFHLElBQUksQ0FBQyxTQUFTLENBQUMsQ0FBQyxDQUFDO0lBQzNDLFlBQVksZ0JBQWdCLENBQUMsT0FBTyxFQUFFLEtBQUssRUFBRSxLQUFLLENBQUM7SUFDbkQsUUFBUTtJQUNSLGFBQWEsSUFBSSxZQUFZLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQyxFQUFFO0lBQ3pDLGFBQWEsSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxLQUFLLEVBQUU7SUFDbkQsWUFBWSxPQUFPLENBQUMsZUFBZSxDQUFDLElBQUksQ0FBQztJQUN6QyxRQUFRO0lBQ1IsYUFBYTtJQUNiLFlBQVksT0FBTyxDQUFDLFlBQVksQ0FBQyxJQUFJLEVBQUUsS0FBSyxLQUFLLElBQUksR0FBRyxFQUFFLEdBQUcsTUFBTSxDQUFDLEtBQUssQ0FBQyxDQUFDO0lBQzNFLFFBQVE7SUFDUixJQUFJLENBQUMsQ0FBQztJQUNOOztJQUVBLE1BQU0sVUFBVSxDQUFDO0lBQ2pCLElBQUksV0FBVyxDQUFDLEdBQUcsS0FBSyxFQUFFO0lBQzFCLFFBQVEsSUFBSSxDQUFDLEtBQUssR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUNsQyxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsSUFBSSxPQUFPLEVBQUU7SUFDbEMsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLElBQUk7SUFDekIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7SUFDeEIsUUFBUSxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDaEQsSUFBSTtJQUNKLElBQUksS0FBSyxHQUFHO0lBQ1osUUFBUSxPQUFPLElBQUksQ0FBQyxLQUFLLElBQUksSUFBSTtJQUNqQyxJQUFJO0lBQ0osSUFBSSxJQUFJLENBQUMsSUFBSSxFQUFFO0lBQ2YsUUFBUSxJQUFJLElBQUksQ0FBQyxLQUFLLEVBQUUsRUFBRTtJQUMxQixZQUFZLElBQUksQ0FBQyxLQUFLLEdBQUcsSUFBSTtJQUM3QixZQUFZLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSTtJQUM1QixRQUFRO0lBQ1IsYUFBYTtJQUNiLFlBQVksSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLElBQUksRUFBRSxJQUFJLENBQUM7SUFDM0MsWUFBWSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQztJQUMzQyxZQUFZLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSTtJQUM1QixRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksWUFBWSxDQUFDLE9BQU8sRUFBRSxPQUFPLEVBQUU7SUFDbkMsUUFBUSxNQUFNLElBQUksR0FBRyxJQUFJLENBQUMsTUFBTSxDQUFDLE9BQU8sQ0FBQztJQUN6QyxRQUFRLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDLE9BQU8sRUFBRSxJQUFJLENBQUM7SUFDckMsUUFBUSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxPQUFPLEVBQUUsT0FBTyxDQUFDO0lBQ3hDLFFBQVEsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsT0FBTyxFQUFFLE9BQU8sQ0FBQztJQUN4QyxRQUFRLElBQUksSUFBSSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsT0FBTyxDQUFDO0lBQzdDLFFBQVEsT0FBTyxLQUFLLElBQUksQ0FBQyxLQUFLLEtBQUssSUFBSSxDQUFDLEtBQUssR0FBRyxPQUFPLENBQUM7SUFDeEQsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLElBQUksRUFBRTtJQUNqQixRQUFRLE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxDQUFDO0lBQ3RDLFFBQVEsTUFBTSxJQUFJLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUM7SUFDckMsUUFBUSxJQUFJLElBQUksSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxFQUFFLElBQUksQ0FBQztJQUMxQyxRQUFRLElBQUksSUFBSSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDO0lBQzFDLFFBQVEsSUFBSSxLQUFLLElBQUksQ0FBQyxLQUFLLEtBQUssSUFBSSxDQUFDLEtBQUssR0FBRyxJQUFJLENBQUM7SUFDbEQsUUFBUSxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQztJQUNoRCxJQUFJO0lBQ0osSUFBSSxNQUFNLENBQUMsSUFBSSxFQUFFO0lBQ2pCLFFBQVEsT0FBTyxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUMsSUFBSSxJQUFJO0lBQzNDLElBQUk7SUFDSixJQUFJLEtBQUssQ0FBQyxJQUFJLEVBQUU7SUFDaEIsUUFBUSxPQUFPLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQyxJQUFJLElBQUk7SUFDM0MsSUFBSTtJQUNKLElBQUksSUFBSSxDQUFDLFFBQVEsRUFBRTtJQUNuQixRQUFRLElBQUksSUFBSSxDQUFDLEtBQUssRUFBRSxFQUFFO0lBQzFCLFlBQVk7SUFDWixRQUFRO0lBQ1IsUUFBUSxJQUFJLE9BQU8sR0FBRyxJQUFJLENBQUMsS0FBSztJQUNoQyxRQUFRLEdBQUc7SUFDWCxZQUFZLElBQUksUUFBUSxDQUFDLE9BQU8sQ0FBQyxFQUFFO0lBQ25DLGdCQUFnQjtJQUNoQixZQUFZO0lBQ1osUUFBUSxDQUFDLFNBQVMsT0FBTyxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsT0FBTyxDQUFDO0lBQy9DLElBQUk7SUFDSixJQUFJLElBQUksR0FBRztJQUNYLFFBQVEsTUFBTSxJQUFJLEdBQUcsSUFBSSxVQUFVLEVBQUU7SUFDckMsUUFBUSxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUMsSUFBSSxLQUFLO0lBQzVCLFlBQVksSUFBSSxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUM7SUFDM0IsWUFBWSxPQUFPLEtBQUs7SUFDeEIsUUFBUSxDQUFDLENBQUM7SUFDVixRQUFRLE9BQU8sSUFBSTtJQUNuQixJQUFJO0lBQ0osSUFBSSxPQUFPLENBQUMsUUFBUSxFQUFFO0lBQ3RCLFFBQVEsSUFBSSxDQUFDLElBQUksQ0FBQyxDQUFDLElBQUksS0FBSztJQUM1QixZQUFZLFFBQVEsQ0FBQyxJQUFJLENBQUM7SUFDMUIsWUFBWSxPQUFPLEtBQUs7SUFDeEIsUUFBUSxDQUFDLENBQUM7SUFDVixJQUFJO0lBQ0osSUFBSSxJQUFJLENBQUMsUUFBUSxFQUFFO0lBQ25CLFFBQVEsSUFBSSxNQUFNLEdBQUcsSUFBSTtJQUN6QixRQUFRLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUs7SUFDNUIsWUFBWSxJQUFJLFFBQVEsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUNoQyxnQkFBZ0IsTUFBTSxHQUFHLElBQUk7SUFDN0IsZ0JBQWdCLE9BQU8sSUFBSTtJQUMzQixZQUFZO0lBQ1osWUFBWSxPQUFPLEtBQUs7SUFDeEIsUUFBUSxDQUFDLENBQUM7SUFDVixRQUFRLE9BQU8sTUFBTTtJQUNyQixJQUFJO0lBQ0osSUFBSSxHQUFHLENBQUMsUUFBUSxFQUFFO0lBQ2xCLFFBQVEsTUFBTSxPQUFPLEdBQUcsRUFBRTtJQUMxQixRQUFRLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUs7SUFDNUIsWUFBWSxPQUFPLENBQUMsSUFBSSxDQUFDLFFBQVEsQ0FBQyxJQUFJLENBQUMsQ0FBQztJQUN4QyxZQUFZLE9BQU8sS0FBSztJQUN4QixRQUFRLENBQUMsQ0FBQztJQUNWLFFBQVEsT0FBTyxPQUFPO0lBQ3RCLElBQUk7SUFDSjs7SUFFQSxTQUFTLGFBQWEsQ0FBQyxLQUFLLEVBQUUsR0FBRyxFQUFFO0lBQ25DLElBQUksTUFBTSxXQUFXLEdBQUcsR0FBRyxDQUFDLFFBQVEsRUFBRTtJQUN0QyxJQUFJLE1BQU0sZ0JBQWdCLEdBQUcsSUFBSSxHQUFHLEVBQUU7SUFDdEMsSUFBSSxNQUFNLHFCQUFxQixHQUFHLEVBQUU7SUFDcEMsSUFBSSxXQUFXLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxLQUFLO0lBQy9CLFFBQVEsTUFBTSxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsRUFBRTtJQUMzQixRQUFRLElBQUksR0FBRyxJQUFJLElBQUksRUFBRTtJQUN6QixZQUFZLHFCQUFxQixDQUFDLElBQUksQ0FBQyxDQUFDLENBQUM7SUFDekMsUUFBUTtJQUNSLGFBQWE7SUFDYixZQUFZLGdCQUFnQixDQUFDLEdBQUcsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDO0lBQ3hDLFFBQVE7SUFDUixJQUFJLENBQUMsQ0FBQztJQUNOLElBQUksTUFBTSxRQUFRLEdBQUcsS0FBSyxDQUFDLFFBQVEsRUFBRTtJQUNyQyxJQUFJLE1BQU0sT0FBTyxHQUFHLEVBQUU7SUFDdEIsSUFBSSxNQUFNLFNBQVMsR0FBRyxJQUFJLEdBQUcsQ0FBQyxXQUFXLENBQUM7SUFDMUMsSUFBSSxNQUFNLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRTtJQUMxQixJQUFJLFFBQVEsQ0FBQyxPQUFPLENBQUMsQ0FBQyxDQUFDLEtBQUs7SUFDNUIsUUFBUSxJQUFJLEtBQUssR0FBRyxJQUFJO0lBQ3hCLFFBQVEsSUFBSSxLQUFLLEdBQUcsSUFBSTtJQUN4QixRQUFRLE1BQU0sR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLEVBQUU7SUFDM0IsUUFBUSxJQUFJLEdBQUcsSUFBSSxJQUFJLEVBQUU7SUFDekIsWUFBWSxJQUFJLElBQUksQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLEVBQUU7SUFDL0IsZ0JBQWdCLE1BQU0sSUFBSSxLQUFLLENBQUMsZUFBZSxDQUFDO0lBQ2hELFlBQVk7SUFDWixZQUFZLElBQUksQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDO0lBQ3pCLFlBQVksSUFBSSxnQkFBZ0IsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLEVBQUU7SUFDM0MsZ0JBQWdCLEtBQUssR0FBRyxnQkFBZ0IsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDO0lBQ2pELFlBQVk7SUFDWixRQUFRO0lBQ1IsYUFBYSxJQUFJLHFCQUFxQixDQUFDLE1BQU0sR0FBRyxDQUFDLEVBQUU7SUFDbkQsWUFBWSxLQUFLLEdBQUcscUJBQXFCLENBQUMsS0FBSyxFQUFFO0lBQ2pELFFBQVE7SUFDUixRQUFRLElBQUksQ0FBQyxDQUFDLE9BQU8sQ0FBQyxLQUFLLENBQUMsRUFBRTtJQUM5QixZQUFZLEtBQUssR0FBRyxLQUFLO0lBQ3pCLFFBQVE7SUFDUixRQUFRLE9BQU8sQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEVBQUUsS0FBSyxDQUFDLENBQUM7SUFDaEMsUUFBUSxJQUFJLEtBQUssRUFBRTtJQUNuQixZQUFZLFNBQVMsQ0FBQyxNQUFNLENBQUMsS0FBSyxDQUFDO0lBQ25DLFFBQVE7SUFDUixJQUFJLENBQUMsQ0FBQztJQUNOLElBQUksT0FBTyxFQUFFLE9BQU8sRUFBRSxTQUFTLEVBQUU7SUFDakM7O0lBRUEsU0FBUyxPQUFPLENBQUMsS0FBSyxFQUFFLEdBQUcsRUFBRSxJQUFJLEVBQUU7SUFDbkMsSUFBSSxNQUFNLFFBQVEsR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssQ0FBQyxPQUFPLENBQUMsR0FBRyxDQUFDO0lBQ3ZELElBQUksSUFBSSxRQUFRLElBQUksS0FBSyxDQUFDLE1BQU0sRUFBRSxLQUFLLEdBQUcsQ0FBQyxNQUFNLEVBQUUsRUFBRTtJQUNyRCxRQUFRLElBQUksQ0FBQyxZQUFZLENBQUMsR0FBRyxFQUFFLEtBQUssQ0FBQztJQUNyQyxJQUFJO0lBQ0osU0FBUyxJQUFJLEtBQUssRUFBRTtJQUNwQixRQUFRLElBQUksQ0FBQyxRQUFRLENBQUMsS0FBSyxDQUFDO0lBQzVCLElBQUk7SUFDSixJQUFJLE1BQU0sT0FBTyxHQUFHLElBQUksQ0FBQyxlQUFlLENBQUMsS0FBSyxDQUFDO0lBQy9DLElBQUksTUFBTSxVQUFVLEdBQUcsSUFBSSxDQUFDLGVBQWUsQ0FBQyxHQUFHLENBQUM7SUFDaEQsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLFFBQVEsRUFBRTtJQUMxQixRQUFRLEdBQUcsQ0FBQyxNQUFNLENBQUMsVUFBVSxDQUFDO0lBQzlCLFFBQVEsR0FBRyxDQUFDLFFBQVEsRUFBRSxDQUFDLE9BQU8sQ0FBQyxDQUFDLENBQUMsS0FBSyxPQUFPLENBQUMsSUFBSSxFQUFFLENBQUMsRUFBRSxJQUFJLENBQUMsQ0FBQztJQUM3RCxRQUFRLEdBQUcsQ0FBQyxRQUFRLENBQUMsVUFBVSxDQUFDO0lBQ2hDLElBQUk7SUFDSixJQUFJLElBQUksS0FBSyxJQUFJLENBQUMsUUFBUSxFQUFFO0lBQzVCLFFBQVEsS0FBSyxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUM7SUFDN0IsUUFBUSxLQUFLLENBQUMsUUFBUSxFQUFFLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxLQUFLLE9BQU8sQ0FBQyxDQUFDLEVBQUUsSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDO0lBQy9ELFFBQVEsS0FBSyxDQUFDLFFBQVEsQ0FBQyxPQUFPLENBQUM7SUFDL0IsSUFBSTtJQUNKLElBQUksSUFBSSxRQUFRLEVBQUU7SUFDbEIsUUFBUSxNQUFNLE1BQU0sR0FBRyxLQUFLLENBQUMsTUFBTSxDQUFDLEdBQUcsRUFBRSxPQUFPLENBQUM7SUFDakQsUUFBUSxJQUFJLE1BQU0sS0FBSyxJQUFJLENBQUMsS0FBSyxFQUFFO0lBQ25DLFlBQVksTUFBTSxFQUFFLE9BQU8sRUFBRSxTQUFTLEVBQUUsR0FBRyxhQUFhLENBQUMsS0FBSyxFQUFFLEdBQUcsQ0FBQztJQUNwRSxZQUFZLFNBQVMsQ0FBQyxPQUFPLENBQUMsQ0FBQyxDQUFDLEtBQUssT0FBTyxDQUFDLElBQUksRUFBRSxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUM7SUFDNUQsWUFBWSxPQUFPLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUssT0FBTyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUM7SUFDNUQsWUFBWSxLQUFLLENBQUMsT0FBTyxDQUFDLE9BQU8sQ0FBQztJQUNsQyxRQUFRO0lBQ1IsSUFBSTtJQUNKOztJQUVBLFNBQVMsQ0FBQyxDQUFDLGNBQWMsRUFBRSxLQUFLLEVBQUUsR0FBRyxRQUFRLEVBQUU7SUFDL0MsSUFBSSxLQUFLLEdBQUcsS0FBSyxJQUFJLEVBQUU7SUFDdkIsSUFBSSxJQUFJLE9BQU8sY0FBYyxLQUFLLFFBQVEsRUFBRTtJQUM1QyxRQUFRLE1BQU0sR0FBRyxHQUFHLGNBQWM7SUFDbEMsUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBRSxLQUFLLEVBQUUsUUFBUSxFQUFFO0lBQzdDLElBQUk7SUFDSixJQUFJLElBQUksT0FBTyxjQUFjLEtBQUssVUFBVSxFQUFFO0lBQzlDLFFBQVEsTUFBTSxTQUFTLEdBQUcsY0FBYztJQUN4QyxRQUFRLE9BQU8sRUFBRSxJQUFJLEVBQUUsU0FBUyxFQUFFLEtBQUssRUFBRSxRQUFRLEVBQUU7SUFDbkQsSUFBSTtJQUNKLElBQUksTUFBTSxJQUFJLEtBQUssQ0FBQyx1QkFBdUIsQ0FBQztJQUM1QztJQUNBLFNBQVMsTUFBTSxDQUFDLENBQUMsRUFBRTtJQUNuQixJQUFJLE9BQU8sUUFBUSxDQUFDLENBQUMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxJQUFJLElBQUksSUFBSSxJQUFJLENBQUMsQ0FBQyxRQUFRLElBQUksSUFBSTtJQUM5RDtJQUNBLFNBQVMsVUFBVSxDQUFDLENBQUMsRUFBRTtJQUN2QixJQUFJLE9BQU8sTUFBTSxDQUFDLENBQUMsQ0FBQyxJQUFJLE9BQU8sQ0FBQyxDQUFDLElBQUksS0FBSyxRQUFRO0lBQ2xEO0lBQ0EsU0FBUyxlQUFlLENBQUMsQ0FBQyxFQUFFO0lBQzVCLElBQUksT0FBTyxNQUFNLENBQUMsQ0FBQyxDQUFDLElBQUksT0FBTyxDQUFDLENBQUMsSUFBSSxLQUFLLFVBQVU7SUFDcEQ7O0lBRUEsTUFBTSxTQUFTLENBQUM7SUFDaEIsSUFBSSxXQUFXLENBQUMsTUFBTSxFQUFFO0lBQ3hCLFFBQVEsSUFBSSxDQUFDLFdBQVcsR0FBRyxNQUFNO0lBQ2pDLElBQUk7SUFDSixJQUFJLEdBQUcsR0FBRztJQUNWLFFBQVEsT0FBTyxJQUFJO0lBQ25CLElBQUk7SUFDSixJQUFJLE1BQU0sQ0FBQyxLQUFLLEVBQUU7SUFDbEIsUUFBUSxJQUFJLEtBQUssRUFBRTtJQUNuQixZQUFZLElBQUksQ0FBQyxXQUFXLEdBQUcsS0FBSztJQUNwQyxZQUFZO0lBQ1osUUFBUTtJQUNSLFFBQVEsT0FBTyxJQUFJLENBQUMsV0FBVztJQUMvQixJQUFJO0lBQ0osSUFBSSxRQUFRLEdBQUc7SUFDZixRQUFRLE9BQU8sRUFBRTtJQUNqQixJQUFJO0lBQ0osSUFBSSxNQUFNLENBQUMsT0FBTyxFQUFFLEVBQUU7SUFDdEIsSUFBSSxNQUFNLENBQUMsT0FBTyxFQUFFLEVBQUU7SUFDdEIsSUFBSSxNQUFNLENBQUMsR0FBRyxFQUFFLE9BQU8sRUFBRTtJQUN6QixRQUFRLE9BQU8sSUFBSTtJQUNuQixJQUFJO0lBQ0osSUFBSSxRQUFRLENBQUMsT0FBTyxFQUFFLEVBQUU7SUFDeEIsSUFBSSxRQUFRLENBQUMsT0FBTyxFQUFFLEVBQUU7SUFDeEIsSUFBSSxPQUFPLENBQUMsT0FBTyxFQUFFLEVBQUU7SUFDdkI7SUFDQSxTQUFTLGVBQWUsQ0FBQyxJQUFJLEVBQUUsSUFBSSxFQUFFO0lBQ3JDLElBQUksUUFBUSxJQUFJLFlBQVksT0FBTztJQUNuQyxTQUFTLENBQUMsSUFBSSxDQUFDLFlBQVksS0FBSyxRQUFRO0lBQ3hDLFlBQVksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsT0FBTyxDQUFDLGlCQUFpQixFQUFFO0lBQzFELGFBQWEsSUFBSSxDQUFDLFlBQVksS0FBSyxRQUFRLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsT0FBTyxDQUFDLENBQUM7SUFDM0U7SUFDQSxNQUFNLGVBQWUsR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUNyQyxTQUFTLG9CQUFvQixDQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUU7SUFDN0MsSUFBSSxJQUFJLE9BQU87SUFDZixJQUFJLElBQUksZUFBZSxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUNuQyxRQUFRLE9BQU8sR0FBRyxlQUFlLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQztJQUMzQyxJQUFJO0lBQ0osU0FBUztJQUNULFFBQVEsT0FBTyxHQUFHLElBQUksT0FBTyxFQUFFO0lBQy9CLFFBQVEsZUFBZSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsT0FBTyxDQUFDO0lBQzFDLElBQUk7SUFDSixJQUFJLE9BQU8sQ0FBQyxHQUFHLENBQUMsT0FBTyxDQUFDO0lBQ3hCO0lBQ0EsU0FBUyxnQkFBZ0IsQ0FBQyxPQUFPLEVBQUUsSUFBSSxFQUFFO0lBQ3pDLElBQUksT0FBTyxlQUFlLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQyxJQUFJLGVBQWUsQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLENBQUMsR0FBRyxDQUFDLE9BQU8sQ0FBQztJQUM5RTtJQUNBLE1BQU0sWUFBWSxTQUFTLFNBQVMsQ0FBQztJQUNyQyxJQUFJLFdBQVcsQ0FBQyxJQUFJLEVBQUUsTUFBTSxFQUFFO0lBQzlCLFFBQVEsS0FBSyxDQUFDLE1BQU0sQ0FBQztJQUNyQixRQUFRLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSTtJQUN4QixJQUFJO0lBQ0osSUFBSSxPQUFPLENBQUMsS0FBSyxFQUFFO0lBQ25CLFFBQVEsUUFBUSxLQUFLLFlBQVksWUFBWSxJQUFJLElBQUksQ0FBQyxJQUFJLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxJQUFJLENBQUMsSUFBSTtJQUNuRixJQUFJO0lBQ0osSUFBSSxHQUFHLEdBQUc7SUFDVixRQUFRLE9BQU8sSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRztJQUNsQyxJQUFJO0lBQ0osSUFBSSxRQUFRLEdBQUc7SUFDZixRQUFRLE9BQU8sQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDO0lBQzNCLElBQUk7SUFDSixJQUFJLGtCQUFrQixDQUFDLE9BQU8sRUFBRTtJQUNoQyxRQUFRLE1BQU0sTUFBTSxHQUFHLE9BQU8sQ0FBQyxNQUFNO0lBQ3JDLFFBQVEsTUFBTSxRQUFRLEdBQUcsT0FBTyxDQUFDLElBQUk7SUFDckMsUUFBUSxJQUFJLE9BQU87SUFDbkIsUUFBUSxJQUFJLGVBQWUsQ0FBQyxRQUFRLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFO0lBQ2xELFlBQVksT0FBTyxHQUFHLFFBQVE7SUFDOUIsUUFBUTtJQUNSLGFBQWEsSUFBSSxDQUFDLGdCQUFnQixDQUFDLE1BQU0sRUFBRSxPQUFPLENBQUMsSUFBSSxDQUFDO0lBQ3hELFlBQVksT0FBTyxDQUFDLElBQUksQ0FBQyxpQkFBaUIsQ0FBQyxNQUFNLENBQUMsRUFBRTtJQUNwRCxZQUFZLE1BQU0sT0FBTyxHQUFHLE9BQU8sQ0FBQyxPQUFPO0lBQzNDLFlBQVksTUFBTSxLQUFLLEdBQUc7SUFDMUIsa0JBQWtCLE9BQU8sQ0FBQztJQUMxQixrQkFBa0IsTUFBTSxDQUFDLGlCQUFpQjtJQUMxQyxZQUFZLElBQUksS0FBSyxJQUFJLENBQUMsT0FBTyxDQUFDLElBQUksQ0FBQyxpQkFBaUIsQ0FBQyxLQUFLLENBQUMsRUFBRTtJQUNqRSxnQkFBZ0IsSUFBSSxlQUFlLENBQUMsS0FBSyxFQUFFLElBQUksQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUN2RCxvQkFBb0IsT0FBTyxHQUFHLEtBQUs7SUFDbkMsZ0JBQWdCO0lBQ2hCLHFCQUFxQjtJQUNyQixvQkFBb0IsTUFBTSxDQUFDLFdBQVcsQ0FBQyxLQUFLLENBQUM7SUFDN0MsZ0JBQWdCO0lBQ2hCLFlBQVk7SUFDWixRQUFRO0lBQ1IsUUFBUSxPQUFPLE9BQU87SUFDdEIsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLE9BQU8sRUFBRTtJQUNwQixRQUFRLElBQUksT0FBTztJQUNuQixRQUFRLE1BQU0sUUFBUSxHQUFHLElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxPQUFPLENBQUM7SUFDekQsUUFBUSxJQUFJLFFBQVEsRUFBRTtJQUN0QixZQUFZLE9BQU8sR0FBRyxRQUFRO0lBQzlCLFFBQVE7SUFDUixhQUFhO0lBQ2IsWUFBWSxPQUFPLEdBQUcsYUFBYSxDQUFDLElBQUksQ0FBQyxJQUFJLEVBQUUsT0FBTyxDQUFDLE1BQU0sQ0FBQztJQUM5RCxZQUFZLG9CQUFvQixDQUFDLE9BQU8sRUFBRSxPQUFPLENBQUMsSUFBSSxDQUFDO0lBQ3ZELFFBQVE7SUFDUixRQUFRLFNBQVMsQ0FBQyxPQUFPLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLLEVBQUUsSUFBSSxDQUFDO0lBQ2pELFFBQVEsSUFBSSxDQUFDLEtBQUssR0FBRyxjQUFjLENBQUMsT0FBTyxFQUFFLElBQUksQ0FBQyxJQUFJLENBQUMsUUFBUSxFQUFFLElBQUksRUFBRSxLQUFLLENBQUM7SUFDN0UsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLElBQUksRUFBRSxPQUFPLEVBQUU7SUFDMUIsUUFBUSxNQUFNLFdBQVcsR0FBRyxPQUFPLENBQUMsSUFBSSxDQUFDLGVBQWUsQ0FBQyxJQUFJLENBQUM7SUFDOUQsUUFBUSxNQUFNLE9BQU8sR0FBRyxXQUFXLENBQUMsSUFBSTtJQUN4QyxRQUFRLFNBQVMsQ0FBQyxPQUFPLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUM7SUFDNUQsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLGNBQWMsQ0FBQyxPQUFPLEVBQUUsSUFBSSxDQUFDLElBQUksQ0FBQyxRQUFRLEVBQUUsSUFBSSxFQUFFLEtBQUssQ0FBQztJQUM3RSxJQUFJO0lBQ0osSUFBSSxRQUFRLENBQUMsT0FBTyxFQUFFO0lBQ3RCLFFBQVEsTUFBTSxFQUFFLFFBQVEsRUFBRSxRQUFRLEVBQUUsR0FBRyxJQUFJLENBQUMsSUFBSSxDQUFDLEtBQUs7SUFDdEQsUUFBUSxJQUFJLFFBQVEsRUFBRTtJQUN0QixZQUFZLFFBQVEsQ0FBQyxPQUFPLENBQUMsSUFBSSxDQUFDO0lBQ2xDLFFBQVE7SUFDUixRQUFRLElBQUksUUFBUSxFQUFFO0lBQ3RCLFlBQVksUUFBUSxDQUFDLE9BQU8sQ0FBQyxJQUFJLENBQUM7SUFDbEMsUUFBUTtJQUNSLElBQUk7SUFDSixJQUFJLFFBQVEsQ0FBQyxPQUFPLEVBQUU7SUFDdEIsUUFBUSxNQUFNLEVBQUUsUUFBUSxFQUFFLEdBQUcsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLO0lBQzVDLFFBQVEsSUFBSSxRQUFRLEVBQUU7SUFDdEIsWUFBWSxRQUFRLENBQUMsT0FBTyxDQUFDLElBQUksQ0FBQztJQUNsQyxRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksT0FBTyxDQUFDLE9BQU8sRUFBRTtJQUNyQixRQUFRLE1BQU0sRUFBRSxRQUFRLEVBQUUsUUFBUSxFQUFFLEdBQUcsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLO0lBQ3RELFFBQVEsSUFBSSxRQUFRLEVBQUU7SUFDdEIsWUFBWSxRQUFRLENBQUMsT0FBTyxDQUFDLElBQUksQ0FBQztJQUNsQyxRQUFRO0lBQ1IsUUFBUSxJQUFJLFFBQVEsRUFBRTtJQUN0QixZQUFZLFFBQVEsQ0FBQyxPQUFPLENBQUMsSUFBSSxDQUFDO0lBQ2xDLFFBQVE7SUFDUixJQUFJO0lBQ0o7SUFDQSxNQUFNLE9BQU8sR0FBRztJQUNoQixJQUFJLE9BQU8sRUFBRSxNQUFNLEVBQUU7SUFDckIsSUFBSSxPQUFPLEVBQUUsTUFBTSxFQUFFO0lBQ3JCLElBQUksT0FBTyxFQUFFLE1BQU0sRUFBRTtJQUNyQixJQUFJLFFBQVEsRUFBRSxNQUFNLEVBQUU7SUFDdEIsSUFBSSxNQUFNLEVBQUUsTUFBTSxFQUFFO0lBQ3BCLElBQUksaUJBQWlCLEVBQUUsTUFBTSxFQUFFO0lBQy9CLENBQUM7SUFDRCxNQUFNLFVBQVUsR0FBRztJQUNuQixJQUFJLENBQUMsc0JBQXNCLEVBQUUsb0JBQW9CLENBQUM7SUFDbEQsSUFBSSxDQUFDLHFCQUFxQixFQUFFLG1CQUFtQixDQUFDO0lBQ2hELENBQUM7SUFDRCxNQUFNLGNBQWMsU0FBUyxTQUFTLENBQUM7SUFDdkMsSUFBSSxXQUFXLENBQUMsSUFBSSxFQUFFLE1BQU0sRUFBRTtJQUM5QixRQUFRLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDckIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLEtBQUs7SUFDekIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7SUFDeEIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7SUFDeEIsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLEVBQUU7SUFDdkIsUUFBUSxJQUFJLENBQUMsS0FBSyxDQUFDLE9BQU8sQ0FBQyxNQUFNLENBQUMsR0FBRyxJQUFJO0lBQ3pDLElBQUk7SUFDSixJQUFJLE9BQU8sQ0FBQyxLQUFLLEVBQUU7SUFDbkIsUUFBUSxRQUFRLEtBQUssWUFBWSxjQUFjO0lBQy9DLFlBQVksSUFBSSxDQUFDLElBQUksQ0FBQyxJQUFJLEtBQUssS0FBSyxDQUFDLElBQUksQ0FBQyxJQUFJO0lBQzlDLElBQUk7SUFDSixJQUFJLEdBQUcsR0FBRztJQUNWLFFBQVEsT0FBTyxJQUFJLENBQUMsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHO0lBQ2xDLElBQUk7SUFDSixJQUFJLFFBQVEsR0FBRztJQUNmLFFBQVEsT0FBTyxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUM7SUFDM0IsSUFBSTtJQUNKLElBQUksYUFBYSxDQUFDLE9BQU8sRUFBRTtJQUMzQixRQUFRLE1BQU0sRUFBRSxNQUFNLEVBQUUsR0FBRyxPQUFPO0lBQ2xDLFFBQVEsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLEVBQUUsS0FBSyxFQUFFLEdBQUcsSUFBSTtJQUMxQyxRQUFRLE9BQU87SUFDZixZQUFZLElBQUk7SUFDaEIsWUFBWSxJQUFJO0lBQ2hCLFlBQVksS0FBSztJQUNqQixZQUFZLElBQUksSUFBSSxHQUFHO0lBQ3ZCLGdCQUFnQixPQUFPLE9BQU8sQ0FBQyxJQUFJO0lBQ25DLFlBQVksQ0FBQztJQUNiLFlBQVksSUFBSSxLQUFLLEdBQUc7SUFDeEIsZ0JBQWdCLE9BQU8sT0FBTyxDQUFDLEtBQUs7SUFDcEMsWUFBWSxDQUFDO0lBQ2IsWUFBWSxNQUFNO0lBQ2xCLFlBQVksUUFBUSxFQUFFLENBQUMsRUFBRSxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsRUFBRSxDQUFDO0lBQzNELFlBQVksUUFBUSxFQUFFLENBQUMsRUFBRSxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsRUFBRSxDQUFDO0lBQzNELFlBQVksUUFBUSxFQUFFLENBQUMsRUFBRSxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsRUFBRSxDQUFDO0lBQzNELFlBQVksUUFBUSxFQUFFLENBQUMsRUFBRSxNQUFNLEtBQUssQ0FBQyxPQUFPLENBQUMsUUFBUSxDQUFDLEdBQUcsRUFBRSxDQUFDO0lBQzVELFlBQVksT0FBTyxFQUFFLE1BQU07SUFDM0IsZ0JBQWdCLE1BQU0sV0FBVyxHQUFHLEtBQUssQ0FBQyxPQUFPLENBQUMsTUFBTSxDQUFDO0lBQ3pELGdCQUFnQixXQUFXLENBQUMsT0FBTyxDQUFDLE9BQU8sQ0FBQztJQUM1QyxZQUFZLENBQUM7SUFDYixZQUFZLEtBQUssRUFBRSxNQUFNLE9BQU8sQ0FBQyxJQUFJLENBQUMsS0FBSztJQUMzQyxZQUFZLFFBQVEsRUFBRSxDQUFDLFFBQVEsS0FBSztJQUNwQyxnQkFBZ0IsSUFBSSxRQUFRLElBQUksQ0FBQyxLQUFLLENBQUMsT0FBTyxDQUFDLGlCQUFpQixDQUFDLEVBQUU7SUFDbkUsb0JBQW9CLE1BQU0sQ0FBQyxPQUFPLENBQUMsUUFBUSxDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxJQUFJLEVBQUUsS0FBSyxDQUFDLEtBQUs7SUFDeEUsd0JBQXdCLEtBQUssQ0FBQyxJQUFJLENBQUMsR0FBRyxLQUFLO0lBQzNDLG9CQUFvQixDQUFDLENBQUM7SUFDdEIsb0JBQW9CLEtBQUssQ0FBQyxPQUFPLENBQUMsaUJBQWlCLENBQUMsR0FBRyxJQUFJO0lBQzNELGdCQUFnQjtJQUNoQixnQkFBZ0IsT0FBTyxLQUFLO0lBQzVCLFlBQVksQ0FBQztJQUNiLFNBQVM7SUFDVCxJQUFJO0lBQ0osSUFBSSxLQUFLLENBQUMsT0FBTyxFQUFFO0lBQ25CLFFBQVEsTUFBTSxTQUFTLEdBQUcsSUFBSSxDQUFDLElBQUksQ0FBQyxJQUFJO0lBQ3hDLFFBQVEsTUFBTSxLQUFLLEdBQUcsSUFBSSxDQUFDLElBQUksQ0FBQyxLQUFLO0lBQ3JDLFFBQVEsTUFBTSxRQUFRLEdBQUcsSUFBSSxDQUFDLElBQUksQ0FBQyxRQUFRO0lBQzNDLFFBQVEsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJO0lBQ3hCLFFBQVEsTUFBTSxXQUFXLEdBQUcsY0FBYyxDQUFDLE9BQU87SUFDbEQsUUFBUSxjQUFjLENBQUMsT0FBTyxHQUFHLElBQUksQ0FBQyxhQUFhLENBQUMsT0FBTyxDQUFDO0lBQzVELFFBQVEsSUFBSSxPQUFPLEdBQUcsSUFBSTtJQUMxQixRQUFRLElBQUk7SUFDWixZQUFZLE9BQU8sR0FBRyxTQUFTLENBQUMsS0FBSyxFQUFFLEdBQUcsUUFBUSxDQUFDO0lBQ25ELFFBQVE7SUFDUixnQkFBZ0I7SUFDaEIsWUFBWSxjQUFjLENBQUMsT0FBTyxHQUFHLFdBQVc7SUFDaEQsWUFBWSxJQUFJLENBQUMsSUFBSSxHQUFHLEtBQUs7SUFDN0IsUUFBUTtJQUNSLFFBQVEsT0FBTyxPQUFPO0lBQ3RCLElBQUk7SUFDSixJQUFJLE9BQU8sQ0FBQyxPQUFPLEVBQUU7SUFDckIsUUFBUSxJQUFJLElBQUksQ0FBQyxJQUFJLEVBQUU7SUFDdkIsWUFBWSxNQUFNLElBQUksS0FBSyxDQUFDLHNEQUFzRCxDQUFDO0lBQ25GLFFBQVE7SUFDUixRQUFRLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUk7SUFDN0IsUUFBUSxNQUFNLGFBQWEsR0FBRyxPQUFPLENBQUMsSUFBSSxDQUFDLGVBQWUsQ0FBQyxJQUFJLENBQUM7SUFDaEUsUUFBUSxNQUFNLE9BQU8sR0FBRyxJQUFJLENBQUMsS0FBSyxDQUFDLGFBQWEsQ0FBQztJQUNqRCxRQUFRLElBQUksT0FBTyxLQUFLLE9BQU8sQ0FBQyxJQUFJLENBQUMsS0FBSyxFQUFFO0lBQzVDLFlBQVk7SUFDWixRQUFRO0lBQ1IsUUFBUSxNQUFNLFNBQVMsR0FBRyxJQUFJLENBQUMsS0FBSztJQUNwQyxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsV0FBVyxDQUFDLE9BQU8sRUFBRSxJQUFJLENBQUM7SUFDL0MsUUFBUSxPQUFPLENBQUMsSUFBSSxDQUFDLE9BQU8sQ0FBQyxJQUFJLENBQUMsS0FBSyxFQUFFLFNBQVMsQ0FBQztJQUNuRCxRQUFRLElBQUksQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDO0lBQzdCLElBQUk7SUFDSixJQUFJLFVBQVUsR0FBRztJQUNqQixRQUFRLG1CQUFtQixDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsSUFBSSxFQUFFLFVBQVUsQ0FBQztJQUN2RCxJQUFJO0lBQ0osSUFBSSxhQUFhLEdBQUc7SUFDcEIsUUFBUSxzQkFBc0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLElBQUksRUFBRSxVQUFVLENBQUM7SUFDMUQsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLE9BQU8sRUFBRTtJQUNwQixRQUFRLElBQUksQ0FBQyxVQUFVLEVBQUU7SUFDekIsUUFBUSxNQUFNLE9BQU8sR0FBRyxJQUFJLENBQUMsS0FBSyxDQUFDLE9BQU8sQ0FBQztJQUMzQyxRQUFRLE1BQU0sU0FBUyxHQUFHLE9BQU8sS0FBSyxPQUFPLENBQUMsSUFBSSxDQUFDLEtBQUssR0FBRyxJQUFJLEdBQUcsT0FBTztJQUN6RSxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsV0FBVyxDQUFDLFNBQVMsRUFBRSxJQUFJLENBQUM7SUFDakQsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLElBQUksRUFBRSxPQUFPLEVBQUU7SUFDMUIsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLElBQUksQ0FBQyxLQUFLO0lBQy9CLFFBQVEsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSTtJQUM3QixRQUFRLElBQUksQ0FBQyxLQUFLLENBQUMsT0FBTyxDQUFDLE1BQU0sQ0FBQyxHQUFHLElBQUk7SUFDekMsUUFBUSxNQUFNLFdBQVcsR0FBRyxPQUFPLENBQUMsSUFBSSxDQUFDLGVBQWUsQ0FBQyxJQUFJLENBQUM7SUFDOUQsUUFBUSxJQUFJLENBQUMsVUFBVSxFQUFFO0lBQ3pCLFFBQVEsTUFBTSxPQUFPLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxXQUFXLENBQUM7SUFDL0MsUUFBUSxJQUFJLE1BQU0sR0FBRyxJQUFJO0lBQ3pCLFFBQVEsSUFBSSxPQUFPLEtBQUssT0FBTyxDQUFDLElBQUksQ0FBQyxLQUFLLEVBQUU7SUFDNUMsWUFBWSxNQUFNLEdBQUcsT0FBTztJQUM1QixZQUFZLElBQUksQ0FBQyxLQUFLLEdBQUcsSUFBSSxDQUFDLEtBQUs7SUFDbkMsWUFBWSxPQUFPLENBQUMsSUFBSSxDQUFDLFVBQVUsQ0FBQyxJQUFJLENBQUMsS0FBSyxFQUFFLElBQUksQ0FBQztJQUNyRCxRQUFRO0lBQ1IsYUFBYTtJQUNiLFlBQVksSUFBSSxDQUFDLEtBQUssR0FBRyxXQUFXLENBQUMsT0FBTyxFQUFFLElBQUksQ0FBQztJQUNuRCxRQUFRO0lBQ1IsUUFBUSxPQUFPLE1BQU07SUFDckIsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLEtBQUssRUFBRSxPQUFPLEVBQUU7SUFDM0IsUUFBUSxNQUFNLEVBQUUsR0FBRyxJQUFJLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQztJQUNwQyxRQUFRLElBQUksRUFBRSxFQUFFO0lBQ2hCLFlBQVksTUFBTSxLQUFLLEdBQUcsT0FBTyxDQUFDLEtBQUssQ0FBQyxNQUFNLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLEdBQUcsT0FBTyxDQUFDLEtBQUs7SUFDN0UsWUFBWSxFQUFFLENBQUMsR0FBRyxLQUFLLENBQUM7SUFDeEIsUUFBUTtJQUNSLElBQUk7SUFDSixJQUFJLFFBQVEsQ0FBQyxPQUFPLEVBQUU7SUFDdEIsUUFBUSxJQUFJLENBQUMsYUFBYSxFQUFFO0lBQzVCLFFBQVEsSUFBSSxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUMsT0FBTyxFQUFFLE9BQU8sQ0FBQztJQUM3QyxRQUFRLElBQUksQ0FBQyxNQUFNLENBQUMsT0FBTyxDQUFDLFFBQVEsRUFBRSxPQUFPLENBQUM7SUFDOUMsSUFBSTtJQUNKLElBQUksUUFBUSxDQUFDLE9BQU8sRUFBRTtJQUN0QixRQUFRLElBQUksQ0FBQyxNQUFNLENBQUMsT0FBTyxDQUFDLE9BQU8sRUFBRSxPQUFPLENBQUM7SUFDN0MsSUFBSTtJQUNKLElBQUksT0FBTyxDQUFDLE9BQU8sRUFBRTtJQUNyQixRQUFRLElBQUksQ0FBQyxhQUFhLEVBQUU7SUFDNUIsUUFBUSxJQUFJLENBQUMsTUFBTSxDQUFDLE9BQU8sQ0FBQyxPQUFPLEVBQUUsT0FBTyxDQUFDO0lBQzdDLFFBQVEsSUFBSSxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUMsUUFBUSxFQUFFLE9BQU8sQ0FBQztJQUM5QyxJQUFJO0lBQ0o7SUFDQSxjQUFjLENBQUMsT0FBTyxHQUFHLElBQUk7SUFDN0IsU0FBUyxtQkFBbUIsR0FBRztJQUMvQixJQUFJLE9BQU8sY0FBYyxDQUFDLE9BQU87SUFDakM7SUFDQSxNQUFNLFNBQVMsU0FBUyxTQUFTLENBQUM7SUFDbEMsSUFBSSxXQUFXLENBQUMsSUFBSSxFQUFFLE1BQU0sRUFBRTtJQUM5QixRQUFRLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDckIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7SUFDeEIsSUFBSTtJQUNKLElBQUksT0FBTyxDQUFDLEtBQUssRUFBRTtJQUNuQixRQUFRLE9BQU8sS0FBSyxZQUFZLFNBQVM7SUFDekMsSUFBSTtJQUNKLElBQUksUUFBUSxHQUFHO0lBQ2YsUUFBUSxPQUFPLENBQUMsSUFBSSxDQUFDLEtBQUssQ0FBQztJQUMzQixJQUFJO0lBQ0osSUFBSSxlQUFlLENBQUMsT0FBTyxFQUFFO0lBQzdCLFFBQVEsTUFBTSxFQUFFLE1BQU0sRUFBRSxHQUFHLE9BQU87SUFDbEMsUUFBUSxJQUFJLElBQUk7SUFDaEIsUUFBUSxJQUFJLE9BQU8sQ0FBQyxJQUFJLFlBQVksSUFBSSxFQUFFO0lBQzFDLFlBQVksSUFBSSxHQUFHLE9BQU8sQ0FBQyxJQUFJO0lBQy9CLFFBQVE7SUFDUixhQUFhLElBQUksQ0FBQyxnQkFBZ0IsQ0FBQyxNQUFNLEVBQUUsT0FBTyxDQUFDLElBQUksQ0FBQztJQUN4RCxZQUFZLE9BQU8sQ0FBQyxJQUFJLENBQUMsaUJBQWlCLENBQUMsTUFBTSxDQUFDLEVBQUU7SUFDcEQsWUFBWSxNQUFNLE9BQU8sR0FBRyxPQUFPLENBQUMsT0FBTztJQUMzQyxZQUFZLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxPQUFPLENBQUMsV0FBVyxHQUFHLE1BQU0sQ0FBQyxVQUFVO0lBQzNFLFlBQVksSUFBSSxLQUFLO0lBQ3JCLGdCQUFnQixDQUFDLE9BQU8sQ0FBQyxJQUFJLENBQUMsaUJBQWlCLENBQUMsS0FBSyxDQUFDO0lBQ3RELGdCQUFnQixLQUFLLFlBQVksSUFBSSxFQUFFO0lBQ3ZDLGdCQUFnQixJQUFJLEdBQUcsS0FBSztJQUM1QixZQUFZO0lBQ1osUUFBUTtJQUNSLFFBQVEsT0FBTyxJQUFJO0lBQ25CLElBQUk7SUFDSixJQUFJLE1BQU0sQ0FBQyxPQUFPLEVBQUU7SUFDcEIsUUFBUSxNQUFNLFFBQVEsR0FBRyxJQUFJLENBQUMsZUFBZSxDQUFDLE9BQU8sQ0FBQztJQUN0RCxRQUFRLElBQUksSUFBSTtJQUNoQixRQUFRLElBQUksUUFBUSxFQUFFO0lBQ3RCLFlBQVksSUFBSSxHQUFHLFFBQVE7SUFDM0IsWUFBWSxJQUFJLENBQUMsV0FBVyxHQUFHLElBQUksQ0FBQyxJQUFJO0lBQ3hDLFFBQVE7SUFDUixhQUFhO0lBQ2IsWUFBWSxJQUFJLEdBQUcsUUFBUSxDQUFDLGNBQWMsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDO0lBQ3JELFFBQVE7SUFDUixRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsV0FBVyxDQUFDLElBQUksRUFBRSxJQUFJLENBQUM7SUFDNUMsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLElBQUksRUFBRSxPQUFPLEVBQUU7SUFDMUIsUUFBUSxNQUFNLFdBQVcsR0FBRyxPQUFPLENBQUMsSUFBSSxDQUFDLGVBQWUsQ0FBQyxJQUFJLENBQUM7SUFDOUQsUUFBUSxNQUFNLEVBQUUsSUFBSSxFQUFFLEdBQUcsV0FBVztJQUNwQyxRQUFRLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxFQUFFO0lBQ3JDLFlBQVksSUFBSSxDQUFDLFdBQVcsR0FBRyxJQUFJLENBQUMsSUFBSTtJQUN4QyxRQUFRO0lBQ1IsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLFdBQVcsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDO0lBQzVDLElBQUk7SUFDSjtJQUNBLE1BQU0sbUJBQW1CLFNBQVMsU0FBUyxDQUFDO0lBQzVDLElBQUksV0FBVyxDQUFDLEVBQUUsRUFBRSxNQUFNLEVBQUU7SUFDNUIsUUFBUSxLQUFLLENBQUMsTUFBTSxDQUFDO0lBQ3JCLFFBQVEsSUFBSSxDQUFDLEVBQUUsR0FBRyxFQUFFO0lBQ3BCLElBQUk7SUFDSixJQUFJLE9BQU8sQ0FBQyxLQUFLLEVBQUU7SUFDbkIsUUFBUSxPQUFPLEtBQUssWUFBWSxtQkFBbUI7SUFDbkQsSUFBSTtJQUNKLElBQUksUUFBUSxHQUFHO0lBQ2YsUUFBUSxPQUFPLENBQUMsSUFBSSxDQUFDLEtBQUssQ0FBQztJQUMzQixJQUFJO0lBQ0osSUFBSSxJQUFJLENBQUMsT0FBTyxFQUFFO0lBQ2xCLFFBQVEsTUFBTSxFQUFFLEdBQUcsSUFBSSxDQUFDLEVBQUU7SUFDMUIsUUFBUSxNQUFNLGVBQWUsR0FBRztJQUNoQyxZQUFZLE1BQU0sRUFBRSxPQUFPLENBQUMsTUFBTTtJQUNsQyxZQUFZLElBQUksSUFBSSxHQUFHO0lBQ3ZCLGdCQUFnQixPQUFPLE9BQU8sQ0FBQyxJQUFJO0lBQ25DLFlBQVksQ0FBQztJQUNiLFlBQVksSUFBSSxLQUFLLEdBQUc7SUFDeEIsZ0JBQWdCLE9BQU8sT0FBTyxDQUFDLEtBQUs7SUFDcEMsWUFBWSxDQUFDO0lBQ2IsU0FBUztJQUNULFFBQVEsTUFBTSxNQUFNLEdBQUcsRUFBRSxDQUFDLGVBQWUsQ0FBQztJQUMxQyxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsV0FBVyxDQUFDLE1BQU0sRUFBRSxJQUFJLENBQUM7SUFDOUMsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLE9BQU8sRUFBRTtJQUNwQixRQUFRLElBQUksQ0FBQyxJQUFJLENBQUMsT0FBTyxDQUFDO0lBQzFCLElBQUk7SUFDSixJQUFJLE1BQU0sQ0FBQyxJQUFJLEVBQUUsT0FBTyxFQUFFO0lBQzFCLFFBQVEsTUFBTSxXQUFXLEdBQUcsT0FBTyxDQUFDLElBQUksQ0FBQyxlQUFlLENBQUMsSUFBSSxDQUFDO0lBQzlELFFBQVEsSUFBSSxDQUFDLElBQUksQ0FBQyxXQUFXLENBQUM7SUFDOUIsSUFBSTtJQUNKO0lBQ0EsTUFBTSxTQUFTLFNBQVMsU0FBUyxDQUFDO0lBQ2xDLElBQUksT0FBTyxDQUFDLEtBQUssRUFBRTtJQUNuQixRQUFRLE9BQU8sS0FBSyxZQUFZLFNBQVM7SUFDekMsSUFBSTtJQUNKO0lBQ0EsTUFBTSxRQUFRLFNBQVMsU0FBUyxDQUFDO0lBQ2pDLElBQUksV0FBVyxDQUFDLElBQUksRUFBRSxVQUFVLEVBQUUsTUFBTSxFQUFFLFFBQVEsRUFBRTtJQUNwRCxRQUFRLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDckIsUUFBUSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7SUFDeEIsUUFBUSxJQUFJLENBQUMsVUFBVSxHQUFHLFVBQVU7SUFDcEMsUUFBUSxJQUFJLENBQUMsUUFBUSxHQUFHLFFBQVE7SUFDaEMsSUFBSTtJQUNKLElBQUksT0FBTyxDQUFDLEtBQUssRUFBRTtJQUNuQixRQUFRLE9BQU8sS0FBSyxZQUFZLFFBQVEsSUFBSSxJQUFJLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxJQUFJO0lBQ3BFLElBQUk7SUFDSixJQUFJLElBQUksR0FBRztJQUNYLFFBQVEsSUFBSSxDQUFDLFdBQVcsR0FBRyxJQUFJLENBQUMsVUFBVSxDQUFDLEdBQUcsQ0FBQyxDQUFDLElBQUksS0FBSyxXQUFXLENBQUMsSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDO0lBQ2pGLElBQUk7SUFDSixJQUFJLFVBQVUsQ0FBQyxPQUFPLEVBQUU7SUFDeEIsUUFBUSxNQUFNLEVBQUUsTUFBTSxFQUFFLE9BQU8sRUFBRSxHQUFHLE9BQU87SUFDM0MsUUFBUSxNQUFNLFlBQVksR0FBRyxFQUFFLE1BQU0sS0FBSyxJQUFJLENBQUMsSUFBSSxDQUFDLGFBQWE7SUFDakUsWUFBWSxPQUFPLEtBQUssSUFBSSxDQUFDLElBQUksQ0FBQyxlQUFlLENBQUM7SUFDbEQsUUFBUSxJQUFJLFlBQVksRUFBRTtJQUMxQixZQUFZLE1BQU0sTUFBTSxHQUFHLE9BQU8sR0FBRyxPQUFPLENBQUMsV0FBVyxHQUFHLE1BQU0sQ0FBQyxVQUFVO0lBQzVFLFlBQVksTUFBTSxDQUFDLFlBQVksQ0FBQyxJQUFJLENBQUMsSUFBSSxFQUFFLE1BQU0sQ0FBQztJQUNsRCxRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksTUFBTSxDQUFDLE9BQU8sRUFBRTtJQUNwQixRQUFRLElBQUksQ0FBQyxJQUFJLEVBQUU7SUFDbkIsUUFBUSxJQUFJLENBQUMsVUFBVSxDQUFDLE9BQU8sQ0FBQztJQUNoQyxJQUFJO0lBQ0osSUFBSSxNQUFNLENBQUMsT0FBTyxFQUFFO0lBQ3BCLFFBQVEsT0FBTyxDQUFDLE1BQU0sQ0FBQyxXQUFXLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQztJQUM3QyxJQUFJO0lBQ0osSUFBSSxNQUFNLENBQUMsSUFBSSxFQUFFLE9BQU8sRUFBRTtJQUMxQixRQUFRLElBQUksQ0FBQyxJQUFJLEVBQUU7SUFDbkIsUUFBUSxJQUFJLENBQUMsVUFBVSxDQUFDLE9BQU8sQ0FBQztJQUNoQyxJQUFJO0lBQ0osSUFBSSxrQkFBa0IsQ0FBQyxPQUFPLEVBQUU7SUFDaEMsUUFBUSxNQUFNLE9BQU8sR0FBRyxJQUFJLENBQUMsSUFBSTtJQUNqQyxRQUFRLEtBQUssSUFBSSxPQUFPLEdBQUcsT0FBTyxDQUFDLFNBQVMsRUFBRSxPQUFPLElBQUksSUFBSSxHQUFHO0lBQ2hFLFlBQVksSUFBSSxPQUFPLENBQUMsSUFBSSxDQUFDLGlCQUFpQixDQUFDLE9BQU8sQ0FBQyxFQUFFO0lBQ3pELGdCQUFnQixPQUFPLEdBQUcsT0FBTyxDQUFDLGVBQWU7SUFDakQsWUFBWTtJQUNaLGlCQUFpQjtJQUNqQixnQkFBZ0IsTUFBTSxJQUFJLEdBQUcsT0FBTyxDQUFDLGVBQWU7SUFDcEQsZ0JBQWdCLE9BQU8sQ0FBQyxXQUFXLENBQUMsT0FBTyxDQUFDO0lBQzVDLGdCQUFnQixPQUFPLEdBQUcsSUFBSTtJQUM5QixZQUFZO0lBQ1osUUFBUTtJQUNSLElBQUk7SUFDSixJQUFJLE1BQU0sQ0FBQyxPQUFPLEVBQUU7SUFDcEIsUUFBUSxJQUFJLENBQUMsSUFBSSxDQUFDLFFBQVEsRUFBRTtJQUM1QixZQUFZLElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxPQUFPLENBQUM7SUFDNUMsUUFBUTtJQUNSLFFBQVEsTUFBTSxPQUFPLEdBQUcsSUFBSSxDQUFDLElBQUk7SUFDakMsUUFBUSxvQkFBb0IsQ0FBQyxPQUFPLEVBQUUsT0FBTyxDQUFDLElBQUksQ0FBQztJQUNuRCxJQUFJO0lBQ0osSUFBSSxRQUFRLENBQUMsT0FBTyxFQUFFO0lBQ3RCLFFBQVEsTUFBTSxFQUFFLElBQUksRUFBRSxHQUFHLElBQUk7SUFDN0IsUUFBUSxJQUFJLElBQUksWUFBWSxPQUFPO0lBQ25DLFlBQVksQ0FBQyxnQkFBZ0IsQ0FBQyxJQUFJLEVBQUUsT0FBTyxDQUFDLElBQUksQ0FBQztJQUNqRCxZQUFZLE9BQU8sQ0FBQyxJQUFJLENBQUMsaUJBQWlCLENBQUMsSUFBSSxDQUFDLEVBQUU7SUFDbEQsWUFBWSxJQUFJLENBQUMsTUFBTSxDQUFDLE9BQU8sQ0FBQztJQUNoQyxRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksUUFBUSxHQUFHO0lBQ2YsUUFBUSxPQUFPLElBQUksQ0FBQyxXQUFXO0lBQy9CLElBQUk7SUFDSjtJQUNBLFNBQVMsVUFBVSxDQUFDLENBQUMsRUFBRTtJQUN2QixJQUFJLE9BQU8sQ0FBQyxZQUFZLFFBQVE7SUFDaEM7SUFDQSxTQUFTLGNBQWMsQ0FBQyxJQUFJLEVBQUUsVUFBVSxFQUFFLE1BQU0sRUFBRSxRQUFRLEVBQUU7SUFDNUQsSUFBSSxPQUFPLElBQUksUUFBUSxDQUFDLElBQUksRUFBRSxVQUFVLEVBQUUsTUFBTSxFQUFFLFFBQVEsQ0FBQztJQUMzRDtJQUNBLE1BQU0sVUFBVSxTQUFTLFNBQVMsQ0FBQztJQUNuQyxJQUFJLFdBQVcsQ0FBQyxLQUFLLEVBQUUsR0FBRyxFQUFFLE1BQU0sRUFBRTtJQUNwQyxRQUFRLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDckIsUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLEtBQUs7SUFDMUIsUUFBUSxJQUFJLENBQUMsRUFBRSxHQUFHLEdBQUc7SUFDckIsSUFBSTtJQUNKLElBQUksT0FBTyxDQUFDLEtBQUssRUFBRTtJQUNuQixRQUFRLE9BQU8sS0FBSyxZQUFZLFVBQVU7SUFDMUMsSUFBSTtJQUNKLElBQUksR0FBRyxHQUFHO0lBQ1YsUUFBUSxPQUFPLElBQUksQ0FBQyxFQUFFO0lBQ3RCLElBQUk7SUFDSixJQUFJLFFBQVEsR0FBRztJQUNmLFFBQVEsT0FBTyxJQUFJLENBQUMsV0FBVztJQUMvQixJQUFJO0lBQ0osSUFBSSxJQUFJLEdBQUc7SUFDWCxRQUFRLElBQUksQ0FBQyxXQUFXLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsQ0FBQyxJQUFJLEtBQUssV0FBVyxDQUFDLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQztJQUM1RSxJQUFJO0lBQ0osSUFBSSxNQUFNLEdBQUc7SUFDYixRQUFRLElBQUksQ0FBQyxJQUFJLEVBQUU7SUFDbkIsSUFBSTtJQUNKLElBQUksTUFBTSxHQUFHO0lBQ2IsUUFBUSxJQUFJLENBQUMsSUFBSSxFQUFFO0lBQ25CLElBQUk7SUFDSjtJQUNBLFNBQVMsV0FBVyxDQUFDLElBQUksRUFBRSxNQUFNLEVBQUU7SUFDbkMsSUFBSSxJQUFJLFVBQVUsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUMxQixRQUFRLE9BQU8sSUFBSSxZQUFZLENBQUMsSUFBSSxFQUFFLE1BQU0sQ0FBQztJQUM3QyxJQUFJO0lBQ0osSUFBSSxJQUFJLGVBQWUsQ0FBQyxJQUFJLENBQUMsRUFBRTtJQUMvQixRQUFRLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxLQUFLLEVBQUU7SUFDakMsWUFBWSxPQUFPLElBQUksVUFBVSxDQUFDLElBQUksQ0FBQyxRQUFRLEVBQUUsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLEVBQUUsTUFBTSxDQUFDO0lBQ3hFLFFBQVE7SUFDUixRQUFRLE9BQU8sSUFBSSxjQUFjLENBQUMsSUFBSSxFQUFFLE1BQU0sQ0FBQztJQUMvQyxJQUFJO0lBQ0osSUFBSSxJQUFJLE9BQU8sSUFBSSxLQUFLLFFBQVEsRUFBRTtJQUNsQyxRQUFRLE9BQU8sSUFBSSxTQUFTLENBQUMsSUFBSSxFQUFFLE1BQU0sQ0FBQztJQUMxQyxJQUFJO0lBQ0osSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUU7SUFDdEIsUUFBUSxPQUFPLElBQUksU0FBUyxDQUFDLE1BQU0sQ0FBQztJQUNwQyxJQUFJO0lBQ0osSUFBSSxJQUFJLE9BQU8sSUFBSSxLQUFLLFVBQVUsRUFBRTtJQUNwQyxRQUFRLE9BQU8sSUFBSSxtQkFBbUIsQ0FBQyxJQUFJLEVBQUUsTUFBTSxDQUFDO0lBQ3BELElBQUk7SUFDSixJQUFJLElBQUksSUFBSSxZQUFZLElBQUksRUFBRTtJQUM5QixRQUFRLE9BQU8sY0FBYyxDQUFDLElBQUksRUFBRSxFQUFFLEVBQUUsTUFBTSxFQUFFLElBQUksQ0FBQztJQUNyRCxJQUFJO0lBQ0osSUFBSSxJQUFJLEtBQUssQ0FBQyxPQUFPLENBQUMsSUFBSSxDQUFDLEVBQUU7SUFDN0IsUUFBUSxPQUFPLElBQUksVUFBVSxDQUFDLElBQUksRUFBRSxJQUFJLEVBQUUsTUFBTSxDQUFDO0lBQ2pELElBQUk7SUFDSixJQUFJLE1BQU0sSUFBSSxLQUFLLENBQUMsd0NBQXdDLENBQUM7SUFDN0Q7O0lBRUEsU0FBUyxVQUFVLENBQUMsUUFBUSxFQUFFO0lBQzlCLElBQUksTUFBTSxRQUFRLEdBQUcsSUFBSSxPQUFPLEVBQUU7SUFDbEMsSUFBSSxNQUFNLElBQUksR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUM5QixJQUFJLE1BQU0sV0FBVyxHQUFHLElBQUksT0FBTyxFQUFFO0lBQ3JDLElBQUksTUFBTSxZQUFZLEdBQUcsSUFBSSxPQUFPLEVBQUU7SUFDdEMsSUFBSSxNQUFNLGFBQWEsR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUN2QyxJQUFJLE1BQU0sS0FBSyxHQUFHLE1BQU0sRUFBRTtJQUMxQixJQUFJLFNBQVMsU0FBUyxDQUFDLEtBQUssRUFBRSxHQUFHLEVBQUU7SUFDbkMsUUFBUSxPQUFPLENBQUMsS0FBSyxFQUFFLEdBQUcsRUFBRSxJQUFJLENBQUM7SUFDakMsSUFBSTtJQUNKLElBQUksU0FBUyxpQkFBaUIsQ0FBQyxLQUFLLEVBQUU7SUFDdEMsUUFBUSxNQUFNLFVBQVUsR0FBRyxXQUFXLENBQUMsR0FBRyxDQUFDLEtBQUssQ0FBQztJQUNqRCxRQUFRLFFBQVEsQ0FBQyxHQUFHLENBQUMsS0FBSyxFQUFFO0lBQzVCLFlBQVksTUFBTSxFQUFFLFVBQVU7SUFDOUIsWUFBWSxJQUFJLElBQUksR0FBRztJQUN2QixnQkFBZ0IsTUFBTSxNQUFNLEdBQUc7SUFDL0IscUJBQXFCLEdBQUcsQ0FBQyxLQUFLO0lBQzlCLHFCQUFxQixJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksSUFBSSxJQUFJLENBQUM7SUFDdEQsZ0JBQWdCLE9BQU8sTUFBTSxHQUFHLE1BQU0sQ0FBQyxJQUFJLEdBQUcsSUFBSTtJQUNsRCxZQUFZLENBQUM7SUFDYixZQUFZLElBQUksS0FBSyxHQUFHO0lBQ3hCLGdCQUFnQixPQUFPO0lBQ3ZCLHFCQUFxQixHQUFHLENBQUMsS0FBSztJQUM5QixxQkFBcUIsR0FBRyxDQUFDLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJO0lBQzVDLHFCQUFxQixNQUFNLENBQUMsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDO0lBQzNDLFlBQVksQ0FBQztJQUNiLFlBQVksSUFBSSxPQUFPLEdBQUc7SUFDMUIsZ0JBQWdCLElBQUksVUFBVSxLQUFLLFFBQVEsQ0FBQyxhQUFhLEVBQUU7SUFDM0Qsb0JBQW9CLE9BQU8sWUFBWSxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLGVBQWU7SUFDN0UsZ0JBQWdCO0lBQ2hCLGdCQUFnQixNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLFVBQVUsQ0FBQztJQUNoRCxnQkFBZ0IsSUFBSSxPQUFPLEdBQUcsWUFBWSxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsQ0FBQyxLQUFLO0lBQzNELGdCQUFnQixRQUFRLE9BQU8sR0FBRyxHQUFHLENBQUMsS0FBSyxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUMsR0FBRztJQUM5RCxvQkFBb0IsSUFBSSxPQUFPLENBQUMsSUFBSSxFQUFFO0lBQ3RDLHdCQUF3QixPQUFPLE9BQU8sQ0FBQyxJQUFJO0lBQzNDLG9CQUFvQjtJQUNwQixnQkFBZ0I7SUFDaEIsZ0JBQWdCLE9BQU8sSUFBSTtJQUMzQixZQUFZLENBQUM7SUFDYixZQUFZLElBQUk7SUFDaEIsU0FBUyxDQUFDO0lBQ1YsSUFBSTtJQUNKLElBQUksU0FBUyxvQkFBb0IsQ0FBQyxLQUFLLEVBQUU7SUFDekMsUUFBUSxNQUFNLFVBQVUsR0FBRyxRQUFRLENBQUMsYUFBYSxJQUFJLFFBQVEsQ0FBQyxzQkFBc0IsRUFBRTtJQUN0RixRQUFRLE1BQU0sSUFBSSxHQUFHLFFBQVE7SUFDN0IsUUFBUSxNQUFNLEtBQUssR0FBRyxJQUFJLFVBQVUsQ0FBQztJQUNyQyxZQUFZLFVBQVU7SUFDdEIsWUFBWSxJQUFJO0lBQ2hCLFNBQVMsQ0FBQztJQUNWLFFBQVEsWUFBWSxDQUFDLEdBQUcsQ0FBQyxLQUFLLEVBQUUsS0FBSyxDQUFDLElBQUksRUFBRSxDQUFDO0lBQzdDLFFBQVEsV0FBVyxDQUFDLEdBQUcsQ0FBQyxLQUFLLEVBQUUsVUFBVSxDQUFDO0lBQzFDLFFBQVEsSUFBSSxDQUFDLEdBQUcsQ0FBQyxVQUFVLEVBQUU7SUFDN0IsWUFBWSxJQUFJLEVBQUUsVUFBVTtJQUM1QixZQUFZLEtBQUs7SUFDakIsU0FBUyxDQUFDO0lBQ1YsSUFBSTtJQUNKLElBQUksU0FBUyxnQkFBZ0IsQ0FBQyxLQUFLLEVBQUU7SUFDckMsUUFBUSxNQUFNLE1BQU0sR0FBRyxLQUFLLENBQUMsTUFBTSxFQUFFO0lBQ3JDLFFBQVEsTUFBTSxRQUFRLEdBQUcsYUFBYSxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUM7SUFDbEQsUUFBUSxNQUFNLFVBQVUsR0FBRyxVQUFVLENBQUMsTUFBTTtJQUM1QyxjQUFjLE1BQU0sQ0FBQztJQUNyQixjQUFjLFdBQVcsQ0FBQyxHQUFHLENBQUMsTUFBTSxDQUFDO0lBQ3JDLFFBQVEsV0FBVyxDQUFDLEdBQUcsQ0FBQyxLQUFLLEVBQUUsVUFBVSxDQUFDO0lBQzFDLFFBQVEsTUFBTSxVQUFVLEdBQUcsSUFBSSxVQUFVLEVBQUU7SUFDM0MsUUFBUSxZQUFZLENBQUMsR0FBRyxDQUFDLEtBQUssRUFBRSxVQUFVLENBQUM7SUFDM0MsUUFBUSxJQUFJLFFBQVEsRUFBRTtJQUN0QixZQUFZLE1BQU0sT0FBTyxHQUFHO0lBQzVCLGdCQUFnQixVQUFVO0lBQzFCLGdCQUFnQixJQUFJLEVBQUUsSUFBSTtJQUMxQixhQUFhO0lBQ2IsWUFBWSxJQUFJLE9BQU8sR0FBRyxLQUFLO0lBQy9CLFlBQVksR0FBRztJQUNmLGdCQUFnQixZQUFZLENBQUMsR0FBRyxDQUFDLE9BQU8sQ0FBQyxDQUFDLElBQUksQ0FBQyxPQUFPLENBQUM7SUFDdkQsZ0JBQWdCLE9BQU8sR0FBRyxPQUFPLENBQUMsTUFBTSxFQUFFO0lBQzFDLFlBQVksQ0FBQyxRQUFRLE9BQU8sSUFBSSxDQUFDLFVBQVUsQ0FBQyxPQUFPLENBQUM7SUFDcEQsWUFBWSxJQUFJLENBQUMsR0FBRyxDQUFDLFVBQVUsQ0FBQyxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUMsT0FBTyxDQUFDO0lBQ3BELFFBQVE7SUFDUixhQUFhO0lBQ2IsWUFBWSxhQUFhLENBQUMsR0FBRyxDQUFDLE1BQU0sQ0FBQztJQUNyQyxZQUFZLE1BQU0sS0FBSyxHQUFHLFVBQVUsQ0FBQyxNQUFNO0lBQzNDLGtCQUFrQixJQUFJLENBQUMsR0FBRyxDQUFDLFVBQVUsQ0FBQyxDQUFDO0lBQ3ZDLGtCQUFrQixZQUFZLENBQUMsR0FBRyxDQUFDLE1BQU0sQ0FBQztJQUMxQyxZQUFZLEtBQUssQ0FBQyxPQUFPLENBQUMsQ0FBQyxJQUFJLEtBQUssVUFBVSxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQztJQUMxRCxRQUFRO0lBQ1IsSUFBSTtJQUNKLElBQUksU0FBUyxlQUFlLENBQUMsS0FBSyxFQUFFO0lBQ3BDLFFBQVEsSUFBSSxVQUFVLENBQUMsS0FBSyxDQUFDLEVBQUU7SUFDL0IsWUFBWSxNQUFNLEVBQUUsSUFBSSxFQUFFLEdBQUcsS0FBSztJQUNsQyxZQUFZLElBQUksQ0FBQyxHQUFHLENBQUMsSUFBSSxFQUFFO0lBQzNCLGdCQUFnQixJQUFJO0lBQ3BCLGdCQUFnQixLQUFLLEVBQUUsSUFBSSxVQUFVLENBQUM7SUFDdEMsb0JBQW9CLFVBQVUsRUFBRSxJQUFJO0lBQ3BDLG9CQUFvQixJQUFJLEVBQUUsSUFBSTtJQUM5QixpQkFBaUIsQ0FBQztJQUNsQixhQUFhLENBQUM7SUFDZCxZQUFZLFlBQVksQ0FBQyxHQUFHLENBQUMsS0FBSyxDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBSSxNQUFNLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDLENBQUM7SUFDekUsUUFBUTtJQUNSLElBQUk7SUFDSixJQUFJLFNBQVMsUUFBUSxDQUFDLEtBQUssRUFBRTtJQUM3QixRQUFRLE1BQU0sTUFBTSxHQUFHLEtBQUssQ0FBQyxNQUFNLEVBQUU7SUFDckMsUUFBUSxJQUFJLE1BQU0sSUFBSSxJQUFJLEVBQUU7SUFDNUIsWUFBWSxvQkFBb0IsQ0FBQyxLQUFLLENBQUM7SUFDdkMsUUFBUTtJQUNSLGFBQWE7SUFDYixZQUFZLGdCQUFnQixDQUFDLEtBQUssQ0FBQztJQUNuQyxRQUFRO0lBQ1IsUUFBUSxlQUFlLENBQUMsS0FBSyxDQUFDO0lBQzlCLFFBQVEsaUJBQWlCLENBQUMsS0FBSyxDQUFDO0lBQ2hDLElBQUk7SUFDSixJQUFJLFNBQVMsZUFBZSxDQUFDLEtBQUssRUFBRTtJQUNwQyxRQUFRLE9BQU8sUUFBUSxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUM7SUFDbEMsSUFBSTtJQUNKLElBQUksU0FBUyxpQkFBaUIsQ0FBQyxLQUFLLEVBQUU7SUFDdEMsUUFBUSxNQUFNLFVBQVUsR0FBRyxXQUFXLENBQUMsR0FBRyxDQUFDLEtBQUssQ0FBQztJQUNqRCxRQUFRLE1BQU0sR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsVUFBVSxDQUFDO0lBQ3hDLFFBQVEsTUFBTSxRQUFRLEdBQUcsRUFBRTtJQUMzQixRQUFRLElBQUksT0FBTyxHQUFHLEtBQUs7SUFDM0IsUUFBUSxPQUFPLENBQUMsT0FBTyxHQUFHLE9BQU8sQ0FBQyxNQUFNLEVBQUUsS0FBSyxDQUFDLFVBQVUsQ0FBQyxPQUFPLENBQUMsRUFBRTtJQUNyRSxZQUFZLFFBQVEsQ0FBQyxJQUFJLENBQUMsWUFBWSxDQUFDLEdBQUcsQ0FBQyxPQUFPLENBQUMsQ0FBQztJQUNwRCxRQUFRO0lBQ1IsUUFBUSxRQUFRLENBQUMsSUFBSSxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUM7SUFDaEMsUUFBUSxPQUFPLFFBQVE7SUFDdkIsSUFBSTtJQUNKLElBQUksU0FBUyxZQUFZLENBQUMsR0FBRyxFQUFFLEtBQUssRUFBRTtJQUN0QyxRQUFRLElBQUksS0FBSyxDQUFDLE1BQU0sRUFBRSxJQUFJLElBQUksRUFBRTtJQUNwQyxZQUFZLFFBQVEsQ0FBQyxLQUFLLENBQUM7SUFDM0IsWUFBWTtJQUNaLFFBQVE7SUFDUixRQUFRLE1BQU0sVUFBVSxHQUFHLFFBQVEsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDO0lBQzVDLFFBQVEsTUFBTSxFQUFFLE1BQU0sRUFBRSxVQUFVLEVBQUUsR0FBRyxVQUFVO0lBQ2pELFFBQVEsV0FBVyxDQUFDLEdBQUcsQ0FBQyxLQUFLLEVBQUUsVUFBVSxDQUFDO0lBQzFDLFFBQVEsTUFBTSxRQUFRLEdBQUcsWUFBWSxDQUFDLEdBQUcsQ0FBQyxHQUFHLENBQUM7SUFDOUMsUUFBUSxNQUFNLE9BQU8sR0FBRztJQUN4QixZQUFZLFVBQVU7SUFDdEIsWUFBWSxJQUFJLEVBQUUsSUFBSTtJQUN0QixTQUFTO0lBQ1QsUUFBUSxpQkFBaUIsQ0FBQyxLQUFLLENBQUMsQ0FBQyxPQUFPLENBQUMsQ0FBQyxLQUFLLEtBQUs7SUFDcEQsWUFBWSxNQUFNLFFBQVEsR0FBRyxLQUFLLENBQUMsS0FBSyxDQUFDLFFBQVEsQ0FBQyxJQUFJLENBQUM7SUFDdkQsWUFBWSxRQUFRLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxNQUFNLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDMUQsWUFBWSxJQUFJLFFBQVEsRUFBRTtJQUMxQixnQkFBZ0IsS0FBSyxDQUFDLFlBQVksQ0FBQyxPQUFPLEVBQUUsUUFBUSxDQUFDO0lBQ3JELFlBQVk7SUFDWixpQkFBaUI7SUFDakIsZ0JBQWdCLEtBQUssQ0FBQyxJQUFJLENBQUMsT0FBTyxDQUFDO0lBQ25DLFlBQVk7SUFDWixRQUFRLENBQUMsQ0FBQztJQUNWLFFBQVEsTUFBTSxVQUFVLEdBQUcsSUFBSSxVQUFVLENBQUMsT0FBTyxDQUFDO0lBQ2xELFFBQVEsWUFBWSxDQUFDLEdBQUcsQ0FBQyxLQUFLLEVBQUUsVUFBVSxDQUFDO0lBQzNDLFFBQVEsaUJBQWlCLENBQUMsS0FBSyxDQUFDO0lBQ2hDLElBQUk7SUFDSixJQUFJLFNBQVMsVUFBVSxDQUFDLEtBQUssRUFBRSxNQUFNLEVBQUU7SUFDdkMsUUFBUSxNQUFNLFVBQVUsR0FBRyxZQUFZLENBQUMsR0FBRyxDQUFDLEtBQUssQ0FBQztJQUNsRCxRQUFRLE1BQU0sV0FBVyxHQUFHLFlBQVksQ0FBQyxHQUFHLENBQUMsTUFBTSxDQUFDLENBQUMsSUFBSSxFQUFFO0lBQzNELFFBQVEsS0FBSyxDQUFDLE1BQU0sQ0FBQyxNQUFNLENBQUM7SUFDNUIsUUFBUSxpQkFBaUIsQ0FBQyxLQUFLLENBQUMsQ0FBQyxPQUFPLENBQUMsQ0FBQyxLQUFLLEtBQUs7SUFDcEQsWUFBWSxVQUFVLENBQUMsT0FBTyxDQUFDLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxZQUFZLENBQUMsSUFBSSxFQUFFLFdBQVcsQ0FBQyxLQUFLLENBQUMsQ0FBQztJQUNyRixZQUFZLFdBQVcsQ0FBQyxPQUFPLENBQUMsQ0FBQyxJQUFJLEtBQUssS0FBSyxDQUFDLE1BQU0sQ0FBQyxJQUFJLENBQUMsQ0FBQztJQUM3RCxRQUFRLENBQUMsQ0FBQztJQUNWLElBQUk7SUFDSixJQUFJLFNBQVMsaUJBQWlCLENBQUMsSUFBSSxFQUFFO0lBQ3JDLFFBQVEsT0FBTyxJQUFJLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQyxJQUFJLElBQUksS0FBSyxRQUFRLENBQUMsYUFBYTtJQUNoRSxJQUFJO0lBQ0osSUFBSSxNQUFNLElBQUksR0FBRztJQUNqQixRQUFRLE9BQU8sRUFBRSxTQUFTO0lBQzFCLFFBQVEsUUFBUTtJQUNoQixRQUFRLGVBQWU7SUFDdkIsUUFBUSxZQUFZO0lBQ3BCLFFBQVEsVUFBVTtJQUNsQixRQUFRLGlCQUFpQjtJQUN6QixRQUFRLEtBQUs7SUFDYixLQUFLO0lBQ0wsSUFBSSxPQUFPLElBQUk7SUFDZjs7SUFFQSxNQUFNLEtBQUssR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUMzQixNQUFNLEtBQUssR0FBRyxJQUFJLE9BQU8sRUFBRTtJQUMzQixTQUFTLE9BQU8sQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFO0lBQzlCLElBQUksTUFBTSxHQUFHLEdBQUcsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUMsSUFBSSxJQUFJO0lBQ3ZDLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsS0FBSyxDQUFDO0lBQzFCLElBQUksSUFBSSxJQUFJO0lBQ1osSUFBSSxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLEVBQUU7SUFDekIsUUFBUSxJQUFJLEdBQUcsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLENBQUM7SUFDOUIsSUFBSTtJQUNKLFNBQVM7SUFDVCxRQUFRLElBQUksR0FBRyxVQUFVLENBQUMsSUFBSSxDQUFDO0lBQy9CLFFBQVEsS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEVBQUUsSUFBSSxDQUFDO0lBQzdCLElBQUk7SUFDSixJQUFJLElBQUksQ0FBQyxPQUFPLENBQUMsS0FBSyxFQUFFLEdBQUcsQ0FBQztJQUM1QixJQUFJLE9BQU8sSUFBSSxDQUFDLGVBQWUsQ0FBQyxLQUFLLENBQUM7SUFDdEM7SUFDQSxTQUFTQyxRQUFNLENBQUMsT0FBTyxFQUFFLElBQUksRUFBRTtJQUMvQixJQUFJLE1BQU0sS0FBSyxHQUFHLGNBQWMsQ0FBQyxPQUFPLEVBQUUsS0FBSyxDQUFDLE9BQU8sQ0FBQyxJQUFJLENBQUMsR0FBRyxJQUFJLEdBQUcsQ0FBQyxJQUFJLENBQUMsRUFBRSxJQUFJLEVBQUUsS0FBSyxDQUFDO0lBQzNGLElBQUksT0FBTyxDQUFDLE9BQU8sRUFBRSxLQUFLLENBQUM7SUFDM0IsSUFBSSxPQUFPLE9BQU87SUFDbEI7SUFDQSxTQUFTLElBQUksQ0FBQyxJQUFJLEVBQUUsSUFBSSxFQUFFO0lBQzFCLElBQUksTUFBTSxLQUFLLEdBQUcsV0FBVyxDQUFDLElBQUksRUFBRSxJQUFJLENBQUM7SUFDekMsSUFBSSxNQUFNLE9BQU8sR0FBRyxPQUFPLENBQUMsSUFBSSxFQUFFLEtBQUssQ0FBQztJQUN4QyxJQUFJLE1BQU0sRUFBRSxLQUFLLEVBQUUsR0FBRyxPQUFPO0lBQzdCLElBQUksSUFBSSxLQUFLLENBQUMsTUFBTSxLQUFLLENBQUMsSUFBSSxLQUFLLENBQUMsQ0FBQyxDQUFDLEtBQUssSUFBSSxFQUFFO0lBQ2pELFFBQVEsTUFBTSxJQUFJLEtBQUssQ0FBQyw4QkFBOEIsQ0FBQztJQUN2RCxJQUFJO0lBQ0osSUFBSSxPQUFPLEtBQUssQ0FBQyxDQUFDLENBQUM7SUFDbkI7O0lBZ0JBLFNBQVMsU0FBUyxDQUFDLFlBQVksRUFBRSxHQUFHLGFBQWEsRUFBRTtJQUNuRCxJQUFJLE1BQU0sS0FBSyxHQUFHLFFBQVEsQ0FBQyxZQUFZLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxZQUFZLENBQUMsR0FBRyxZQUFZLEdBQUcsSUFBSTtJQUN2RixJQUFJLE1BQU0sUUFBUSxHQUFHLEtBQUssSUFBSTtJQUM5QixVQUFVLENBQUMsWUFBWSxDQUFDLENBQUMsTUFBTSxDQUFDLGFBQWE7SUFDN0MsVUFBVSxhQUFhO0lBQ3ZCLElBQUksT0FBTyxFQUFFLEtBQUssRUFBRSxRQUFRLEVBQUU7SUFDOUI7SUFDQSxTQUFTLGlCQUFpQixDQUFDLEdBQUcsRUFBRTtJQUNoQyxJQUFJLE9BQU8sQ0FBQyxZQUFZLEVBQUUsR0FBRyxhQUFhLEtBQUs7SUFDL0MsUUFBUSxNQUFNLEVBQUUsS0FBSyxFQUFFLFFBQVEsRUFBRSxHQUFHLFNBQVMsQ0FBQyxZQUFZLEVBQUUsYUFBYSxDQUFDO0lBQzFFLFFBQVEsT0FBTyxDQUFDLENBQUMsR0FBRyxFQUFFLEtBQUssRUFBRSxRQUFRLENBQUM7SUFDdEMsSUFBSSxDQUFDO0lBQ0w7SUFDYSxJQUFJLEtBQUssQ0FBQyxFQUFFLEVBQUU7SUFDM0IsSUFBSSxHQUFHLEVBQUUsQ0FBQyxDQUFDLEVBQUUsR0FBRyxLQUFLO0lBQ3JCLFFBQVEsT0FBTyxpQkFBaUIsQ0FBQyxHQUFHLENBQUM7SUFDckMsSUFBSSxDQUFDO0lBQ0wsQ0FBQzs7SUNwb0NELElBQVksaUJBcUJYO0lBckJELENBQUEsVUFBWSxpQkFBaUIsRUFBQTtJQUN6QixJQUFBLGlCQUFBLENBQUEsVUFBQSxDQUFBLEdBQUEsZ0JBQTJCO0lBQzNCLElBQUEsaUJBQUEsQ0FBQSxtQkFBQSxDQUFBLEdBQUEseUJBQTZDO0lBQzdDLElBQUEsaUJBQUEsQ0FBQSxzQkFBQSxDQUFBLEdBQUEsNEJBQW1EO0lBQ25ELElBQUEsaUJBQUEsQ0FBQSwwQkFBQSxDQUFBLEdBQUEsZ0NBQTJEO0lBQzNELElBQUEsaUJBQUEsQ0FBQSxpQkFBQSxDQUFBLEdBQUEsdUJBQXlDO0lBQ3pDLElBQUEsaUJBQUEsQ0FBQSxXQUFBLENBQUEsR0FBQSxpQkFBNkI7SUFDN0IsSUFBQSxpQkFBQSxDQUFBLG1CQUFBLENBQUEsR0FBQSx5QkFBNkM7SUFDN0MsSUFBQSxpQkFBQSxDQUFBLG1CQUFBLENBQUEsR0FBQSx5QkFBNkM7SUFDN0MsSUFBQSxpQkFBQSxDQUFBLHdCQUFBLENBQUEsR0FBQSw4QkFBdUQ7SUFDdkQsSUFBQSxpQkFBQSxDQUFBLGFBQUEsQ0FBQSxHQUFBLG1CQUFpQztJQUNqQyxJQUFBLGlCQUFBLENBQUEsK0JBQUEsQ0FBQSxHQUFBLHFDQUFxRTtJQUNyRSxJQUFBLGlCQUFBLENBQUEsK0JBQUEsQ0FBQSxHQUFBLHFDQUFxRTtJQUNyRSxJQUFBLGlCQUFBLENBQUEsMkJBQUEsQ0FBQSxHQUFBLGlDQUE2RDtJQUM3RCxJQUFBLGlCQUFBLENBQUEsMkJBQUEsQ0FBQSxHQUFBLGlDQUE2RDtJQUM3RCxJQUFBLGlCQUFBLENBQUEseUJBQUEsQ0FBQSxHQUFBLCtCQUF5RDtJQUN6RCxJQUFBLGlCQUFBLENBQUEseUJBQUEsQ0FBQSxHQUFBLCtCQUF5RDtJQUN6RCxJQUFBLGlCQUFBLENBQUEsa0JBQUEsQ0FBQSxHQUFBLHdCQUEyQztJQUMzQyxJQUFBLGlCQUFBLENBQUEsa0JBQUEsQ0FBQSxHQUFBLHdCQUEyQztJQUMzQyxJQUFBLGlCQUFBLENBQUEscUJBQUEsQ0FBQSxHQUFBLDJCQUFpRDtJQUNqRCxJQUFBLGlCQUFBLENBQUEsaUJBQUEsQ0FBQSxHQUFBLHVCQUF5QztJQUM3QyxDQUFDLEVBckJXLGlCQUFpQixLQUFqQixpQkFBaUIsR0FBQSxFQUFBLENBQUEsQ0FBQTtJQXVCN0IsSUFBWSxpQkFFWDtJQUZELENBQUEsVUFBWSxpQkFBaUIsRUFBQTtJQUN6QixJQUFBLGlCQUFBLENBQUEsU0FBQSxDQUFBLEdBQUEsZUFBeUI7SUFDN0IsQ0FBQyxFQUZXLGlCQUFpQixLQUFqQixpQkFBaUIsR0FBQSxFQUFBLENBQUEsQ0FBQTtJQUk3QixJQUFZLHNCQUdYO0lBSEQsQ0FBQSxVQUFZLHNCQUFzQixFQUFBO0lBQzlCLElBQUEsc0JBQUEsQ0FBQSxZQUFBLENBQUEsR0FBQSx3QkFBcUM7SUFDckMsSUFBQSxzQkFBQSxDQUFBLFFBQUEsQ0FBQSxHQUFBLG9CQUE2QjtJQUNqQyxDQUFDLEVBSFcsc0JBQXNCLEtBQXRCLHNCQUFzQixHQUFBLEVBQUEsQ0FBQSxDQUFBO0lBS2xDLElBQVksaUJBUVg7SUFSRCxDQUFBLFVBQVksaUJBQWlCLEVBQUE7SUFDekIsSUFBQSxpQkFBQSxDQUFBLGdCQUFBLENBQUEsR0FBQSxzQkFBdUM7SUFDdkMsSUFBQSxpQkFBQSxDQUFBLG1CQUFBLENBQUEsR0FBQSx5QkFBNkM7SUFDN0MsSUFBQSxpQkFBQSxDQUFBLGtCQUFBLENBQUEsR0FBQSx3QkFBMkM7SUFDM0MsSUFBQSxpQkFBQSxDQUFBLGdCQUFBLENBQUEsR0FBQSxzQkFBdUM7SUFDdkMsSUFBQSxpQkFBQSxDQUFBLFVBQUEsQ0FBQSxHQUFBLGdCQUEyQjtJQUMzQixJQUFBLGlCQUFBLENBQUEsZ0JBQUEsQ0FBQSxHQUFBLHNCQUF1QztJQUN2QyxJQUFBLGlCQUFBLENBQUEsb0JBQUEsQ0FBQSxHQUFBLDBCQUErQztJQUNuRCxDQUFDLEVBUlcsaUJBQWlCLEtBQWpCLGlCQUFpQixHQUFBLEVBQUEsQ0FBQSxDQUFBO0lBVTdCLElBQVksc0JBRVg7SUFGRCxDQUFBLFVBQVksc0JBQXNCLEVBQUE7SUFDOUIsSUFBQSxzQkFBQSxDQUFBLFFBQUEsQ0FBQSxHQUFBLG9CQUE2QjtJQUNqQyxDQUFDLEVBRlcsc0JBQXNCLEtBQXRCLHNCQUFzQixHQUFBLEVBQUEsQ0FBQSxDQUFBO0lBSWxDLElBQVksaUJBU1g7SUFURCxDQUFBLFVBQVksaUJBQWlCLEVBQUE7SUFDekIsSUFBQSxpQkFBQSxDQUFBLHFCQUFBLENBQUEsR0FBQSwyQkFBaUQ7SUFDakQsSUFBQSxpQkFBQSxDQUFBLHFCQUFBLENBQUEsR0FBQSwyQkFBaUQ7SUFDakQsSUFBQSxpQkFBQSxDQUFBLHlCQUFBLENBQUEsR0FBQSwrQkFBeUQ7SUFDekQsSUFBQSxpQkFBQSxDQUFBLE9BQUEsQ0FBQSxHQUFBLGFBQXFCO0lBQ3JCLElBQUEsaUJBQUEsQ0FBQSxrQkFBQSxDQUFBLEdBQUEsd0JBQTJDO0lBQzNDLElBQUEsaUJBQUEsQ0FBQSxpQkFBQSxDQUFBLEdBQUEsdUJBQXlDO0lBQ3pDLElBQUEsaUJBQUEsQ0FBQSxpQkFBQSxDQUFBLEdBQUEsdUJBQXlDO0lBQ3pDLElBQUEsaUJBQUEsQ0FBQSxpQkFBQSxDQUFBLEdBQUEsdUJBQXlDO0lBQzdDLENBQUMsRUFUVyxpQkFBaUIsS0FBakIsaUJBQWlCLEdBQUEsRUFBQSxDQUFBLENBQUE7SUFXN0IsSUFBWSxzQkFFWDtJQUZELENBQUEsVUFBWSxzQkFBc0IsRUFBQTtJQUM5QixJQUFBLHNCQUFBLENBQUEsS0FBQSxDQUFBLEdBQUEsaUJBQXVCO0lBQzNCLENBQUMsRUFGVyxzQkFBc0IsS0FBdEIsc0JBQXNCLEdBQUEsRUFBQSxDQUFBLENBQUE7SUFJbEMsSUFBWSxpQkFFWDtJQUZELENBQUEsVUFBWSxpQkFBaUIsRUFBQTtJQUN6QixJQUFBLGlCQUFBLENBQUEscUJBQUEsQ0FBQSxHQUFBLDJCQUFpRDtJQUNyRCxDQUFDLEVBRlcsaUJBQWlCLEtBQWpCLGlCQUFpQixHQUFBLEVBQUEsQ0FBQSxDQUFBO0lBSTdCLElBQVksaUJBRVg7SUFGRCxDQUFBLFVBQVksaUJBQWlCLEVBQUE7SUFDekIsSUFBQSxpQkFBQSxDQUFBLFlBQUEsQ0FBQSxHQUFBLGtCQUErQjtJQUNuQyxDQUFDLEVBRlcsaUJBQWlCLEtBQWpCLGlCQUFpQixHQUFBLEVBQUEsQ0FBQSxDQUFBOztJQzFDN0IsTUFBTSxrQkFBa0IsR0FBRyxPQUFPLFNBQVMsS0FBSyxXQUFXO0lBQzNELE1BQU0sU0FBUyxHQUFHLGtCQUFrQixHQUFHLENBQUMsU0FBUyxDQUFDLGFBQWEsSUFBSSxLQUFLLENBQUMsT0FBTyxDQUFDLFNBQVMsQ0FBQyxhQUFhLENBQUMsTUFBTSxDQUFDO0lBQzVHLElBQUEsU0FBUyxDQUFDLGFBQWEsQ0FBQyxNQUFNLENBQUMsR0FBRyxDQUFDLENBQUMsS0FBSyxLQUFLLENBQUEsRUFBRyxLQUFLLENBQUMsS0FBSyxDQUFDLFdBQVcsRUFBRSxDQUFBLENBQUEsRUFBSSxLQUFLLENBQUMsT0FBTyxDQUFBLENBQUUsQ0FBQyxDQUFDLElBQUksQ0FBQyxHQUFHLENBQUMsR0FBRyxTQUFTLENBQUMsU0FBUyxDQUFDLFdBQVc7VUFDeEksZ0JBQWdCO0lBRXRCLE1BQU0sUUFBUSxHQUFHLGtCQUFrQixHQUFHLENBQUMsU0FBUyxDQUFDLGFBQWEsSUFBSSxPQUFPLFNBQVMsQ0FBQyxhQUFhLENBQUMsUUFBUSxLQUFLLFFBQVE7SUFDbEgsSUFBQSxTQUFTLENBQUMsYUFBYSxDQUFDLFFBQVEsQ0FBQyxXQUFXLEVBQUUsR0FBRyxTQUFTLENBQUMsUUFBUSxDQUFDLFdBQVc7VUFDN0UsZUFBZTtJQVVJLFFBQVEsQ0FBQyxVQUFVLENBQUMsS0FBSztJQUMzQixRQUFRLENBQUMsVUFBVSxDQUFDLEtBQUs7SUFDeEIsQ0FBQyxrQkFBa0IsSUFBSSxTQUFTLENBQUMsYUFBYSxJQUFJLFNBQVMsQ0FBQyxhQUFhLENBQUMsTUFBTSxJQUFJLFNBQVMsQ0FBQyxRQUFRLENBQUMsUUFBUSxDQUFDLEtBQUssS0FBd0MsQ0FBQztJQWV2SixDQUFDLE1BQUs7UUFDakMsTUFBTSxDQUFDLEdBQUcsU0FBUyxDQUFDLEtBQUssQ0FBQywrQkFBK0IsQ0FBQztJQUMxRCxJQUFBLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLENBQUMsRUFBRTtJQUNYLFFBQUEsT0FBTyxDQUFDLENBQUMsQ0FBQyxDQUFDO1FBQ2Y7SUFDQSxJQUFBLE9BQU8sRUFBRTtJQUNiLENBQUM7SUFFNkIsQ0FBQyxNQUFLO1FBQ2hDLE1BQU0sQ0FBQyxHQUFHLFNBQVMsQ0FBQyxLQUFLLENBQUMsc0NBQXNDLENBQUM7SUFDakUsSUFBQSxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxDQUFDLEVBQUU7SUFDWCxRQUFBLE9BQU8sQ0FBQyxDQUFDLENBQUMsQ0FBQztRQUNmO0lBQ0EsSUFBQSxPQUFPLEVBQUU7SUFDYixDQUFDO0lBRXlDLENBQUMsTUFBSztJQUM1QyxJQUFBLElBQUk7SUFDQSxRQUFBLFFBQVEsQ0FBQyxhQUFhLENBQUMsVUFBVSxDQUFDO0lBQ2xDLFFBQUEsT0FBTyxJQUFJO1FBQ2Y7UUFBRSxPQUFPLEdBQUcsRUFBRTtJQUNWLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBQ0osQ0FBQztJQWlCZ0UsQ0FBQyxNQUFLO0lBQ25FLElBQUEsSUFBSTtJQUNBLFFBQUEsSUFBSSxPQUFPLFFBQVEsS0FBSyxXQUFXLEVBQUU7SUFDakMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7WUFDQSxNQUFNLEVBQUUsR0FBRyxRQUFRLENBQUMsYUFBYSxDQUFDLEtBQUssQ0FBQztZQUN4QyxJQUFJLENBQUMsRUFBRSxJQUFJLE9BQU8sRUFBRSxDQUFDLEtBQUssS0FBSyxRQUFRLEVBQUU7SUFDckMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7WUFDQSxJQUFJLE9BQU8sRUFBRSxDQUFDLEtBQUssQ0FBQyxXQUFXLEtBQUssUUFBUSxFQUFFO0lBQzFDLFlBQUEsT0FBTyxJQUFJO1lBQ2Y7OztJQUlBLFFBQUEsRUFBRSxDQUFDLFlBQVksQ0FBQyxPQUFPLEVBQUUsb0JBQW9CLENBQUM7SUFDOUMsUUFBQSxPQUFPLEVBQUUsQ0FBQyxLQUFLLENBQUMsV0FBVyxLQUFLLE1BQU07UUFDMUM7UUFBRSxPQUFPLENBQUMsRUFBRTtJQUNSLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBQ0osQ0FBQzs7SUMxR2EsTUFBTyxTQUFTLENBQUE7SUFHMUIsSUFBQSxXQUFBLEdBQUE7WUE4Q1EsSUFBQSxDQUFBLGlCQUFpQixHQUFHLENBQUMsRUFBQyxJQUFJLEVBQUUsSUFBSSxFQUFnQixLQUFJO0lBQ3hELFlBQUEsSUFBSSxJQUFJLEtBQUssaUJBQWlCLENBQUMsT0FBTyxFQUFFO0lBQ3BDLGdCQUFBLElBQUksQ0FBQyxpQkFBaUIsQ0FBQyxPQUFPLENBQUMsQ0FBQyxRQUFRLEtBQUssUUFBUSxDQUFDLElBQUksQ0FBQyxDQUFDO2dCQUNoRTtJQUNKLFFBQUEsQ0FBQztJQWpERyxRQUFBLElBQUksQ0FBQyxpQkFBaUIsR0FBRyxJQUFJLEdBQUcsRUFBRTtRQUN0QztJQUVRLElBQUEsTUFBTSxXQUFXLENBQUksSUFBdUIsRUFBRSxJQUFhLEVBQUE7WUFDL0QsT0FBTyxJQUFJLE9BQU8sQ0FBSSxDQUFDLE9BQU8sRUFBRSxNQUFNLEtBQUk7SUFDdEMsWUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsSUFBSSxFQUFDLEVBQUUsQ0FBQyxFQUFDLElBQUksRUFBRSxLQUFLLEVBQWdCLEtBQUk7b0JBQ3JGLElBQUksS0FBSyxFQUFFO3dCQUNQLE1BQU0sQ0FBQyxLQUFLLENBQUM7b0JBQ2pCO3lCQUFPO3dCQUNILE9BQU8sQ0FBQyxJQUFJLENBQUM7b0JBQ2pCO0lBQ0osWUFBQSxDQUFDLENBQUM7SUFDTixRQUFBLENBQUMsQ0FBQztRQUNOO0lBRVEsSUFBQSxNQUFNLDhCQUE4QixDQUFJLElBQXVCLEVBQUUsSUFBYSxFQUFBO1lBQ2xGLE9BQU8sSUFBSSxPQUFPLENBQUksQ0FBQyxPQUFPLEVBQUUsTUFBTSxLQUFJO0lBQ3RDLFlBQUEsTUFBTSxRQUFRLEdBQUcsTUFBTSxDQUFDLE9BQU8sQ0FBQyxPQUFPLENBQUMsRUFBQyxJQUFJLEVBQUUsSUFBSSxFQUFDLENBQUM7Z0JBQ3JELFFBQVEsQ0FBQyxZQUFZLENBQUMsV0FBVyxDQUFDLE1BQU0sTUFBTSxFQUFFLENBQUM7SUFDakQsWUFBQSxRQUFRLENBQUMsU0FBUyxDQUFDLFdBQVcsQ0FBQyxDQUFDLEVBQUMsSUFBSSxFQUFFLEtBQUssRUFBQyxLQUFJO29CQUM3QyxJQUFJLEtBQUssRUFBRTt3QkFDUCxNQUFNLENBQUMsS0FBSyxDQUFDO29CQUNqQjt5QkFBTzt3QkFDSCxPQUFPLENBQUMsSUFBSSxDQUFDO29CQUNqQjtvQkFDQSxRQUFRLENBQUMsVUFBVSxFQUFFO0lBQ3pCLFlBQUEsQ0FBQyxDQUFDO2dCQUNGLElBQUksSUFBSSxRQUFRLENBQUMsV0FBVyxDQUFDLEVBQUMsSUFBSSxFQUFDLENBQUM7SUFDeEMsUUFBQSxDQUFDLENBQUM7UUFDTjtJQUVBLElBQUEsTUFBTSxPQUFPLEdBQUE7WUFDTTtnQkFDWCxPQUFPLE1BQU0sSUFBSSxDQUFDLDhCQUE4QixDQUFnQixpQkFBaUIsQ0FBQyxRQUFRLENBQUM7WUFDL0Y7UUFFSjtJQUVBLElBQUEsTUFBTSxlQUFlLEdBQUE7WUFDRjtnQkFDWCxPQUFPLE1BQU0sSUFBSSxDQUFDLDhCQUE4QixDQUFlLGlCQUFpQixDQUFDLGlCQUFpQixDQUFDO1lBQ3ZHO1FBRUo7SUFRQSxJQUFBLGtCQUFrQixDQUFDLFFBQXVDLEVBQUE7SUFDdEQsUUFBQSxJQUFJLENBQUMsaUJBQWlCLENBQUMsR0FBRyxDQUFDLFFBQVEsQ0FBQztZQUNwQyxJQUFJLElBQUksQ0FBQyxpQkFBaUIsQ0FBQyxJQUFJLEtBQUssQ0FBQyxFQUFFO2dCQUNuQyxNQUFNLENBQUMsT0FBTyxDQUFDLFNBQVMsQ0FBQyxXQUFXLENBQUMsSUFBSSxDQUFDLGlCQUFpQixDQUFDO0lBQzVELFlBQUEsTUFBTSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQWdCLEVBQUMsSUFBSSxFQUFFLGlCQUFpQixDQUFDLG9CQUFvQixFQUFDLENBQUM7WUFDN0Y7UUFDSjtJQUVBOzs7O0lBSUc7SUFDSCxJQUFBLE1BQU0sV0FBVyxDQUFDLE9BQWUsRUFBRSxRQUFnQixFQUFBO1lBQy9DLElBQWlCLE9BQU8sT0FBTyxLQUFLLFdBQVcsSUFBSSxPQUFPLENBQUMsUUFBUSxJQUFJLE9BQU8sQ0FBQyxRQUFRLENBQUMsTUFBTSxJQUFJLE9BQU8sQ0FBQyxRQUFRLENBQUMsTUFBTSxFQUFFO0lBQ3ZILFlBQUEsSUFBSTtJQUNBLGdCQUFBLE1BQU0sT0FBTyxDQUFDLFFBQVEsQ0FBQyxNQUFNLENBQUMsRUFBQyxJQUFJLEVBQUUsT0FBTyxFQUFFLFFBQVEsRUFBQyxDQUFDO2dCQUM1RDtJQUFFLFlBQUEsTUFBTTs7Z0JBRVI7OztnQkFHQSxNQUFNLFFBQVEsR0FBRyxNQUFNLE9BQU8sQ0FBQyxRQUFRLENBQUMsTUFBTSxFQUFFO0lBQ2hELFlBQUEsTUFBTSxHQUFHLEdBQUcsUUFBUSxDQUFDLElBQUksQ0FBQyxDQUFDLEdBQUcsS0FBSyxHQUFHLENBQUMsSUFBSSxLQUFLLE9BQU8sQ0FBQztJQUN4RCxZQUFBLE9BQU8sR0FBRyxJQUFJLEdBQUcsQ0FBQyxRQUFRLElBQUksSUFBSTtZQUN0QztJQUNBLFFBQUEsT0FBTyxJQUFJO1FBQ2Y7SUFFQSxJQUFBLGNBQWMsQ0FBQyxRQUErQixFQUFBO0lBQzFDLFFBQUEsTUFBTSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQWdCLEVBQUMsSUFBSSxFQUFFLGlCQUFpQixDQUFDLGVBQWUsRUFBRSxJQUFJLEVBQUUsUUFBUSxFQUFDLENBQUM7UUFDeEc7SUFFQSxJQUFBLFFBQVEsQ0FBQyxLQUFxQixFQUFBO0lBQzFCLFFBQUEsTUFBTSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQWdCLEVBQUMsSUFBSSxFQUFFLGlCQUFpQixDQUFDLFNBQVMsRUFBRSxJQUFJLEVBQUUsS0FBSyxFQUFDLENBQUM7UUFDL0Y7UUFFQSxlQUFlLEdBQUE7SUFDWCxRQUFBLE1BQU0sQ0FBQyxPQUFPLENBQUMsV0FBVyxDQUFnQixFQUFDLElBQUksRUFBRSxpQkFBaUIsQ0FBQyxpQkFBaUIsRUFBRSxJQUFJLEVBQUUsRUFBRSxFQUFDLENBQUM7UUFDcEc7SUFFQSxJQUFBLGNBQWMsQ0FBQyxHQUFhLEVBQUE7SUFDeEIsUUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsaUJBQWlCLENBQUMsaUJBQWlCLEVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBQyxDQUFDO1FBQ3JHO0lBRUEsSUFBQSxtQkFBbUIsQ0FBQyxHQUFhLEVBQUE7SUFDN0IsUUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsaUJBQWlCLENBQUMsc0JBQXNCLEVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBQyxDQUFDO1FBQzFHO0lBRUEsSUFBQSxVQUFVLENBQUMsT0FBeUIsRUFBQTtJQUNoQyxRQUFBLE1BQU0sQ0FBQyxPQUFPLENBQUMsV0FBVyxDQUFnQixFQUFDLElBQUksRUFBRSxpQkFBaUIsQ0FBQyxXQUFXLEVBQUUsSUFBSSxFQUFFLE9BQU8sRUFBQyxDQUFDO1FBQ25HO1FBRUEsTUFBTSx5QkFBeUIsQ0FBQyxJQUFZLEVBQUE7WUFDekI7Z0JBQ1gsT0FBTyxNQUFNLElBQUksQ0FBQyw4QkFBOEIsQ0FBTyxpQkFBaUIsQ0FBQyw2QkFBNkIsRUFBRSxJQUFJLENBQUM7WUFDakg7UUFFSjtRQUVBLHlCQUF5QixHQUFBO0lBQ3JCLFFBQUEsTUFBTSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQWdCLEVBQUMsSUFBSSxFQUFFLGlCQUFpQixDQUFDLDZCQUE2QixFQUFDLENBQUM7UUFDdEc7UUFFQSxNQUFNLHNCQUFzQixDQUFDLElBQVksRUFBQTtZQUN0QjtnQkFDWCxPQUFPLE1BQU0sSUFBSSxDQUFDLDhCQUE4QixDQUFPLGlCQUFpQixDQUFDLHlCQUF5QixFQUFFLElBQUksQ0FBQztZQUM3RztRQUVKO1FBRUEsc0JBQXNCLEdBQUE7SUFDbEIsUUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsaUJBQWlCLENBQUMseUJBQXlCLEVBQUMsQ0FBQztRQUNsRztRQUVBLE1BQU0sb0JBQW9CLENBQUMsSUFBWSxFQUFBO1lBQ3BCO2dCQUNYLE9BQU8sTUFBTSxJQUFJLENBQUMsOEJBQThCLENBQU8saUJBQWlCLENBQUMsdUJBQXVCLEVBQUUsSUFBSSxDQUFDO1lBQzNHO1FBRUo7UUFFQSxvQkFBb0IsR0FBQTtJQUNoQixRQUFBLE1BQU0sQ0FBQyxPQUFPLENBQUMsV0FBVyxDQUFnQixFQUFDLElBQUksRUFBRSxpQkFBaUIsQ0FBQyx1QkFBdUIsRUFBQyxDQUFDO1FBQ2hHO1FBRUEsZUFBZSxDQUFDLEtBQWEsRUFBRSxHQUFXLEVBQUE7WUFDdEMsTUFBTSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQWdCLEVBQUMsSUFBSSxFQUFFLGlCQUFpQixDQUFDLGdCQUFnQixFQUFFLElBQUksRUFBRSxFQUFDLEtBQUssRUFBRSxHQUFHLEVBQUMsRUFBQyxDQUFDO1FBQzdHO1FBRUEsZUFBZSxHQUFBO0lBQ1gsUUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsaUJBQWlCLENBQUMsZ0JBQWdCLEVBQUMsQ0FBQztRQUN6RjtRQUVBLE1BQU0sY0FBYyxDQUFDLEdBQWEsRUFBQTtJQUM5QixRQUFBLE1BQU0sQ0FBQyxPQUFPLENBQUMsV0FBVyxDQUFnQixFQUFDLElBQUksRUFBRSxpQkFBaUIsQ0FBQyxlQUFlLEVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBQyxDQUFDO1FBQ25HO1FBRUEsVUFBVSxHQUFBO1lBQ04sSUFBSSxJQUFJLENBQUMsaUJBQWlCLENBQUMsSUFBSSxHQUFHLENBQUMsRUFBRTtJQUNqQyxZQUFBLElBQUksQ0FBQyxpQkFBaUIsQ0FBQyxLQUFLLEVBQUU7Z0JBQzlCLE1BQU0sQ0FBQyxPQUFPLENBQUMsU0FBUyxDQUFDLGNBQWMsQ0FBQyxJQUFJLENBQUMsaUJBQWlCLENBQUM7SUFDL0QsWUFBQSxNQUFNLENBQUMsT0FBTyxDQUFDLFdBQVcsQ0FBZ0IsRUFBQyxJQUFJLEVBQUUsaUJBQWlCLENBQUMsd0JBQXdCLEVBQUMsQ0FBQztZQUNqRztRQUNKO0lBQ0g7O0lDM0tLLFNBQVUsYUFBYSxDQUFPLE9BQXNCLEVBQUUsSUFBWSxFQUFBO0lBQ3BFLElBQUEsTUFBTSxLQUFLLEdBQUcsSUFBSSxHQUFHLEVBQVE7UUFFN0IsT0FBTyxDQUFDLEdBQU0sS0FBSTtJQUNkLFFBQUEsSUFBSSxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBQyxFQUFFO0lBQ2hCLFlBQUEsT0FBTyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBRTtZQUMxQjtJQUNBLFFBQUEsTUFBTSxLQUFLLEdBQUcsT0FBTyxDQUFDLEdBQUcsQ0FBQztJQUMxQixRQUFBLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxFQUFFLEtBQUssQ0FBQztJQUNyQixRQUFBLElBQUksS0FBSyxDQUFDLElBQUksR0FBRyxJQUFJLEVBQUU7Z0JBQ25CLE1BQU0sS0FBSyxHQUFHLEtBQUssQ0FBQyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLO0lBQ3ZDLFlBQUEsS0FBSyxDQUFDLE1BQU0sQ0FBQyxLQUFLLENBQUM7WUFDdkI7SUFDQSxRQUFBLE9BQU8sS0FBSztJQUNoQixJQUFBLENBQUM7SUFDTDs7SUN5RE0sU0FBVSxvQkFBb0IsQ0FBQyxJQUFZLEVBQUE7SUFDN0MsSUFBQSxNQUFNLEdBQUcsR0FBRyxJQUFJLEdBQUcsQ0FBQyxJQUFJLENBQUM7SUFDekIsSUFBQSxJQUFJLEdBQUcsQ0FBQyxJQUFJLEVBQUU7WUFDVixPQUFPLEdBQUcsQ0FBQyxJQUFJO1FBQ25CO0lBQU8sU0FBQSxJQUFJLEdBQUcsQ0FBQyxRQUFRLEtBQUssT0FBTyxFQUFFO1lBQ2pDLE9BQU8sR0FBRyxDQUFDLFFBQVE7UUFDdkI7UUFDQSxPQUFPLEdBQUcsQ0FBQyxRQUFRO0lBQ3ZCO0lBTUE7Ozs7SUFJRztJQUNHLFNBQVUsV0FBVyxDQUFDLEdBQVcsRUFBRSxJQUFjLEVBQUE7SUFDbkQsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDLEVBQUUsRUFBRTtZQUNsQyxJQUFJLFlBQVksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQyxDQUFDLEVBQUU7SUFDNUIsWUFBQSxPQUFPLElBQUk7WUFDZjtRQUNKO0lBQ0EsSUFBQSxPQUFPLEtBQUs7SUFDaEI7SUFFQTs7OztJQUlHO0lBQ0csU0FBVSxZQUFZLENBQUMsR0FBVyxFQUFFLFdBQW1CLEVBQUE7SUFDekQsSUFBQSxJQUFJLFFBQVEsQ0FBQyxXQUFXLENBQUMsRUFBRTtJQUN2QixRQUFBLE1BQU0sTUFBTSxHQUFHLFlBQVksQ0FBQyxXQUFXLENBQUM7SUFDeEMsUUFBQSxPQUFPLE1BQU0sR0FBRyxNQUFNLENBQUMsSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEtBQUs7UUFDNUM7SUFDQSxJQUFBLE9BQU8sZUFBZSxDQUFDLEdBQUcsRUFBRSxXQUFXLENBQUM7SUFDNUM7SUFFQSxNQUFNLGNBQWMsR0FBRyxFQUFFO0lBQ3pCLE1BQU0sVUFBVSxHQUFHLGFBQWEsQ0FBQyxDQUFDLEdBQVcsS0FBSTtJQUM3QyxJQUFBLElBQUksTUFBVztJQUNmLElBQUEsSUFBSTtJQUNBLFFBQUEsTUFBTSxHQUFHLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQztRQUN6QjtRQUFFLE9BQU8sR0FBRyxFQUFFO0lBQ1YsUUFBQSxPQUFPLElBQUk7UUFDZjtRQUNBLE1BQU0sRUFBQyxRQUFRLEVBQUUsUUFBUSxFQUFFLFFBQVEsRUFBRSxJQUFJLEVBQUMsR0FBRyxNQUFNO1FBQ25ELE1BQU0sU0FBUyxHQUFHLFFBQVEsQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDLENBQUMsT0FBTyxFQUFFO0lBQy9DLElBQUEsTUFBTSxTQUFTLEdBQUcsUUFBUSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFDO1FBQzlDLElBQUksQ0FBQyxTQUFTLENBQUMsU0FBUyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUMsRUFBRTtZQUNsQyxTQUFTLENBQUMsTUFBTSxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUM3QztRQUNBLE9BQU87WUFDSCxTQUFTO1lBQ1QsU0FBUztZQUNULElBQUk7WUFDSixRQUFRO1NBQ1g7SUFDTCxDQUFDLEVBQUUsY0FBYyxDQUFDO0lBRWxCLE1BQU0sb0JBQW9CLEdBQUcsRUFBRSxHQUFHLElBQUk7SUFDdEMsTUFBTSxjQUFjLEdBQUcsYUFBYSxDQUFDLENBQUMsT0FBZSxLQUFJO1FBQ3JELElBQUksQ0FBQyxPQUFPLEVBQUU7SUFDVixRQUFBLE9BQU8sSUFBSTtRQUNmO1FBRUEsTUFBTSxVQUFVLEdBQUcsT0FBTyxDQUFDLFVBQVUsQ0FBQyxHQUFHLENBQUM7UUFDMUMsTUFBTSxRQUFRLEdBQUcsT0FBTyxDQUFDLFFBQVEsQ0FBQyxHQUFHLENBQUM7UUFDdEMsSUFBSSxVQUFVLEVBQUU7SUFDWixRQUFBLE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsQ0FBQztRQUNsQztRQUNBLElBQUksUUFBUSxFQUFFO0lBQ1YsUUFBQSxPQUFPLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7UUFDdEQ7UUFFQSxJQUFJLFFBQVEsR0FBRyxFQUFFO1FBQ2pCLE1BQU0sYUFBYSxHQUFHLE9BQU8sQ0FBQyxPQUFPLENBQUMsS0FBSyxDQUFDO0lBQzVDLElBQUEsSUFBSSxhQUFhLEdBQUcsQ0FBQyxFQUFFO1lBQ25CLFFBQVEsR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxhQUFhLEdBQUcsQ0FBQyxDQUFDO1lBQ2xELE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLGFBQWEsR0FBRyxDQUFDLENBQUM7UUFDbEQ7UUFFQSxNQUFNLFVBQVUsR0FBRyxPQUFPLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztRQUN2QyxNQUFNLElBQUksR0FBRyxVQUFVLEdBQUcsQ0FBQyxHQUFHLE9BQU8sR0FBRyxPQUFPLENBQUMsU0FBUyxDQUFDLENBQUMsRUFBRSxVQUFVLENBQUM7UUFFeEUsSUFBSSxRQUFRLEdBQUcsSUFBSTtRQUVuQixJQUFJLE1BQU0sR0FBRyxLQUFLO0lBQ2xCLElBQUEsSUFBSSxPQUFPLEdBQUcsRUFBRTtJQUNoQixJQUFBLElBQUksSUFBSSxDQUFDLFVBQVUsQ0FBQyxHQUFHLENBQUMsRUFBRTtJQUN0QixRQUFBLE9BQU8sR0FBRyxJQUFJLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztJQUMzQixRQUFBLElBQUksT0FBTyxHQUFHLENBQUMsRUFBRTtnQkFDYixNQUFNLEdBQUcsSUFBSTtZQUNqQjtRQUNKO1FBRUEsSUFBSSxJQUFJLEdBQUcsR0FBRztRQUNkLE1BQU0sU0FBUyxHQUFHLElBQUksQ0FBQyxXQUFXLENBQUMsR0FBRyxDQUFDO0lBQ3ZDLElBQUEsSUFBSSxTQUFTLElBQUksQ0FBQyxLQUFLLENBQUMsTUFBTSxJQUFJLE9BQU8sR0FBRyxTQUFTLENBQUMsRUFBRTtZQUNwRCxRQUFRLEdBQUcsSUFBSSxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsU0FBUyxDQUFDO1lBQ3ZDLElBQUksR0FBRyxJQUFJLENBQUMsU0FBUyxDQUFDLFNBQVMsR0FBRyxDQUFDLENBQUM7UUFDeEM7UUFFQSxJQUFJLE1BQU0sRUFBRTtJQUNSLFFBQUEsSUFBSTtnQkFDQSxNQUFNLE9BQU8sR0FBRyxJQUFJLEdBQUcsQ0FBQyxDQUFBLE9BQUEsRUFBVSxRQUFRLENBQUEsQ0FBRSxDQUFDO0lBQzdDLFlBQUEsUUFBUSxHQUFHLE9BQU8sQ0FBQyxRQUFRO1lBQy9CO1lBQUUsT0FBTyxHQUFHLEVBQUU7WUFDZDtRQUNKO1FBRUEsTUFBTSxTQUFTLEdBQUcsUUFBUSxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsQ0FBQyxPQUFPLEVBQUU7UUFFL0MsTUFBTSxJQUFJLEdBQUcsVUFBVSxHQUFHLENBQUMsR0FBRyxFQUFFLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxVQUFVLEdBQUcsQ0FBQyxDQUFDO1FBQ3BFLE1BQU0sU0FBUyxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxDQUFDO1FBQ2pDLElBQUksQ0FBQyxTQUFTLENBQUMsU0FBUyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUMsRUFBRTtZQUNsQyxTQUFTLENBQUMsTUFBTSxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUM3QztRQUVBLE9BQU87WUFDSCxTQUFTO1lBQ1QsU0FBUztZQUNULElBQUk7WUFDSixVQUFVO1lBQ1YsUUFBUTtZQUNSLFFBQVE7U0FDWDtJQUNMLENBQUMsRUFBRSxvQkFBb0IsQ0FBQztJQUV4QixTQUFTLGVBQWUsQ0FBQyxHQUFXLEVBQUUsT0FBZSxFQUFBO0lBQ2pELElBQUEsTUFBTSxDQUFDLEdBQUcsVUFBVSxDQUFDLEdBQUcsQ0FBQztJQUN6QixJQUFBLE1BQU0sQ0FBQyxHQUFHLGNBQWMsQ0FBQyxPQUFPLENBQUM7SUFFakMsSUFBQSxJQUNJLEVBQUUsQ0FBQyxJQUFJLENBQUM7Z0JBQ0osQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNO0lBQ3hDLFlBQUMsQ0FBQyxDQUFDLFVBQVUsSUFBSSxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU0sS0FBSyxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU07SUFDMUQsWUFBQyxDQUFDLENBQUMsUUFBUSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTTtJQUN4RCxZQUFDLENBQUMsQ0FBQyxJQUFJLEtBQUssR0FBRyxJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7SUFDcEMsWUFBQyxDQUFDLENBQUMsUUFBUSxJQUFJLENBQUMsQ0FBQyxRQUFRLEtBQUssQ0FBQyxDQUFDLFFBQVEsQ0FBQyxFQUM5QztJQUNFLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBRUEsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxFQUFFLEVBQUU7WUFDekMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsSUFBSSxTQUFTLEtBQUssR0FBRyxJQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUU7SUFDOUMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7UUFDSjtJQUVBLElBQUEsSUFDSSxDQUFDLENBQUMsU0FBUyxDQUFDLE1BQU0sSUFBSTtlQUNuQixDQUFDLENBQUMsU0FBUyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsS0FBSztJQUN2QixZQUNDLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHO0lBQ3ZDLGdCQUNDLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHO0lBQ3pDLG1CQUFBLENBQUMsQ0FBQyxTQUFTLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxLQUFLLEtBQUssQ0FDbEMsQ0FDSixFQUNIO0lBQ0UsUUFBQSxPQUFPLEtBQUs7UUFDaEI7UUFFQSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxLQUFLLENBQUMsRUFBRTtJQUMxQixRQUFBLE9BQU8sSUFBSTtRQUNmO0lBRUEsSUFBQSxJQUFJLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxTQUFTLENBQUMsTUFBTSxFQUFFO0lBQ3pDLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBRUEsSUFBQSxLQUFLLElBQUksQ0FBQyxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxFQUFFLEVBQUU7WUFDekMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsTUFBTSxTQUFTLEdBQUcsQ0FBQyxDQUFDLFNBQVMsQ0FBQyxDQUFDLENBQUM7WUFDaEMsSUFBSSxTQUFTLEtBQUssR0FBRyxJQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUU7SUFDOUMsWUFBQSxPQUFPLEtBQUs7WUFDaEI7UUFDSjtJQUVBLElBQUEsT0FBTyxJQUFJO0lBQ2Y7SUFFQSxTQUFTLFFBQVEsQ0FBQyxPQUFlLEVBQUE7SUFDN0IsSUFBQSxPQUFPLE9BQU8sQ0FBQyxVQUFVLENBQUMsR0FBRyxDQUFDLElBQUksT0FBTyxDQUFDLFFBQVEsQ0FBQyxHQUFHLENBQUMsSUFBSSxPQUFPLENBQUMsTUFBTSxHQUFHLENBQUM7SUFDakY7SUFFQSxNQUFNLGlCQUFpQixHQUFHLElBQUk7SUFDOUIsTUFBTSxZQUFZLEdBQUcsYUFBYSxDQUFDLENBQUMsT0FBZSxLQUFJO0lBQ25ELElBQUEsSUFBSSxPQUFPLENBQUMsVUFBVSxDQUFDLEdBQUcsQ0FBQyxFQUFFO0lBQ3pCLFFBQUEsT0FBTyxHQUFHLE9BQU8sQ0FBQyxTQUFTLENBQUMsQ0FBQyxDQUFDO1FBQ2xDO0lBQ0EsSUFBQSxJQUFJLE9BQU8sQ0FBQyxRQUFRLENBQUMsR0FBRyxDQUFDLEVBQUU7SUFDdkIsUUFBQSxPQUFPLEdBQUcsT0FBTyxDQUFDLFNBQVMsQ0FBQyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7UUFDdEQ7SUFDQSxJQUFBLElBQUk7SUFDQSxRQUFBLE9BQU8sSUFBSSxNQUFNLENBQUMsT0FBTyxDQUFDO1FBQzlCO1FBQUUsT0FBTyxHQUFHLEVBQUU7SUFDVixRQUFBLE9BQU8sSUFBSTtRQUNmO0lBQ0osQ0FBQyxFQUFFLGlCQUFpQixDQUFDOztJQ2pSZixTQUFVLE9BQU8sQ0FBQyxHQUFHLElBQThDLEVBQUE7UUFDckUsTUFBTSxPQUFPLEdBQWEsRUFBRTtJQUM1QixJQUFBLElBQUksQ0FBQyxNQUFNLENBQUMsQ0FBQyxDQUFDLEtBQUssT0FBTyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxLQUFJO0lBQ3pDLFFBQUEsSUFBSSxPQUFPLENBQUMsS0FBSyxRQUFRLEVBQUU7SUFDdkIsWUFBQSxPQUFPLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQztZQUNuQjtJQUFPLGFBQUEsSUFBSSxPQUFPLENBQUMsS0FBSyxRQUFRLEVBQUU7Z0JBQzlCLE9BQU8sQ0FBQyxJQUFJLENBQUMsR0FBRyxNQUFNLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxDQUFDLE1BQU0sQ0FBQyxDQUFDLEdBQUcsS0FBSyxPQUFPLENBQUMsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQztZQUNwRTtJQUNKLElBQUEsQ0FBQyxDQUFDO0lBQ0YsSUFBQSxPQUFPLE9BQU8sQ0FBQyxJQUFJLENBQUMsR0FBRyxDQUFDO0lBQzVCO0lBa0NNLFNBQVUsUUFBUSxDQUE0QixRQUFXLEVBQUE7UUFDM0QsSUFBSSxPQUFPLEdBQWtCLElBQUk7SUFDakMsSUFBQSxRQUFRLENBQUMsR0FBRyxJQUFXLEtBQUk7WUFDdkIsSUFBSSxDQUFDLE9BQU8sRUFBRTtJQUNWLFlBQUEsUUFBUSxDQUFDLEdBQUcsSUFBSSxDQUFDO0lBQ2pCLFlBQUEsT0FBTyxHQUFHLHFCQUFxQixDQUFDLE9BQU8sT0FBTyxHQUFHLElBQUksQ0FBQyxDQUFDO1lBQzNEO0lBQ0osSUFBQSxDQUFDO0lBQ0w7SUFVQSxTQUFTLFlBQVksQ0FDakIsYUFBc0MsRUFDdEMsWUFBK0IsRUFBQTtJQUUvQixJQUFBLE1BQU0sWUFBWSxHQUNkLE9BQU8sVUFBVSxLQUFLLFdBQVc7WUFDakMsYUFBYSxZQUFZLFVBQVU7UUFDdkMsTUFBTSxPQUFPLEdBQUc7Y0FDVixDQUFDLGFBQWEsRUFBRSxjQUFjLENBQUMsQ0FBQyxDQUFDLENBQUM7Y0FDbEMsSUFBSTtRQUNWLE1BQU0sZ0JBQWdCLEdBQUcsWUFBWSxHQUFHLFdBQVcsR0FBRyxXQUFXO1FBQ2pFLE1BQU0sY0FBYyxHQUFHLFlBQVksR0FBRyxVQUFVLEdBQUcsU0FBUztRQUU1RCxJQUFJLENBQUMsWUFBWSxFQUFFO1lBQ2YsYUFBYSxDQUFDLGNBQWMsRUFBRTtRQUNsQztRQUVBLFNBQVMsbUJBQW1CLENBQUMsQ0FBMEIsRUFBQTtJQUNuRCxRQUFBLE1BQU0sRUFBQyxPQUFPLEVBQUUsT0FBTyxFQUFDLEdBQUc7SUFDdkIsY0FBRSxRQUFRLENBQUMsQ0FBZTtrQkFDeEIsQ0FBZTtJQUNyQixRQUFBLE9BQU8sRUFBQyxPQUFPLEVBQUUsT0FBTyxFQUFDO1FBQzdCO0lBRUEsSUFBQSxNQUFNLE9BQU8sR0FBRyxtQkFBbUIsQ0FBQyxhQUFhLENBQUM7SUFDbEQsSUFBQSxNQUFNLEVBQUMsSUFBSSxFQUFFLFdBQVcsRUFBRSxFQUFFLEVBQUUsU0FBUyxFQUFDLEdBQUcsWUFBWSxDQUFDLE9BQU8sRUFBRSxhQUFhLENBQUM7UUFFL0UsU0FBUyxRQUFRLENBQUMsQ0FBYSxFQUFBO1lBQzNCLE9BQU8sS0FBSyxDQUFDLElBQUksQ0FBQyxDQUFDLENBQUMsY0FBYyxDQUFDLENBQUMsSUFBSSxDQUNwQyxDQUFDLEVBQUMsVUFBVSxFQUFFLEVBQUUsRUFBQyxLQUFLLEVBQUUsS0FBSyxPQUFPLENBQ3RDO1FBQ047SUFFQSxJQUFBLE1BQU0sYUFBYSxHQUFHLFFBQVEsQ0FBQyxDQUFDLENBQUMsS0FBSTtJQUNqQyxRQUFBLE1BQU0sRUFBRSxHQUFHLG1CQUFtQixDQUFDLENBQUMsQ0FBQztJQUNqQyxRQUFBLFdBQVcsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxDQUFDO0lBQ3RCLElBQUEsQ0FBQyxDQUFDO1FBRUYsU0FBUyxXQUFXLENBQUMsQ0FBYSxFQUFBO0lBQzlCLFFBQUEsV0FBVyxFQUFFO0lBQ2IsUUFBQSxNQUFNLEVBQUUsR0FBRyxtQkFBbUIsQ0FBQyxDQUFDLENBQUM7SUFDakMsUUFBQSxTQUFTLENBQUMsRUFBRSxFQUFFLENBQUMsQ0FBQztRQUNwQjtJQUVBLElBQUEsU0FBUyxXQUFXLEdBQUE7SUFDaEIsUUFBQSxNQUFNLENBQUMsbUJBQW1CLENBQUMsZ0JBQWdCLEVBQUUsYUFBYSxDQUFDO0lBQzNELFFBQUEsTUFBTSxDQUFDLG1CQUFtQixDQUFDLGNBQWMsRUFBRSxXQUFXLENBQUM7UUFDM0Q7SUFFQSxJQUFBLE1BQU0sQ0FBQyxnQkFBZ0IsQ0FBQyxnQkFBZ0IsRUFBRSxhQUFhLEVBQUUsRUFBQyxPQUFPLEVBQUUsSUFBSSxFQUFDLENBQUM7SUFDekUsSUFBQSxNQUFNLENBQUMsZ0JBQWdCLENBQUMsY0FBYyxFQUFFLFdBQVcsRUFBRSxFQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUMsQ0FBQztJQUN6RTtJQUVNLFNBQVUsa0JBQWtCLENBQUMsWUFBK0IsRUFBQTtRQUM5RCxPQUFPLENBQUMsQ0FBMEIsS0FBSyxZQUFZLENBQUMsQ0FBQyxFQUFFLFlBQVksQ0FBQztJQUN4RTs7SUN2SEEsU0FBUyxPQUFPLENBQUksQ0FBVSxFQUFBO0lBQzFCLElBQUEsT0FBTyxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQztJQUNyQztJQUVNLFNBQVUsVUFBVSxDQUN0QixHQUF5RSxFQUN6RSxRQUEwRixFQUFBO0lBRTFGLElBQUEsTUFBTSxVQUFVLEdBQUcsT0FBTyxDQUFDLEdBQUcsQ0FBQyxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUMsUUFBUSxDQUFDLENBQUM7SUFDekQsSUFBQSxPQUFPLE9BQU8sQ0FBQyxHQUFHLFVBQVUsQ0FBQztJQUNqQztJQUVNLFNBQVUsU0FBUyxDQUFDLElBQWMsRUFBRSxLQUF3QixFQUFBO1FBQzlELE1BQU0sTUFBTSxHQUFzQixFQUFFO1FBQ3BDLE1BQU0sQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDLENBQUMsT0FBTyxDQUFDLENBQUMsR0FBRyxLQUFJO1lBQy9CLElBQUksSUFBSSxDQUFDLE9BQU8sQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLEVBQUU7Z0JBQ3ZCLE1BQU0sQ0FBQyxHQUFHLENBQUMsR0FBRyxLQUFLLENBQUMsR0FBRyxDQUFDO1lBQzVCO0lBQ0osSUFBQSxDQUFDLENBQUM7SUFDRixJQUFBLE9BQU8sTUFBTTtJQUNqQjtJQUVNLFNBQVUsZUFBZSxDQUFDLE9BQW9CLEVBQUE7SUFDaEQsSUFBQSxPQUFPLE9BQU8sQ0FBQyxZQUFZLEtBQUssSUFBSTtJQUN4Qzs7SUN0QmMsU0FBVSxNQUFNLENBQUMsS0FBd0IsRUFBRSxHQUFHLFFBQXlCLEVBQUE7UUFDakYsTUFBTSxHQUFHLEdBQUcsVUFBVSxDQUFDLFFBQVEsRUFBRSxLQUFLLENBQUMsS0FBSyxDQUFDO1FBQzdDLE1BQU0sS0FBSyxHQUFHLFNBQVMsQ0FBQyxDQUFDLE9BQU8sQ0FBQyxFQUFFLEtBQUssQ0FBQztJQUV6QyxJQUFBLFFBQ0lGLEdBQUEsQ0FBQSxRQUFBLEVBQUEsRUFBUSxLQUFLLEVBQUUsR0FBRyxLQUFNLEtBQUssRUFBQTtZQUN6QkEsR0FBQSxDQUFBLE1BQUEsRUFBQSxFQUFNLEtBQUssRUFBQyxpQkFBaUIsRUFBQSxFQUFBLEdBQ3JCLFFBQVEsQ0FDVCxDQUNGO0lBRWpCOztJQ2JBLFNBQVMsWUFBWSxDQUNqQixLQUF1QixFQUN2QixPQUFxQixFQUNyQixXQUF5QixFQUFBO1FBRXpCLFFBQ0lBLEdBQUEsQ0FBQSxNQUFBLEVBQUEsRUFBTSxLQUFLLEVBQUUsQ0FBQyxlQUFlLEVBQUUsS0FBSyxDQUFDLEtBQUssQ0FBQyxFQUFBO1lBQ3RDLE9BQU87WUFDUCxXQUFXLENBQ1Q7SUFFZjtJQUVBLFNBQVMsT0FBTyxDQUFDLEtBQXVCLEVBQUUsR0FBRyxPQUF3QixFQUFBO0lBQ2pFLElBQUEsUUFDSUEsR0FBQSxDQUFBLE1BQUEsRUFBQSxFQUFNLEtBQUssRUFBRSxDQUFDLHdCQUF3QixFQUFFLEtBQUssQ0FBQyxLQUFLLENBQUMsRUFBQSxFQUFBLEdBQzVDLE9BQU8sQ0FDUjtJQUVmO0lBRUEsU0FBUyxXQUFXLENBQUMsS0FBdUIsRUFBRSxHQUFHLE9BQXdCLEVBQUE7SUFDckUsSUFBQSxRQUNJQSxHQUFBLENBQUEsTUFBQSxFQUFBLEVBQU0sS0FBSyxFQUFFLENBQUMsNEJBQTRCLEVBQUUsS0FBSyxDQUFDLEtBQUssQ0FBQyxFQUFBLEVBQUEsR0FDaEQsT0FBTyxDQUNSO0lBRWY7SUFFZSxNQUFNLENBQUMsTUFBTSxDQUFDLFlBQVksRUFBRSxFQUFDLE9BQU8sRUFBRSxXQUFXLEVBQUMsQ0FBQzs7SUMvQmxFO0lBQ0E7SUFDQTtJQUNBO0lBQ0E7SUFDQTtJQUNNLFNBQVUsUUFBUSxDQUFDLFVBQWtCLEVBQUE7O1FBRXZDLE1BQU0sUUFBUSxHQUFhLEVBQUU7O1FBRTdCLE1BQU0sWUFBWSxHQUFhLEVBQUU7SUFFakMsSUFBQSxJQUFJLFNBQTZCOztJQUVqQyxJQUFBLEtBQUssSUFBSSxDQUFDLEdBQUcsQ0FBQyxFQUFFLEdBQUcsR0FBRyxVQUFVLENBQUMsTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLEVBQUUsQ0FBQyxFQUFFLEVBQUU7SUFDbkQsUUFBQSxNQUFNLEtBQUssR0FBRyxVQUFVLENBQUMsQ0FBQyxDQUFDOztJQUczQixRQUFBLElBQUksQ0FBQyxLQUFLLElBQUksS0FBSyxLQUFLLEdBQUcsRUFBRTtnQkFDekI7WUFDSjs7SUFHQSxRQUFBLElBQUksU0FBUyxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsRUFBRTtnQkFDdEIsTUFBTSxFQUFFLEdBQUcsU0FBUyxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUM7O0lBRy9CLFlBQUEsT0FBTyxZQUFZLENBQUMsTUFBTSxFQUFFO29CQUN4QixNQUFNLFNBQVMsR0FBRyxTQUFTLENBQUMsR0FBRyxDQUFDLFlBQVksQ0FBQyxDQUFDLENBQUMsQ0FBQztvQkFDaEQsSUFBSSxDQUFDLFNBQVMsRUFBRTt3QkFDWjtvQkFDSjs7O0lBSUEsZ0JBQUEsSUFBSSxFQUFHLENBQUMsZUFBZSxDQUFDLFNBQVMsQ0FBQyxFQUFFO3dCQUNoQyxRQUFRLENBQUMsSUFBSSxDQUFDLFlBQVksQ0FBQyxLQUFLLEVBQUcsQ0FBQztvQkFDeEM7eUJBQU87d0JBQ0g7b0JBQ0o7Z0JBQ0o7O0lBRUEsWUFBQSxZQUFZLENBQUMsT0FBTyxDQUFDLEtBQUssQ0FBQzs7WUFFL0I7aUJBQU8sSUFBSSxDQUFDLFNBQVMsSUFBSSxTQUFTLENBQUMsR0FBRyxDQUFDLFNBQVMsQ0FBQyxFQUFFO0lBQy9DLFlBQUEsUUFBUSxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUM7O1lBRXhCO2lCQUFPO2dCQUNILFFBQVEsQ0FBQyxRQUFRLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxJQUFJLEtBQUs7WUFDMUM7O1lBRUEsU0FBUyxHQUFHLEtBQUs7UUFDckI7O0lBR0EsSUFBQSxRQUFRLENBQUMsSUFBSSxDQUFDLEdBQUcsWUFBWSxDQUFDOztRQUc5QixNQUFNLEtBQUssR0FBYSxFQUFFO0lBQzFCLElBQUEsS0FBSyxJQUFJLENBQUMsR0FBRyxDQUFDLEVBQUUsR0FBRyxHQUFHLFFBQVEsQ0FBQyxNQUFNLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEVBQUUsRUFBRTtZQUNqRCxNQUFNLEVBQUUsR0FBRyxTQUFTLENBQUMsR0FBRyxDQUFDLFFBQVEsQ0FBQyxDQUFDLENBQUMsQ0FBQztZQUNyQyxJQUFJLEVBQUUsRUFBRTs7Z0JBRUosTUFBTSxJQUFJLEdBQUcsS0FBSyxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDOztJQUUvQixZQUFBLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUM7WUFDekM7aUJBQU87O2dCQUVILEtBQUssQ0FBQyxPQUFPLENBQUMsVUFBVSxDQUFDLFFBQVEsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDO1lBQzFDO1FBQ0o7SUFFQSxJQUFBLE9BQU8sS0FBSyxDQUFDLENBQUMsQ0FBQztJQUNuQjtJQUVBO0lBQ0EsTUFBTSxRQUFRLENBQUE7UUFJVixXQUFBLENBQVksVUFBa0IsRUFBRSxNQUErQyxFQUFBO0lBQzNFLFFBQUEsSUFBSSxDQUFDLFNBQVMsR0FBRyxVQUFVO0lBQzNCLFFBQUEsSUFBSSxDQUFDLFVBQVUsR0FBRyxNQUFNO1FBQzVCO1FBRUEsSUFBSSxDQUFDLElBQVksRUFBRSxLQUFhLEVBQUE7WUFDNUIsT0FBTyxJQUFJLENBQUMsVUFBVSxDQUFDLElBQUksRUFBRSxLQUFLLENBQUM7UUFDdkM7SUFFQSxJQUFBLGVBQWUsQ0FBQyxFQUFZLEVBQUE7SUFDeEIsUUFBQSxPQUFPLElBQUksQ0FBQyxTQUFTLElBQUksRUFBRSxDQUFDLFNBQVM7UUFDekM7SUFDSDtJQUVELE1BQU0sU0FBUyxHQUFvQyxJQUFJLEdBQUcsQ0FBQztJQUN2RCxJQUFBLENBQUMsR0FBRyxFQUFFLElBQUksUUFBUSxDQUFDLENBQUMsRUFBRSxDQUFDLElBQVksRUFBRSxLQUFhLEtBQWEsSUFBSSxHQUFHLEtBQUssQ0FBQyxDQUFDO0lBQzdFLElBQUEsQ0FBQyxHQUFHLEVBQUUsSUFBSSxRQUFRLENBQUMsQ0FBQyxFQUFFLENBQUMsSUFBWSxFQUFFLEtBQWEsS0FBYSxJQUFJLEdBQUcsS0FBSyxDQUFDLENBQUM7SUFDN0UsSUFBQSxDQUFDLEdBQUcsRUFBRSxJQUFJLFFBQVEsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxJQUFZLEVBQUUsS0FBYSxLQUFhLElBQUksR0FBRyxLQUFLLENBQUMsQ0FBQztJQUM3RSxJQUFBLENBQUMsR0FBRyxFQUFFLElBQUksUUFBUSxDQUFDLENBQUMsRUFBRSxDQUFDLElBQVksRUFBRSxLQUFhLEtBQWEsSUFBSSxHQUFHLEtBQUssQ0FBQyxDQUFDO0lBQ2hGLENBQUEsQ0FBQzs7SUN2REssTUFBTSx1QkFBdUIsR0FBRyxNQUF3RSxDQUFVLFVBQVUsQ0FBQyw4QkFBOEIsQ0FBQyxFQUFFLE9BQU87O2FDK0M1SixtQkFBbUIsQ0FBQyxLQUFhLEVBQUUsZ0JBQWdCLEdBQUcsQ0FBQyxFQUFBO0lBQ25FLElBQUEsT0FBTyxpQkFBaUIsQ0FBQyxLQUFLLEVBQUUsZ0JBQWdCLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxFQUFFLENBQUM7SUFDbkU7SUFFTSxTQUFVLGlCQUFpQixDQUM3QixLQUFhLEVBQ2IsZ0JBQXdCLEVBQ3hCLFNBQWlCLEVBQ2pCLFVBQWtCLEVBQ2xCLGFBQTBCLEVBQUE7SUFFMUIsSUFBQSxJQUFJLE9BQStDO0lBQ25ELElBQUEsSUFBSSxhQUFhLENBQUMsTUFBTSxLQUFLLENBQUMsRUFBRTtJQUM1QixRQUFBLE9BQU8sR0FBRyxDQUFDLEtBQWEsRUFBRSxHQUFXLEtBQUssS0FBSyxDQUFDLE9BQU8sQ0FBQyxLQUFLLEVBQUUsR0FBRyxDQUFDO1FBQ3ZFO2FBQU87SUFDSCxRQUFBLE9BQU8sR0FBRyxDQUFDLEtBQWEsRUFBRSxHQUFXLEtBQUssZ0JBQWdCLENBQUMsS0FBSyxFQUFFLEtBQUssRUFBRSxHQUFHLEVBQUUsYUFBYSxDQUFDO1FBQ2hHO0lBRUEsSUFBQSxNQUFNLEVBQUMsTUFBTSxFQUFDLEdBQUcsS0FBSztRQUN0QixJQUFJLEtBQUssR0FBRyxDQUFDO0lBQ2IsSUFBQSxJQUFJLGNBQWMsR0FBRyxFQUFFO0lBQ3ZCLElBQUEsS0FBSyxJQUFJLENBQUMsR0FBRyxnQkFBZ0IsRUFBRSxDQUFDLEdBQUcsTUFBTSxFQUFFLENBQUMsRUFBRSxFQUFFO0lBQzVDLFFBQUEsSUFBSSxLQUFLLEtBQUssQ0FBQyxFQUFFO2dCQUNiLE1BQU0sU0FBUyxHQUFHLE9BQU8sQ0FBQyxTQUFTLEVBQUUsQ0FBQyxDQUFDO0lBQ3ZDLFlBQUEsSUFBSSxTQUFTLEdBQUcsQ0FBQyxFQUFFO29CQUNmO2dCQUNKO2dCQUNBLGNBQWMsR0FBRyxTQUFTO0lBQzFCLFlBQUEsS0FBSyxFQUFFO2dCQUNQLENBQUMsR0FBRyxTQUFTO1lBQ2pCO2lCQUFPO2dCQUNILE1BQU0sVUFBVSxHQUFHLE9BQU8sQ0FBQyxVQUFVLEVBQUUsQ0FBQyxDQUFDO0lBQ3pDLFlBQUEsSUFBSSxVQUFVLEdBQUcsQ0FBQyxFQUFFO29CQUNoQjtnQkFDSjtnQkFDQSxNQUFNLFNBQVMsR0FBRyxPQUFPLENBQUMsU0FBUyxFQUFFLENBQUMsQ0FBQztnQkFDdkMsSUFBSSxTQUFTLEdBQUcsQ0FBQyxJQUFJLFVBQVUsSUFBSSxTQUFTLEVBQUU7SUFDMUMsZ0JBQUEsS0FBSyxFQUFFO0lBQ1AsZ0JBQUEsSUFBSSxLQUFLLEtBQUssQ0FBQyxFQUFFO3dCQUNiLE9BQU8sRUFBQyxLQUFLLEVBQUUsY0FBYyxFQUFFLEdBQUcsRUFBRSxVQUFVLEdBQUcsQ0FBQyxFQUFDO29CQUN2RDtvQkFDQSxDQUFDLEdBQUcsVUFBVTtnQkFDbEI7cUJBQU87SUFDSCxnQkFBQSxLQUFLLEVBQUU7b0JBQ1AsQ0FBQyxHQUFHLFNBQVM7Z0JBQ2pCO1lBQ0o7UUFDSjtJQUNBLElBQUEsT0FBTyxJQUFJO0lBQ2Y7SUFFQSxTQUFTLGdCQUFnQixDQUFDLEtBQWEsRUFBRSxNQUFjLEVBQUUsUUFBZ0IsRUFBRSxhQUEwQixFQUFBO1FBQ2pHLE1BQU0sQ0FBQyxHQUFHLEtBQUssQ0FBQyxPQUFPLENBQUMsTUFBTSxFQUFFLFFBQVEsQ0FBQztRQUN6QyxNQUFNLFNBQVMsR0FBRyxhQUFhLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLENBQUMsS0FBSyxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxDQUFDO1FBQ3RFLElBQUksU0FBUyxFQUFFO0lBQ1gsUUFBQSxPQUFPLGdCQUFnQixDQUFDLEtBQUssRUFBRSxNQUFNLEVBQUUsU0FBUyxDQUFDLEdBQUcsRUFBRSxhQUFhLENBQUM7UUFDeEU7SUFDQSxJQUFBLE9BQU8sQ0FBQztJQUNaOztJQ2xJQSxNQUFNLGNBQWMsR0FBRyxJQUFJLEdBQUcsRUFBZ0I7SUFFeEMsU0FBVSxtQkFBbUIsQ0FBQyxNQUFjLEVBQUE7SUFDOUMsSUFBQSxNQUFNLEdBQUcsTUFBTSxDQUFDLElBQUksRUFBRTtJQUN0QixJQUFBLElBQUksY0FBYyxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUMsRUFBRTtJQUM1QixRQUFBLE9BQU8sY0FBYyxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUU7UUFDdEM7OztJQUdBLElBQUEsSUFBSSxNQUFNLENBQUMsUUFBUSxDQUFDLE9BQU8sQ0FBQyxFQUFFO0lBQzFCLFFBQUEsTUFBTSxHQUFHLG1CQUFtQixDQUFDLE1BQU0sQ0FBQztRQUN4QztJQUNBLElBQUEsTUFBTSxLQUFLLEdBQUcsS0FBSyxDQUFDLE1BQU0sQ0FBQztRQUMzQixJQUFJLEtBQUssRUFBRTtJQUNQLFFBQUEsY0FBYyxDQUFDLEdBQUcsQ0FBQyxNQUFNLEVBQUUsS0FBSyxDQUFDO0lBQ2pDLFFBQUEsT0FBTyxLQUFLO1FBQ2hCO0lBQ0EsSUFBQSxPQUFPLElBQUk7SUFDZjtJQW9CQTtJQUNNLFNBQVUsUUFBUSxDQUFDLEVBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLENBQUMsRUFBTyxFQUFBO0lBQzNDLElBQUEsSUFBSSxDQUFDLEtBQUssQ0FBQyxFQUFFO0lBQ1QsUUFBQSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLElBQUksQ0FBQyxLQUFLLENBQUMsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDO1lBQzNELE9BQU8sRUFBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLEVBQUM7UUFDdkI7SUFFQSxJQUFBLE1BQU0sQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDLENBQUMsSUFBSSxDQUFDO1FBQ3ZDLE1BQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsR0FBRyxFQUFFLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQyxDQUFDO0lBQzlDLElBQUEsTUFBTSxDQUFDLEdBQUcsQ0FBQyxHQUFHLENBQUMsR0FBRyxDQUFDO1FBQ25CLE1BQU0sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHLENBQ2QsQ0FBQyxHQUFHLEVBQUUsR0FBRyxDQUFDLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ2QsUUFBQSxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUM7SUFDZixZQUFBLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUNmLGdCQUFBLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUNmLG9CQUFBLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUMsQ0FBQztJQUNmLHdCQUFBLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsRUFDL0IsR0FBRyxDQUFDLENBQUMsQ0FBQyxLQUFLLElBQUksQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFDLEdBQUcsQ0FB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
