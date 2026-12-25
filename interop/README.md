# Blood protocol adapters

These standalone Blood tools expose protocol encoders, stores and loopback peers for targeted development. The reference-language drivers are retired. Build an adapter by the entry in its `package.blood`, for example `blood build store_adapter.main -o /tmp/store-adapter`. The [end-to-end suite](../e2e/README.md) runs the released application directly.
