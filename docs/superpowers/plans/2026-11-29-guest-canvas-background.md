# Recover guest Canvas status after closing Kairos

The first slice covers one Canvas submission-status batch in Firefox. The same signed-in Canvas tab holds the request and normalized result in memory for two minutes. The guest workspace saves one private IndexedDB reference. It applies the result once after reopening and keeps the remaining assignment statuses available for the next sync.

The existing Firefox protocol still works. A read-only capability check enables recovery only when both extension components support it. No account or provider credential travels through the new messages.

- [x] Add bounded start, read and acknowledgement messages. Confirm provider work starts once, results can be read again after the initiating page closes, and expired jobs are unavailable.
- [x] Record the exact dataset, Canvas connection generation and assignment locators before dispatch. Apply a matching result and consume its reference in one IndexedDB transaction. Reject retries, expired jobs, changed locators and replaced datasets.
- [x] Have the Canvas status stage use the new path when supported. Recover pending work before the automatic refresh. An explicit **Stop waiting** discards the reference and asks Firefox to abort the read. Closing the page lets the started batch finish.
- [x] Verify that closing and reopening a Firefox tab restores its result once. Cover reset, disconnect, older extension compatibility and replay rejection with synthetic data.
