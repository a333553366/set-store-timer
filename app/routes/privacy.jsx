export default function PrivacyPolicy() {
  return (
    <main
      style={{
        maxWidth: "800px",
        margin: "40px auto",
        padding: "0 20px",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        lineHeight: 1.6,
        color: "#1f2937",
      }}
    >
      <h1 style={{ fontSize: "28px", marginBottom: "8px" }}>
        Privacy Policy for Velo Announcement Bar
      </h1>
      <p style={{ color: "#6b7280", marginBottom: "24px" }}>
        Effective Date: December 2026
      </p>

      <section style={{ marginBottom: "20px" }}>
        <h2 style={{ fontSize: "18px" }}>1. Overview</h2>
        <p>
          Velo Announcement Bar (&quot;the App&quot;) provides customizable
          announcement bars for Shopify stores. This Privacy Policy describes
          how information is collected, used, and protected when you install or
          use the App.
        </p>
      </section>

      <section style={{ marginBottom: "20px" }}>
        <h2 style={{ fontSize: "18px" }}>2. Information We Collect</h2>
        <p>
          When you install the App, we access only the minimum Shopify store
          data required to operate the service:
        </p>
        <ul>
          <li>
            <strong>Store Information:</strong> Your Shopify shop domain,
            store email, and theme/metafield configurations needed to display
            your announcement bar.
          </li>
          <li>
            <strong>Product &amp; Collection Metadata:</strong> Read-only
            access to product and collection details (<code>read_products</code>)
            so you can link announcement bar buttons to store pages.
          </li>
          <li>
            <strong>Storefront Visitors:</strong> The App does not collect,
            store, or track personal information or cookies from your
            storefront customers.
          </li>
        </ul>
      </section>

      <section style={{ marginBottom: "20px" }}>
        <h2 style={{ fontSize: "18px" }}>3. How We Use Information</h2>
        <p>
          Collected data is used strictly to render your announcement bar on
          your storefront, save your customization settings, and provide
          technical support. We never sell, rent, or share merchant data with
          third parties for advertising.
        </p>
      </section>

      <section style={{ marginBottom: "20px" }}>
        <h2 style={{ fontSize: "18px" }}>
          4. Data Retention &amp; GDPR Compliance
        </h2>
        <p>
          We retain your app configuration only while the App remains
          installed on your store. Upon uninstallation, or upon receiving
          mandatory Shopify compliance webhooks (<code>shop/redact</code>,{" "}
          <code>customers/redact</code>, and{" "}
          <code>customers/data_request</code>), all associated store records
          are permanently deleted within 48 hours.
        </p>
      </section>

      <section>
        <h2 style={{ fontSize: "18px" }}>5. Contact Us</h2>
        <p>
          If you have questions about this Privacy Policy or your data,
          contact us at{" "}
          <a href="mailto:RomyGilbert6090@outlook.com">
            support@announcementbar.online
          </a>
          .
        </p>
      </section>
    </main>
  );
}
