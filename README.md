# Surcharge Plugin for Retail Pro Prism

A plugin for Retail Pro Prism POS that automatically applies a percentage-based surcharge when a designated surcharge item is added to a transaction. Includes manager override authorization for non-admin users.

## Files

- `plugin/surcharge_plugin.js` - Main plugin logic
- `plugin/override-modal.html` - Manager override modal template
- `Surcharge_Plugin_User_Guide.docx` - User guide (Word)
- `Surcharge_Plugin_User_Guide.pdf` - User guide (PDF)

## Installation

### 1. Copy Plugin Files

Copy the `plugin` folder to your Retail Pro Prism web client customizations directory:

```
<Retail Pro Server>\WebClient\customizations\plugin\
```

### 2. Update customizations.html

Add the following script tag to `customizations.html` located at `<Retail Pro Server>\WebClient\customizations\`:

```html
<script src="plugin/surcharge_plugin.js"></script>
```

## Configuration

The following variables can be changed at the top of `plugin/surcharge_plugin.js`:

| Variable | Default | Description |
|---|---|---|
| `surcharge` | `5` | Surcharge percentage to apply to the transaction total |
| `surcharge_alu` | `"000005"` | ALU of the inventory item designated as the surcharge item |
| `allowed_groups` | `["ADMIN", "STORE MANAGER"]` | User groups that can apply the surcharge without a manager override prompt |

## Important

The surcharge inventory item (matching the configured `surcharge_alu`) must be set up with a **0% maximum discount** in Retail Pro. This prevents cashiers from discounting or removing the surcharge amount on the transaction.
