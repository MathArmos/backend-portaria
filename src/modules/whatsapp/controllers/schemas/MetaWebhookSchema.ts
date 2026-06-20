import * as yup from 'yup';

export const metaWebhookSchema = yup.object({
  object: yup.string().required(),
  entry: yup
    .array(
      yup
        .object({
          id: yup.string().required(),
          changes: yup
            .array(
              yup
                .object({
                  field: yup.string().required(),
                  value: yup
                    .object({
                      messaging_product: yup.string().required(),
                      metadata: yup
                        .object({
                          display_phone_number: yup.string().required(),
                          phone_number_id: yup.string().required(),
                        })
                        .required(),
                      messages: yup
                        .array(
                          yup
                            .object({
                              id: yup.string().required(),
                              from: yup.string().required(),
                              type: yup.string().required(),
                              timestamp: yup.string().required(),
                              text: yup
                                .object({
                                  body: yup.string().required(),
                                })
                                .optional(),
                              button: yup
                                .object({
                                  payload: yup.string().optional(),
                                  text: yup.string().optional(),
                                })
                                .optional(),
                            })
                            .required(),
                        )
                        .optional(),
                      statuses: yup.array(yup.object()).optional(),
                      contacts: yup.array(yup.object()).optional(),
                    })
                    .required(),
                })
                .required(),
            )
            .required(),
        })
        .required(),
    )
    .required(),
});
