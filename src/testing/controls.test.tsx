import type { ReactElement } from 'react';
import { render } from '@testing-library/react-native';
import {
  FlatList,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TouchableHighlight,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import { expectNoControls } from './controls';

const noop = () => {};
const panHandlers = PanResponder.create({ onStartShouldSetPanResponder: () => true }).panHandlers;

const wrongTrees: readonly (readonly [string, ReactElement])[] = [
  ['Pressable without a role', <Pressable onPress={noop}><Text>a</Text></Pressable>],
  ['TouchableOpacity without a role', <TouchableOpacity onPress={noop}><Text>a</Text></TouchableOpacity>],
  ['TouchableHighlight', <TouchableHighlight onPress={noop}><Text>a</Text></TouchableHighlight>],
  ['TouchableWithoutFeedback around a View', <TouchableWithoutFeedback onPress={noop}><View /></TouchableWithoutFeedback>],
  ['Text with onPress', <Text onPress={noop}>a</Text>],
  ['Switch', <Switch value={false} onValueChange={noop} />],
  ['View with role checkbox', <View accessibilityRole="checkbox" />],
  ['View with role switch', <View accessibilityRole="switch" />],
  ['View with role radio', <View accessibilityRole="radio" />],
  ['View with role tab', <View accessibilityRole="tab" />],
  ['View with role menuitem', <View accessibilityRole="menuitem" />],
  ['View with role prop slider', <View role="slider" />],
  ['View with role prop option', <View role="option" />],
  ['View with a touch handler', <View onTouchEnd={noop} />],
  ['View with PanResponder handlers', <View {...panHandlers} />],
  ['View with only a responder grant', <View onStartShouldSetResponder={() => true} />],
  ['View with role prop button', <View role="button" />],
  ['View with role prop link', <View role="link" />],
  ['Pressable with role prop checkbox', <Pressable role="checkbox" />],
  ['Pressable with only onLongPress', <Pressable onLongPress={noop} />],
  ['Pressable with only onPressIn', <Pressable onPressIn={noop} />],
  ['Pressable with only onPressOut', <Pressable onPressOut={noop} />],
  [
    'View with accessibility actions',
    <View accessible accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={noop} />,
  ],
  [
    'Pressable in a subtree hidden by accessibilityElementsHidden',
    <View accessibilityElementsHidden><Pressable onPress={noop} /></View>,
  ],
  [
    'Pressable in a subtree hidden by importantForAccessibility',
    <View importantForAccessibility="no-hide-descendants"><Pressable onPress={noop} /></View>,
  ],
];

const plainTrees: readonly (readonly [string, ReactElement])[] = [
  [
    'View, Text, Image and ScrollView',
    <ScrollView>
      <View>
        <Text>a</Text>
        <Image source={{ uri: 'https://example.invalid/a.png' }} />
      </View>
    </ScrollView>,
  ],
  [
    'FlatList of plain rows',
    <FlatList data={['a', 'b']} keyExtractor={(item) => item} renderItem={({ item }) => <Text>{item}</Text>} />,
  ],
  ['accessible labelled View without a role', <View accessible accessibilityLabel="Phở, Ăn uống, Chi 45.000 ₫" />],
  ['hidden View without a handler', <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />],
];

describe('expectNoControls', () => {
  it('fails for a role-less Pressable or Touchable, a Switch or an interactive role and passes for plain views', async () => {
    for (const [name, tree] of wrongTrees) {
      const view = await render(tree);
      expect(() => expectNoControls(view)).toThrow(/control/);
      expect(name).toBeTruthy();
    }
    for (const [, tree] of plainTrees) {
      const view = await render(tree);
      expect(() => expectNoControls(view)).not.toThrow();
    }
  });

  it('names the kind of control it found', async () => {
    let view = await render(<Pressable onPress={noop} />);
    expect(() => expectNoControls(view)).toThrow(/press handler/);
    view = await render(<View accessibilityRole="checkbox" />);
    expect(() => expectNoControls(view)).toThrow(/role checkbox/);
    view = await render(<View onTouchEnd={noop} />);
    expect(() => expectNoControls(view)).toThrow(/touch or responder handler/);
    view = await render(<View role="slider" />);
    expect(() => expectNoControls(view)).toThrow(/role slider/);
    view = await render(<Switch value={false} />);
    expect(() => expectNoControls(view)).toThrow(/switch/i);
  });
});
