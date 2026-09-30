# Atlas Proof Action

GitHub Action for validating FlowSpec-Trace alignment in your CI/CD pipeline.

## What It Does

This action checks whether the operations listed in a FlowSpec are present in a trace. It calculates a match rate and fails the workflow if the rate is below a configurable threshold. It does not check step order, timing, causality, or ServiceSpec conditions.

## Usage

### Basic Example

```yaml
name: FlowSpec Validation
on: [pull_request]

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Validate trace alignment
        uses: choreoatlas2025/action@v0.0.1
        with:
          flowspec: 'specs/order-flow.yaml'
          trace: 'traces/test-run.json'
          threshold: '0.90'
          format: 'text'
```

### Inputs

| Input | Required | Default | Description |
|-------|----------|---------|-------------|
| `flowspec` | Yes | - | Path to FlowSpec YAML file |
| `trace` | Yes | - | Path to trace JSON file |
| `threshold` | No | `0.90` | Match rate threshold (0.0-1.0) |
| `format` | No | `json` | Output format (`json` or `text`) |

### Outputs

| Output | Description |
|--------|-------------|
| `matchRate` | Calculated match rate (0.0-1.0) |
| `missing_count` | Number of missing steps |
| `passed` | Whether validation passed (`true`/`false`) |

## Example Scenarios

### ❌ Fail Scenario

When trace is missing expected steps:

```yaml
# FlowSpec: order-flow.yaml
flow:
  - step: "Create Order"
    call: "orderService.createOrder"
  - step: "Process Payment"
    call: "paymentService.processPayment"
  - step: "Reserve Inventory"
    call: "inventoryService.reserveStock"

# Trace: incomplete-trace.json (missing payment step)
{
  "steps": [
    {"service": "orderService", "operation": "createOrder"},
    {"service": "inventoryService", "operation": "reserveStock"}
  ]
}
```

**Output:**
```
🔍 Atlas Proof Report
==================================================
Match Rate: 67% (threshold: 90%)
Expected: 3 | Actual: 2 | Matched: 2

❌ Missing Steps (1):
   - paymentService.processPayment

❌ FAILED
==================================================
```

### ✅ Pass Scenario

When trace contains all expected steps:

```yaml
# Trace: complete-trace.json
{
  "steps": [
    {"service": "orderService", "operation": "createOrder"},
    {"service": "paymentService", "operation": "processPayment"},
    {"service": "inventoryService", "operation": "reserveStock"}
  ]
}
```

**Output:**
```
🔍 Atlas Proof Report
==================================================
Match Rate: 100% (threshold: 90%)
Expected: 3 | Actual: 3 | Matched: 3

✅ PASSED
==================================================
```

## Advanced Usage

### Use with Conditional Steps

```yaml
- name: Validate alignment
  id: validate
  uses: choreoatlas2025/action@v0.0.1
  with:
    flowspec: 'specs/checkout.yaml'
    trace: 'traces/e2e-test.json'

- name: Upload report on failure
  if: steps.validate.outputs.passed == 'false'
  uses: actions/upload-artifact@v4
  with:
    name: validation-report
    path: report.json
```

### Matrix Testing

```yaml
strategy:
  matrix:
    scenario: [happy-path, edge-case, error-flow]
steps:
  - uses: choreoatlas2025/action@v0.0.1
    with:
      flowspec: 'specs/${{ matrix.scenario }}.yaml'
      trace: 'traces/${{ matrix.scenario }}.json'
```

## Non-Invasive Principle

This action follows ChoreoAtlas's **non-invasive philosophy**:

- ✅ Adds validation without modifying existing code
- ✅ Accepts the JSON `steps` format shown below; convert other trace formats before use
- ✅ Runs independently in CI - no runtime dependencies
- ✅ Fails fast when alignment breaks

See real-world examples:
- [cli#49](https://github.com/choreoatlas2025/cli/pull/49) - Minimal CI Gate Demo
- [quickstart-demo#1](https://github.com/choreoatlas2025/quickstart-demo/pull/1) - Fail→Fix→Pass Demo

## File Format Requirements

### FlowSpec (YAML)

```yaml
info:
  title: "Your Flow Title"
  description: "Description"

services:
  serviceName:
    operations: [operationName]

flow:
  - step: "Step Description"
    call: "serviceName.operationName"
```

### Trace (JSON)

```json
{
  "traceId": "optional-id",
  "steps": [
    {
      "service": "serviceName",
      "operation": "operationName",
      "timestamp": "optional-timestamp"
    }
  ]
}
```

## Versioning

- `v0.0.1` - Initial pre-release
- Follow semantic versioning for stability

## License

Apache-2.0

## Links

- [ChoreoAtlas Website](https://cq365.eu.org/)
- [Documentation](https://cq365.eu.org/docs/)
- [CLI Repository](https://github.com/choreoatlas2025/cli)
