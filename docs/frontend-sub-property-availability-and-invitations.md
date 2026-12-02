# Frontend integration for sub-property availability and portfolio invitations

Send `Authorization: Bearer <access-token>` on every request in this guide, including requests for the public map. Send `Content-Type: application/json` with JSON request bodies.

| Method | Endpoint                                   | Success | Use                                                        |
| ------ | ------------------------------------------ | ------- | ---------------------------------------------------------- |
| POST   | `/api/v1/property/{parentIdentifier}/sub`  | 201     | Create a sub-property and optionally set its availability. |
| PATCH  | `/api/v1/property/{subPropertyIdentifier}` | 200     | Change availability on an existing sub-property.           |
| GET    | `/api/v1/portfolio/invitations`            | 200     | Load the signed-in user's unclaimed sub-properties.        |
| POST   | `/api/v1/portfolio/claim/{pin}`            | 201     | Claim a sub-property using the PIN from its invitation.    |

## Set availability

The company owner can send the optional `isAvailable` field on sub-property creation and update. Send a JSON boolean. Omit the field to use the creation default or preserve the current value on update. The default is `true`, including for existing sub-properties when the backend migration is applied.

| Value   | Display label |
| ------- | ------------- |
| `true`  | Available     |
| `false` | Unavailable   |

For creation, use the UUID or PIN of a verified parent property belonging to a verified company. Include a non-empty `users` array of registered user emails and a polygon inside the parent's boundary. This example saves a draft with availability set to false. The sub-property becomes eligible for the invitations list when it reaches `VERIFIED` and has a PIN.

```json
{
  "name": "Plot 12",
  "propertyType": "LAND",
  "polygon": {
    "type": "Polygon",
    "coordinates": [
      [
        [3.39, 6.51],
        [3.391, 6.51],
        [3.391, 6.511],
        [3.39, 6.511],
        [3.39, 6.51]
      ]
    ]
  },
  "users": ["buyer@example.com"],
  "isSubmitted": false,
  "isAvailable": false
}
```

For an existing sub-property, send a `PATCH` using the sub-property's UUID or PIN.

```json
{
  "isAvailable": false
}
```

Use `data.isAvailable` from the response to update the toggle. The change takes effect immediately, including during review. Send a standalone availability patch when the sub-property is `PENDING`, `PENDING_REVERIFICATION`, or `IN_REVIEW` so the request stays within the fields editable during verification.

## Read availability, including on the public map

The property detail, sub-property list, and all three map endpoints expose `isAvailable` on each returned sub-property. Parent property rows omit the field. Model it as `isAvailable?: boolean` in lists that can contain both kinds of property and render the availability label when the value is a boolean. The paths below start at the root of the JSON response body.

| Response                                                                                                 | Where to read the field                                                                                  |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Create sub-property, update property, or `GET /api/v1/property/{identifier}`                             | `data.isAvailable`                                                                                       |
| `GET /api/v1/property/{parentIdentifier}/sub`                                                            | `data.data[].isAvailable`                                                                                |
| `GET /api/v1/property/viewport`, `/api/v1/property/location/{locationName}`, or `/api/v1/property/point` | `data.data[].isAvailable`                                                                                |
| `GET /api/v1/portfolio/lookup/{pin}`                                                                     | `data.isAvailable`                                                                                       |
| `GET /api/v1/portfolio/my-properties`                                                                    | `data.data[].isAvailable`                                                                                |
| `GET /api/v1/portfolio/invitations`                                                                      | `data[].isAvailable`                                                                                     |
| `GET /api/v1/admin/property/{identifier}`                                                                | `data.current.isAvailable`                                                                               |
| `GET /api/v1/admin/property/get`                                                                         | `data.data[].isAvailable`                                                                                |
| Verification responses that include a sub-property                                                       | `data.property.isAvailable` on detail responses or `data.data[].property.isAvailable` on paginated lists |

Public map visibility uses `isPublic` and the existing map filters. A public sub-property with `isAvailable: false` can appear on the map with an Unavailable label. Use `propertyId` as the UUID on map rows. See the [nearby property search guide](./verrify-nearby-property-search.md) for map query parameters.

## List and claim invitations

`GET /api/v1/portfolio/invitations` returns sub-properties assigned to the bearer token's user that are currently `VERIFIED`, have a PIN, and have no claim by that user. If multiple users are assigned, each user's claim is evaluated independently. Both availability values are eligible.

Read the array directly from `data` in the API response body. The endpoint returns the full list in descending sub-property creation order. It takes no pagination parameters. When there are no invitations, it returns `200 OK` with `data: []`.

```json
{
  "success": true,
  "message": "SUCCESS!",
  "status": 200,
  "data": [
    {
      "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "name": "Plot 12",
      "pin": "VP-AB12CD34",
      "description": null,
      "propertyVerificationStatus": "VERIFIED",
      "area": null,
      "polygon": null,
      "address": "12 Example Road",
      "city": "Ikeja",
      "state": "Lagos",
      "propertyType": "LAND",
      "isAvailable": false
    }
  ]
}
```

The `id` identifies the sub-property. The `pin` is required on every invitation. `description`, `area`, `polygon`, `address`, `city`, and `state` may each be `null`. A populated polygon is a GeoJSON polygon, and `area` is in square metres when populated. `propertyType` is `LAND` or `HOUSE`.

Keep the Claim action available for either availability value. Send `POST /api/v1/portfolio/claim/VP-AB12CD34` with the invitation's PIN and an empty request body. The response is `201 Created` with `data: "Property claimed successfully"`. Remove the claimed item from the signed-in user's invitation list and refresh their claimed properties after success.

## Handle errors

Errors use the API response envelope with `success: false`, `status`, and `description`. Read the error detail from `description` when it's a string or `description.message` when it's an object. Validation messages can be an array.

| HTTP status | Examples                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400         | The submitted availability is `null` or a string, the update targets a parent property, or the claim is a duplicate or comes from a user who is no longer assigned. |
| 401         | The access token is missing or invalid, or the caller lacks permission for the property change.                                                                     |
| 403         | The signed-in account's role lacks access to the portfolio endpoint.                                                                                                |
| 404         | The property or PIN could not be found, or a creation request includes an email with no matching account.                                                           |

An authorized availability update targeting a verified parent property returns this error.

```json
{
  "success": false,
  "message": "ERROR!",
  "status": 400,
  "description": {
    "statusCode": 400,
    "message": "Availability can only be set for sub-properties",
    "error": "Bad Request"
  }
}
```

If a claim fails because the property was already claimed or the assignment changed, refresh invitations and the claimed-properties list to show the server state.

## Rollout

The backend applies migration `AddSubPropertyAvailability1781000000015` before serving this contract. The migration initializes existing rows to `true`.
