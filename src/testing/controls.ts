export type ControlNode = {
  readonly type: unknown;
  readonly props: Record<string, unknown>;
  queryAll(predicate: (node: ControlNode) => boolean): ControlNode[];
};

export type ControlSource = {
  readonly container?: ControlNode | null;
  readonly root?: ControlNode | null;
};

export const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'tab',
  'menuitem',
  'togglebutton',
  'adjustable',
  'combobox',
  'spinbutton',
  'searchbox',
  'imagebutton',
  'slider',
  'option',
]);

const PRESS_HANDLERS = ['onClick', 'onPress', 'onLongPress', 'onPressIn', 'onPressOut'] as const;

const TOUCH_OR_RESPONDER_HANDLER = /^on(Touch[A-Z]|StartShouldSetResponder|MoveShouldSetResponder|Responder[A-Z])/;

function typeName(node: ControlNode): string {
  return typeof node.type === 'string' ? node.type : 'element';
}

function controlKinds(node: ControlNode): string[] {
  const name = typeName(node);
  const kinds: string[] = [];
  if (name === 'TextInput') {
    kinds.push('TextInput');
  }
  if (/switch/i.test(name)) {
    kinds.push(`${name} (switch)`);
  }
  for (const key of ['accessibilityRole', 'role'] as const) {
    const role = node.props[key];
    if (typeof role === 'string' && INTERACTIVE_ROLES.has(role)) {
      kinds.push(`${name} with role ${role}`);
    }
  }
  const handlers = PRESS_HANDLERS.filter((key) => typeof node.props[key] === 'function');
  if (handlers.length > 0) {
    kinds.push(`${name} with a press handler (${handlers.join(', ')})`);
  } else {
    const touchHandlers = Object.keys(node.props).filter(
      (key) => TOUCH_OR_RESPONDER_HANDLER.test(key) && typeof node.props[key] === 'function',
    );
    if (touchHandlers.length > 0 && !/switch/i.test(name)) {
      kinds.push(`${name} with a touch or responder handler (${touchHandlers.join(', ')})`);
    }
  }
  if (Array.isArray(node.props.accessibilityActions) && typeof node.props.onAccessibilityAction === 'function') {
    kinds.push(`${name} with accessibility actions`);
  }
  return kinds;
}

function allNodes(source: ControlSource): ControlNode[] {
  const container = source.container;
  if (container !== null && container !== undefined) {
    return container.queryAll(() => true);
  }
  const root = source.root;
  return root === null || root === undefined ? [] : [root, ...root.queryAll(() => true)];
}

export function findControls(source: ControlSource): string[] {
  return allNodes(source).flatMap(controlKinds);
}

export function expectNoControls(source: ControlSource): void {
  const found = findControls(source);
  if (found.length > 0) {
    throw new Error(`expected no control, found ${found.length}: ${found.join('; ')}`);
  }
}
