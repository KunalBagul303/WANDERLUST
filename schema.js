const Joi = require('joi');

module.exports.listingSchema = Joi.object({
    listing : Joi.object({
        title: Joi.string().trim().max(150).required(),
        description: Joi.string().trim().max(4000).required(),
        location: Joi.string().trim().max(150).required(),
        country: Joi.string().trim().max(150).required(),
        price: Joi.number().required().min(0),
        image: Joi.string().allow("", null),
    }).required(),
});

module.exports.reviewSchema = Joi.object ({
    review: Joi.object({
        rating:Joi.number().integer().required().min(1).max(5),
        comment: Joi.string().trim().max(2000).required(),
    }).required(),
})