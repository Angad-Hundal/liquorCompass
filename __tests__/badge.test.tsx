import { render } from '@testing-library/react-native';
import { Badge } from '@/components/Badge';

describe('Badge', () => {
  it.each([
    ['open', 'Open', '● Open'],
    ['closed', 'Closed', '✕ Closed'],
    ['unknown', 'Hours unknown', '? Hours unknown'],
  ] as const)('renders %s text and glyph', async (kind, label, text) => {
    const view = await render(<Badge kind={kind} label={label} />);
    expect(view.getByLabelText(label)).toBeTruthy();
    expect(view.getByText(text)).toBeTruthy();
  });
});
