import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import { brandHex } from '@safeadventures/shared';

export interface BookingEmailProps {
  name: string;
  reference: string;
  total: string;
  lines: string[];
  preview: string;
  heading: string;
  footer: string;
}

export function BookingEmail({
  name,
  reference,
  total,
  lines,
  preview,
  heading,
  footer,
}: BookingEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: brandHex.sand,
          fontFamily: 'Arial, sans-serif',
          margin: 0,
          padding: '24px',
        }}
      >
        <Container
          style={{ backgroundColor: brandHex.white, borderRadius: '16px', padding: '32px' }}
        >
          <Text
            style={{
              color: brandHex.goldDark,
              fontSize: '14px',
              letterSpacing: '0.08em',
              margin: 0,
            }}
          >
            safeAdventures
          </Text>
          <Heading style={{ color: brandHex.ink, fontSize: '28px', fontWeight: 600 }}>
            {heading}
          </Heading>
          <Text style={{ color: brandHex.ink, fontSize: '16px', lineHeight: '24px' }}>
            {name} — {reference}
          </Text>
          {lines.map((line) => (
            <Text
              key={line}
              style={{
                color: brandHex.slate,
                fontSize: '15px',
                lineHeight: '22px',
                margin: '4px 0',
              }}
            >
              {line}
            </Text>
          ))}
          <Hr style={{ borderColor: brandHex.sandstone }} />
          <Text style={{ color: brandHex.ink, fontSize: '16px' }}>{total}</Text>
          <Text style={{ color: brandHex.slate, fontSize: '14px', lineHeight: '22px' }}>
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
